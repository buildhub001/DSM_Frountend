import { Check, Heart, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatINR } from '../lib/api';
import type { Product } from '../types';
import { ResilientImage } from './ResilientImage';

interface ProductModalProps {
  product: Product | null;
  isWishlisted: boolean;
  onClose: () => void;
  onAddToCart: (productId: number, variant: string, quantity: number) => Promise<void>;
  onToggleWishlist: (productId: number) => Promise<void>;
}

export function ProductModal({
  product,
  isWishlisted,
  onClose,
  onAddToCart,
  onToggleWishlist,
}: ProductModalProps) {
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedImage(0);
      setSelectedVariant(product.variants[0] || 'Standard');
      setQuantity(1);
      setAddedFeedback(false);
    }
  }, [product]);

  if (!product) return null;

  const effectivePrice = product.discountPrice ?? product.price;
  const hasDiscount = product.discountPrice !== null && product.discountPrice < product.price;
  const outOfStock = product.stock <= 0;

  const handleAdd = async () => {
    if (outOfStock) return;
    setAdding(true);
    try {
      await onAddToCart(product.id, selectedVariant || product.variants[0] || 'Standard', quantity);
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 1800);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FAF9F6] w-full max-w-4xl max-h-[90vh] overflow-y-auto border border-[#E7E1D8] shadow-2xl grid grid-cols-1 md:grid-cols-2">
        <div className="bg-[#F3EFE8] p-6 flex flex-col justify-between">
          <div className="aspect-[4/3] w-full overflow-hidden bg-white border border-[#E7E1D8]">
            <ResilientImage
              src={product.images[selectedImage] || product.images[0]}
              alt={product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-3 mt-4">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  className={`w-16 h-16 overflow-hidden border transition-all cursor-pointer ${
                    selectedImage === idx ? 'border-[#8C2D19] ring-1 ring-[#8C2D19]' : 'border-[#D6CFC4] opacity-75'
                  }`}
                >
                  <ResilientImage src={img} alt={`${product.title} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="text-xs text-[#78716C] tracking-wide">
                {product.categoryName} · {product.subcategoryName}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product view"
                className="p-1.5 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-2 leading-tight">
              {product.title}
            </h2>

            <div className="mt-3 flex items-baseline gap-3">
              <span className="text-xl font-semibold tabular-nums text-[#1C1917]">
                {formatINR(effectivePrice)}
              </span>
              {hasDiscount && (
                <span className="text-sm tabular-nums text-[#78716C] line-through">
                  {formatINR(product.price)}
                </span>
              )}
              <span className="text-xs font-mono text-[#57534E]">
                {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
              </span>
            </div>

            <p className="mt-4 text-sm text-[#44403C] leading-relaxed">{product.description}</p>

            {product.fabricDetails && (
              <div className="mt-4 pt-4 border-t border-[#E7E1D8] text-xs text-[#57534E]">
                <span className="font-semibold text-[#1C1917]">Material & Craft: </span>
                {product.fabricDetails}
              </div>
            )}

            <div className="mt-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-2">
                Select Size / Variant
              </label>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant}
                    type="button"
                    onClick={() => setSelectedVariant(variant)}
                    className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                      selectedVariant === variant
                        ? 'border-[#1C1917] bg-[#1C1917] text-white'
                        : 'border-[#D6CFC4] bg-white text-[#1C1917] hover:border-[#1C1917]'
                    }`}
                  >
                    {variant}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5">
                  Quantity
                </label>
                <div className="inline-flex items-center border border-[#D6CFC4] bg-white h-10">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="px-3 h-full text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center text-sm font-mono tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(product.stock || 10, q + 1))}
                    aria-label="Increase quantity"
                    className="px-3 h-full text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {product.sku && (
                <div className="pt-5 text-xs font-mono text-[#78716C]">SKU: {product.sku}</div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-[#E7E1D8] flex items-center gap-3">
            <button
              type="button"
              disabled={outOfStock || adding}
              onClick={handleAdd}
              className="flex-1 h-11 px-6 bg-[#8C2D19] hover:bg-[#732312] disabled:bg-[#D6CFC4] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Added to Bag</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>{outOfStock ? 'Sold Out' : adding ? 'Adding...' : 'Add to Shopping Bag'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label="Toggle wishlist"
              className={`h-11 w-11 border flex items-center justify-center transition-colors cursor-pointer ${
                isWishlisted
                  ? 'border-[#8C2D19] bg-[#8C2D19]/5 text-[#8C2D19]'
                  : 'border-[#D6CFC4] bg-white text-[#57534E] hover:border-[#1C1917]'
              }`}
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
