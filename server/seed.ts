import bcrypt from 'bcryptjs';
import { db } from './db.ts';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const IMG = {
  hero: '/assets/images/hero_silk_atelier_1794652714873.jpg',
  kanchi: '/assets/images/product_kanchi_silk_1794652716038.jpg',
  banarasi: '/assets/images/product_banarasi_silk_1794652716016.jpg',
  cotton: '/assets/images/product_cotton_saree_1794652716909.jpg',
  kurti: '/assets/images/product_kurti_coord_1794652717194.jpg',
  jewellery: '/assets/images/product_temple_jewellery_1794652717221.jpg',
  bag: '/assets/images/product_handcrafted_bag_1794652717300.jpg',
};

export function seedDatabase(): void {
  const userCountRow = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCountRow.count === 0) {
    const adminHash = bcrypt.hashSync('Admin@1234', 10);
    const customerHash = bcrypt.hashSync('Customer@123', 10);

    db.prepare(
      `INSERT INTO users (name, email, phone, username, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)`
    ).run('Anaya Atelier Admin', 'admin@anayahandloom.com', null, 'admin', adminHash, 'admin');

    const custResult = db
      .prepare(
        `INSERT INTO users (name, email, phone, username, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run('Priya Sundaram', 'priya@example.com', '9876543210', null, customerHash, 'customer');

    const customerId = Number(custResult.lastInsertRowid);
    db.prepare(
      `INSERT INTO addresses (user_id, full_name, phone, street, city, state, pincode, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      customerId,
      'Priya Sundaram',
      '9876543210',
      '42 Cathedral Garden Road, Nungambakkam',
      'Chennai',
      'Tamil Nadu',
      '600034',
      1
    );
  }

  const categoryCountRow = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };
  if (categoryCountRow.count === 0) {
    const catalogStructure = [
      {
        name: 'Silk Collection',
        icon: 'silk',
        description: 'Pure mulberry handloom weaves crafted by master weavers across Kanchipuram and Varanasi.',
        subcategories: ['Kanchi Silk', 'Banarasi Silk', 'Soft Silk'],
      },
      {
        name: 'Cotton Collection',
        icon: 'cotton',
        description: 'Breathable handspun cottons woven in heritage clusters for effortless everyday elegance.',
        subcategories: [
          'Mul Cotton',
          'Linen Cotton',
          '120 Mul Cotton',
          'Kadhi Cotton',
          'Khadi Cotton / Chettinad Cotton',
        ],
      },
      {
        name: 'Outfits & Sets',
        icon: 'outfits',
        description: 'Contemporary silhouettes tailored from natural handblock-printed and handwoven textiles.',
        subcategories: ['Kurti', 'Co-ord Set', '3-Piece Set'],
      },
      {
        name: 'Jewellery',
        icon: 'jewellery',
        description: 'Heirloom temple metalwork, nakshi carvings, and artisan hair ornaments.',
        subcategories: ['Necklace', 'Haram', 'Bangles', 'Hair Accessories'],
      },
      {
        name: 'Bags',
        icon: 'bags',
        description: 'Structured handloom jacquard and vegetable-tanned leather carryalls.',
        subcategories: ['Handbag', 'Tote Bag'],
      },
    ];

    const subMap = new Map<string, { categoryId: number; subcategoryId: number }>();

    catalogStructure.forEach((cat, catIndex) => {
      const catRes = db
        .prepare(`INSERT INTO categories (name, slug, description, icon, sort_order) VALUES (?, ?, ?, ?, ?)`)
        .run(cat.name, slugify(cat.name), cat.description, cat.icon, catIndex + 1);
      const categoryId = Number(catRes.lastInsertRowid);

      cat.subcategories.forEach((subName, subIndex) => {
        const subRes = db
          .prepare(`INSERT INTO subcategories (category_id, name, slug, sort_order) VALUES (?, ?, ?, ?)`)
          .run(categoryId, subName, slugify(subName), subIndex + 1);
        subMap.set(`${cat.name}::${subName}`, {
          categoryId,
          subcategoryId: Number(subRes.lastInsertRowid),
        });
      });
    });

    const products = [
      {
        title: 'Kanchipuram Korvai Crimson Bridal Silk Saree',
        sku: 'AH-KS-101',
        category: 'Silk Collection',
        subcategory: 'Kanchi Silk',
        price: 18500,
        discount_price: 15990,
        stock: 8,
        fabric_details: 'Pure 3-ply Mulberry Silk with tested antique gold korvai zari border · 6.2m incl. blouse',
        description:
          'Woven over 18 days on traditional pit looms in Kanchipuram, this crimson korvai silk features peacock chakram motifs along an antique gold zari pallu.',
        images: [IMG.kanchi, IMG.hero],
        variants: ['Free Size (w/ Unstitched Blouse)', 'Free Size + Fall & Pico'],
        featured_collections: ['Top Selling Collection', 'Online Trending Collection'],
      },
      {
        title: 'Varanasi Emerald Katan Brocade Silk Saree',
        sku: 'AH-BS-102',
        category: 'Silk Collection',
        subcategory: 'Banarasi Silk',
        price: 16200,
        discount_price: 13800,
        stock: 11,
        fabric_details: '100% Katan Silk with Kadwa floral jaal brocade · 6.3m incl. brocade blouse',
        description:
          'Deep emerald green katan silk draped with timeless Banarasi kadwa floral vines in matte gold zari, finished with hand-knotted tassels.',
        images: [IMG.banarasi, IMG.kanchi],
        variants: ['Free Size (w/ Unstitched Blouse)', 'Free Size + Fall & Pico'],
        featured_collections: ['New Arrivals', 'Top Selling Collection'],
      },
      {
        title: 'Arni Champagne Tissue Soft Silk Saree',
        sku: 'AH-SS-103',
        category: 'Silk Collection',
        subcategory: 'Soft Silk',
        price: 11400,
        discount_price: 9490,
        stock: 14,
        fabric_details: 'Featherlight Pure Soft Silk with minimal pastel zari selvedge · 6.2m',
        description:
          'Effortlessly fluid soft silk designed for intimate celebrations, showcasing subtle tonal checks and delicate zari borders.',
        images: [IMG.hero, IMG.kanchi],
        variants: ['Free Size (w/ Unstitched Blouse)'],
        featured_collections: ['Offer Collection', 'New Arrivals'],
      },
      {
        title: 'Jaipur Ivory & Indigo Handloom Mul Cotton Saree',
        sku: 'AH-MC-201',
        category: 'Cotton Collection',
        subcategory: 'Mul Cotton',
        price: 3850,
        discount_price: 3190,
        stock: 22,
        fabric_details: '100% Organic 80s count Mul Cotton · Breathable natural indigo weave',
        description:
          'Air-light unbleached ivory mul cotton accented with crisp indigo temple borders, soft from the very first drape.',
        images: [IMG.cotton, IMG.kurti],
        variants: ['Free Size (w/ Unstitched Blouse)'],
        featured_collections: ['Top Selling Collection', 'Online Trending Collection'],
      },
      {
        title: 'Bhagalpur Sand & Charcoal Linen Cotton Saree',
        sku: 'AH-LC-202',
        category: 'Cotton Collection',
        subcategory: 'Linen Cotton',
        price: 4900,
        discount_price: 3990,
        stock: 16,
        fabric_details: '60% European Flax Linen · 40% Handspun Cotton with silver tissue pallu',
        description:
          'Crisp architectural drape combining textured natural flax linen with soft combed cotton and subtle metallic stripes.',
        images: [IMG.cotton, IMG.hero],
        variants: ['Free Size (w/ Unstitched Blouse)'],
        featured_collections: ['New Arrivals', 'Online Trending Collection'],
      },
      {
        title: 'Featherweight 120 Mul Cotton Jamdani Saree',
        sku: 'AH-120M-203',
        category: 'Cotton Collection',
        subcategory: '120 Mul Cotton',
        price: 5600,
        discount_price: 4480,
        stock: 9,
        fabric_details: 'Ultra-fine 120-count Mulmul Cotton · Hand-inlaid Jamdani butis',
        description:
          'Spun to gossamer 120-count fineness for tropical summers, woven with delicate geometric Jamdani motifs.',
        images: [IMG.cotton, IMG.kurti],
        variants: ['Free Size (w/ Unstitched Blouse)'],
        featured_collections: ['Offer Collection', 'Clearance Sale'],
      },
      {
        title: 'Ponduru Handspun Kadhi Cotton Saree',
        sku: 'AH-KC-204',
        category: 'Cotton Collection',
        subcategory: 'Kadhi Cotton',
        price: 4400,
        discount_price: null,
        stock: 15,
        fabric_details: '100% Handspun Charkha Kadhi Cotton · Natural earthy slub texture',
        description:
          'Authentic charkha-spun kadhi cotton celebrating tactile irregularities, breathable warmth, and minimal contrast selvedges.',
        images: [IMG.cotton, IMG.hero],
        variants: ['Free Size (w/ Unstitched Blouse)'],
        featured_collections: ['New Arrivals'],
      },
      {
        title: 'Karaikudi Heritage Chettinad Khadi Cotton Saree',
        sku: 'AH-CH-205',
        category: 'Cotton Collection',
        subcategory: 'Khadi Cotton / Chettinad Cotton',
        price: 4100,
        discount_price: 3290,
        stock: 19,
        fabric_details: 'Traditional Karaikudi Chettinad Khadi weave · 5.5m (No Blouse)',
        description:
          'Classic temple checks and bold Chettinad borders woven in crisp, long-lasting handspun khadi cotton.',
        images: [IMG.cotton, IMG.kanchi],
        variants: ['5.5m Classic Drape', '6.2m With Blouse Piece'],
        featured_collections: ['Offer Collection', 'Top Selling Collection'],
      },
      {
        title: 'Bagru Sage Botanical Handblock Straight Kurti',
        sku: 'AH-OK-301',
        category: 'Outfits & Sets',
        subcategory: 'Kurti',
        price: 2950,
        discount_price: 2390,
        stock: 28,
        fabric_details: '100% Cambric Cotton · Natural mineral dye woodblock print',
        description:
          'Tailored straight-cut kurti handblock printed in sage and ecru botanicals, detailed with mother-of-pearl placket buttons.',
        images: [IMG.kurti, IMG.cotton],
        variants: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        featured_collections: ['Top Selling Collection', 'Online Trending Collection'],
      },
      {
        title: 'Sanganeri Indigo Linen-Cotton Co-ord Set',
        sku: 'AH-OC-302',
        category: 'Outfits & Sets',
        subcategory: 'Co-ord Set',
        price: 4600,
        discount_price: 3890,
        stock: 17,
        fabric_details: 'Linen-Cotton blend · Relaxed collar tunic & wide-leg pleated trousers',
        description:
          'Contemporary two-piece co-ord silhouette marrying crisp tailored lapels with artisanal handloom textures and deep side pockets.',
        images: [IMG.kurti, IMG.hero],
        variants: ['S', 'M', 'L', 'XL'],
        featured_collections: ['New Arrivals', 'Online Trending Collection'],
      },
      {
        title: 'Chanderi Silk-Cotton Festive 3-Piece Set',
        sku: 'AH-O3-303',
        category: 'Outfits & Sets',
        subcategory: '3-Piece Set',
        price: 7800,
        discount_price: 5990,
        stock: 10,
        fabric_details: 'Chanderi Silk-Cotton Kurta & Dupatta · Pure Mulmul Cotton Lining & Pant',
        description:
          'Complete festive ensemble pairing a luminous Chanderi kurta and woven zari dupatta with tailored tapered trousers.',
        images: [IMG.kurti, IMG.banarasi],
        variants: ['S', 'M', 'L', 'XL'],
        featured_collections: ['Offer Collection', 'Clearance Sale'],
      },
      {
        title: 'Nagercoil Kemp & Pearl Temple Choker Necklace',
        sku: 'AH-JN-401',
        category: 'Jewellery',
        subcategory: 'Necklace',
        price: 5400,
        discount_price: 4590,
        stock: 12,
        fabric_details: '22k Antique Gold Micron Plated Silver-Alloy · Natural Kemp & Basra-style Pearls',
        description:
          'Handcrafted South Indian temple choker adorned with Lakshmi carvings, ruby-hued kemp stones, and cascading pearl drops.',
        images: [IMG.jewellery],
        variants: ['Adjustable Silk Dori'],
        featured_collections: ['Top Selling Collection', 'Online Trending Collection'],
      },
      {
        title: 'Heritage Kasu & Gajalakshmi Long Temple Haram',
        sku: 'AH-JH-402',
        category: 'Jewellery',
        subcategory: 'Haram',
        price: 8900,
        discount_price: 7490,
        stock: 7,
        fabric_details: 'Artisan Brass & Copper core with 22k Matte Antique Gold Polish',
        description:
          'Heirloom-inspired long bridal haram sculpted with temple elephant and deity medallions, balanced for all-day ceremonial wear.',
        images: [IMG.jewellery],
        variants: ['24-inch Length (Adjustable)'],
        featured_collections: ['New Arrivals', 'Top Selling Collection'],
      },
      {
        title: 'Sculpted Nakshi Peacock Kada Bangles (Pair)',
        sku: 'AH-JB-403',
        category: 'Jewellery',
        subcategory: 'Bangles',
        price: 3600,
        discount_price: 2690,
        stock: 20,
        fabric_details: 'Deep-carved Nakshi craftsmanship · Screw-clasp comfort fit',
        description:
          'Pair of richly embossed temple kada bangles featuring intricate floral and peacock reliefs in heirloom antique finish.',
        images: [IMG.jewellery],
        variants: ['2.4', '2.6', '2.8'],
        featured_collections: ['Offer Collection', 'Clearance Sale'],
      },
      {
        title: 'Jadau Floral Temple Hair Veni & Jada Pin',
        sku: 'AH-JA-404',
        category: 'Jewellery',
        subcategory: 'Hair Accessories',
        price: 2200,
        discount_price: 1650,
        stock: 24,
        fabric_details: 'Lightweight Antique Gold-Plated Filigree · Secure U-pin clasp',
        description:
          'Delicate temple-inspired floral hair ornament studded with emerald and ruby cabochons for braids and chignons.',
        images: [IMG.jewellery],
        variants: ['Standard Clip'],
        featured_collections: ['Clearance Sale', 'Online Trending Collection'],
      },
      {
        title: 'Ikat Jacquard & Cognac Leather Structured Handbag',
        sku: 'AH-BH-501',
        category: 'Bags',
        subcategory: 'Handbag',
        price: 6400,
        discount_price: 5290,
        stock: 13,
        fabric_details: 'Handwoven Pochampally Jacquard · Full-grain Vegetable-Tanned Leather & Brass Hardware',
        description:
          'Architectural top-handle handbag crafted with artisan jacquard textile panels, solid brass clasp, and detachable crossbody strap.',
        images: [IMG.bag],
        variants: ['Indigo & Cognac', 'Terracotta & Chestnut'],
        featured_collections: ['New Arrivals', 'Online Trending Collection'],
      },
      {
        title: 'Kalamkari Loom & Saddle Leather Atelier Tote Bag',
        sku: 'AH-BT-502',
        category: 'Bags',
        subcategory: 'Tote Bag',
        price: 5800,
        discount_price: 4490,
        stock: 15,
        fabric_details: 'Heavyweight Handloom Canvas & Vegetable-Tanned Leather · Fits 15" Laptop',
        description:
          'Spacious daily tote blending heritage woven geometry with reinforced leather base studs and zippered interior organizer pockets.',
        images: [IMG.bag],
        variants: ['Standard Atelier Size'],
        featured_collections: ['Offer Collection', 'Top Selling Collection'],
      },
      {
        title: 'Kanchipuram Mustard & Temple Maroon Bridal Silk Saree',
        sku: 'AH-KS-104',
        category: 'Silk Collection',
        subcategory: 'Kanchi Silk',
        price: 19800,
        discount_price: 14900,
        stock: 5,
        fabric_details: 'Pure Handloom Kanchipuram Mulberry Silk · Archival Clearance Piece',
        description:
          'Last-of-loom archival Kanchipuram weave in sunlit mustard gold with rich temple maroon border.',
        images: [IMG.kanchi, IMG.banarasi],
        variants: ['Free Size (w/ Unstitched Blouse)'],
        featured_collections: ['Clearance Sale', 'Offer Collection'],
      },
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products (
        title, slug, description, fabric_details, sku, price, discount_price, stock,
        category_id, subcategory_id, images, variants, featured_collections, is_visible
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    for (const p of products) {
      const mapping = subMap.get(`${p.category}::${p.subcategory}`);
      if (!mapping) continue;
      insertProduct.run(
        p.title,
        slugify(p.title),
        p.description,
        p.fabric_details,
        p.sku,
        p.price,
        p.discount_price,
        p.stock,
        mapping.categoryId,
        mapping.subcategoryId,
        JSON.stringify(p.images),
        JSON.stringify(p.variants),
        JSON.stringify(p.featured_collections)
      );
    }
  }

  // Backfill suitable icons on existing categories if defaulted
  const defaultIconByCat: Record<string, string> = {
    'Silk Collection': 'silk',
    'Cotton Collection': 'cotton',
    'Outfits & Sets': 'outfits',
    Jewellery: 'jewellery',
    Bags: 'bags',
  };
  for (const [catName, iconKey] of Object.entries(defaultIconByCat)) {
    db.prepare(`UPDATE categories SET icon = ? WHERE name = ? AND icon = 'sparkles'`).run(iconKey, catName);
  }

  const bannerCountRow = db.prepare('SELECT COUNT(*) as count FROM banners').get() as { count: number };
  if (bannerCountRow.count <= 1) {
    if (bannerCountRow.count === 0) {
      db.prepare(
        `INSERT INTO banners (title, subtitle, cta_label, cta_link, image_url, is_active, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        'Heirloom Silks & Breathable Looms',
        'Handwoven Kanchipuram zari silks, airy 120-count cottons, and contemporary silhouettes crafted for modern wardrobes.',
        'Explore Silk Collection',
        'Silk Collection',
        IMG.hero,
        1,
        1
      );
    }
    db.prepare(
      `INSERT INTO banners (title, subtitle, cta_label, cta_link, image_url, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'Festive Bridal Trousseau Offers — Up to 20% Off',
      'Limited-run Banarasi brocades, temple gold harams, and artisan 3-piece sets with insured express shipping.',
      'Shop Offer Collection',
      'Offer Collection',
      IMG.banarasi,
      1,
      2
    );
    db.prepare(
      `INSERT INTO banners (title, subtitle, cta_label, cta_link, image_url, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'Handcrafted Temple Jewellery & Jacquard Bags',
      'Heirloom Nakshi metalwork paired with structured vegetable-tanned leather totes.',
      'Explore Jewellery',
      'Jewellery',
      IMG.jewellery,
      1,
      3
    );
  }

  const defaultSettings: Array<[string, string]> = [
    ['store_name', 'DSM'],
    ['announcement_text', 'Complimentary insured shipping above ₹4,999 · Use code ANAYA10 for 10% off'],
    ['whatsapp_number', '919876543210'],
    ['whatsapp_greeting', 'Hello DSM! I have a boutique inquiry regarding:'],
    ['hero_autoplay_ms', '5000'],
    ['offer_slider_enabled', 'true'],
    ['offer_slider_title', 'Exclusive Boutique Offers'],
    ['razorpay_enabled', 'true'],
    ['razorpay_key_id', ''],
    ['stripe_enabled', 'true'],
    ['cod_enabled', 'true'],
  ];
  const insertSetting = db.prepare(`INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)`);
  for (const [k, v] of defaultSettings) {
    insertSetting.run(k, v);
  }

  const orderCountRow = db.prepare('SELECT COUNT(*) as count FROM orders').get() as { count: number };
  if (orderCountRow.count === 0) {
    const cust = db.prepare(`SELECT id FROM users WHERE email = 'priya@example.com'`).get() as
      | { id: number }
      | undefined;
    const customerId = cust?.id || null;

    const firstProd = db.prepare(`SELECT id, title, price, discount_price, images FROM products LIMIT 1`).get() as
      | { id: number; title: string; price: number; discount_price: number | null; images: string }
      | undefined;

    if (firstProd) {
      const pImages = JSON.parse(firstProd.images) as string[];
      const unitPrice = firstProd.discount_price || firstProd.price;

      const ord1 = db
        .prepare(
          `INSERT INTO orders (
            order_number, user_id, customer_name, customer_email, customer_phone,
            shipping_address, payment_method, payment_status, subtotal, shipping_fee,
            discount_amount, promo_code, grand_total, delivery_status, courier_name,
            tracking_number, delivery_notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '-5 days'), datetime('now', '-1 days'))`
        )
        .run(
          '#ORD-1023',
          customerId,
          'Priya Sundaram',
          'priya@example.com',
          '9876543210',
          JSON.stringify({
            name: 'Priya Sundaram',
            phone: '9876543210',
            street: '42 Cathedral Garden Road, Nungambakkam',
            city: 'Chennai',
            state: 'Tamil Nadu',
            pincode: '600034',
          }),
          'Stripe Online',
          'Paid',
          unitPrice,
          0,
          0,
          '',
          unitPrice,
          'Delivered',
          'BlueDart Priority',
          'BD88492014IN',
          'Delivered at front reception.',
        );

      const ord1Id = Number(ord1.lastInsertRowid);
      db.prepare(
        `INSERT INTO order_items (order_id, product_id, product_title, product_image, variant, quantity, unit_price, total_price)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(ord1Id, firstProd.id, firstProd.title, pImages[0] || '', 'Free Size (w/ Unstitched Blouse)', 1, unitPrice, unitPrice);

      const steps1 = [
        ['Order Placed', 'Order confirmed via Stripe payment.'],
        ['Packed / Processing', 'Quality checked and folded in muslin garment bag.'],
        ['Shipped', 'Handed over to BlueDart Priority (AWB: BD88492014IN).'],
        ['Out for Delivery', 'Arrived at Chennai Nungambakkam hub.'],
        ['Delivered', 'Delivered at front reception.'],
      ];
      for (const [st, note] of steps1) {
        db.prepare(`INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)`).run(
          ord1Id,
          st,
          note
        );
      }

      const ord2 = db
        .prepare(
          `INSERT INTO orders (
            order_number, user_id, customer_name, customer_email, customer_phone,
            shipping_address, payment_method, payment_status, subtotal, shipping_fee,
            discount_amount, promo_code, grand_total, delivery_status, courier_name,
            tracking_number, delivery_notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '-1 days'), datetime('now'))`
        )
        .run(
          '#ORD-1024',
          customerId,
          'Priya Sundaram',
          'priya@example.com',
          '9876543210',
          JSON.stringify({
            name: 'Priya Sundaram',
            phone: '9876543210',
            street: '42 Cathedral Garden Road, Nungambakkam',
            city: 'Chennai',
            state: 'Tamil Nadu',
            pincode: '600034',
          }),
          'Cash on Delivery',
          'Pending (COD)',
          4590,
          199,
          0,
          '',
          4789,
          'Shipped',
          'Delhivery Air',
          'DLV55291830',
          'Dispatched from Chennai Atelier; fragile temple jewellery packaging.',
        );

      const ord2Id = Number(ord2.lastInsertRowid);
      const jewelProd = db.prepare(`SELECT id, title, price, discount_price, images FROM products WHERE sku = 'AH-JN-401'`).get() as
        | { id: number; title: string; price: number; discount_price: number | null; images: string }
        | undefined;
      if (jewelProd) {
        const jImages = JSON.parse(jewelProd.images) as string[];
        db.prepare(
          `INSERT INTO order_items (order_id, product_id, product_title, product_image, variant, quantity, unit_price, total_price)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(ord2Id, jewelProd.id, jewelProd.title, jImages[0] || '', 'Adjustable Silk Dori', 1, 4590, 4590);
      }
      const steps2 = [
        ['Order Placed', 'Cash on Delivery order received.'],
        ['Packed / Processing', 'Packed in cushioned velvet heritage box.'],
        ['Shipped', 'In transit via Delhivery Air (Tracking: DLV55291830).'],
      ];
      for (const [st, note] of steps2) {
        db.prepare(`INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)`).run(
          ord2Id,
          st,
          note
        );
      }
    }
  }
}
