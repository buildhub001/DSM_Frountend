import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { Router, type Response } from 'express';
import Stripe from 'stripe';
import {
  authenticateOptional,
  requireAdmin,
  requireAuth,
  signToken,
  type AuthRequest,
} from './auth.ts';
import { db, getUploadsDir } from './db.ts';

const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
const stripeClient = stripeKey ? new Stripe(stripeKey) : null;

const PROMO_CODES: Record<string, { type: 'percent' | 'flat'; value: number; minSubtotal: number; label: string }> = {
  ANAYA10: { type: 'percent', value: 10, minSubtotal: 1500, label: '10% Boutique Welcome Savings' },
  SILK500: { type: 'flat', value: 500, minSubtotal: 4000, label: '₹500 Off Heritage Silks & Sets' },
  FESTIVE15: { type: 'percent', value: 15, minSubtotal: 7500, label: '15% Festive Trousseau Offer' },
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface RawProductRow {
  id: number;
  title: string;
  slug: string;
  description: string;
  fabric_details: string;
  sku: string;
  price: number;
  discount_price: number | null;
  stock: number;
  category_id: number;
  subcategory_id: number | null;
  images: string;
  variants: string;
  featured_collections: string;
  is_visible: number;
  created_at: string;
  category_name?: string;
  category_slug?: string;
  subcategory_name?: string;
  subcategory_slug?: string;
}

function formatProduct(row: RawProductRow) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    fabricDetails: row.fabric_details,
    sku: row.sku,
    price: row.price,
    discountPrice: row.discount_price,
    stock: row.stock,
    categoryId: row.category_id,
    subcategoryId: row.subcategory_id,
    categoryName: row.category_name || '',
    categorySlug: row.category_slug || '',
    subcategoryName: row.subcategory_name || '',
    subcategorySlug: row.subcategory_slug || '',
    images: safeJsonParse<string[]>(row.images, []),
    variants: safeJsonParse<string[]>(row.variants, ['Standard']),
    featuredCollections: safeJsonParse<string[]>(row.featured_collections, []),
    isVisible: Boolean(row.is_visible),
    createdAt: row.created_at,
  };
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getSessionId(req: AuthRequest): string {
  const header = req.headers['x-session-id'];
  if (typeof header === 'string' && header.trim().length > 0) {
    return header.trim().slice(0, 128);
  }
  return '';
}

function calculateCartTotals(
  items: Array<{
    id: number;
    productId: number;
    title: string;
    slug: string;
    image: string;
    variant: string;
    quantity: number;
    unitPrice: number;
    originalPrice: number;
    stock: number;
    categoryName: string;
  }>,
  promoCodeRaw?: string
) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const shippingFee = subtotal === 0 ? 0 : subtotal >= 4999 ? 0 : 199;

  let discountAmount = 0;
  let appliedPromo = '';
  let promoLabel = '';
  const code = (promoCodeRaw || '').trim().toUpperCase();
  if (code && PROMO_CODES[code] && subtotal >= PROMO_CODES[code].minSubtotal) {
    const rule = PROMO_CODES[code];
    discountAmount =
      rule.type === 'percent' ? Math.round((subtotal * rule.value) / 100) : Math.min(rule.value, subtotal);
    appliedPromo = code;
    promoLabel = rule.label;
  }

  const grandTotal = Math.max(0, subtotal - discountAmount + shippingFee);
  return {
    items,
    itemCount,
    subtotal,
    shippingFee,
    freeShippingThreshold: 4999,
    discountAmount,
    appliedPromo,
    promoLabel,
    grandTotal,
  };
}

function fetchCartForOwner(userId: number | null, sessionId: string, promoCode?: string) {
  const rows = userId
    ? (db
        .prepare(
          `SELECT ci.id, ci.product_id, ci.variant, ci.quantity,
                  p.title, p.slug, p.price, p.discount_price, p.images, p.stock,
                  c.name as category_name
           FROM cart_items ci
           JOIN products p ON p.id = ci.product_id
           JOIN categories c ON c.id = p.category_id
           WHERE ci.user_id = ?
           ORDER BY ci.created_at DESC`
        )
        .all(userId) as Array<Record<string, unknown>>)
    : sessionId
      ? (db
          .prepare(
            `SELECT ci.id, ci.product_id, ci.variant, ci.quantity,
                    p.title, p.slug, p.price, p.discount_price, p.images, p.stock,
                    c.name as category_name
             FROM cart_items ci
             JOIN products p ON p.id = ci.product_id
             JOIN categories c ON c.id = p.category_id
             WHERE ci.session_id = ? AND ci.user_id IS NULL
             ORDER BY ci.created_at DESC`
          )
          .all(sessionId) as Array<Record<string, unknown>>)
      : [];

  const items = rows.map((r) => {
    const images = safeJsonParse<string[]>(String(r.images || '[]'), []);
    const price = Number(r.price);
    const discountPrice = r.discount_price !== null && r.discount_price !== undefined ? Number(r.discount_price) : null;
    const unitPrice = discountPrice !== null && discountPrice < price ? discountPrice : price;
    return {
      id: Number(r.id),
      productId: Number(r.product_id),
      title: String(r.title),
      slug: String(r.slug),
      image: images[0] || '',
      variant: String(r.variant),
      quantity: Number(r.quantity),
      unitPrice,
      originalPrice: price,
      stock: Number(r.stock),
      categoryName: String(r.category_name),
    };
  });

  return calculateCartTotals(items, promoCode);
}

function mergeGuestCartToUser(sessionId: string, userId: number): void {
  if (!sessionId) return;
  const guestRows = db
    .prepare('SELECT id, product_id, variant, quantity FROM cart_items WHERE session_id = ? AND user_id IS NULL')
    .all(sessionId) as Array<{ id: number; product_id: number; variant: string; quantity: number }>;

  for (const row of guestRows) {
    const existing = db
      .prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? AND variant = ?')
      .get(userId, row.product_id, row.variant) as { id: number; quantity: number } | undefined;

    if (existing) {
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(
        existing.quantity + row.quantity,
        existing.id
      );
      db.prepare('DELETE FROM cart_items WHERE id = ?').run(row.id);
    } else {
      db.prepare('UPDATE cart_items SET user_id = ?, session_id = NULL WHERE id = ?').run(userId, row.id);
    }
  }
}

