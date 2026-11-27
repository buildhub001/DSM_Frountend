import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { AdminPortal } from './components/AdminPortal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { CustomerDashboard } from './components/CustomerDashboard';
import { Header } from './components/Header';
import { ProductModal } from './components/ProductModal';
import { StorefrontHome } from './components/StorefrontHome';
import { TrackOrderPage } from './components/TrackOrderPage';
import { WhatsAppChatWidget } from './components/WhatsAppChatWidget';
import { api, getAuthToken, setAuthToken } from './lib/api';
import type { Address, Banner, CartState, Category, Product, SiteSettings, User } from './types';

type AppView = 'home' | 'track' | 'account' | 'admin';

const EMPTY_CART: CartState = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shippingFee: 0,
  freeShippingThreshold: 4999,
  discountAmount: 0,
  appliedPromo: '',
  promoLabel: '',
  grandTotal: 0,
};

function getInitialView(): AppView {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/track')) return 'track';
  if (path.startsWith('/account')) return 'account';
  return 'home';
}

export default function App() {
  const [view, setView] = useState<AppView>(getInitialView);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [offerProducts, setOfferProducts] = useState<Product[]>([]);
  const [featuredCollections, setFeaturedCollections] = useState<string[]>([]);
  const [settings, setSettings] = useState<Partial<SiteSettings>>({});
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  // Filters
  const [activeCategory, setActiveCategory] = useState('');
  const [activeSubcategory, setActiveSubcategory] = useState('');
  const [activeCollection, setActiveCollection] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  // Auth & User data
  const [user, setUser] = useState<User | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [promoCode, setPromoCode] = useState('');

  // Overlays & modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [trackOrderNumber, setTrackOrderNumber] = useState('');
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  }, []);

  const navigate = useCallback((nextView: AppView, orderNum?: string) => {
    setView(nextView);
    if (orderNum) setTrackOrderNumber(orderNum);
    const targetPath =
      nextView === 'admin'
        ? '/admin'
        : nextView === 'track'
          ? '/track-order'
          : nextView === 'account'
            ? '/account'
            : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setView(getInitialView());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadStorefrontInit = useCallback(async () => {
    try {
      const res = await api.get<{
        categories: Category[];
        banners: Banner[];
        offerProducts?: Product[];
        featuredCollections: string[];
        settings?: Partial<SiteSettings>;
      }>('/storefront/init');
      setCategories(res.categories);
      setBanners(res.banners);
      setOfferProducts(res.offerProducts || []);
      setFeaturedCollections(res.featuredCollections);
      setSettings(res.settings || {});
    } catch (err) {
      console.error('Failed to load storefront init:', err);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const params = new URLSearchParams();
      if (activeCategory) params.set('category', activeCategory);
      if (activeSubcategory) params.set('subcategory', activeSubcategory);
      if (activeCollection) params.set('collection', activeCollection);
      if (sortBy) params.set('sort', sortBy);

      const res = await api.get<{ products: Product[] }>(`/products?${params.toString()}`);
      setProducts(res.products);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoadingProducts(false);
    }
  }, [activeCategory, activeSubcategory, activeCollection, sortBy]);

  const loadCart = useCallback(
    async (promo = promoCode) => {
      try {
        const res = await api.get<CartState>(
          promo ? `/cart?promo=${encodeURIComponent(promo)}` : '/cart'
        );
        setCart(res);
      } catch {
        setCart(EMPTY_CART);
      }
    },
    [promoCode]
  );

  const loadAccountData = useCallback(async () => {
    if (!getAuthToken()) {
      setUser(null);
      setAddresses([]);
      setWishlist([]);
      return;
    }
    try {
      const meRes = await api.get<{ user: User; addresses: Address[] }>('/auth/me');
      setUser(meRes.user);
      setAddresses(meRes.addresses);
      const wlRes = await api.get<{ products: Product[] }>('/wishlist');
      setWishlist(wlRes.products);
    } catch {
      setAuthToken('');
      setUser(null);
      setAddresses([]);
      setWishlist([]);
    }
  }, []);

  // Initial load & Stripe return verification
  useEffect(() => {
    loadStorefrontInit();
    loadAccountData();
    loadCart();

    const params = new URLSearchParams(window.location.search);
    if (params.get('stripe_success') === '1' && params.get('order')) {
      const ordNum = params.get('order')!;
      const sessId = params.get('session_id') || '';
      api
        .post('/checkout/confirm-stripe', { orderNumber: ordNum, sessionId: sessId })
        .then(() => {
          loadCart('');
          window.history.replaceState({}, '', '/track-order');
          setTrackOrderNumber(ordNum);
          setView('track');
          showToast(`Payment confirmed for ${ordNum}`);
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const wishlistIds = useMemo(() => new Set(wishlist.map((p) => p.id)), [wishlist]);

  const scrollToCatalogSection = useCallback(() => {
    setTimeout(() => {
      const el = document.getElementById('catalog-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
  }, []);

  const handleSelectCategory = (category: string, subcategory = '', scrollToCatalog = false) => {
    setActiveCategory(category);
    setActiveSubcategory(subcategory);
    if (category) setActiveCollection('');
    if (view !== 'home') {
      navigate('home');
    }
    if (scrollToCatalog) {
      scrollToCatalogSection();
    }
  };

  const handleSelectCollection = (collection: string) => {
    setActiveCollection(collection);
    if (collection) {
      setActiveCategory('');
      setActiveSubcategory('');
    }
  };

  const handleOpenProductById = async (id: number) => {
    const inMemory = products.find((p) => p.id === id) || offerProducts.find((p) => p.id === id);
    if (inMemory) {
      setSelectedProduct(inMemory);
      return;
    }
    try {
      const res = await api.get<{ product: Product }>(`/products/${id}`);
      setSelectedProduct(res.product);
    } catch {
      showToast('Unable to open product details.');
    }
  };

  const handleAddToCart = async (productId: number, variant: string, quantity: number) => {
    const nextCart = await api.post<CartState>('/cart/items', {
      productId,
      variant,
      quantity,
      promoCode,
    });
    setCart(nextCart);
    showToast('Added to your shopping bag');
  };

  const handleQuickAdd = async (product: Product) => {
    const nextCart = await api.post<CartState>('/cart/items', {
      productId: product.id,
      variant: product.variants[0] || 'Standard',
      quantity: 1,
      promoCode,
    });
    setCart(nextCart);
    setCartOpen(true);
  };

  const handleUpdateCartQty = async (itemId: number, quantity: number) => {
    const nextCart = await api.patch<CartState>(`/cart/items/${itemId}`, { quantity, promoCode });
    setCart(nextCart);
  };

  const handleRemoveCartItem = async (itemId: number) => {
    const nextCart = await api.delete<CartState>(
      `/cart/items/${itemId}${promoCode ? `?promo=${encodeURIComponent(promoCode)}` : ''}`
    );
    setCart(nextCart);
  };

  const handleApplyPromo = async (code: string) => {
    const res = await api.post<{ valid: boolean; code: string; cart: CartState }>(
      '/checkout/validate-promo',
      { code }
    );
    setPromoCode(res.code);
    setCart(res.cart);
    showToast(`Promo code ${res.code} applied`);
  };

  const handleToggleWishlist = async (productId: number) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Please sign in to save pieces to your wishlist');
      return;
    }
    const res = await api.post<{ wishlisted: boolean }>('/wishlist/toggle', { productId });
    await loadAccountData();
    showToast(res.wishlisted ? 'Saved to your wishlist' : 'Removed from wishlist');
  };

  const handleLogout = () => {
    setAuthToken('');
    setUser(null);
    setAddresses([]);
    setWishlist([]);
    loadCart('');
    if (view === 'account') navigate('home');
    showToast('Signed out');
  };

  if (view === 'admin') {
    return (
      <AdminPortal
        user={user}
        onAdminLoginSuccess={async (adminUser) => {
          setUser(adminUser);
          await loadAccountData();
        }}
        onLogout={handleLogout}
        onExitAdmin={() => navigate('home')}
        onStorefrontDataChanged={() => {
          loadStorefrontInit();
          loadProducts();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917]">
      <Header
        categories={categories}
        settings={settings}
        user={user}
        cartCount={cart.itemCount}
        wishlistCount={wishlist.length}
        activeCategory={activeCategory}
        showCategoryStrip={view === 'home'}
        onNavigate={(v) => navigate(v)}
        onSelectCategory={handleSelectCategory}
        onOpenProduct={handleOpenProductById}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      {view === 'home' && (
        <StorefrontHome
          banners={banners}
          categories={categories}
          offerProducts={offerProducts}
          featuredCollections={featuredCollections}
          products={products}
          loading={loadingProducts}
          wishlistIds={wishlistIds}
          activeCategory={activeCategory}
          activeSubcategory={activeSubcategory}
          activeCollection={activeCollection}
          sortBy={sortBy}
          settings={settings}
          onSelectCategory={handleSelectCategory}
          onSelectCollection={handleSelectCollection}
          onChangeSort={setSortBy}
          onOpenProduct={(p) => setSelectedProduct(p)}
          onQuickAdd={handleQuickAdd}
          onToggleWishlist={handleToggleWishlist}
          onNavigate={(v) => navigate(v)}
        />
      )}

      {view === 'track' && <TrackOrderPage initialOrderNumber={trackOrderNumber} />}

      {view === 'account' &&
        (user ? (
          <CustomerDashboard
            user={user}
            addresses={addresses}
            wishlist={wishlist}
            onRefreshAccount={loadAccountData}
            onToggleWishlist={handleToggleWishlist}
            onQuickAdd={handleQuickAdd}
            onTrackOrder={(ordNum) => navigate('track', ordNum)}
          />
        ) : (
          <div className="max-w-md mx-auto py-20 px-4 text-center">
            <h1 className="font-display text-3xl font-semibold">Customer Account</h1>
            <p className="text-sm text-[#57534E] mt-2">
              Sign in to view your saved addresses, wishlist, and order history.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-5 px-6 py-3 bg-[#8C2D19] text-white text-sm font-medium cursor-pointer"
            >
              Sign In / Create Account
            </button>
          </div>
        ))}

      <ProductModal
        product={selectedProduct}
        isWishlisted={selectedProduct ? wishlistIds.has(selectedProduct.id) : false}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onToggleWishlist={handleToggleWishlist}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onApplyPromo={handleApplyPromo}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        cart={cart}
        user={user}
        savedAddresses={addresses}
        settings={settings}
        onClose={() => {
          setCheckoutOpen(false);
          loadCart();
          loadProducts();
        }}
        onOrderCompleted={(ordNum) => {
          setCheckoutOpen(false);
          setPromoCode('');
          loadCart('');
          loadProducts();
          navigate('track', ordNum);
        }}
      />

      <AccountModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={async (loggedUser) => {
          setUser(loggedUser);
          await loadAccountData();
          await loadCart();
          if (loggedUser.role === 'admin') {
            navigate('admin');
            showToast('Signed in as Admin — Opening Admin Panel');
          } else {
            showToast(`Welcome, ${loggedUser.name.split(' ')[0]}`);
          }
        }}
      />

      <WhatsAppChatWidget
        storeName={settings.store_name}
        whatsappNumber={settings.whatsapp_number}
        whatsappGreeting={settings.whatsapp_greeting}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-5 z-50 bg-[#1C1917] text-[#FAF9F6] px-4 py-3 text-xs font-medium shadow-lg border border-white/10"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
