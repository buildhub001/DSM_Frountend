import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { formatINR } from '../lib/api';
import type { CartState } from '../types';
import { ResilientImage } from './ResilientImage';

interface CartDrawerProps {
  open: boolean;
  cart: CartState;
  onClose: () => void;
  onUpdateQty: (itemId: number, quantity: number) => Promise<void>;
  onRemoveItem: (itemId: number) => Promise<void>;
  onApplyPromo: (code: string) => Promise<void>;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  cart,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyPromo,
  onCheckout,
}: CartDrawerProps) {
  const [promoInput, setPromoInput] = useState(cart.appliedPromo || '');
  const [promoError, setPromoError] = useState('');
  const [applying, setApplying] = useState(false);

  if (!open) return null;

  const handlePromoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    setPromoError('');
    setApplying(true);
    try {
      await onApplyPromo(promoInput.trim());
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'Unable to apply code.');
    } finally {
      setApplying(false);
    }
  };

  const remainingForFreeShipping = Math.max(0, cart.freeShippingThreshold - cart.subtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-md bg-[#FAF9F6] h-full flex flex-col border-l border-[#E7E1D8] shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E7E1D8] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#1C1917]" />
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
              Shopping Bag ({cart.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-2 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.items.length > 0 && (
          <div className="px-6 py-2.5 bg-[#F3EFE8] border-b border-[#E7E1D8] text-xs text-[#57534E]">
            {remainingForFreeShipping === 0
              ? 'Your order qualifies for complimentary insured shipping.'
              : `Add ${formatINR(remainingForFreeShipping)} more for complimentary insured shipping.`}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.items.length === 0 ? (
            <div className="py-20 text-center">
              <ShoppingBag className="w-10 h-10 text-[#A8A29E] mx-auto mb-3" strokeWidth={1.25} />
              <p className="font-display text-2xl text-[#1C1917]">Your bag is empty</p>
              <p className="text-sm text-[#78716C] mt-1">
                Explore our handwoven silks, cottons, and heirloom jewellery.
              </p>
            </div>
          ) : (
            cart.items.map((item) => (
              <div key={item.id} className="flex gap-4 pb-4 border-b border-[#E7E1D8]">
                <ResilientImage
                  src={item.image}
                  alt={item.title}
                  className="w-20 h-24 object-cover border border-[#E7E1D8] shrink-0 bg-white"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#1C1917] line-clamp-2">{item.title}</h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.title}`}
                        className="text-[#78716C] hover:text-[#DC2626] p-1 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="text-xs text-[#78716C] mt-0.5">{item.variant}</div>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[#D6CFC4] bg-white h-8">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="px-2.5 h-full text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center text-xs font-mono tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="px-2.5 h-full text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-sm font-semibold tabular-nums text-[#1C1917]">
                      {formatINR(item.unitPrice * item.quantity)}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="p-6 border-t border-[#E7E1D8] bg-white space-y-4">
            <form onSubmit={handlePromoSubmit} className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Promo code (e.g. ANAYA10)"
                className="flex-1 h-10 px-3 border border-[#D6CFC4] text-sm uppercase placeholder:normal-case focus:outline-none focus:border-[#8C2D19]"
              />
              <button
                type="submit"
                disabled={applying}
                className="px-4 h-10 border border-[#1C1917] text-xs font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-white transition-colors cursor-pointer"
              >
                {applying ? 'Checking...' : 'Apply'}
              </button>
            </form>
            {promoError && <p className="text-xs text-[#DC2626]">{promoError}</p>}
            {cart.appliedPromo && (
              <p className="text-xs text-[#16A34A] font-medium">
                Applied {cart.appliedPromo}: {cart.promoLabel}
              </p>
            )}

            <div className="space-y-1.5 text-sm pt-2 border-t border-[#F3EFE8]">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>Shipping</span>
                <span className="tabular-nums">
                  {cart.shippingFee === 0 ? 'Complimentary' : formatINR(cart.shippingFee)}
                </span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>Discount ({cart.appliedPromo})</span>
                  <span className="tabular-nums">-{formatINR(cart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-[#1C1917] pt-2 border-t border-[#E7E1D8]">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatINR(cart.grandTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full h-11 bg-[#8C2D19] hover:bg-[#732312] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
