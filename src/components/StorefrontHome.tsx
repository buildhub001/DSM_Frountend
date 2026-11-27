import { ArrowLeft, ArrowRight, ChevronDown, Heart, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { formatINR } from '../lib/api';
import type { Banner, Category, Product, SiteSettings } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { ResilientImage } from './ResilientImage';

interface StorefrontHomeProps {
  banners: Banner[];
  offerProducts: Product[];
  categories: Category[];
  featuredCollections: string[];
  settings?: Partial<SiteSettings>;
  products: Product[];
  loading: boolean;
  wishlistIds: Set<number>;
  activeCategory: string;
  activeSubcategory: string;
  activeCollection: string;
  sortBy: string;
  onSelectCategory: (cat: string, sub?: string, scrollToCatalog?: boolean) => void;
  onSelectCollection: (col: string) => void;
  onChangeSort: (sort: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => Promise<void>;
  onToggleWishlist: (productId: number) => Promise<void>;
  onNavigate: (view: 'home' | 'track' | 'account' | 'admin') => void;
}

export function StorefrontHome({
  banners,
  offerProducts,
  categories,
  featuredCollections,
  settings,
  products,
  loading,
  wishlistIds,
  activeCategory,
  activeSubcategory,
  activeCollection,
  sortBy,
  onSelectCategory,
  onSelectCollection,
  onChangeSort,
  onOpenProduct,
  onQuickAdd,
  onToggleWishlist,
  onNavigate,
}: StorefrontHomeProps) {
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [offerOffset, setOfferOffset] = useState(0);
  const [offerPaused, setOfferPaused] = useState(false);
  const [openDropdownCatId, setOpenDropdownCatId] = useState<number | null>(null);
  const dropdownBarRef = useRef<HTMLDivElement>(null);

  const activeBanners =
    banners.length > 0
      ? banners
      : [
          {
            id: 0,
            title: 'Heirloom Silks & Breathable Looms',
            subtitle:
              'Handwoven Kanchipuram zari silks, airy 120-count cottons, and contemporary silhouettes crafted for modern wardrobes.',
            cta_label: 'Explore Silk Collection',
            cta_link: 'Silk Collection',
            image_url: '/assets/images/hero_silk_atelier_1794652714873.jpg',
            is_active: 1,
            sort_order: 1,
          },
        ];

  const autoplayMs = Math.max(2500, Number(settings?.hero_autoplay_ms || 5000));
  const offerSliderEnabled = settings?.offer_slider_enabled !== 'false';
  const offerSliderTitle = settings?.offer_slider_title || 'Exclusive Boutique Offers';

  useEffect(() => {
    if (heroPaused || activeBanners.length <= 1) return;
    const id = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % activeBanners.length);
    }, autoplayMs);
    return () => clearInterval(id);
  }, [heroPaused, activeBanners.length, autoplayMs]);

  useEffect(() => {
    if (heroIndex >= activeBanners.length) {
      setHeroIndex(0);
    }
  }, [activeBanners.length, heroIndex]);

  useEffect(() => {
    if (offerPaused || offerProducts.length <= 1) return;
    const id = setInterval(() => {
      setOfferOffset((prev) => (prev + 1) % offerProducts.length);
    }, 4200);
    return () => clearInterval(id);
  }, [offerPaused, offerProducts.length]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownBarRef.current && !dropdownBarRef.current.contains(e.target as Node)) {
        setOpenDropdownCatId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const currentBanner = activeBanners[heroIndex] || activeBanners[0];

  const handleBannerCta = (ctaLink: string) => {
    if (featuredCollections.some((fc) => fc.toLowerCase() === ctaLink.toLowerCase())) {
      onSelectCollection(ctaLink);
    } else if (categories.some((c) => c.name.toLowerCase() === ctaLink.toLowerCase())) {
      onSelectCategory(ctaLink, '', true);
    }
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  // Build visible sliding window of 3 offer products
  const visibleOfferItems =
    offerProducts.length === 0
      ? []
      : Array.from({ length: Math.min(3, offerProducts.length) }).map(
          (_, i) => offerProducts[(offerOffset + i) % offerProducts.length]
        );

  return (
    <main>
      {/* Animated Hero Banner Carousel */}
      <section
        className="border-b border-[#E7E1D8] bg-[#F3EFE8]/60 overflow-hidden"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 lg:py-12 relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentBanner.id}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch"
            >
              <div className="lg:col-span-5 flex flex-col justify-center">
                <div className="text-xs uppercase tracking-[0.18em] text-[#8C2D19] font-semibold">
                  Curated Heritage Boutique
                </div>
                <h1
                  className="font-display text-4xl sm:text-5xl lg:text-[52px] font-semibold text-[#1C1917] leading-[1.08] mt-3"
                  style={{ textWrap: 'balance' }}
                >
                  {currentBanner.title}
                </h1>
                <p className="mt-4 text-base text-[#57534E] leading-relaxed max-w-lg">
                  {currentBanner.subtitle}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleBannerCta(currentBanner.cta_link || 'Silk Collection')}
                    className="px-6 py-3 bg-[#8C2D19] hover:bg-[#732312] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{currentBanner.cta_label}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCollection('New Arrivals');
                      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-5 py-3 border border-[#D6CFC4] bg-white hover:border-[#1C1917] text-[#1C1917] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View New Arrivals
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="aspect-[16/9] lg:h-[380px] w-full overflow-hidden border border-[#E7E1D8] bg-[#E7E1D8]">
                  <ResilientImage
                    src={currentBanner.image_url}
                    alt={currentBanner.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {activeBanners.length > 1 && (
            <div className="mt-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {activeBanners.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    onClick={() => setHeroIndex(idx)}
                    className={`h-2 transition-all cursor-pointer ${
                      heroIndex === idx ? 'w-8 bg-[#8C2D19]' : 'w-2 bg-[#D6CFC4] hover:bg-[#A8A29E]'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() =>
                    setHeroIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)
                  }
                  className="w-9 h-9 border border-[#D6CFC4] bg-white hover:border-[#1C1917] flex items-center justify-center cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setHeroIndex((prev) => (prev + 1) % activeBanners.length)}
                  className="w-9 h-9 border border-[#D6CFC4] bg-white hover:border-[#1C1917] flex items-center justify-center cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Offer Items Animated Slide Strip */}
      {offerSliderEnabled && visibleOfferItems.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          onMouseEnter={() => setOfferPaused(true)}
          onMouseLeave={() => setOfferPaused(false)}
          className="border-b border-[#E7E1D8] bg-white"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-9">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <div className="text-xs uppercase tracking-[0.16em] text-[#8C2D19] font-semibold">
                  Limited-Time Savings
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-0.5">
                  {offerSliderTitle}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setOfferOffset((prev) => (prev - 1 + offerProducts.length) % offerProducts.length)
                  }
                  aria-label="Previous offers"
                  className="w-9 h-9 border border-[#D6CFC4] hover:border-[#1C1917] flex items-center justify-center cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOfferOffset((prev) => (prev + 1) % offerProducts.length)}
                  aria-label="Next offers"
                  className="w-9 h-9 border border-[#D6CFC4] hover:border-[#1C1917] flex items-center justify-center cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={offerOffset}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 md:grid-cols-3 gap-6"
              >
                {visibleOfferItems.map((item) => {
                  const effective = item.discountPrice ?? item.price;
                  const savingsPct =
                    item.discountPrice && item.discountPrice < item.price
                      ? Math.round(((item.price - item.discountPrice) / item.price) * 100)
                      : 0;
                  return (
                    <div
                      key={item.id}
                      className="border border-[#E7E1D8] bg-[#FAF9F6] p-4 flex items-center gap-4 hover:border-[#8C2D19]/50 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenProduct(item)}
                        className="w-24 h-24 shrink-0 overflow-hidden bg-white border border-[#E7E1D8] cursor-pointer"
                      >
                        <ResilientImage
                          src={item.images[0]}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-[#8C2D19] font-semibold">
                          {savingsPct > 0 ? `Save ${savingsPct}%` : 'Special Offer'} · {item.subcategoryName}
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(item)}
                          className="text-left text-sm font-semibold text-[#1C1917] hover:text-[#8C2D19] line-clamp-2 mt-0.5 cursor-pointer"
                        >
                          {item.title}
                        </button>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="text-sm font-semibold tabular-nums text-[#1C1917]">
                              {formatINR(effective)}
                            </span>
                            {savingsPct > 0 && (
                              <span className="text-xs tabular-nums text-[#78716C] line-through">
                                {formatINR(item.price)}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onQuickAdd(item)}
                            className="px-2.5 py-1.5 text-[11px] font-medium bg-[#1C1917] hover:bg-[#8C2D19] text-white transition-colors cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.section>
      )}

      {/* Main Catalog Section */}
      <section id="catalog-section" className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10 sm:py-12 scroll-mt-32">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E7E1D8]">
          <div>
            <div className="text-xs uppercase tracking-[0.16em] text-[#78716C] font-medium">
              Collections & Catalog
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
              {activeSubcategory
                ? `${activeCategory} · ${activeSubcategory}`
                : activeCategory || activeCollection || 'All Boutique Pieces'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="sort-select" className="text-xs text-[#78716C] whitespace-nowrap">
              Sort by
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => onChangeSort(e.target.value)}
              className="h-10 px-3 border border-[#D6CFC4] bg-white text-sm text-[#1C1917] focus:outline-none focus:border-[#8C2D19]"
            >
              <option value="newest">Newest Additions</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Interactive Collection Tabs */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onSelectCollection('');
              onSelectCategory('', '', false);
              setOpenDropdownCatId(null);
            }}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !activeCollection && !activeCategory
                ? 'bg-[#1C1917] text-white'
                : 'bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            All Collections
          </button>
          {featuredCollections.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => {
                onSelectCollection(activeCollection === col ? '' : col);
                setOpenDropdownCatId(null);
              }}
              className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeCollection === col
                  ? 'bg-[#8C2D19] text-white'
                  : 'bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {col}
            </button>
          ))}
        </div>

        {/* Category Dropdown Filter Bar */}
        <div
          ref={dropdownBarRef}
          className="mt-4 pt-4 border-t border-[#E7E1D8]/70 flex flex-wrap items-center gap-2.5"
        >
          <button
            type="button"
            onClick={() => {
              onSelectCategory('', '', false);
              setOpenDropdownCatId(null);
            }}
            className={`h-10 px-4 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === ''
                ? 'border-[#1C1917] bg-[#1C1917] text-white'
                : 'border-[#D6CFC4] bg-white text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917]'
            }`}
          >
            All Categories
          </button>

          {categories.map((cat) => {
            const isSelectedCat = activeCategory === cat.name;
            const isOpen = openDropdownCatId === cat.id;

            return (
              <div key={cat.id} className="relative">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenDropdownCatId((prev) => (prev === cat.id ? null : cat.id))
                  }
                  className={`h-10 px-4 text-xs font-medium border inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelectedCat
                      ? 'border-[#8C2D19] bg-[#8C2D19] text-white'
                      : isOpen
                        ? 'border-[#1C1917] bg-[#F3EFE8] text-[#1C1917]'
                        : 'border-[#D6CFC4] bg-white text-[#1C1917] hover:border-[#1C1917]'
                  }`}
                >
                  <CategoryIcon iconKey={cat.icon} active={false} className="w-3.5 h-3.5" />
                  <span>
                    {isSelectedCat && activeSubcategory
                      ? `${cat.name}: ${activeSubcategory}`
                      : cat.name}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="absolute left-0 top-full mt-1 w-64 bg-white border border-[#D6CFC4] shadow-xl py-1.5 z-30">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.name, '', false);
                        setOpenDropdownCatId(null);
                      }}
                      className={`w-full text-left px-4 py-2 text-xs font-semibold uppercase tracking-wider border-b border-[#F3EFE8] transition-colors cursor-pointer ${
                        isSelectedCat && !activeSubcategory
                          ? 'bg-[#8C2D19]/10 text-[#8C2D19]'
                          : 'text-[#8C2D19] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      All {cat.name}
                    </button>
                    {cat.subcategories.map((sub) => {
                      const isSelectedSub = isSelectedCat && activeSubcategory === sub.name;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onSelectCategory(cat.name, sub.name, false);
                            setOpenDropdownCatId(null);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                            isSelectedSub
                              ? 'bg-[#F3EFE8] font-semibold text-[#8C2D19]'
                              : 'text-[#1C1917] hover:bg-[#FAF9F6] hover:text-[#8C2D19]'
                          }`}
                        >
                          {sub.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Product Grid with Scroll Reveal */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 mt-8">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="border border-[#E7E1D8] bg-white animate-pulse">
                <div className="aspect-[4/3] bg-[#F3EFE8]" />
                <div className="p-5 space-y-2.5">
                  <div className="h-3 w-1/3 bg-[#E7E1D8]" />
                  <div className="h-5 w-4/5 bg-[#E7E1D8]" />
                  <div className="h-4 w-1/4 bg-[#E7E1D8]" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="mt-10 border border-[#E7E1D8] bg-white p-12 text-center">
            <p className="font-display text-2xl text-[#1C1917]">No pieces match this selection</p>
            <p className="text-sm text-[#78716C] mt-1">
              Explore all handloom weaves or clear your active collection filters.
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('', '', false);
                onSelectCollection('');
              }}
              className="mt-5 px-5 py-2.5 bg-[#1C1917] text-white text-xs font-medium cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 mt-8">
            {products.map((product, idx) => {
              const effectivePrice = product.discountPrice ?? product.price;
              const hasDiscount = product.discountPrice !== null && product.discountPrice < product.price;
              const wishlisted = wishlistIds.has(product.id);
              const outOfStock = product.stock <= 0;

              return (
                <motion.article
                  key={product.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(idx % 3, 2) * 0.06,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="group border border-[#E7E1D8] bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3EFE8]">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product)}
                        className="w-full h-full block cursor-pointer"
                        aria-label={`View ${product.title}`}
                      >
                        <ResilientImage
                          src={product.images[0]}
                          alt={product.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product.id)}
                        aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                        className={`absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-white/90 border border-[#E7E1D8] transition-colors cursor-pointer ${
                          wishlisted ? 'text-[#8C2D19]' : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <div className="p-5 pb-3">
                      <div className="text-xs text-[#78716C] flex items-center gap-1.5 truncate">
                        <span>{product.categoryName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.subcategoryName}</span>
                        {product.featuredCollections[0] && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#8C2D19] font-medium">{product.featuredCollections[0]}</span>
                          </>
                        )}
                      </div>

                      <h3 className="mt-1.5 text-base font-semibold text-[#1C1917] leading-snug line-clamp-2">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="text-left hover:text-[#8C2D19] transition-colors cursor-pointer"
                        >
                          {product.title}
                        </button>
                      </h3>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3 border-t border-[#F3EFE8]">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[15px] font-semibold tabular-nums text-[#1C1917]">
                        {formatINR(effectivePrice)}
                      </span>
                      {hasDiscount && (
                        <span className="text-xs tabular-nums text-[#78716C] line-through">
                          {formatINR(product.price)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onQuickAdd(product)}
                      className="px-3.5 py-2 text-xs font-medium border border-[#1C1917] text-[#1C1917] hover:bg-[#1C1917] hover:text-white disabled:border-[#D6CFC4] disabled:text-[#A8A29E] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{outOfStock ? 'Sold Out' : 'Add to Bag'}</span>
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>

      {/* Heritage Craftsmanship Section with Scroll Animation */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="border-t border-[#E7E1D8] bg-[#F3EFE8]/50 py-14"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="text-xs uppercase tracking-[0.15em] text-[#8C2D19] font-semibold">01. Provenance</div>
            <h3 className="font-display text-2xl font-semibold text-[#1C1917] mt-1.5">
              Direct Loom Clusters
            </h3>
            <p className="text-sm text-[#57534E] mt-2 leading-relaxed">
              Every saree and handspun cotton yardage is sourced directly from weaving cooperatives in Kanchipuram, Varanasi, and Karaikudi.
            </p>
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.15em] text-[#8C2D19] font-semibold">02. Payments</div>
            <h3 className="font-display text-2xl font-semibold text-[#1C1917] mt-1.5">
              Stripe, Razorpay & COD
            </h3>
            <p className="text-sm text-[#57534E] mt-2 leading-relaxed">
              Encrypted online checkout supporting Razorpay UPI & Cards, Stripe global cards, alongside nationwide Cash on Delivery.
            </p>
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.15em] text-[#8C2D19] font-semibold">03. Fulfilment</div>
            <h3 className="font-display text-2xl font-semibold text-[#1C1917] mt-1.5">
              Live Milestone Tracking
            </h3>
            <p className="text-sm text-[#57534E] mt-2 leading-relaxed">
              Follow your parcel in real time from loom inspection and muslin wrapping through courier dispatch to doorstep delivery.
            </p>
          </div>
        </div>
      </motion.section>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E7E1D8] bg-[#FAF9F6] py-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="font-display text-xl font-semibold text-[#1C1917]">
              {settings?.store_name || 'DSM'}
            </div>
            <p className="text-xs text-[#78716C] mt-1">
              Traditional & Contemporary Fashion Boutique · Chennai · Varanasi · Jaipur
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#57534E]">
            <button
              type="button"
              onClick={() => onSelectCategory('Silk Collection', '', true)}
              className="hover:text-[#1C1917] cursor-pointer"
            >
              Silk Collection
            </button>
            <button
              type="button"
              onClick={() => onSelectCategory('Cotton Collection', '', true)}
              className="hover:text-[#1C1917] cursor-pointer"
            >
              Cotton Collection
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="hover:text-[#1C1917] cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="hover:text-[#8C2D19] cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}
