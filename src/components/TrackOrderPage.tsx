import { Check, Package, Search, Truck, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, formatINR } from '../lib/api';
import type { TrackedOrder } from '../types';
import { ResilientImage } from './ResilientImage';

const TRACKING_STEPS = [
  'Order Placed',
  'Packed / Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

interface TrackOrderPageProps {
  initialOrderNumber?: string;
}

export function TrackOrderPage({ initialOrderNumber = '' }: TrackOrderPageProps) {
  const [query, setQuery] = useState(initialOrderNumber || '#ORD-1024');
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchOrder = async (orderNum: string) => {
    const clean = orderNum.trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ order: TrackedOrder }>(`/orders/track/${encodeURIComponent(clean)}`);
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const target = initialOrderNumber || '#ORD-1024';
    setQuery(target);
    fetchOrder(target);
  }, [initialOrderNumber]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrder(query);
  };

  const currentStepIndex = order
    ? TRACKING_STEPS.findIndex((s) => s.toLowerCase() === order.deliveryStatus.toLowerCase())
    : -1;
  const isCancelled = order?.deliveryStatus === 'Cancelled';

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-8 py-10 sm:py-14">
      <div className="border-b border-[#E7E1D8] pb-6">
        <div className="text-xs uppercase tracking-[0.16em] text-[#8C2D19] font-semibold">
          Fulfilment & Logistics
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
          Track Your Boutique Order
        </h1>
        <p className="text-sm text-[#57534E] mt-1.5">
          Enter your Order Tracking ID (for example <span className="font-mono text-[#1C1917]">#ORD-1024</span> or{' '}
          <span className="font-mono text-[#1C1917]">#ORD-1023</span>) to view live dispatch milestones.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-3 max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter Order ID (e.g. #ORD-1024)"
              className="w-full h-11 pl-10 pr-4 border border-[#D6CFC4] bg-white text-sm font-mono focus:outline-none focus:border-[#8C2D19]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-11 px-6 bg-[#1C1917] hover:bg-[#8C2D19] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? 'Checking...' : 'Track Order'}
          </button>
        </form>
      </div>

      {error && (
        <div className="mt-8 border border-[#DC2626]/30 bg-white p-6 text-sm text-[#DC2626]">{error}</div>
      )}

      {order && (
        <div className="mt-8 space-y-8">
          {/* Summary Bar */}
          <div className="bg-white border border-[#E7E1D8] p-6 grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <div className="text-xs text-[#78716C]">Order Tracking ID</div>
              <div className="font-mono text-base font-semibold text-[#1C1917] mt-0.5">{order.orderNumber}</div>
            </div>
            <div>
              <div className="text-xs text-[#78716C]">Current Status</div>
              <div
                className={`text-sm font-semibold mt-0.5 ${
                  isCancelled
                    ? 'text-[#DC2626]'
                    : order.deliveryStatus === 'Delivered'
                      ? 'text-[#16A34A]'
                      : 'text-[#8C2D19]'
                }`}
              >
                {order.deliveryStatus}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#78716C]">Payment</div>
              <div className="text-sm font-medium text-[#1C1917] mt-0.5">
                {order.paymentMethod} · {order.paymentStatus}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#78716C]">Total Amount</div>
              <div className="text-base font-semibold tabular-nums text-[#1C1917] mt-0.5">
                {formatINR(order.grandTotal)}
              </div>
            </div>
          </div>

          {/* Step-by-step Visual Tracker */}
          <div className="bg-white border border-[#E7E1D8] p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-[#1C1917] mb-6">
              Delivery Progress
            </h2>

            {isCancelled ? (
              <div className="flex items-center gap-3 p-4 border border-[#DC2626]/30 bg-[#DC2626]/5 text-[#DC2626]">
                <XCircle className="w-5 h-5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">Order Cancelled</div>
                  <div className="text-xs mt-0.5">{order.deliveryNotes || 'This order was cancelled.'}</div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
                {TRACKING_STEPS.map((stepLabel, idx) => {
                  const completed = currentStepIndex >= idx;
                  const active = currentStepIndex === idx;
                  return (
                    <div key={stepLabel} className="relative flex sm:flex-col items-center sm:items-start gap-3">
                      <div className="flex items-center w-auto sm:w-full">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center border text-xs font-mono shrink-0 transition-colors ${
                            completed
                              ? 'bg-[#8C2D19] border-[#8C2D19] text-white'
                              : 'bg-[#FAF9F6] border-[#D6CFC4] text-[#78716C]'
                          }`}
                        >
                          {completed ? <Check className="w-4 h-4" /> : idx + 1}
                        </div>
                        {idx < TRACKING_STEPS.length - 1 && (
                          <div
                            className={`hidden sm:block h-[2px] flex-1 mx-2 ${
                              currentStepIndex > idx ? 'bg-[#8C2D19]' : 'bg-[#E7E1D8]'
                            }`}
                          />
                        )}
                      </div>
                      <div>
                        <div
                          className={`text-sm font-medium ${
                            active ? 'text-[#8C2D19] font-semibold' : completed ? 'text-[#1C1917]' : 'text-[#78716C]'
                          }`}
                        >
                          {stepLabel}
                        </div>
                        {active && (
                          <div className="text-[11px] text-[#78716C] mt-0.5">Current milestone</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {(order.courierName || order.trackingNumber || order.deliveryNotes) && (
              <div className="mt-6 pt-5 border-t border-[#E7E1D8] grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="text-xs text-[#78716C] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" />
                    <span>Courier & Tracking</span>
                  </div>
                  <div className="font-medium text-[#1C1917] mt-1 font-mono text-xs">
                    {order.courierName || 'Atelier Dispatch'}{' '}
                    {order.trackingNumber ? `· ${order.trackingNumber}` : ''}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#78716C]">Destination</div>
                  <div className="font-medium text-[#1C1917] mt-1">{order.destination || 'India'}</div>
                </div>
                <div>
                  <div className="text-xs text-[#78716C]">Latest Atelier Note</div>
                  <div className="text-[#44403C] mt-1 text-xs leading-relaxed">
                    {order.deliveryNotes || 'Preparing parcel for dispatch.'}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Items Ordered */}
            <div className="bg-white border border-[#E7E1D8] p-6">
              <h3 className="font-display text-xl font-semibold text-[#1C1917] mb-4 flex items-center gap-2">
                <Package className="w-4 h-4 text-[#8C2D19]" />
                <span>Ordered Items</span>
              </h3>
              <div className="divide-y divide-[#F3EFE8]">
                {order.items.map((item) => (
                  <div key={item.id} className="py-3 flex items-center gap-3">
                    <ResilientImage
                      src={item.product_image}
                      alt={item.product_title}
                      className="w-14 h-16 object-cover border border-[#E7E1D8] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-[#1C1917] truncate">{item.product_title}</div>
                      <div className="text-xs text-[#78716C] mt-0.5">
                        {item.variant} · Qty {item.quantity}
                      </div>
                    </div>
                    <div className="text-sm font-semibold tabular-nums text-[#1C1917]">
                      {formatINR(item.total_price)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chronological Timeline */}
            <div className="bg-white border border-[#E7E1D8] p-6">
              <h3 className="font-display text-xl font-semibold text-[#1C1917] mb-4">
                Status Timeline
              </h3>
              <div className="space-y-4">
                {order.history.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-[#8C2D19] mt-1.5 shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-[#1C1917]">{entry.status}</div>
                      <div className="text-xs text-[#57534E] mt-0.5">{entry.note}</div>
                      <div className="text-[11px] font-mono text-[#A8A29E] mt-0.5">
                        {new Date(entry.created_at + 'Z').toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
