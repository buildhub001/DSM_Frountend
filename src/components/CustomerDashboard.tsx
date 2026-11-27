import { Heart, MapPin, Package, Plus, ShoppingBag, Trash2, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, formatINR } from '../lib/api';
import type { Address, OrderRecord, Product, User } from '../types';
import { ResilientImage } from './ResilientImage';

interface CustomerDashboardProps {
  user: User;
  addresses: Address[];
  wishlist: Product[];
  onRefreshAccount: () => Promise<void>;
  onToggleWishlist: (productId: number) => Promise<void>;
  onQuickAdd: (product: Product) => Promise<void>;
  onTrackOrder: (orderNumber: string) => void;
}

export function CustomerDashboard({
  user,
  addresses,
  wishlist,
  onRefreshAccount,
  onToggleWishlist,
  onQuickAdd,
  onTrackOrder,
}: CustomerDashboardProps) {
  const [activeTab, setActiveTab] = useState<'orders' | 'wishlist' | 'addresses' | 'profile'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Profile form
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [profileMsg, setProfileMsg] = useState('');

  // New Address form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrName, setAddrName] = useState(user.name);
  const [addrPhone, setAddrPhone] = useState(user.phone || '');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');

  useEffect(() => {
    setName(user.name);
    setEmail(user.email || '');
    setPhone(user.phone || '');
  }, [user]);

  useEffect(() => {
    const loadOrders = async () => {
      setLoadingOrders(true);
      try {
        const res = await api.get<{ orders: OrderRecord[] }>('/orders/my');
        setOrders(res.orders);
      } catch {
        setOrders([]);
      } finally {
        setLoadingOrders(false);
      }
    };
    loadOrders();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      await api.put('/auth/profile', { name, email, phone });
      await onRefreshAccount();
      setProfileMsg('Profile updated successfully.');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/auth/addresses', {
      fullName: addrName,
      phone: addrPhone,
      street,
      city,
      state,
      pincode,
      isDefault: addresses.length === 0,
    });
    setStreet('');
    setCity('');
    setState('');
    setPincode('');
    setShowAddrForm(false);
    await onRefreshAccount();
  };

  const handleDeleteAddress = async (id: number) => {
    await api.delete(`/auth/addresses/${id}`);
    await onRefreshAccount();
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-12">
      <div className="border-b border-[#E7E1D8] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.16em] text-[#8C2D19] font-semibold">
            Customer Account
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
            {user.name}
          </h1>
          <p className="text-xs text-[#78716C] mt-1">
            {[user.email, user.phone].filter(Boolean).join(' · ')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'wishlist', label: `Wishlist (${wishlist.length})`, icon: Heart },
            { id: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
            { id: 'profile', label: 'Profile', icon: UserIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#1C1917] border-[#1C1917] text-white'
                    : 'bg-white border-[#D6CFC4] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'orders' && (
        <div className="mt-8 space-y-5">
          {loadingOrders ? (
            <div className="text-sm text-[#78716C]">Loading your order history...</div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-[#E7E1D8] p-10 text-center">
              <p className="font-display text-2xl text-[#1C1917]">No orders placed yet</p>
              <p className="text-sm text-[#78716C] mt-1">
                Once you place an order, you can track its live delivery milestones here.
              </p>
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="bg-white border border-[#E7E1D8] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F3EFE8]">
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <span className="font-mono font-semibold text-[#1C1917]">{ord.order_number}</span>
                    <span className="text-[#78716C]">·</span>
                    <span className="text-xs text-[#78716C]">
                      {new Date(ord.created_at + 'Z').toLocaleDateString()}
                    </span>
                    <span className="text-[#78716C]">·</span>
                    <span className="text-xs font-medium text-[#8C2D19]">{ord.delivery_status}</span>
                    <span className="text-[#78716C]">·</span>
                    <span className="text-xs text-[#57534E]">
                      {ord.payment_method} ({ord.payment_status})
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="text-base font-semibold tabular-nums text-[#1C1917]">
                      {formatINR(ord.grand_total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTrackOrder(ord.order_number)}
                      className="px-3.5 py-1.5 border border-[#1C1917] text-xs font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-white transition-colors cursor-pointer"
                    >
                      Track Delivery
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {ord.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <ResilientImage
                        src={item.product_image}
                        alt={item.product_title}
                        className="w-12 h-14 object-cover border border-[#E7E1D8] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-[#1C1917] truncate">{item.product_title}</div>
                        <div className="text-xs text-[#78716C]">
                          {item.variant} · Qty {item.quantity}
                        </div>
                      </div>
                      <div className="text-sm tabular-nums font-medium text-[#1C1917]">
                        {formatINR(item.total_price)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'wishlist' && (
        <div className="mt-8">
          {wishlist.length === 0 ? (
            <div className="bg-white border border-[#E7E1D8] p-10 text-center">
              <p className="font-display text-2xl text-[#1C1917]">Your wishlist is empty</p>
              <p className="text-sm text-[#78716C] mt-1">
                Save your favourite silk weaves, cottons, and temple jewellery for later.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {wishlist.map((p) => (
                <div key={p.id} className="bg-white border border-[#E7E1D8] flex flex-col justify-between">
                  <div>
                    <div className="aspect-[4/3] bg-[#F3EFE8] overflow-hidden">
                      <ResilientImage src={p.images[0]} alt={p.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-4">
                      <div className="text-xs text-[#78716C]">
                        {p.categoryName} · {p.subcategoryName}
                      </div>
                      <div className="text-sm font-semibold text-[#1C1917] mt-1">{p.title}</div>
                      <div className="text-sm font-semibold tabular-nums text-[#1C1917] mt-2">
                        {formatINR(p.discountPrice ?? p.price)}
                      </div>
                    </div>
                  </div>
                  <div className="px-4 pb-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => onQuickAdd(p)}
                      className="flex-1 h-9 bg-[#1C1917] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Move to Bag</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(p.id)}
                      aria-label="Remove from wishlist"
                      className="h-9 w-9 border border-[#D6CFC4] text-[#78716C] hover:text-[#DC2626] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'addresses' && (
        <div className="mt-8 space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">Saved Delivery Addresses</h2>
            <button
              type="button"
              onClick={() => setShowAddrForm((v) => !v)}
              className="px-4 py-2 bg-[#8C2D19] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Address</span>
            </button>
          </div>

          {showAddrForm && (
            <form onSubmit={handleAddAddress} className="bg-white border border-[#E7E1D8] p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                placeholder="Recipient Full Name"
                value={addrName}
                onChange={(e) => setAddrName(e.target.value)}
                className="h-10 px-3 border border-[#D6CFC4] text-sm"
              />
              <input
                required
                placeholder="Phone Number"
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                className="h-10 px-3 border border-[#D6CFC4] text-sm"
              />
              <input
                required
                placeholder="Street Address"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="sm:col-span-2 h-10 px-3 border border-[#D6CFC4] text-sm"
              />
              <input
                required
                placeholder="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-10 px-3 border border-[#D6CFC4] text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="State"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="h-10 px-3 border border-[#D6CFC4] text-sm"
                />
                <input
                  required
                  placeholder="Pincode"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="h-10 px-3 border border-[#D6CFC4] text-sm font-mono"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddrForm(false)}
                  className="px-4 py-2 border border-[#D6CFC4] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-[#1C1917] text-white text-xs font-medium cursor-pointer">
                  Save Address
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div key={addr.id} className="bg-white border border-[#E7E1D8] p-5 flex justify-between gap-4">
                <div className="text-sm">
                  <div className="font-semibold text-[#1C1917]">
                    {addr.full_name} {addr.is_default ? '· Default' : ''}
                  </div>
                  <div className="text-xs text-[#57534E] mt-1">{addr.street}</div>
                  <div className="text-xs text-[#57534E]">
                    {addr.city}, {addr.state} - <span className="font-mono">{addr.pincode}</span>
                  </div>
                  <div className="text-xs text-[#78716C] mt-1">Phone: {addr.phone}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  aria-label="Delete address"
                  className="text-[#78716C] hover:text-[#DC2626] self-start p-1 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="mt-8 bg-white border border-[#E7E1D8] p-6 max-w-lg space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">Personal Details</h2>
          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">Full Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-10 px-3 border border-[#D6CFC4] text-sm"
            />
          </div>
          {profileMsg && <p className="text-xs text-[#16A34A] font-medium">{profileMsg}</p>}
          <button type="submit" className="px-6 py-2.5 bg-[#1C1917] text-white text-xs font-medium cursor-pointer">
            Save Changes
          </button>
        </form>
      )}
    </main>
  );
}
