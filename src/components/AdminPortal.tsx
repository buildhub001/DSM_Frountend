import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Edit2,
  Eye,
  EyeOff,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Save,
  Settings,
  ShoppingBag,
  Trash2,
  Truck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, formatINR, setAuthToken } from '../lib/api';
import type {
  AdminCustomer,
  AdminOverview,
  Banner,
  Category,
  OrderRecord,
  Product,
  SiteSettings,
  User,
  WhatsappQuery,
} from '../types';
import { CATEGORY_ICON_OPTIONS, CategoryIcon } from './CategoryIcon';
import { ResilientImage } from './ResilientImage';

const FEATURED_COLLECTION_OPTIONS = [
  'Offer Collection',
  'New Arrivals',
  'Top Selling Collection',
  'Clearance Sale',
  'Online Trending Collection',
];

const DELIVERY_STATUSES = [
  'Order Placed',
  'Packed / Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

interface AdminPortalProps {
  user: User | null;
  onAdminLoginSuccess: (user: User) => void;
  onLogout: () => void;
  onExitAdmin: () => void;
  onStorefrontDataChanged: () => void;
}

export function AdminPortal({
  user,
  onAdminLoginSuccess,
  onLogout,
  onExitAdmin,
  onStorefrontDataChanged,
}: AdminPortalProps) {
  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [section, setSection] = useState<
    'overview' | 'products' | 'categories' | 'orders' | 'customers' | 'queries' | 'settings'
  >('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [queries, setQueries] = useState<WhatsappQuery[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>({
    store_name: 'DSM',
    announcement_text: 'Complimentary insured shipping above ₹4,999 · Use code ANAYA10 for 10% off',
    whatsapp_number: '919876543210',
    whatsapp_greeting: 'Hello DSM! I have a boutique inquiry regarding:',
    hero_autoplay_ms: '5000',
    offer_slider_enabled: 'true',
    offer_slider_title: 'Special Offer Collection',
    razorpay_enabled: 'true',
    razorpay_key_id: '',
    stripe_enabled: 'true',
    cod_enabled: 'true',
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pTitle, setPTitle] = useState('');
  const [pSku, setPSku] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pDiscountPrice, setPDiscountPrice] = useState('');
  const [pStock, setPStock] = useState('10');
  const [pCategoryId, setPCategoryId] = useState<number>(0);
  const [pSubcategoryId, setPSubcategoryId] = useState<number>(0);
  const [pDescription, setPDescription] = useState('');
  const [pFabric, setPFabric] = useState('');
  const [pVariantsText, setPVariantsText] = useState('Free Size (w/ Unstitched Blouse)');
  const [pImages, setPImages] = useState<string[]>([]);
  const [pImageUrlInput, setPImageUrlInput] = useState('');
  const [pCollections, setPCollections] = useState<string[]>([]);
  const [pVisible, setPVisible] = useState(true);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Order Update Modal
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [oStatus, setOStatus] = useState('Order Placed');
  const [oPaymentStatus, setOPaymentStatus] = useState('Paid');
  const [oCourier, setOCourier] = useState('');
  const [oTracking, setOTracking] = useState('');
  const [oNotes, setONotes] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Categories / Subcategories / Banners state
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('sparkles');
  const [newCatSortOrder, setNewCatSortOrder] = useState('1');
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [newSubCatId, setNewSubCatId] = useState<number>(0);
  const [newSubName, setNewSubName] = useState('');
  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [editingSubName, setEditingSubName] = useState('');

  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCtaLabel, setBannerCtaLabel] = useState('Explore Collection');
  const [bannerCtaLink, setBannerCtaLink] = useState('Silk Collection');
  const [bannerImageUrl, setBannerImageUrl] = useState('/assets/images/hero_silk_atelier_1794652714873.jpg');
  const [bannerSortOrder, setBannerSortOrder] = useState('1');

  const [expandedCustomerId, setExpandedCustomerId] = useState<number | null>(null);

  const isAdmin = user?.role === 'admin';

  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      const [ov, pr, ca, ba, or, cu, se, qu] = await Promise.all([
        api.get<AdminOverview>('/admin/overview'),
        api.get<{ products: Product[] }>('/admin/products'),
        api.get<{ categories: Category[] }>('/admin/categories'),
        api.get<{ banners: Banner[] }>('/admin/banners'),
        api.get<{ orders: OrderRecord[] }>('/admin/orders'),
        api.get<{ customers: AdminCustomer[] }>('/admin/customers'),
        api.get<{ settings: SiteSettings }>('/admin/settings'),
        api.get<{ queries: WhatsappQuery[] }>('/admin/queries'),
      ]);
      setOverview(ov);
      setProducts(pr.products);
      setCategories(ca.categories);
      setBanners(ba.banners);
      setOrders(or.orders);
      setCustomers(cu.customers);
      setSiteSettings((prev) => ({ ...prev, ...se.settings }));
      setQueries(qu.queries);
      if (ca.categories.length > 0 && newSubCatId === 0) {
        setNewSubCatId(ca.categories[0].id);
      }
    } catch (err) {
      console.error('Admin load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadAllAdminData();
    }
  }, [isAdmin]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/admin/login', {
        identifier,
        password,
      });
      setAuthToken(res.token);
      onAdminLoginSuccess(res.user);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setLoggingIn(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F3EFE8] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#E7E1D8] p-8 shadow-sm">
          <button
            type="button"
            onClick={onExitAdmin}
            className="text-xs text-[#78716C] hover:text-[#1C1917] inline-flex items-center gap-1.5 mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Boutique Storefront</span>
          </button>

          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#8C2D19] font-semibold">
            <Lock className="w-3.5 h-3.5" />
            <span>Restricted Access</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#1C1917] mt-1">
            Anaya Admin Portal
          </h1>
          <p className="text-xs text-[#78716C] mt-1">
            Sign in with administrator credentials to manage catalog, orders, and storefront banners.
          </p>

          {user && user.role !== 'admin' && (
            <div className="mt-4 p-3 bg-[#DC2626]/5 border border-[#DC2626]/25 text-xs text-[#DC2626]">
              Signed in as customer ({user.email || user.phone}). Administrator credentials are required for /admin.
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Admin Email or Username
              </label>
              <input
                required
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@anayahandloom.com or admin"
                className="w-full h-10 px-3 border border-[#D6CFC4] text-sm focus:outline-none focus:border-[#8C2D19]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full h-10 px-3 border border-[#D6CFC4] text-sm focus:outline-none focus:border-[#8C2D19]"
              />
            </div>

            {loginError && <p className="text-xs text-[#DC2626] font-medium">{loginError}</p>}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full h-11 bg-[#1C1917] hover:bg-[#8C2D19] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {loggingIn ? 'Verifying...' : 'Sign In to Admin Dashboard'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#E7E1D8] flex items-center justify-between text-xs text-[#78716C]">
            <span>Demo Admin: admin@anayahandloom.com</span>
            <button
              type="button"
              onClick={() => {
                setIdentifier('admin@anayahandloom.com');
                setPassword('Admin@1234');
              }}
              className="font-medium text-[#8C2D19] hover:underline cursor-pointer"
            >
              Fill Credentials
            </button>
          </div>
        </div>
      </div>
    );
  }

  const openCreateProductModal = () => {
    setEditingProduct(null);
    setPTitle('');
    setPSku('');
    setPPrice('');
    setPDiscountPrice('');
    setPStock('10');
    const firstCat = categories[0];
    setPCategoryId(firstCat?.id || 0);
    setPSubcategoryId(firstCat?.subcategories[0]?.id || 0);
    setPDescription('');
    setPFabric('');
    setPVariantsText('Free Size (w/ Unstitched Blouse)');
    setPImages([]);
    setPImageUrlInput('');
    setPCollections(['New Arrivals']);
    setPVisible(true);
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setPTitle(prod.title);
    setPSku(prod.sku);
    setPPrice(String(prod.price));
    setPDiscountPrice(prod.discountPrice ? String(prod.discountPrice) : '');
    setPStock(String(prod.stock));
    setPCategoryId(prod.categoryId);
    setPSubcategoryId(prod.subcategoryId || 0);
    setPDescription(prod.description);
    setPFabric(prod.fabricDetails);
    setPVariantsText(prod.variants.join(', '));
    setPImages(prod.images);
    setPImageUrlInput('');
    setPCollections(prod.featuredCollections);
    setPVisible(prod.isVisible);
    setProductModalOpen(true);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await api.post<{ url: string }>('/admin/upload', {
        filename: file.name,
        dataUrl,
      });
      setPImages((prev) => [...prev, res.url]);
    } catch (err) {
      console.error(err);
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const payload = {
        title: pTitle,
        sku: pSku,
        price: Number(pPrice),
        discountPrice: pDiscountPrice ? Number(pDiscountPrice) : null,
        stock: Number(pStock),
        categoryId: pCategoryId,
        subcategoryId: pSubcategoryId || null,
        description: pDescription,
        fabricDetails: pFabric,
        variants: pVariantsText
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        images: pImages,
        featuredCollections: pCollections,
        isVisible: pVisible,
      };
      if (editingProduct) {
        await api.put(`/admin/products/${editingProduct.id}`, payload);
      } else {
        await api.post('/admin/products', payload);
      }
      setProductModalOpen(false);
      await loadAllAdminData();
      onStorefrontDataChanged();
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleVisibility = async (prod: Product) => {
    await api.put(`/admin/products/${prod.id}`, { isVisible: !prod.isVisible });
    await loadAllAdminData();
    onStorefrontDataChanged();
  };

  const handleConfirmDeleteProduct = async () => {
    if (!deleteTarget) return;
    await api.delete(`/admin/products/${deleteTarget.id}`);
    setDeleteTarget(null);
    await loadAllAdminData();
    onStorefrontDataChanged();
  };

  const openOrderEditModal = (ord: OrderRecord) => {
    setEditingOrder(ord);
    setOStatus(ord.delivery_status);
    setOPaymentStatus(ord.payment_status);
    setOCourier(ord.courier_name || '');
    setOTracking(ord.tracking_number || '');
    setONotes(ord.delivery_notes || '');
  };

  const handleUpdateOrderStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSavingOrder(true);
    try {
      await api.patch(`/admin/orders/${editingOrder.id}/status`, {
        deliveryStatus: oStatus,
        paymentStatus: oPaymentStatus,
        courierName: oCourier,
        trackingNumber: oTracking,
        deliveryNotes: oNotes,
      });
      setEditingOrder(null);
      await loadAllAdminData();
    } finally {
      setSavingOrder(false);
    }
  };

  const handleCreateOrUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCat) {
      await api.put(`/admin/categories/${editingCat.id}`, {
        name: newCatName,
        description: newCatDesc,
        icon: newCatIcon,
        sortOrder: Number(newCatSortOrder || 1),
      });
      setEditingCat(null);
    } else {
      await api.post('/admin/categories', {
        name: newCatName,
        description: newCatDesc,
        icon: newCatIcon,
        sortOrder: Number(newCatSortOrder || 10),
      });
    }
    setNewCatName('');
    setNewCatDesc('');
    setNewCatIcon('sparkles');
    setNewCatSortOrder('1');
    await loadAllAdminData();
    onStorefrontDataChanged();
  };

  const handleAddSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubCatId || !newSubName.trim()) return;
    await api.post('/admin/subcategories', { categoryId: newSubCatId, name: newSubName });
    setNewSubName('');
    await loadAllAdminData();
    onStorefrontDataChanged();
  };

  const handleSaveSubcategoryEdit = async (subId: number) => {
    if (!editingSubName.trim()) return;
    await api.put(`/admin/subcategories/${subId}`, { name: editingSubName });
    setEditingSubId(null);
    setEditingSubName('');
    await loadAllAdminData();
    onStorefrontDataChanged();
  };

  const handleCreateOrUpdateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: bannerTitle,
      subtitle: bannerSubtitle,
      ctaLabel: bannerCtaLabel,
      ctaLink: bannerCtaLink,
      imageUrl: bannerImageUrl,
      isActive: true,
      sortOrder: Number(bannerSortOrder || 1),
    };
    if (editingBanner) {
      await api.put(`/admin/banners/${editingBanner.id}`, payload);
      setEditingBanner(null);
    } else {
      await api.post('/admin/banners', payload);
    }
    setBannerTitle('');
    setBannerSubtitle('');
    setBannerCtaLabel('Explore Collection');
    setBannerSortOrder('1');
    await loadAllAdminData();
    onStorefrontDataChanged();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSavedMsg('');
    try {
      await api.put('/admin/settings', { settings: siteSettings });
      setSettingsSavedMsg('Storefront & Payment settings saved to SQL database.');
      onStorefrontDataChanged();
    } finally {
      setSavingSettings(false);
    }
  };

  const selectedCategoryForForm = categories.find((c) => c.id === pCategoryId);
  const filteredProducts = products.filter(
    (p) =>
      !productSearch.trim() ||
      p.title.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.categoryName.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.sku.toLowerCase().includes(productSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#1C1917] text-[#FAF9F6] shrink-0 flex flex-col justify-between">
        <div>
          <div className="px-6 py-5 border-b border-white/10">
            <div className="font-display text-2xl font-semibold tracking-tight">Anaya Admin</div>
            <div className="text-xs text-[#A8A29E] mt-0.5 truncate">{user.email || user.username}</div>
          </div>

          <nav className="p-3 space-y-1">
            {[
              { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
              { id: 'products', label: 'Product Catalog', icon: ShoppingBag },
              { id: 'categories', label: 'Categories & Banners', icon: FolderTree },
              { id: 'orders', label: 'Orders & Tracking', icon: Truck },
              { id: 'customers', label: 'Customers', icon: Users },
              { id: 'queries', label: `WhatsApp Queries (${queries.length})`, icon: MessageCircle },
              { id: 'settings', label: 'Site & Payment Setup', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id as typeof section)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                    active ? 'bg-[#8C2D19] text-white' : 'text-[#D6CFC4] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm text-[#D6CFC4] hover:bg-white/5 hover:text-white rounded-md cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>View Storefront</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm text-[#FCA5A5] hover:bg-white/5 rounded-md cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E7E1D8] px-6 sm:px-8 flex items-center justify-between gap-4">
          <div className="text-sm font-medium text-[#57534E]">
            Admin <span className="mx-1.5 text-[#A8A29E]">/</span>{' '}
            <span className="text-[#1C1917] font-semibold capitalize">{section}</span>
          </div>

          {section === 'products' && (
            <button
              type="button"
              onClick={openCreateProductModal}
              className="px-4 py-2 bg-[#8C2D19] hover:bg-[#732312] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          )}
        </header>

        <div className="p-6 sm:p-8 flex-1 overflow-y-auto space-y-8">
          {loading && !overview && (
            <div className="text-sm text-[#78716C]">Loading boutique metrics...</div>
          )}

          {/* OVERVIEW */}
          {section === 'overview' && overview && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Revenue', value: formatINR(overview.metrics.totalRevenue) },
                  { label: 'Total Orders', value: String(overview.metrics.totalOrders) },
                  { label: 'Pending Deliveries', value: String(overview.metrics.pendingDeliveries) },
                  { label: 'Total Products', value: String(overview.metrics.totalProducts) },
                  { label: 'Registered Users', value: String(overview.metrics.registeredUsers) },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-[#E7E1D8] p-5">
                    <div className="text-xs text-[#78716C]">{stat.label}</div>
                    <div className="text-2xl font-semibold tabular-nums font-mono text-[#1C1917] mt-1.5">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E7E1D8] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-2xl font-semibold text-[#1C1917]">Recent Orders</h2>
                    <button
                      type="button"
                      onClick={() => setSection('orders')}
                      className="text-xs font-medium text-[#8C2D19] hover:underline cursor-pointer"
                    >
                      Manage All
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#E7E1D8] text-left text-xs text-[#78716C]">
                          <th className="pb-2.5 font-medium">Order</th>
                          <th className="pb-2.5 font-medium">Customer</th>
                          <th className="pb-2.5 font-medium">Status</th>
                          <th className="pb-2.5 font-medium text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3EFE8]">
                        {overview.recentOrders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-[#FAF9F6]">
                            <td className="py-3 font-mono text-xs font-medium text-[#1C1917]">
                              {ord.order_number}
                            </td>
                            <td className="py-3 text-[#44403C]">{ord.customer_name}</td>
                            <td className="py-3 text-xs font-medium text-[#8C2D19]">{ord.delivery_status}</td>
                            <td className="py-3 text-right font-mono tabular-nums font-medium">
                              {formatINR(ord.grand_total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white border border-[#E7E1D8] p-6">
                  <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-4">
                    Inventory by Category
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#E7E1D8] text-left text-xs text-[#78716C]">
                          <th className="pb-2.5 font-medium">Category</th>
                          <th className="pb-2.5 font-medium text-right">Products</th>
                          <th className="pb-2.5 font-medium text-right">Units in Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3EFE8]">
                        {overview.categoryBreakdown.map((row) => (
                          <tr key={row.category}>
                            <td className="py-3 font-medium text-[#1C1917]">{row.category}</td>
                            <td className="py-3 text-right font-mono tabular-nums">{row.product_count}</td>
                            <td className="py-3 text-right font-mono tabular-nums">{row.total_stock}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* PRODUCTS CRUD */}
          {section === 'products' && (
            <div className="bg-white border border-[#E7E1D8]">
              <div className="p-4 sm:p-5 border-b border-[#E7E1D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search by title, SKU, or category..."
                  className="h-10 px-3 border border-[#D6CFC4] text-sm w-full sm:w-80 focus:outline-none focus:border-[#8C2D19]"
                />
                <div className="text-xs text-[#78716C] tabular-nums">
                  Showing {filteredProducts.length} of {products.length} products
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E7E1D8] bg-[#FAF9F6] text-left text-xs text-[#78716C]">
                      <th className="py-3 px-4 font-medium">Product</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium text-right">Price</th>
                      <th className="py-3 px-4 font-medium text-right">Stock</th>
                      <th className="py-3 px-4 font-medium">Collections</th>
                      <th className="py-3 px-4 font-medium">Visibility</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EFE8]">
                    {filteredProducts.map((prod) => (
                      <tr key={prod.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <ResilientImage
                              src={prod.images[0]}
                              alt={prod.title}
                              className="w-11 h-12 object-cover border border-[#E7E1D8] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-medium text-[#1C1917] max-w-[240px] truncate">{prod.title}</div>
                              <div className="text-xs font-mono text-[#78716C]">{prod.sku}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#57534E]">
                          <div className="font-medium text-[#1C1917]">{prod.categoryName}</div>
                          <div>{prod.subcategoryName}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <div className="font-semibold text-[#1C1917]">
                            {formatINR(prod.discountPrice ?? prod.price)}
                          </div>
                          {prod.discountPrice && prod.discountPrice < prod.price && (
                            <div className="text-xs text-[#78716C] line-through">{formatINR(prod.price)}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <span className={prod.stock <= 3 ? 'text-[#DC2626] font-semibold' : 'text-[#1C1917]'}>
                            {prod.stock}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#57534E] max-w-[200px]">
                          {prod.featuredCollections.join(' · ') || '—'}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleVisibility(prod)}
                            className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
                              prod.isVisible ? 'text-[#16A34A]' : 'text-[#78716C]'
                            }`}
                          >
                            {prod.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            <span>{prod.isVisible ? 'Visible' : 'Hidden'}</span>
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditProductModal(prod)}
                              aria-label={`Edit ${prod.title}`}
                              className="p-1.5 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(prod)}
                              aria-label={`Delete ${prod.title}`}
                              className="p-1.5 text-[#78716C] hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CATEGORIES & BANNERS */}
          {section === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-6">
                <div className="bg-white border border-[#E7E1D8] p-6">
                  <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-4">
                    {editingCat ? `Edit Category: ${editingCat.name}` : 'Add New Category'}
                  </h2>
                  <form onSubmit={handleCreateOrUpdateCategory} className="space-y-3">
                    <input
                      required
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Category Name"
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
                    />
                    <input
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      placeholder="Brief description"
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
                    />
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2 flex items-center gap-2">
                        <div className="w-10 h-10 border border-[#D6CFC4] rounded-md flex items-center justify-center bg-[#FAF9F6] shrink-0">
                          <CategoryIcon iconKey={newCatIcon} className="w-5 h-5" />
                        </div>
                        <select
                          value={newCatIcon}
                          onChange={(e) => setNewCatIcon(e.target.value)}
                          className="w-full h-10 px-3 border border-[#D6CFC4] text-sm bg-white"
                        >
                          {CATEGORY_ICON_OPTIONS.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="number"
                        min={1}
                        value={newCatSortOrder}
                        onChange={(e) => setNewCatSortOrder(e.target.value)}
                        placeholder="Order"
                        title="Display order in category strip"
                        className="h-10 px-3 border border-[#D6CFC4] text-sm font-mono"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" className="px-4 py-2 bg-[#1C1917] text-white text-xs font-medium cursor-pointer">
                        {editingCat ? 'Update Category' : 'Add Category'}
                      </button>
                      {editingCat && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(null);
                            setNewCatName('');
                            setNewCatDesc('');
                            setNewCatIcon('sparkles');
                            setNewCatSortOrder('1');
                          }}
                          className="px-4 py-2 border border-[#D6CFC4] text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="mt-6 pt-5 border-t border-[#E7E1D8]">
                    <h3 className="text-sm font-semibold text-[#1C1917] mb-3">Add Subcategory</h3>
                    <form onSubmit={handleAddSubcategory} className="flex gap-2">
                      <select
                        value={newSubCatId}
                        onChange={(e) => setNewSubCatId(Number(e.target.value))}
                        className="h-10 px-3 border border-[#D6CFC4] text-sm bg-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        value={newSubName}
                        onChange={(e) => setNewSubName(e.target.value)}
                        placeholder="Subcategory name"
                        className="flex-1 h-10 px-3 border border-[#D6CFC4] text-sm"
                      />
                      <button type="submit" className="px-4 h-10 bg-[#8C2D19] text-white text-xs font-medium cursor-pointer">
                        Add
                      </button>
                    </form>
                  </div>
                </div>

                <div className="bg-white border border-[#E7E1D8] p-6 space-y-4">
                  <h2 className="font-display text-2xl font-semibold text-[#1C1917]">Catalog Structure & Icons</h2>
                  {categories.map((cat) => (
                    <div key={cat.id} className="border-b border-[#F3EFE8] pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-[#F3EFE8] flex items-center justify-center">
                            <CategoryIcon iconKey={cat.icon} className="w-4 h-4" />
                          </span>
                          <div>
                            <div className="font-semibold text-sm text-[#1C1917]">{cat.name}</div>
                            <div className="text-[11px] text-[#78716C] font-mono">
                              Icon: {cat.icon || 'sparkles'} · Order: {cat.sort_order}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(cat);
                              setNewCatName(cat.name);
                              setNewCatDesc(cat.description);
                              setNewCatIcon(cat.icon || 'sparkles');
                              setNewCatSortOrder(String(cat.sort_order || 1));
                            }}
                            className="text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.delete(`/admin/categories/${cat.id}`);
                                await loadAllAdminData();
                                onStorefrontDataChanged();
                              } catch (err) {
                                console.error(err);
                              }
                            }}
                            className="text-xs text-[#DC2626] cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-[#57534E]">
                        {cat.subcategories.map((sub) => (
                          <span key={sub.id} className="inline-flex items-center gap-1 bg-[#FAF9F6] px-2 py-0.5 border border-[#E7E1D8]">
                            {editingSubId === sub.id ? (
                              <span className="inline-flex items-center gap-1">
                                <input
                                  value={editingSubName}
                                  onChange={(e) => setEditingSubName(e.target.value)}
                                  className="w-28 h-6 px-1.5 border border-[#8C2D19] text-xs bg-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveSubcategoryEdit(sub.id)}
                                  className="text-[#16A34A] font-semibold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSubId(null)}
                                  className="text-[#78716C] cursor-pointer"
                                >
                                  ×
                                </button>
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSubId(sub.id);
                                    setEditingSubName(sub.name);
                                  }}
                                  className="hover:text-[#8C2D19] cursor-pointer"
                                  title="Click to rename subcategory"
                                >
                                  {sub.name}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.delete(`/admin/subcategories/${sub.id}`);
                                    await loadAllAdminData();
                                    onStorefrontDataChanged();
                                  }}
                                  aria-label={`Delete ${sub.name}`}
                                  className="text-[#A8A29E] hover:text-[#DC2626] cursor-pointer"
                                >
                                  ×
                                </button>
                              </>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Homepage Hero Slider Banners */}
              <div className="space-y-6">
                <div className="bg-white border border-[#E7E1D8] p-6">
                  <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-4">
                    {editingBanner ? `Edit Slide Banner` : 'Add Homepage Slider Banner'}
                  </h2>
                  <form onSubmit={handleCreateOrUpdateBanner} className="space-y-3">
                    <input
                      required
                      value={bannerTitle}
                      onChange={(e) => setBannerTitle(e.target.value)}
                      placeholder="Headline (e.g. Festive Zari Kanchipuram Edit)"
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
                    />
                    <input
                      value={bannerSubtitle}
                      onChange={(e) => setBannerSubtitle(e.target.value)}
                      placeholder="Subtitle description"
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
                    />
                    <div className="grid grid-cols-3 gap-3">
                      <input
                        value={bannerCtaLabel}
                        onChange={(e) => setBannerCtaLabel(e.target.value)}
                        placeholder="CTA Label"
                        className="h-10 px-3 border border-[#D6CFC4] text-sm"
                      />
                      <select
                        value={bannerCtaLink}
                        onChange={(e) => setBannerCtaLink(e.target.value)}
                        className="h-10 px-3 border border-[#D6CFC4] text-sm bg-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={bannerSortOrder}
                        onChange={(e) => setBannerSortOrder(e.target.value)}
                        placeholder="Slide #"
                        title="Slide display order"
                        className="h-10 px-3 border border-[#D6CFC4] text-sm font-mono"
                      />
                    </div>
                    <input
                      required
                      value={bannerImageUrl}
                      onChange={(e) => setBannerImageUrl(e.target.value)}
                      placeholder="Image URL"
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm font-mono"
                    />
                    <div className="flex gap-2">
                      <button type="submit" className="px-4 py-2 bg-[#1C1917] text-white text-xs font-medium cursor-pointer">
                        {editingBanner ? 'Update Slide Banner' : 'Publish Slide Banner'}
                      </button>
                      {editingBanner && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBanner(null);
                            setBannerTitle('');
                            setBannerSubtitle('');
                            setBannerCtaLabel('Explore Collection');
                            setBannerSortOrder('1');
                          }}
                          className="px-4 py-2 border border-[#D6CFC4] text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </div>

                <div className="bg-white border border-[#E7E1D8] p-6 space-y-4">
                  <h2 className="font-display text-2xl font-semibold text-[#1C1917]">Hero Slider Banners</h2>
                  {banners.map((b) => (
                    <div key={b.id} className="border border-[#E7E1D8] p-4 flex gap-4 items-center">
                      <ResilientImage
                        src={b.image_url}
                        alt={b.title}
                        className="w-24 h-16 object-cover border border-[#E7E1D8] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm text-[#1C1917] truncate">
                          #{b.sort_order} · {b.title}
                        </div>
                        <div className="text-xs text-[#78716C] truncate">{b.subtitle}</div>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.put(`/admin/banners/${b.id}`, { isActive: !b.is_active });
                              await loadAllAdminData();
                              onStorefrontDataChanged();
                            }}
                            className={`font-medium cursor-pointer ${b.is_active ? 'text-[#16A34A]' : 'text-[#78716C]'}`}
                          >
                            {b.is_active ? 'Active' : 'Inactive'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBanner(b);
                              setBannerTitle(b.title);
                              setBannerSubtitle(b.subtitle);
                              setBannerCtaLabel(b.cta_label);
                              setBannerCtaLink(b.cta_link);
                              setBannerImageUrl(b.image_url);
                              setBannerSortOrder(String(b.sort_order || 1));
                            }}
                            className="text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.delete(`/admin/banners/${b.id}`);
                              await loadAllAdminData();
                              onStorefrontDataChanged();
                            }}
                            className="text-[#DC2626] cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ORDERS & TRACKING */}
          {section === 'orders' && (
            <div className="bg-white border border-[#E7E1D8]">
              <div className="p-5 border-b border-[#E7E1D8]">
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                  Incoming Orders & Delivery Tracking
                </h2>
                <p className="text-xs text-[#78716C] mt-0.5">
                  Status updates sync immediately to the customer Track Order page and order history.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E7E1D8] bg-[#FAF9F6] text-left text-xs text-[#78716C]">
                      <th className="py-3 px-4 font-medium">Order ID</th>
                      <th className="py-3 px-4 font-medium">Customer & Address</th>
                      <th className="py-3 px-4 font-medium">Items</th>
                      <th className="py-3 px-4 font-medium">Payment</th>
                      <th className="py-3 px-4 font-medium">Delivery Status</th>
                      <th className="py-3 px-4 font-medium text-right">Total</th>
                      <th className="py-3 px-4 font-medium text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EFE8]">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#FAF9F6] align-top">
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#1C1917]">
                          <div>{ord.order_number}</div>
                          <div className="text-[11px] text-[#78716C] font-normal mt-0.5">
                            {new Date(ord.created_at + 'Z').toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <div className="font-semibold text-[#1C1917]">{ord.customer_name}</div>
                          <div className="text-[#57534E]">{ord.customer_phone}</div>
                          <div className="text-[#78716C] max-w-[220px] mt-0.5">
                            {ord.shipping_address.street}, {ord.shipping_address.city}, {ord.shipping_address.state}{' '}
                            {ord.shipping_address.pincode}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#44403C]">
                          {ord.items.map((item) => (
                            <div key={item.id} className="truncate max-w-[200px]">
                              {item.quantity}× {item.product_title}
                            </div>
                          ))}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <div className="font-medium text-[#1C1917]">{ord.payment_method}</div>
                          <div className={ord.payment_status === 'Paid' ? 'text-[#16A34A]' : 'text-[#D97706]'}>
                            {ord.payment_status}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <div className="font-semibold text-[#8C2D19]">{ord.delivery_status}</div>
                          {ord.tracking_number && (
                            <div className="font-mono text-[11px] text-[#57534E] mt-0.5">
                              {ord.courier_name} · {ord.tracking_number}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                          {formatINR(ord.grand_total)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openOrderEditModal(ord)}
                            className="px-3 py-1.5 border border-[#1C1917] text-xs font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Update Status
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CUSTOMERS */}
          {section === 'customers' && (
            <div className="bg-white border border-[#E7E1D8]">
              <div className="p-5 border-b border-[#E7E1D8]">
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">Registered Customers</h2>
              </div>
              <div className="divide-y divide-[#F3EFE8]">
                {customers.map((cust) => {
                  const expanded = expandedCustomerId === cust.id;
                  return (
                    <div key={cust.id} className="p-4 sm:px-6">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="font-semibold text-sm text-[#1C1917]">{cust.name}</div>
                          <div className="text-xs text-[#78716C] mt-0.5">
                            {[cust.email, cust.phone].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <div className="text-xs text-[#78716C]">Orders</div>
                            <div className="text-sm font-mono tabular-nums font-semibold">{cust.orderCount}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-[#78716C]">Lifetime Spend</div>
                            <div className="text-sm font-mono tabular-nums font-semibold">
                              {formatINR(cust.totalSpent)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedCustomerId(expanded ? null : cust.id)}
                            className="text-xs font-medium text-[#8C2D19] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Order History</span>
                            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {expanded && (
                        <div className="mt-4 pt-3 border-t border-[#F3EFE8] space-y-2">
                          {cust.orders.length === 0 ? (
                            <div className="text-xs text-[#78716C]">No orders placed yet.</div>
                          ) : (
                            cust.orders.map((co) => (
                              <div
                                key={co.id}
                                className="flex items-center justify-between text-xs bg-[#FAF9F6] px-3 py-2 border border-[#E7E1D8]"
                              >
                                <span className="font-mono font-semibold">{co.order_number}</span>
                                <span>{co.delivery_status}</span>
                                <span>{co.payment_status}</span>
                                <span className="font-mono tabular-nums font-semibold">{formatINR(co.grand_total)}</span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* WHATSAPP QUERIES */}
          {section === 'queries' && (
            <div className="bg-white border border-[#E7E1D8]">
              <div className="p-5 border-b border-[#E7E1D8]">
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                  Customer WhatsApp Inquiries
                </h2>
                <p className="text-xs text-[#78716C] mt-0.5">
                  Every query submitted through the storefront chat concierge is archived here in SQL before redirecting to WhatsApp.
                </p>
              </div>
              {queries.length === 0 ? (
                <div className="p-8 text-sm text-[#78716C]">No customer inquiries submitted yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E7E1D8] bg-[#FAF9F6] text-left text-xs text-[#78716C]">
                        <th className="py-3 px-4 font-medium">Date</th>
                        <th className="py-3 px-4 font-medium">Customer</th>
                        <th className="py-3 px-4 font-medium">Topic</th>
                        <th className="py-3 px-4 font-medium">Message</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3EFE8]">
                      {queries.map((q) => (
                        <tr key={q.id} className="hover:bg-[#FAF9F6] align-top">
                          <td className="py-3 px-4 text-xs font-mono text-[#78716C] whitespace-nowrap">
                            {new Date(q.created_at + 'Z').toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div className="font-semibold text-[#1C1917]">{q.customer_name || 'Guest'}</div>
                            <div className="text-[#57534E] font-mono">{q.customer_phone || '—'}</div>
                          </td>
                          <td className="py-3 px-4 text-xs font-medium text-[#8C2D19] whitespace-nowrap">
                            {q.topic}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#44403C] max-w-md">{q.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SITE & PAYMENT SETTINGS */}
          {section === 'settings' && (
            <form onSubmit={handleSaveSettings} className="max-w-3xl space-y-6">
              <div className="bg-white border border-[#E7E1D8] p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                  Storefront Branding & Sliders
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">Boutique Name</label>
                    <input
                      value={siteSettings.store_name}
                      onChange={(e) => setSiteSettings({ ...siteSettings, store_name: e.target.value })}
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      Hero Slider Autoplay Interval (ms)
                    </label>
                    <input
                      type="number"
                      min={2000}
                      step={500}
                      value={siteSettings.hero_autoplay_ms}
                      onChange={(e) => setSiteSettings({ ...siteSettings, hero_autoplay_ms: e.target.value })}
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Top Announcement Bar Text
                  </label>
                  <input
                    value={siteSettings.announcement_text}
                    onChange={(e) => setSiteSettings({ ...siteSettings, announcement_text: e.target.value })}
                    className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#F3EFE8]">
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      Offer Slider Section Title
                    </label>
                    <input
                      value={siteSettings.offer_slider_title}
                      onChange={(e) => setSiteSettings({ ...siteSettings, offer_slider_title: e.target.value })}
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-sm text-[#1C1917] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={siteSettings.offer_slider_enabled === 'true'}
                        onChange={(e) =>
                          setSiteSettings({
                            ...siteSettings,
                            offer_slider_enabled: e.target.checked ? 'true' : 'false',
                          })
                        }
                      />
                      <span>Enable Homepage Offer Items Carousel</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E7E1D8] p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                  WhatsApp Concierge Redirect
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      WhatsApp Business Number (with country code, e.g. 919876543210)
                    </label>
                    <input
                      value={siteSettings.whatsapp_number}
                      onChange={(e) => setSiteSettings({ ...siteSettings, whatsapp_number: e.target.value })}
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">
                      Default Greeting Prefix
                    </label>
                    <input
                      value={siteSettings.whatsapp_greeting}
                      onChange={(e) => setSiteSettings({ ...siteSettings, whatsapp_greeting: e.target.value })}
                      className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E7E1D8] p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                  Payment Gateways & Razorpay Ready Config
                </h2>
                <div className="flex flex-wrap gap-6">
                  <label className="inline-flex items-center gap-2 text-sm text-[#1C1917] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={siteSettings.razorpay_enabled !== 'false'}
                      onChange={(e) =>
                        setSiteSettings({ ...siteSettings, razorpay_enabled: e.target.checked ? 'true' : 'false' })
                      }
                    />
                    <span>Enable Razorpay (UPI / Cards / Netbanking)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-[#1C1917] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={siteSettings.stripe_enabled !== 'false'}
                      onChange={(e) =>
                        setSiteSettings({ ...siteSettings, stripe_enabled: e.target.checked ? 'true' : 'false' })
                      }
                    />
                    <span>Enable Stripe Online</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-[#1C1917] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={siteSettings.cod_enabled !== 'false'}
                      onChange={(e) =>
                        setSiteSettings({ ...siteSettings, cod_enabled: e.target.checked ? 'true' : 'false' })
                      }
                    />
                    <span>Enable Cash on Delivery</span>
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Razorpay Public Key ID (Optional — overrides fallback test key)
                  </label>
                  <input
                    value={siteSettings.razorpay_key_id}
                    onChange={(e) => setSiteSettings({ ...siteSettings, razorpay_key_id: e.target.value })}
                    placeholder="rzp_live_... or rzp_test_..."
                    className="w-full h-10 px-3 border border-[#D6CFC4] text-sm font-mono"
                  />
                  <p className="text-xs text-[#78716C] mt-1.5">
                    To activate live Razorpay Checkout, set <code className="font-mono">RAZORPAY_KEY_ID</code> and{' '}
                    <code className="font-mono">RAZORPAY_KEY_SECRET</code> in server environment secrets. Server order creation & HMAC-SHA256 signature verification are pre-built.
                  </p>
                </div>
              </div>

              {settingsSavedMsg && (
                <div className="p-3 bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs font-medium text-[#16A34A]">
                  {settingsSavedMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-3 bg-[#8C2D19] hover:bg-[#732312] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? 'Saving Settings...' : 'Save Storefront & Payment Settings'}</span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF9F6] w-full max-w-2xl max-h-[92vh] overflow-y-auto border border-[#E7E1D8] shadow-2xl">
            <div className="px-6 py-4 bg-white border-b border-[#E7E1D8] flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#1C1917]">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Product Title *</label>
                  <input
                    required
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">SKU</label>
                  <input
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    placeholder="AH-KS-109"
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Category *</label>
                  <select
                    value={pCategoryId}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      setPCategoryId(nextId);
                      const cat = categories.find((c) => c.id === nextId);
                      setPSubcategoryId(cat?.subcategories[0]?.id || 0);
                    }}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Subcategory</label>
                  <select
                    value={pSubcategoryId}
                    onChange={(e) => setPSubcategoryId(Number(e.target.value))}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm"
                  >
                    <option value={0}>None</option>
                    {selectedCategoryForForm?.subcategories.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Price (₹) *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Discount Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={pDiscountPrice}
                    onChange={(e) => setPDiscountPrice(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Stock Qty *</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Description</label>
                <textarea
                  rows={3}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  className="w-full p-3 border border-[#D6CFC4] bg-white text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Material & Weave Details</label>
                  <input
                    value={pFabric}
                    onChange={(e) => setPFabric(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Sizes / Variants (comma separated)
                  </label>
                  <input
                    value={pVariantsText}
                    onChange={(e) => setPVariantsText(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm"
                  />
                </div>
              </div>

              {/* Image Upload & URL */}
              <div className="border border-[#E7E1D8] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Product Images</span>
                  </span>
                  <label className="px-3 py-1.5 bg-[#F3EFE8] hover:bg-[#E7E1D8] text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload Image File'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    value={pImageUrlInput}
                    onChange={(e) => setPImageUrlInput(e.target.value)}
                    placeholder="Or paste image path/URL (e.g. /assets/images/...)"
                    className="flex-1 h-9 px-3 border border-[#D6CFC4] text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (pImageUrlInput.trim()) {
                        setPImages((prev) => [...prev, pImageUrlInput.trim()]);
                        setPImageUrlInput('');
                      }
                    }}
                    className="px-3 h-9 border border-[#1C1917] text-xs font-medium cursor-pointer"
                  >
                    Add URL
                  </button>
                </div>

                {pImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {pImages.map((img, i) => (
                      <div key={i} className="relative w-16 h-16 border border-[#E7E1D8]">
                        <ResilientImage src={img} alt="Preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setPImages((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#1C1917] text-white text-xs flex items-center justify-center cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Featured Collections */}
              <div>
                <div className="text-xs font-medium text-[#57534E] mb-2">Assign to Featured Collections</div>
                <div className="flex flex-wrap gap-3">
                  {FEATURED_COLLECTION_OPTIONS.map((col) => {
                    const checked = pCollections.includes(col);
                    return (
                      <label key={col} className="inline-flex items-center gap-1.5 text-xs text-[#1C1917] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setPCollections((prev) =>
                              checked ? prev.filter((c) => c !== col) : [...prev, col]
                            )
                          }
                        />
                        <span>{col}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pVisible}
                  onChange={(e) => setPVisible(e.target.checked)}
                />
                <span>Visible on customer storefront</span>
              </label>

              <div className="pt-4 border-t border-[#E7E1D8] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 border border-[#D6CFC4] bg-white text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-6 py-2 bg-[#8C2D19] text-white text-xs font-medium cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Product Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E7E1D8] max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#1C1917]">Delete Product?</h3>
            <p className="text-sm text-[#57534E]">
              Are you sure you want to permanently delete <span className="font-semibold text-[#1C1917]">{deleteTarget.title}</span>? This cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border border-[#D6CFC4] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProduct}
                className="px-4 py-2 bg-[#DC2626] text-white text-xs font-medium cursor-pointer"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Status Update Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF9F6] border border-[#E7E1D8] max-w-lg w-full shadow-2xl">
            <div className="px-6 py-4 bg-white border-b border-[#E7E1D8] flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#1C1917]">
                  Update Order {editingOrder.order_number}
                </h3>
                <p className="text-xs text-[#78716C]">{editingOrder.customer_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="p-1.5 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateOrderStatus} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Delivery Status</label>
                  <select
                    value={oStatus}
                    onChange={(e) => setOStatus(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm"
                  >
                    {DELIVERY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Payment Status</label>
                  <select
                    value={oPaymentStatus}
                    onChange={(e) => setOPaymentStatus(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                    <option value="Pending (COD)">Pending (COD)</option>
                    <option value="Refunded">Refunded</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Courier Partner</label>
                  <input
                    value={oCourier}
                    onChange={(e) => setOCourier(e.target.value)}
                    placeholder="e.g. BlueDart Priority"
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Tracking Number</label>
                  <input
                    value={oTracking}
                    onChange={(e) => setOTracking(e.target.value)}
                    placeholder="e.g. BD88492014IN"
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Delivery / Tracking Note</label>
                <textarea
                  rows={2}
                  value={oNotes}
                  onChange={(e) => setONotes(e.target.value)}
                  placeholder="Visible on customer Track Order timeline"
                  className="w-full p-3 border border-[#D6CFC4] bg-white text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 border border-[#D6CFC4] bg-white text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOrder}
                  className="px-5 py-2 bg-[#8C2D19] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>{savingOrder ? 'Syncing...' : 'Save & Sync Tracking'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