function generateNextOrderNumber(): string {
  const rows = db.prepare('SELECT order_number FROM orders').all() as Array<{ order_number: string }>;
  let maxNum = 1024;
  for (const row of rows) {
    const match = /#ORD-(\d+)/.exec(row.order_number);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `#ORD-${maxNum + 1}`;
}

export function createApiRouter(): Router {
  const router = Router();
  router.use(authenticateOptional);

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', stripeConfigured: Boolean(stripeClient) });
  });

  // ---------------- AUTH ROUTES ----------------
  router.post('/auth/register', (req, res) => {
    const { name, identifier, email, phone, password, guestSessionId } = req.body as {
      name?: string;
      identifier?: string;
      email?: string;
      phone?: string;
      password?: string;
      guestSessionId?: string;
    };

    const cleanName = (name || '').trim();
    const rawId = (identifier || email || phone || '').trim();
    if (!cleanName || !rawId || !password || password.length < 6) {
      res.status(400).json({ error: 'Name, email or phone, and a password (min 6 chars) are required.' });
      return;
    }

    const isEmail = rawId.includes('@');
    const finalEmail = (email || (isEmail ? rawId.toLowerCase() : '')).trim() || null;
    const finalPhone = (phone || (!isEmail ? rawId : '')).trim() || null;

    if (finalEmail) {
      const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(finalEmail);
      if (exists) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
    }
    if (finalPhone) {
      const exists = db.prepare('SELECT id FROM users WHERE phone = ?').get(finalPhone);
      if (exists) {
        res.status(409).json({ error: 'An account with this phone number already exists.' });
        return;
      }
    }

    const hash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)')
      .run(cleanName, finalEmail, finalPhone, hash, 'customer');

    const userId = Number(result.lastInsertRowid);
    if (guestSessionId) {
      mergeGuestCartToUser(guestSessionId, userId);
    }

    const user = {
      id: userId,
      name: cleanName,
      email: finalEmail,
      phone: finalPhone,
      username: null,
      role: 'customer' as const,
    };
    const token = signToken(user);
    res.status(201).json({ token, user });
  });

  router.post('/auth/login', (req, res) => {
    const { identifier, password, guestSessionId } = req.body as {
      identifier?: string;
      password?: string;
      guestSessionId?: string;
    };
    const raw = (identifier || '').trim();
    if (!raw || !password) {
      res.status(400).json({ error: 'Email/phone and password are required.' });
      return;
    }

    const userRow = db
      .prepare(
        `SELECT id, name, email, phone, username, password_hash, role
         FROM users
         WHERE lower(email) = lower(?) OR phone = ? OR lower(username) = lower(?)`
      )
      .get(raw, raw, raw) as
      | {
          id: number;
          name: string;
          email: string | null;
          phone: string | null;
          username: string | null;
          password_hash: string;
          role: 'customer' | 'admin';
        }
      | undefined;

    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid credentials. Please try again.' });
      return;
    }

    if (guestSessionId) {
      mergeGuestCartToUser(guestSessionId, userRow.id);
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      phone: userRow.phone,
      username: userRow.username,
      role: userRow.role,
    };
    const token = signToken(user);
    res.json({ token, user });
  });

  router.post('/auth/admin/login', (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    const raw = (identifier || '').trim();
    if (!raw || !password) {
      res.status(400).json({ error: 'Admin email/username and password are required.' });
      return;
    }

    const userRow = db
      .prepare(
        `SELECT id, name, email, phone, username, password_hash, role
         FROM users
         WHERE (lower(email) = lower(?) OR lower(username) = lower(?)) AND role = 'admin'`
      )
      .get(raw, raw) as
      | {
          id: number;
          name: string;
          email: string | null;
          phone: string | null;
          username: string | null;
          password_hash: string;
          role: 'admin';
        }
      | undefined;

    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      phone: userRow.phone,
      username: userRow.username,
      role: userRow.role,
    };
    const token = signToken(user);
    res.json({ token, user });
  });

  router.get('/auth/me', requireAuth, (req: AuthRequest, res: Response) => {
    const addresses = db
      .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
      .all(req.user!.id);
    res.json({ user: req.user, addresses });
  });

  router.put('/auth/profile', requireAuth, (req: AuthRequest, res: Response) => {
    const { name, email, phone } = req.body as { name?: string; email?: string; phone?: string };
    const cleanName = (name || req.user!.name).trim();
    const cleanEmail = email?.trim() || null;
    const cleanPhone = phone?.trim() || null;
    try {
      db.prepare('UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ?').run(
        cleanName,
        cleanEmail,
        cleanPhone,
        req.user!.id
      );
      const updated = db
        .prepare('SELECT id, name, email, phone, username, role FROM users WHERE id = ?')
        .get(req.user!.id);
      res.json({ user: updated });
    } catch {
      res.status(409).json({ error: 'Email or phone number is already in use by another account.' });
    }
  });

  router.post('/auth/addresses', requireAuth, (req: AuthRequest, res: Response) => {
    const { fullName, phone, street, city, state, pincode, isDefault } = req.body as {
      fullName?: string;
      phone?: string;
      street?: string;
      city?: string;
      state?: string;
      pincode?: string;
      isDefault?: boolean;
    };

    if (!fullName || !phone || !street || !city || !state || !pincode) {
      res.status(400).json({ error: 'All address fields are required.' });
      return;
    }

    if (isDefault) {
      db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user!.id);
    }

    const result = db
      .prepare(
        `INSERT INTO addresses (user_id, full_name, phone, street, city, state, pincode, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(req.user!.id, fullName.trim(), phone.trim(), street.trim(), city.trim(), state.trim(), pincode.trim(), isDefault ? 1 : 0);

    const addresses = db
      .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
      .all(req.user!.id);
    res.status(201).json({ id: Number(result.lastInsertRowid), addresses });
  });

  router.delete('/auth/addresses/:id', requireAuth, (req: AuthRequest, res: Response) => {
    db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
    const addresses = db
      .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
      .all(req.user!.id);
    res.json({ addresses });
  });

  // ---------------- STOREFRONT CATALOG ----------------
  function getSiteSettingsMap(): Record<string, string> {
    const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
      key: string;
      value: string;
    }>;
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    return map;
  }

  router.get('/storefront/init', (_req, res) => {
    const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all() as Array<{
      id: number;
      name: string;
      slug: string;
      description: string;
      icon: string;
      sort_order: number;
    }>;
    const subcategories = db.prepare('SELECT * FROM subcategories ORDER BY sort_order ASC, id ASC').all() as Array<{
      id: number;
      category_id: number;
      name: string;
      slug: string;
      sort_order: number;
    }>;

    const categoryTree = categories.map((cat) => ({
      ...cat,
      subcategories: subcategories.filter((sub) => sub.category_id === cat.id),
    }));

    const banners = db
      .prepare('SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
      .all();

    const offerRows = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug,
                s.name as subcategory_name, s.slug as subcategory_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         LEFT JOIN subcategories s ON s.id = p.subcategory_id
         WHERE p.is_visible = 1
           AND (p.discount_price IS NOT NULL OR p.featured_collections LIKE '%Offer Collection%' OR p.featured_collections LIKE '%Clearance Sale%')
         ORDER BY p.id DESC
         LIMIT 12`
      )
      .all() as unknown as RawProductRow[];

    const featuredCollections = [
      'Offer Collection',
      'New Arrivals',
      'Top Selling Collection',
      'Clearance Sale',
      'Online Trending Collection',
    ];

    const settings = getSiteSettingsMap();
    if (process.env.RAZORPAY_KEY_ID && !settings.razorpay_key_id) {
      settings.razorpay_key_id = process.env.RAZORPAY_KEY_ID;
    }

    res.json({
      categories: categoryTree,
      banners,
      offerProducts: offerRows.map(formatProduct),
      featuredCollections,
      settings,
    });
  });

  router.get('/products/suggest', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) {
      res.json({ suggestions: [] });
      return;
    }
    const rows = db
      .prepare(
        `SELECT p.id, p.title, p.slug, p.price, p.discount_price, p.images,
                c.name as category_name, s.name as subcategory_name
         FROM products p
         JOIN categories c ON c.id = p.category_id
         LEFT JOIN subcategories s ON s.id = p.subcategory_id
         WHERE p.is_visible = 1
           AND (lower(p.title) LIKE ? OR lower(p.description) LIKE ? OR lower(c.name) LIKE ? OR lower(s.name) LIKE ?)
         ORDER BY p.id DESC
         LIMIT 8`
      )
      .all(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`) as Array<Record<string, unknown>>;

    const suggestions = rows.map((r) => ({
      id: Number(r.id),
      title: String(r.title),
      slug: String(r.slug),
      price: Number(r.price),
      discountPrice: r.discount_price !== null ? Number(r.discount_price) : null,
      image: safeJsonParse<string[]>(String(r.images || '[]'), [])[0] || '',
      categoryName: String(r.category_name),
      subcategoryName: String(r.subcategory_name || ''),
    }));
    res.json({ suggestions });
  });

  router.get('/products', (req, res) => {
    const category = String(req.query.category || '').trim();
    const subcategory = String(req.query.subcategory || '').trim();
    const collection = String(req.query.collection || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();
    const sort = String(req.query.sort || 'newest').trim();

    let orderBy = 'p.id DESC';
    if (sort === 'price_asc') orderBy = 'COALESCE(p.discount_price, p.price) ASC';
    if (sort === 'price_desc') orderBy = 'COALESCE(p.discount_price, p.price) DESC';

    const rows = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug,
                s.name as subcategory_name, s.slug as subcategory_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         LEFT JOIN subcategories s ON s.id = p.subcategory_id
         WHERE p.is_visible = 1
         ORDER BY ${orderBy}`
      )
      .all() as unknown as RawProductRow[];

    let formatted = rows.map(formatProduct);

    if (category) {
      formatted = formatted.filter(
        (p) => p.categoryName.toLowerCase() === category.toLowerCase() || p.categorySlug === category.toLowerCase()
      );
    }
    if (subcategory) {
      formatted = formatted.filter(
        (p) =>
          p.subcategoryName.toLowerCase() === subcategory.toLowerCase() ||
          p.subcategorySlug === subcategory.toLowerCase()
      );
    }
    if (collection) {
      formatted = formatted.filter((p) =>
        p.featuredCollections.some((fc) => fc.toLowerCase() === collection.toLowerCase())
      );
    }
    if (search) {
      formatted = formatted.filter(
        (p) =>
          p.title.toLowerCase().includes(search) ||
          p.description.toLowerCase().includes(search) ||
          p.categoryName.toLowerCase().includes(search) ||
          p.subcategoryName.toLowerCase().includes(search)
      );
    }

    res.json({ products: formatted });
  });

  router.get('/products/:idOrSlug', (req, res) => {
    const param = req.params.idOrSlug;
    const isNumeric = /^\d+$/.test(param);
    const row = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug,
                s.name as subcategory_name, s.slug as subcategory_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         LEFT JOIN subcategories s ON s.id = p.subcategory_id
         WHERE ${isNumeric ? 'p.id = ?' : 'p.slug = ?'} AND p.is_visible = 1`
      )
      .get(isNumeric ? Number(param) : param) as RawProductRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ product: formatProduct(row) });
  });

  // ---------------- WISHLIST ----------------
  router.get('/wishlist', requireAuth, (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug,
                s.name as subcategory_name, s.slug as subcategory_slug
         FROM wishlists w
         JOIN products p ON p.id = w.product_id
         JOIN categories c ON c.id = p.category_id
         LEFT JOIN subcategories s ON s.id = p.subcategory_id
         WHERE w.user_id = ?
         ORDER BY w.created_at DESC`
      )
      .all(req.user!.id) as unknown as RawProductRow[];

    res.json({ products: rows.map(formatProduct) });
  });

  router.post('/wishlist/toggle', requireAuth, (req: AuthRequest, res: Response) => {
    const { productId } = req.body as { productId?: number };
    if (!productId) {
      res.status(400).json({ error: 'productId is required.' });
      return;
    }
    const existing = db
      .prepare('SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?')
      .get(req.user!.id, productId) as { id: number } | undefined;

    if (existing) {
      db.prepare('DELETE FROM wishlists WHERE id = ?').run(existing.id);
      res.json({ wishlisted: false });
    } else {
      db.prepare('INSERT INTO wishlists (user_id, product_id) VALUES (?, ?)').run(req.user!.id, productId);
      res.json({ wishlisted: true });
    }
  });

  // ---------------- CART ROUTES ----------------
  router.get('/cart', (req: AuthRequest, res) => {
    const promo = String(req.query.promo || '');
    const cart = fetchCartForOwner(req.user?.id || null, getSessionId(req), promo);
    res.json(cart);
  });

  router.post('/cart/items', (req: AuthRequest, res) => {
    const { productId, variant, quantity, promoCode } = req.body as {
      productId?: number;
      variant?: string;
      quantity?: number;
      promoCode?: string;
    };
    const userId = req.user?.id || null;
    const sessionId = getSessionId(req);
    if (!userId && !sessionId) {
      res.status(400).json({ error: 'Session ID missing.' });
      return;
    }
    if (!productId) {
      res.status(400).json({ error: 'productId is required.' });
      return;
    }

    const product = db.prepare('SELECT id, stock, variants FROM products WHERE id = ? AND is_visible = 1').get(productId) as
      | { id: number; stock: number; variants: string }
      | undefined;
    if (!product) {
      res.status(404).json({ error: 'Product unavailable.' });
      return;
    }

    const parsedVariants = safeJsonParse<string[]>(product.variants, ['Standard']);
    const chosenVariant = (variant || parsedVariants[0] || 'Standard').trim();
    const qty = Math.max(1, Number(quantity || 1));

    const existing = userId
      ? (db
          .prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? AND variant = ?')
          .get(userId, productId, chosenVariant) as { id: number; quantity: number } | undefined)
      : (db
          .prepare(
            'SELECT id, quantity FROM cart_items WHERE session_id = ? AND user_id IS NULL AND product_id = ? AND variant = ?'
          )
          .get(sessionId, productId, chosenVariant) as { id: number; quantity: number } | undefined);

    if (existing) {
      const nextQty = Math.min(product.stock || 99, existing.quantity + qty);
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(nextQty, existing.id);
    } else {
      db.prepare(
        'INSERT INTO cart_items (user_id, session_id, product_id, variant, quantity) VALUES (?, ?, ?, ?, ?)'
      ).run(userId, userId ? null : sessionId, productId, chosenVariant, Math.min(product.stock || 99, qty));
    }

    res.json(fetchCartForOwner(userId, sessionId, promoCode));
  });

  router.patch('/cart/items/:id', (req: AuthRequest, res) => {
    const itemId = Number(req.params.id);
    const { quantity, promoCode } = req.body as { quantity?: number; promoCode?: string };
    const userId = req.user?.id || null;
    const sessionId = getSessionId(req);

    const qty = Number(quantity ?? 1);
    if (qty <= 0) {
      if (userId) {
        db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(itemId, userId);
      } else {
        db.prepare('DELETE FROM cart_items WHERE id = ? AND session_id = ? AND user_id IS NULL').run(
          itemId,
          sessionId
        );
      }
    } else {
      if (userId) {
        db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?').run(qty, itemId, userId);
      } else {
        db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND session_id = ? AND user_id IS NULL').run(
          qty,
          itemId,
          sessionId
        );
      }
    }

    res.json(fetchCartForOwner(userId, sessionId, promoCode));
  });

  router.delete('/cart/items/:id', (req: AuthRequest, res) => {
    const itemId = Number(req.params.id);
    const promo = String(req.query.promo || '');
    const userId = req.user?.id || null;
    const sessionId = getSessionId(req);

    if (userId) {
      db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(itemId, userId);
    } else {
      db.prepare('DELETE FROM cart_items WHERE id = ? AND session_id = ? AND user_id IS NULL').run(itemId, sessionId);
    }

    res.json(fetchCartForOwner(userId, sessionId, promo));
  });

  // ---------------- CHECKOUT & STRIPE ----------------
  router.post('/checkout/validate-promo', (req: AuthRequest, res) => {
    const { code } = req.body as { code?: string };
    const clean = (code || '').trim().toUpperCase();
    const rule = PROMO_CODES[clean];
    if (!rule) {
      res.status(400).json({ error: 'Invalid promotional code. Try ANAYA10 or SILK500.' });
      return;
    }
    const cart = fetchCartForOwner(req.user?.id || null, getSessionId(req), clean);
    if (cart.subtotal < rule.minSubtotal) {
      res.status(400).json({
        error: `Code ${clean} requires a minimum order of ₹${rule.minSubtotal.toLocaleString('en-IN')}.`,
      });
      return;
    }
    res.json({ valid: true, code: clean, label: rule.label, cart });
  });

  router.post('/checkout/create-order', async (req: AuthRequest, res: Response) => {
    const { shippingAddress, paymentMethod, promoCode } = req.body as {
      shippingAddress?: {
        name: string;
        email?: string;
        phone: string;
        street: string;
        city: string;
        state: string;
        pincode: string;
      };
      paymentMethod?: 'Stripe Online' | 'Razorpay' | 'Cash on Delivery';
      promoCode?: string;
    };

    const userId = req.user?.id || null;
    const sessionId = getSessionId(req);
    const cart = fetchCartForOwner(userId, sessionId, promoCode);

    if (cart.items.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    if (
      !shippingAddress ||
      !shippingAddress.name ||
      !shippingAddress.phone ||
      !shippingAddress.street ||
      !shippingAddress.city ||
      !shippingAddress.state ||
      !shippingAddress.pincode
    ) {
      res.status(400).json({ error: 'Complete delivery address details are required.' });
      return;
    }

    const chosenMethod =
      paymentMethod === 'Stripe Online'
        ? 'Stripe Online'
        : paymentMethod === 'Razorpay'
          ? 'Razorpay'
          : 'Cash on Delivery';
    const orderNumber = generateNextOrderNumber();
    const initialPaymentStatus = chosenMethod === 'Cash on Delivery' ? 'Pending (COD)' : 'Pending';

    const insertOrder = db.prepare(`
      INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_phone,
        shipping_address, payment_method, payment_status, subtotal, shipping_fee,
        discount_amount, promo_code, grand_total, delivery_status, delivery_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Order Placed', ?)
    `);

    const orderResult = insertOrder.run(
      orderNumber,
      userId,
      shippingAddress.name.trim(),
      (shippingAddress.email || req.user?.email || '').trim(),
      shippingAddress.phone.trim(),
      JSON.stringify(shippingAddress),
      chosenMethod,
      initialPaymentStatus,
      cart.subtotal,
      cart.shippingFee,
      cart.discountAmount,
      cart.appliedPromo,
      cart.grandTotal,
      chosenMethod === 'Cash on Delivery'
        ? 'Cash on Delivery order confirmed.'
        : `Awaiting ${chosenMethod} payment verification.`
    );

    const orderId = Number(orderResult.lastInsertRowid);

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_title, product_image, variant, quantity, unit_price, total_price)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateStock = db.prepare('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?');

    for (const item of cart.items) {
      insertItem.run(
        orderId,
        item.productId,
        item.title,
        item.image,
        item.variant,
        item.quantity,
        item.unitPrice,
        item.unitPrice * item.quantity
      );
      updateStock.run(item.quantity, item.productId);
    }

    db.prepare('INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)').run(
      orderId,
      'Order Placed',
      chosenMethod === 'Cash on Delivery'
        ? 'Order placed with Cash on Delivery.'
        : 'Order initiated via Stripe Secure Checkout.'
    );

    if (chosenMethod === 'Cash on Delivery') {
      if (userId) {
        db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);
      } else {
        db.prepare('DELETE FROM cart_items WHERE session_id = ? AND user_id IS NULL').run(sessionId);
      }

      res.status(201).json({
        orderNumber,
        orderId,
        paymentMethod: chosenMethod,
        paymentStatus: initialPaymentStatus,
        grandTotal: cart.grandTotal,
      });
      return;
    }

    if (chosenMethod === 'Razorpay') {
      const settings = getSiteSettingsMap();
      const rzpKeyId = process.env.RAZORPAY_KEY_ID?.trim() || settings.razorpay_key_id || '';
      const rzpSecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
      const amountPaise = Math.round(cart.grandTotal * 100);

      if (rzpKeyId && rzpSecret) {
        try {
          const authHeader = Buffer.from(`${rzpKeyId}:${rzpSecret}`).toString('base64');
          const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: amountPaise,
              currency: 'INR',
              receipt: orderNumber,
              notes: { orderId: String(orderId), orderNumber },
            }),
          });
          if (rzpResp.ok) {
            const rzpOrder = (await rzpResp.json()) as { id: string };
            db.prepare('UPDATE orders SET razorpay_order_id = ? WHERE id = ?').run(rzpOrder.id, orderId);
            res.status(201).json({
              orderNumber,
              orderId,
              paymentMethod: chosenMethod,
              razorpayMode: 'live',
              razorpayKeyId: rzpKeyId,
              razorpayOrderId: rzpOrder.id,
              amountPaise,
              grandTotal: cart.grandTotal,
            });
            return;
          }
        } catch (err) {
          console.error('Razorpay live order creation fallback:', err);
        }
      }

      const sandboxRzpOrderId = `order_test_${crypto.randomBytes(8).toString('hex')}`;
      db.prepare('UPDATE orders SET razorpay_order_id = ? WHERE id = ?').run(sandboxRzpOrderId, orderId);
      res.status(201).json({
        orderNumber,
        orderId,
        paymentMethod: chosenMethod,
        razorpayMode: 'sandbox',
        razorpayKeyId: rzpKeyId || 'rzp_test_anayahandloom',
        razorpayOrderId: sandboxRzpOrderId,
        amountPaise,
        grandTotal: cart.grandTotal,
      });
      return;
    }

    // Stripe Online Payment
    const appOrigin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    if (stripeClient) {
      try {
        const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = cart.items.map((item) => ({
          price_data: {
            currency: 'inr',
            product_data: {
              name: `${item.title} (${item.variant})`,
            },
            unit_amount: Math.round(item.unitPrice * 100),
          },
          quantity: item.quantity,
        }));

        if (cart.shippingFee > 0) {
          lineItems.push({
            price_data: {
              currency: 'inr',
              product_data: { name: 'Insured Boutique Shipping' },
              unit_amount: Math.round(cart.shippingFee * 100),
            },
            quantity: 1,
          });
        }

        const session = await stripeClient.checkout.sessions.create({
          mode: 'payment',
          line_items: lineItems,
          success_url: `${appOrigin}/?stripe_success=1&order=${encodeURIComponent(orderNumber)}&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${appOrigin}/?stripe_cancel=1&order=${encodeURIComponent(orderNumber)}`,
          metadata: {
            orderNumber,
            orderId: String(orderId),
          },
        });

        db.prepare('UPDATE orders SET stripe_session_id = ? WHERE id = ?').run(session.id, orderId);

        res.status(201).json({
          orderNumber,
          orderId,
          paymentMethod: chosenMethod,
          stripeMode: 'live',
          stripeUrl: session.url,
          stripeSessionId: session.id,
          grandTotal: cart.grandTotal,
        });
        return;
      } catch (err) {
        console.error('Stripe session creation fallback:', err);
      }
    }

    // Sandbox Stripe Checkout fallback when STRIPE_SECRET_KEY is not configured in env
    const sandboxSessionId = `cs_test_${crypto.randomBytes(12).toString('hex')}`;
    db.prepare('UPDATE orders SET stripe_session_id = ? WHERE id = ?').run(sandboxSessionId, orderId);

    res.status(201).json({
      orderNumber,
      orderId,
      paymentMethod: chosenMethod,
      stripeMode: 'sandbox',
      stripeSessionId: sandboxSessionId,
      grandTotal: cart.grandTotal,
    });
  });

  router.post('/checkout/confirm-stripe', async (req: AuthRequest, res: Response) => {
    const { orderNumber, sessionId, paymentLabel } = req.body as {
      orderNumber?: string;
      sessionId?: string;
      paymentLabel?: string;
    };

    if (!orderNumber) {
      res.status(400).json({ error: 'Order number is required.' });
      return;
    }

    const order = db
      .prepare('SELECT id, order_number, stripe_session_id, payment_status FROM orders WHERE order_number = ?')
      .get(orderNumber) as
      | { id: number; order_number: string; stripe_session_id: string | null; payment_status: string }
      | undefined;

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (stripeClient && sessionId && !sessionId.startsWith('cs_test_')) {
      try {
        const session = await stripeClient.checkout.sessions.retrieve(sessionId);
        if (session.payment_status !== 'paid') {
          res.status(400).json({ error: 'Stripe payment has not been completed yet.' });
          return;
        }
      } catch (err) {
        console.error('Stripe verify error:', err);
        res.status(400).json({ error: 'Unable to verify Stripe payment session.' });
        return;
      }
    }

    const note = paymentLabel
      ? `Stripe payment verified (${paymentLabel}).`
      : 'Stripe online payment verified and captured.';

    db.prepare(
      `UPDATE orders SET payment_status = 'Paid', delivery_notes = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(note, order.id);

    db.prepare('INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)').run(
      order.id,
      'Order Placed',
      note
    );

    const userId = req.user?.id || null;
    const sessionHeader = getSessionId(req);
    if (userId) {
      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);
    } else if (sessionHeader) {
      db.prepare('DELETE FROM cart_items WHERE session_id = ? AND user_id IS NULL').run(sessionHeader);
    }

    res.json({ verified: true, orderNumber: order.order_number, paymentStatus: 'Paid' });
  });

  // Razorpay Payment Verification (HMAC-SHA256 for live Razorpay + sandbox support)
  router.post('/checkout/verify-razorpay', (req: AuthRequest, res: Response) => {
    const {
      orderNumber,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      paymentLabel,
    } = req.body as {
      orderNumber?: string;
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      paymentLabel?: string;
    };

    if (!orderNumber || !razorpay_payment_id) {
      res.status(400).json({ error: 'Order number and Razorpay payment ID are required.' });
      return;
    }

    const order = db
      .prepare('SELECT id, order_number, razorpay_order_id FROM orders WHERE order_number = ?')
      .get(orderNumber) as
      | { id: number; order_number: string; razorpay_order_id: string | null }
      | undefined;

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const rzpSecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    if (rzpSecret && razorpay_signature && !razorpay_payment_id.startsWith('pay_test_')) {
      const expected = crypto
        .createHmac('sha256', rzpSecret)
        .update(`${razorpay_order_id || order.razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');
      if (expected !== razorpay_signature) {
        res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
        return;
      }
    }

    const note = paymentLabel
      ? `Razorpay payment verified (${paymentLabel} · ${razorpay_payment_id}).`
      : `Razorpay payment verified (${razorpay_payment_id}).`;

    db.prepare(
      `UPDATE orders SET payment_status = 'Paid', razorpay_payment_id = ?, delivery_notes = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(razorpay_payment_id, note, order.id);

    db.prepare('INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)').run(
      order.id,
      'Order Placed',
      note
    );

    const userId = req.user?.id || null;
    const sessionHeader = getSessionId(req);
    if (userId) {
      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);
    } else if (sessionHeader) {
      db.prepare('DELETE FROM cart_items WHERE session_id = ? AND user_id IS NULL').run(sessionHeader);
    }

    res.json({ verified: true, orderNumber: order.order_number, paymentStatus: 'Paid' });
  });

  // ---------------- WHATSAPP SUPPORT QUERY ----------------
  router.post('/support/whatsapp-query', (req, res) => {
    const { customerName, customerPhone, topic, message } = req.body as {
      customerName?: string;
      customerPhone?: string;
      topic?: string;
      message?: string;
    };

    const cleanMessage = (message || '').trim();
    if (!cleanMessage) {
      res.status(400).json({ error: 'Please enter your question or message.' });
      return;
    }

    db.prepare(
      `INSERT INTO whatsapp_queries (customer_name, customer_phone, topic, message) VALUES (?, ?, ?, ?)`
    ).run(
      (customerName || '').trim(),
      (customerPhone || '').trim(),
      (topic || 'General Inquiry').trim(),
      cleanMessage
    );

    const settings = getSiteSettingsMap();
    const waDigits = (settings.whatsapp_number || '919876543210').replace(/[^\d]/g, '');
    const greeting = settings.whatsapp_greeting || 'Hello DSM! I have a question:';
    const fullText = [
      greeting,
      topic ? `Topic: ${topic}` : '',
      customerName ? `Name: ${customerName}` : '',
      customerPhone ? `Phone: ${customerPhone}` : '',
      `Query: ${cleanMessage}`,
    ]
      .filter(Boolean)
      .join('\n');

    const whatsappUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(fullText)}`;
    res.status(201).json({ saved: true, whatsappUrl });
  });

  // ---------------- CUSTOMER ORDERS & TRACKING ----------------
  router.get('/orders/my', requireAuth, (req: AuthRequest, res: Response) => {
    const orders = db
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    const enriched = orders.map((ord) => {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(Number(ord.id));
      const history = db
        .prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC')
        .all(Number(ord.id));
      return {
        ...ord,
        shipping_address: safeJsonParse(String(ord.shipping_address || '{}'), {}),
        items,
        history,
      };
    });

    res.json({ orders: enriched });
  });

  router.get('/orders/track/:orderNumber', (req, res) => {
    let raw = decodeURIComponent(req.params.orderNumber).trim().toUpperCase();
    if (!raw.startsWith('#')) raw = `#${raw}`;

    const ord = db.prepare('SELECT * FROM orders WHERE upper(order_number) = ?').get(raw) as
      | Record<string, unknown>
      | undefined;

    if (!ord) {
      res.status(404).json({ error: `No order found matching ${raw}. Please check your Order ID.` });
      return;
    }

    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(Number(ord.id));
    const history = db
      .prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC')
      .all(Number(ord.id));
    const addr = safeJsonParse<{ city?: string; state?: string; pincode?: string; name?: string }>(
      String(ord.shipping_address || '{}'),
      {}
    );

    res.json({
      order: {
        id: ord.id,
        orderNumber: ord.order_number,
        customerName: ord.customer_name,
        paymentMethod: ord.payment_method,
        paymentStatus: ord.payment_status,
        subtotal: ord.subtotal,
        shippingFee: ord.shipping_fee,
        discountAmount: ord.discount_amount,
        grandTotal: ord.grand_total,
        deliveryStatus: ord.delivery_status,
        courierName: ord.courier_name,
        trackingNumber: ord.tracking_number,
        deliveryNotes: ord.delivery_notes,
        createdAt: ord.created_at,
        updatedAt: ord.updated_at,
        destination: [addr.city, addr.state, addr.pincode].filter(Boolean).join(', '),
        items,
        history,
      },
    });
  });

  // ---------------- ADMIN PANEL ROUTES ----------------
  router.get('/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    const revRow = db
      .prepare(`SELECT COALESCE(SUM(grand_total), 0) as total FROM orders WHERE delivery_status != 'Cancelled'`)
      .get() as { total: number };
    const ordersRow = db.prepare('SELECT COUNT(*) as count FROM orders').get() as { count: number };
    const pendingRow = db
      .prepare(`SELECT COUNT(*) as count FROM orders WHERE delivery_status NOT IN ('Delivered', 'Cancelled')`)
      .get() as { count: number };
    const productsRow = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
    const usersRow = db.prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'customer'`).get() as {
      count: number;
    };

    const recentOrders = db
      .prepare('SELECT id, order_number, customer_name, grand_total, payment_status, delivery_status, created_at FROM orders ORDER BY id DESC LIMIT 6')
      .all();

    const categoryBreakdown = db
      .prepare(
        `SELECT c.name as category, COUNT(p.id) as product_count, COALESCE(SUM(p.stock), 0) as total_stock
         FROM categories c
         LEFT JOIN products p ON p.category_id = c.id
         GROUP BY c.id
         ORDER BY c.sort_order ASC`
      )
      .all();

    res.json({
      metrics: {
        totalRevenue: revRow.total,
        totalOrders: ordersRow.count,
        pendingDeliveries: pendingRow.count,
        totalProducts: productsRow.count,
        registeredUsers: usersRow.count,
      },
      recentOrders,
      categoryBreakdown,
    });
  });

  router.post('/admin/upload', requireAuth, requireAdmin, (req, res) => {
    const { filename, dataUrl } = req.body as { filename?: string; dataUrl?: string };
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'Valid image file payload is required.' });
      return;
    }

    const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are supported.' });
      return;
    }

    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    const safeBase = slugify((filename || 'boutique-item').replace(/\.[^.]+$/, '')) || 'boutique-item';
    const outName = `${Date.now()}-${safeBase}.${ext}`;
    const outPath = path.join(getUploadsDir(), outName);

    fs.writeFileSync(outPath, buffer);
    res.status(201).json({ url: `/uploads/${outName}` });
  });

  // Admin Products CRUD
  router.get('/admin/products', requireAuth, requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT p.*, c.name as category_name, c.slug as category_slug,
                s.name as subcategory_name, s.slug as subcategory_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         LEFT JOIN subcategories s ON s.id = p.subcategory_id
         ORDER BY p.id DESC`
      )
      .all() as unknown as RawProductRow[];
    res.json({ products: rows.map(formatProduct) });
  });

  router.post('/admin/products', requireAuth, requireAdmin, (req, res) => {
    const {
      title,
      description,
      fabricDetails,
      sku,
      price,
      discountPrice,
      stock,
      categoryId,
      subcategoryId,
      images,
      variants,
      featuredCollections,
      isVisible,
    } = req.body as {
      title?: string;
      description?: string;
      fabricDetails?: string;
      sku?: string;
      price?: number;
      discountPrice?: number | null;
      stock?: number;
      categoryId?: number;
      subcategoryId?: number | null;
      images?: string[];
      variants?: string[];
      featuredCollections?: string[];
      isVisible?: boolean;
    };

    if (!title || !price || !categoryId) {
      res.status(400).json({ error: 'Title, price, and category are required.' });
      return;
    }

    const baseSlug = slugify(title);
    const existingSlug = db.prepare('SELECT id FROM products WHERE slug = ?').get(baseSlug);
    const finalSlug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const result = db
      .prepare(
        `INSERT INTO products (
          title, slug, description, fabric_details, sku, price, discount_price, stock,
          category_id, subcategory_id, images, variants, featured_collections, is_visible
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        title.trim(),
        finalSlug,
        (description || '').trim(),
        (fabricDetails || '').trim(),
        (sku || `AH-${Date.now().toString().slice(-5)}`).trim(),
        Number(price),
        discountPrice !== null && discountPrice !== undefined && Number(discountPrice) > 0
          ? Number(discountPrice)
          : null,
        Number(stock ?? 0),
        Number(categoryId),
        subcategoryId ? Number(subcategoryId) : null,
        JSON.stringify(images && images.length > 0 ? images : ['/assets/images/product_kanchi_silk_1794652716038.jpg']),
        JSON.stringify(variants && variants.length > 0 ? variants : ['Free Size']),
        JSON.stringify(featuredCollections || []),
        isVisible === false ? 0 : 1
      );

    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  router.put('/admin/products/:id', requireAuth, requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const {
      title,
      description,
      fabricDetails,
      sku,
      price,
      discountPrice,
      stock,
      categoryId,
      subcategoryId,
      images,
      variants,
      featuredCollections,
      isVisible,
    } = req.body as {
      title?: string;
      description?: string;
      fabricDetails?: string;
      sku?: string;
      price?: number;
      discountPrice?: number | null;
      stock?: number;
      categoryId?: number;
      subcategoryId?: number | null;
      images?: string[];
      variants?: string[];
      featuredCollections?: string[];
      isVisible?: boolean;
    };

    db.prepare(
      `UPDATE products SET
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        fabric_details = COALESCE(?, fabric_details),
        sku = COALESCE(?, sku),
        price = COALESCE(?, price),
        discount_price = ?,
        stock = COALESCE(?, stock),
        category_id = COALESCE(?, category_id),
        subcategory_id = ?,
        images = COALESCE(?, images),
        variants = COALESCE(?, variants),
        featured_collections = COALESCE(?, featured_collections),
        is_visible = COALESCE(?, is_visible)
      WHERE id = ?`
    ).run(
      title ? title.trim() : null,
      description !== undefined ? description.trim() : null,
      fabricDetails !== undefined ? fabricDetails.trim() : null,
      sku !== undefined ? sku.trim() : null,
      price !== undefined ? Number(price) : null,
      discountPrice !== null && discountPrice !== undefined && Number(discountPrice) > 0
        ? Number(discountPrice)
        : null,
      stock !== undefined ? Number(stock) : null,
      categoryId !== undefined ? Number(categoryId) : null,
      subcategoryId ? Number(subcategoryId) : null,
      images ? JSON.stringify(images) : null,
      variants ? JSON.stringify(variants) : null,
      featuredCollections ? JSON.stringify(featuredCollections) : null,
      isVisible !== undefined ? (isVisible ? 1 : 0) : null,
      id
    );

    res.json({ updated: true });
  });

  router.delete('/admin/products/:id', requireAuth, requireAdmin, (req, res) => {
    db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
    res.json({ deleted: true });
  });

  // Admin Categories, Subcategories & Banners
  router.get('/admin/categories', requireAuth, requireAdmin, (_req, res) => {
    const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all() as Array<{
      id: number;
      name: string;
      slug: string;
      description: string;
      icon: string;
      sort_order: number;
    }>;
    const subcategories = db.prepare('SELECT * FROM subcategories ORDER BY sort_order ASC, id ASC').all() as Array<{
      id: number;
      category_id: number;
      name: string;
      slug: string;
      sort_order: number;
    }>;
    res.json({
      categories: categories.map((c) => ({
        ...c,
        subcategories: subcategories.filter((s) => s.category_id === c.id),
      })),
    });
  });

  router.post('/admin/categories', requireAuth, requireAdmin, (req, res) => {
    const { name, description, icon, sortOrder } = req.body as {
      name?: string;
      description?: string;
      icon?: string;
      sortOrder?: number;
    };
    if (!name?.trim()) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    try {
      const result = db
        .prepare('INSERT INTO categories (name, slug, description, icon, sort_order) VALUES (?, ?, ?, ?, ?)')
        .run(
          name.trim(),
          slugify(name.trim()),
          (description || '').trim(),
          (icon || 'sparkles').trim(),
          Number(sortOrder ?? 10)
        );
      res.status(201).json({ id: Number(result.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Category already exists.' });
    }
  });

  router.put('/admin/categories/:id', requireAuth, requireAdmin, (req, res) => {
    const { name, description, icon, sortOrder } = req.body as {
      name?: string;
      description?: string;
      icon?: string;
      sortOrder?: number;
    };
    if (!name?.trim()) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    db.prepare(
      'UPDATE categories SET name = ?, slug = ?, description = ?, icon = COALESCE(?, icon), sort_order = COALESCE(?, sort_order) WHERE id = ?'
    ).run(
      name.trim(),
      slugify(name.trim()),
      (description || '').trim(),
      icon ? icon.trim() : null,
      sortOrder !== undefined ? Number(sortOrder) : null,
      Number(req.params.id)
    );
    res.json({ updated: true });
  });

  router.delete('/admin/categories/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      db.prepare('DELETE FROM categories WHERE id = ?').run(Number(req.params.id));
      res.json({ deleted: true });
    } catch {
      res.status(400).json({ error: 'Cannot delete a category that still has assigned products.' });
    }
  });

  router.post('/admin/subcategories', requireAuth, requireAdmin, (req, res) => {
    const { categoryId, name } = req.body as { categoryId?: number; name?: string };
    if (!categoryId || !name?.trim()) {
      res.status(400).json({ error: 'Category and subcategory name are required.' });
      return;
    }
    try {
      const result = db
        .prepare('INSERT INTO subcategories (category_id, name, slug, sort_order) VALUES (?, ?, ?, 99)')
        .run(Number(categoryId), name.trim(), slugify(name.trim()));
      res.status(201).json({ id: Number(result.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Subcategory already exists under this category.' });
    }
  });

  router.put('/admin/subcategories/:id', requireAuth, requireAdmin, (req, res) => {
    const { name } = req.body as { name?: string };
    if (!name?.trim()) {
      res.status(400).json({ error: 'Subcategory name is required.' });
      return;
    }
    db.prepare('UPDATE subcategories SET name = ?, slug = ? WHERE id = ?').run(
      name.trim(),
      slugify(name.trim()),
      Number(req.params.id)
    );
    res.json({ updated: true });
  });

  router.delete('/admin/subcategories/:id', requireAuth, requireAdmin, (req, res) => {
    db.prepare('DELETE FROM subcategories WHERE id = ?').run(Number(req.params.id));
    res.json({ deleted: true });
  });

  router.get('/admin/banners', requireAuth, requireAdmin, (_req, res) => {
    const banners = db.prepare('SELECT * FROM banners ORDER BY sort_order ASC, id DESC').all();
    res.json({ banners });
  });

  router.post('/admin/banners', requireAuth, requireAdmin, (req, res) => {
    const { title, subtitle, ctaLabel, ctaLink, imageUrl, isActive, sortOrder } = req.body as {
      title?: string;
      subtitle?: string;
      ctaLabel?: string;
      ctaLink?: string;
      imageUrl?: string;
      isActive?: boolean;
      sortOrder?: number;
    };
    if (!title?.trim() || !imageUrl?.trim()) {
      res.status(400).json({ error: 'Banner title and image URL are required.' });
      return;
    }
    const result = db
      .prepare(
        `INSERT INTO banners (title, subtitle, cta_label, cta_link, image_url, is_active, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        title.trim(),
        (subtitle || '').trim(),
        (ctaLabel || 'Explore Collection').trim(),
        (ctaLink || 'Silk Collection').trim(),
        imageUrl.trim(),
        isActive === false ? 0 : 1,
        Number(sortOrder ?? 1)
      );
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  router.put('/admin/banners/:id', requireAuth, requireAdmin, (req, res) => {
    const { title, subtitle, ctaLabel, ctaLink, imageUrl, isActive, sortOrder } = req.body as {
      title?: string;
      subtitle?: string;
      ctaLabel?: string;
      ctaLink?: string;
      imageUrl?: string;
      isActive?: boolean;
      sortOrder?: number;
    };
    db.prepare(
      `UPDATE banners SET
        title = COALESCE(?, title),
        subtitle = COALESCE(?, subtitle),
        cta_label = COALESCE(?, cta_label),
        cta_link = COALESCE(?, cta_link),
        image_url = COALESCE(?, image_url),
        is_active = COALESCE(?, is_active),
        sort_order = COALESCE(?, sort_order)
       WHERE id = ?`
    ).run(
      title || null,
      subtitle !== undefined ? subtitle : null,
      ctaLabel || null,
      ctaLink || null,
      imageUrl || null,
      isActive !== undefined ? (isActive ? 1 : 0) : null,
      sortOrder !== undefined ? Number(sortOrder) : null,
      Number(req.params.id)
    );
    res.json({ updated: true });
  });

  router.delete('/admin/banners/:id', requireAuth, requireAdmin, (req, res) => {
    db.prepare('DELETE FROM banners WHERE id = ?').run(Number(req.params.id));
    res.json({ deleted: true });
  });

  // Admin Orders & Delivery Tracking Management
  router.get('/admin/orders', requireAuth, requireAdmin, (_req, res) => {
    const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as Array<Record<string, unknown>>;
    const enriched = orders.map((ord) => {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(Number(ord.id));
      const history = db
        .prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC')
        .all(Number(ord.id));
      return {
        ...ord,
        shipping_address: safeJsonParse(String(ord.shipping_address || '{}'), {}),
        items,
        history,
      };
    });
    res.json({ orders: enriched });
  });

  router.patch('/admin/orders/:id/status', requireAuth, requireAdmin, (req, res) => {
    const orderId = Number(req.params.id);
    const { deliveryStatus, courierName, trackingNumber, deliveryNotes, paymentStatus } = req.body as {
      deliveryStatus?: string;
      courierName?: string;
      trackingNumber?: string;
      deliveryNotes?: string;
      paymentStatus?: string;
    };

    const existing = db.prepare('SELECT id, delivery_status FROM orders WHERE id = ?').get(orderId) as
      | { id: number; delivery_status: string }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const nextStatus = deliveryStatus || existing.delivery_status;
    db.prepare(
      `UPDATE orders SET
        delivery_status = ?,
        courier_name = COALESCE(?, courier_name),
        tracking_number = COALESCE(?, tracking_number),
        delivery_notes = COALESCE(?, delivery_notes),
        payment_status = COALESCE(?, payment_status),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      nextStatus,
      courierName !== undefined ? courierName : null,
      trackingNumber !== undefined ? trackingNumber : null,
      deliveryNotes !== undefined ? deliveryNotes : null,
      paymentStatus !== undefined ? paymentStatus : null,
      orderId
    );

    const noteText =
      deliveryNotes?.trim() ||
      (trackingNumber ? `Updated to ${nextStatus} (${courierName || 'Courier'}: ${trackingNumber})` : `Status updated to ${nextStatus}.`);

    db.prepare('INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)').run(
      orderId,
      nextStatus,
      noteText
    );

    res.json({ updated: true, deliveryStatus: nextStatus });
  });

  // Admin Customers
  router.get('/admin/customers', requireAuth, requireAdmin, (_req, res) => {
    const users = db
      .prepare(
        `SELECT id, name, email, phone, created_at FROM users WHERE role = 'customer' ORDER BY id DESC`
      )
      .all() as Array<{ id: number; name: string; email: string | null; phone: string | null; created_at: string }>;

    const customers = users.map((u) => {
      const orders = db
        .prepare(
          `SELECT id, order_number, grand_total, delivery_status, payment_status, created_at
           FROM orders WHERE user_id = ? ORDER BY id DESC`
        )
        .all(u.id) as Array<{
        id: number;
        order_number: string;
        grand_total: number;
        delivery_status: string;
        payment_status: string;
        created_at: string;
      }>;
      const totalSpent = orders
        .filter((o) => o.delivery_status !== 'Cancelled')
        .reduce((sum, o) => sum + Number(o.grand_total), 0);
      return {
        ...u,
        orderCount: orders.length,
        totalSpent,
        orders,
      };
    });

    res.json({ customers });
  });

  // Admin Site Settings & WhatsApp Queries
  router.get('/admin/settings', requireAuth, requireAdmin, (_req, res) => {
    res.json({ settings: getSiteSettingsMap() });
  });

  router.put('/admin/settings', requireAuth, requireAdmin, (req, res) => {
    const { settings } = req.body as { settings?: Record<string, string> };
    if (!settings || typeof settings !== 'object') {
      res.status(400).json({ error: 'Invalid settings payload.' });
      return;
    }
    const upsert = db.prepare(
      `INSERT INTO site_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    );
    for (const [k, v] of Object.entries(settings)) {
      if (typeof v === 'string') {
        upsert.run(k, v);
      }
    }
    res.json({ updated: true, settings: getSiteSettingsMap() });
  });

  router.get('/admin/queries', requireAuth, requireAdmin, (_req, res) => {
    const queries = db.prepare('SELECT * FROM whatsapp_queries ORDER BY id DESC LIMIT 100').all();
    res.json({ queries });
  });

  return router;
}
