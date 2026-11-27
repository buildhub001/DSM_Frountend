import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { api, formatINR } from '../lib/api';
import type { Category, SiteSettings, User } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { ResilientImage } from './ResilientImage';

interface Suggestion {
  id: number;
  title: string;
  slug: string;
  price: number;
  discountPrice: number | null;
  image: string;
  categoryName: string;
  subcategoryName: string;
}

interface HeaderProps {
  categories: Category[];
  settings?: Partial<SiteSettings>;
  user: User | null;
  cartCount: number;
  wishlistCount: number;
  activeCategory: string;
  showCategoryStrip: boolean;
  onNavigate: (view: 'home' | 'track' | 'account' | 'admin') => void;
  onSelectCategory: (category: string, subcategory?: string, scrollToCatalog?: boolean) => void;
  onOpenProduct: (id: number) => void;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Header({
  categories,
  settings,
  user,
  cartCount,
  wishlistCount,
  activeCategory,
  showCategoryStrip,
  onNavigate,
  onSelectCategory,
  onOpenProduct,
  onOpenCart,
  onOpenAuth,
  onLogout,
}: HeaderProps) {
  const [showPromo, setShowPromo] = useState(true);
  const [openCatDropdownId, setOpenCatDropdownId] = useState<number | null>(null);
  const [expandedMobileCatId, setExpandedMobileCatId] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const storeName = settings?.store_name || 'DSM';
  const announcementText =
    settings?.announcement_text ||
    'Complimentary insured shipping above ₹4,999 · Use code ANAYA10 for 10% off';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSuggestions([]);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (stripRef.current && !stripRef.current.contains(e.target as Node)) {
        setOpenCatDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get<{ suggestions: Suggestion[] }>(
          `/products/suggest?q=${encodeURIComponent(q)}`
        );
        setSuggestions(res.suggestions);
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#E7E1D8]">
      {showPromo && announcementText && (
        <div className="bg-[#1C1917] text-[#FAF9F6] h-8 px-4 flex items-center justify-between text-xs tracking-wide">
          <div className="w-6 shrink-0" />
          <p className="truncate text-center font-medium">{announcementText}</p>
          <button
            type="button"
            onClick={() => setShowPromo(false)}
            aria-label="Dismiss announcement"
            className="p-1 text-[#A8A29E] hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Search & Utility Bar (Inspired by attached layout) */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 -ml-2 text-[#1C1917] hover:text-[#8C2D19] cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectCategory('', '', false);
              onNavigate('home');
            }}
            className="font-display text-2xl sm:text-[27px] font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {storeName}
          </button>
        </div>

        {/* Prominent Live Auto-Suggest Search Input */}
        <div ref={searchRef} className="relative flex-1 max-w-2xl hidden md:block">
          <div className="flex items-center border border-[#D6CFC4] focus-within:border-[#8C2D19] bg-white rounded-md px-3 h-10 transition-colors">
            <Search className="w-4 h-4 text-[#78716C] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for Kanchi Silk, Cotton, Kurtis, Jewellery and More..."
              className="w-full bg-transparent px-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSuggestions([]);
                }}
                aria-label="Clear search"
                className="text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-[#E7E1D8] shadow-xl z-50 max-h-96 overflow-y-auto">
              {searching ? (
                <div className="p-4 text-xs text-[#78716C]">Searching boutique catalog...</div>
              ) : suggestions.length === 0 ? (
                <div className="p-4 text-sm text-[#78716C]">No pieces matched "{searchQuery}".</div>
              ) : (
                <div className="divide-y divide-[#F3EFE8]">
                  {suggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onOpenProduct(item.id);
                        setSuggestions([]);
                        setSearchQuery('');
                      }}
                      className="w-full flex items-center gap-3 p-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                    >
                      <ResilientImage
                        src={item.image}
                        alt={item.title}
                        className="w-12 h-12 object-cover shrink-0 bg-[#F3EFE8]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs text-[#78716C] truncate">
                          {item.categoryName} · {item.subcategoryName}
                        </div>
                        <div className="text-sm font-medium text-[#1C1917] truncate">{item.title}</div>
                      </div>
                      <div className="text-sm font-semibold tabular-nums text-[#1C1917] shrink-0">
                        {formatINR(item.discountPrice ?? item.price)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('track')}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-10 text-xs font-medium text-[#57534E] hover:text-[#8C2D19] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Truck className="w-4 h-4" strokeWidth={1.75} />
            <span>Track Order</span>
          </button>

          <div ref={accountRef} className="relative">
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onOpenAuth();
                } else {
                  setAccountMenuOpen((prev) => !prev);
                }
              }}
              className="flex items-center gap-1.5 px-2.5 h-10 text-sm font-medium text-[#1C1917] hover:text-[#8C2D19] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserIcon className="w-4 h-4" strokeWidth={1.75} />
              <span className="max-w-[100px] truncate">
                {user ? user.name.split(' ')[0] : 'Login'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>

            {user && accountMenuOpen && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-white border border-[#E7E1D8] shadow-xl py-1.5 z-50">
                <div className="px-4 py-2 border-b border-[#F3EFE8]">
                  <div className="text-sm font-semibold text-[#1C1917] truncate">{user.name}</div>
                  <div className="text-xs text-[#78716C] truncate">{user.email || user.phone}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('account');
                    setAccountMenuOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-[#1C1917] hover:bg-[#FAF9F6] cursor-pointer"
                >
                  My Account & Orders
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('track');
                    setAccountMenuOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-[#1C1917] hover:bg-[#FAF9F6] cursor-pointer"
                >
                  Track Order
                </button>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('admin');
                      setAccountMenuOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-sm font-medium text-[#8C2D19] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    Admin Dashboard
                  </button>
                )}
                <div className="border-t border-[#F3EFE8] mt-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      setAccountMenuOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-[#78716C] hover:text-[#DC2626] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (!user) onOpenAuth();
              else onNavigate('account');
            }}
            aria-label="Wishlist"
            className="relative p-2 text-[#1C1917] hover:text-[#8C2D19] transition-colors cursor-pointer"
          >
            <Heart className="w-5 h-5" strokeWidth={1.75} />
            {wishlistCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#8C2D19] text-white text-[10px] font-mono font-medium flex items-center justify-center tabular-nums">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Cart"
            className="relative flex items-center gap-1.5 px-2.5 h-10 text-sm font-medium text-[#1C1917] hover:text-[#8C2D19] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#1C1917] text-white text-[10px] font-mono font-medium flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Category Icon Bar (Zero-scrollbar responsive grid on mobile + animated flex strip on desktop) */}
      {showCategoryStrip && (
        <div ref={stripRef} className="border-t border-[#E7E1D8] bg-white">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-8 grid grid-cols-3 sm:grid-cols-6 lg:flex lg:flex-wrap lg:items-stretch lg:justify-center gap-1 sm:gap-3 lg:gap-8 py-1 lg:py-0">
            {/* For You / All Products Icon Tile */}
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.95 }}
              transition={{ duration: 0.18 }}
              onClick={() => {
                onSelectCategory('', '', true);
                setOpenCatDropdownId(null);
              }}
              className={`relative group flex flex-col items-center justify-center py-2 lg:py-2.5 px-1.5 sm:px-2 transition-colors cursor-pointer ${
                activeCategory === ''
                  ? 'text-[#8C2D19]'
                  : 'text-[#44403C] hover:text-[#1C1917]'
              }`}
            >
              <div
                className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center transition-colors ${
                  activeCategory === ''
                    ? 'bg-[#8C2D19]/10'
                    : 'bg-[#F3EFE8]/80 group-hover:bg-[#F3EFE8]'
                }`}
              >
                <CategoryIcon iconKey="all" active={activeCategory === ''} className="w-5 h-5" />
              </div>
              <span className="text-[11px] sm:text-xs font-medium mt-1 sm:mt-1.5 whitespace-nowrap">For You</span>
              {activeCategory === '' && (
                <motion.span
                  layoutId="headerCategoryActiveBar"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute bottom-0 left-3 right-3 h-0.5 bg-[#8C2D19]"
                />
              )}
            </motion.button>

            {categories.map((cat, index) => {
              const isActive = activeCategory === cat.name;
              const isDropdownOpen = openCatDropdownId === cat.id;

              return (
                <div key={cat.id} className="relative">
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: index * 0.04 }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      onSelectCategory(cat.name, '', true);
                      setOpenCatDropdownId((prev) =>
                        cat.subcategories.length > 0 ? (prev === cat.id ? null : cat.id) : null
                      );
                    }}
                    className={`relative w-full group flex flex-col items-center justify-center py-2 lg:py-2.5 px-1 sm:px-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[#8C2D19]'
                        : 'text-[#44403C] hover:text-[#1C1917]'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center transition-colors ${
                        isActive
                          ? 'bg-[#8C2D19]/10'
                          : 'bg-[#F3EFE8]/80 group-hover:bg-[#F3EFE8]'
                      }`}
                    >
                      <CategoryIcon iconKey={cat.icon} active={isActive} className="w-5 h-5" />
                    </div>
                    <div className="flex items-center justify-center gap-0.5 mt-1 sm:mt-1.5 max-w-full">
                      <span className="text-[11px] sm:text-xs font-medium truncate sm:whitespace-nowrap">
                        {cat.name}
                      </span>
                      {cat.subcategories.length > 0 && (
                        <ChevronDown
                          className={`w-3 h-3 shrink-0 opacity-60 transition-transform duration-200 ${
                            isDropdownOpen ? 'rotate-180' : ''
                          }`}
                        />
                      )}
                    </div>
                    {isActive && (
                      <motion.span
                        layoutId="headerCategoryActiveBar"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute bottom-0 left-3 right-3 h-0.5 bg-[#8C2D19]"
                      />
                    )}
                  </motion.button>

                  {isDropdownOpen && cat.subcategories.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.16 }}
                      className="fixed left-4 right-4 sm:left-auto sm:right-auto sm:w-64 lg:absolute lg:left-0 lg:top-full mt-0.5 bg-white border border-[#D6CFC4] shadow-2xl py-1.5 z-50"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat.name, '', true);
                          setOpenCatDropdownId(null);
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#8C2D19] hover:bg-[#FAF9F6] border-b border-[#F3EFE8] cursor-pointer"
                      >
                        All {cat.name}
                      </button>
                      {cat.subcategories.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onSelectCategory(cat.name, sub.name, true);
                            setOpenCatDropdownId(null);
                          }}
                          className="w-full text-left px-4 py-2.5 text-sm text-[#1C1917] hover:bg-[#F3EFE8] hover:text-[#8C2D19] transition-colors cursor-pointer"
                        >
                          {sub.name}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Search & Expandable Category Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E7E1D8] bg-[#FAF9F6] px-4 py-4 space-y-3 max-h-[75vh] overflow-y-auto">
          <div className="flex items-center border border-[#D6CFC4] bg-white rounded-md px-3 h-10">
            <Search className="w-4 h-4 text-[#78716C] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              className="w-full bg-transparent px-2 text-sm focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              onSelectCategory('', '', true);
              onNavigate('home');
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2 text-sm font-semibold text-[#1C1917]"
          >
            All Boutique Pieces
          </button>

          {categories.map((cat) => {
            const expanded = expandedMobileCatId === cat.id;
            return (
              <div key={cat.id} className="border-t border-[#E7E1D8] pt-2">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() =>
                    setExpandedMobileCatId((prev) => (prev === cat.id ? null : cat.id))
                  }
                  className="w-full flex items-center justify-between py-2 text-sm font-semibold text-[#1C1917]"
                >
                  <span className="flex items-center gap-2">
                    <CategoryIcon iconKey={cat.icon} className="w-4 h-4" />
                    <span>{cat.name}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#78716C] transition-transform duration-150 ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expanded && (
                  <div className="pl-6 pb-2 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.name, '', true);
                        onNavigate('home');
                        setMobileMenuOpen(false);
                      }}
                      className="block w-full text-left py-1 text-xs font-semibold text-[#8C2D19]"
                    >
                      All {cat.name}
                    </button>
                    {cat.subcategories.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat.name, sub.name, true);
                          onNavigate('home');
                          setMobileMenuOpen(false);
                        }}
                        className="block w-full text-left py-1 text-xs text-[#57534E] hover:text-[#8C2D19]"
                      >
                        {sub.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="border-t border-[#E7E1D8] pt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onNavigate('track');
                setMobileMenuOpen(false);
              }}
              className="text-sm font-medium text-[#8C2D19]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('admin');
                setMobileMenuOpen(false);
              }}
              className="text-xs text-[#78716C] underline"
            >
              Admin Portal
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
