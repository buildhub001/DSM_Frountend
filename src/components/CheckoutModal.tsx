import { CheckCircle2, CreditCard, Lock, MapPin, ShieldCheck, Smartphone, Truck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, formatINR } from '../lib/api';
import type { Address, CartState, SiteSettings, User } from '../types';

interface CheckoutModalProps {
  open: boolean;
  cart: CartState;
  user: User | null;
  savedAddresses: Address[];
  settings?: Partial<SiteSettings>;
  onClose: () => void;
  onOrderCompleted: (orderNumber: string) => void;
}

type PaymentOption = 'Razorpay' | 'Stripe Online' | 'Cash on Delivery';

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutModal({
  open,
  cart,
  user,
  savedAddresses,
  settings,
  onClose,
  onOrderCompleted,
}: CheckoutModalProps) {
  const razorpayEnabled = settings?.razorpay_enabled !== 'false';
  const stripeEnabled = settings?.stripe_enabled !== 'false';
  const codEnabled = settings?.cod_enabled !== 'false';
  const storeName = settings?.store_name || 'DSM';

  const defaultPayment: PaymentOption = razorpayEnabled
    ? 'Razorpay'
    : stripeEnabled
      ? 'Stripe Online'
      : 'Cash on Delivery';

  const [step, setStep] = useState<'form' | 'stripe_sheet' | 'razorpay_sheet' | 'confirmed'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentOption>(defaultPayment);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Stripe sandbox modal state
  const [pendingStripeOrder, setPendingStripeOrder] = useState<{
    orderNumber: string;
    stripeSessionId: string;
    grandTotal: number;
  } | null>(null);
  const [stripeTab, setStripeTab] = useState<'card' | 'upi'>('card');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvc, setCardCvc] = useState('424');
  const [upiId, setUpiId] = useState('priya@okhdfcbank');

  // Razorpay sandbox modal state
  const [pendingRazorpayOrder, setPendingRazorpayOrder] = useState<{
    orderNumber: string;
    razorpayOrderId: string;
    razorpayKeyId: string;
    grandTotal: number;
  } | null>(null);
  const [rzpTab, setRzpTab] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [rzpUpi, setRzpUpi] = useState('customer@okicici');
  const [rzpBank, setRzpBank] = useState('HDFC Bank');

  const [confirmedOrderNumber, setConfirmedOrderNumber] = useState('');
  const [confirmedPaymentStatus, setConfirmedPaymentStatus] = useState('');

  useEffect(() => {
    if (open) {
      setStep('form');
      setError('');
      setPaymentMethod(defaultPayment);
      const def = savedAddresses.find((a) => a.is_default) || savedAddresses[0];
      if (def) {
        setName(def.full_name);
        setPhone(def.phone);
        setStreet(def.street);
        setCity(def.city);
        setState(def.state);
        setPincode(def.pincode);
      } else if (user) {
        setName(user.name || '');
        setPhone(user.phone || '');
      }
      if (user?.email) setEmail(user.email);
    }
  }, [open, user, savedAddresses, defaultPayment]);

  if (!open) return null;

  const fillSavedAddress = (addr: Address) => {
    setName(addr.full_name);
    setPhone(addr.phone);
    setStreet(addr.street);
    setCity(addr.city);
    setState(addr.state);
    setPincode(addr.pincode);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{
        orderNumber: string;
        paymentMethod: string;
        paymentStatus?: string;
        stripeMode?: 'live' | 'sandbox';
        stripeUrl?: string;
        stripeSessionId?: string;
        razorpayMode?: 'live' | 'sandbox';
        razorpayKeyId?: string;
        razorpayOrderId?: string;
        amountPaise?: number;
        grandTotal: number;
      }>('/checkout/create-order', {
        shippingAddress: { name, email, phone, street, city, state, pincode },
        paymentMethod,
        promoCode: cart.appliedPromo,
      });

      if (paymentMethod === 'Cash on Delivery') {
        setConfirmedOrderNumber(res.orderNumber);
        setConfirmedPaymentStatus(res.paymentStatus || 'Pending (COD)');
        setStep('confirmed');
        return;
      }

      if (paymentMethod === 'Razorpay') {
        if (res.razorpayMode === 'live' && res.razorpayKeyId && res.razorpayOrderId) {
          const loaded = await loadRazorpayCheckoutScript();
          const RazorpayCtor = (window as unknown as {
            Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
          }).Razorpay;

          if (loaded && RazorpayCtor) {
            const rzp = new RazorpayCtor({
              key: res.razorpayKeyId,
              amount: res.amountPaise || Math.round(res.grandTotal * 100),
              currency: 'INR',
              name: storeName,
              description: `Boutique Order ${res.orderNumber}`,
              order_id: res.razorpayOrderId,
              prefill: {
                name,
                email: email || undefined,
                contact: phone,
              },
              theme: { color: '#8C2D19' },
              handler: async (paymentResponse: {
                razorpay_order_id?: string;
                razorpay_payment_id?: string;
                razorpay_signature?: string;
              }) => {
                try {
                  const verify = await api.post<{
                    verified: boolean;
                    orderNumber: string;
                    paymentStatus: string;
                  }>('/checkout/verify-razorpay', {
                    orderNumber: res.orderNumber,
                    razorpay_order_id: paymentResponse.razorpay_order_id,
                    razorpay_payment_id: paymentResponse.razorpay_payment_id,
                    razorpay_signature: paymentResponse.razorpay_signature,
                    paymentLabel: 'Razorpay Checkout',
                  });
                  setConfirmedOrderNumber(verify.orderNumber);
                  setConfirmedPaymentStatus(verify.paymentStatus);
                  setStep('confirmed');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Razorpay signature verification failed.');
                }
              },
            });
            rzp.open();
            return;
          }
        }

        // Sandbox Razorpay sheet (works out-of-the-box without keys and ready to switch to live anytime)
        setPendingRazorpayOrder({
          orderNumber: res.orderNumber,
          razorpayOrderId: res.razorpayOrderId || '',
          razorpayKeyId: res.razorpayKeyId || 'rzp_test_anayahandloom',
          grandTotal: res.grandTotal,
        });
        setStep('razorpay_sheet');
        return;
      }

      // Stripe Online
      if (res.stripeMode === 'live' && res.stripeUrl) {
        window.location.href = res.stripeUrl;
        return;
      }

      setPendingStripeOrder({
        orderNumber: res.orderNumber,
        stripeSessionId: res.stripeSessionId || '',
        grandTotal: res.grandTotal,
      });
      setStep('stripe_sheet');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmStripePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingStripeOrder) return;
    setError('');
    setSubmitting(true);
    try {
      const label =
        stripeTab === 'card'
          ? `Visa •••• ${cardNumber.replace(/\s+/g, '').slice(-4) || '4242'}`
          : `UPI (${upiId})`;
      const res = await api.post<{ verified: boolean; orderNumber: string; paymentStatus: string }>(
        '/checkout/confirm-stripe',
        {
          orderNumber: pendingStripeOrder.orderNumber,
          sessionId: pendingStripeOrder.stripeSessionId,
          paymentLabel: label,
        }
      );
      setConfirmedOrderNumber(res.orderNumber);
      setConfirmedPaymentStatus(res.paymentStatus);
      setStep('confirmed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stripe verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRazorpaySandbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRazorpayOrder) return;
    setError('');
    setSubmitting(true);
    try {
      const label =
        rzpTab === 'upi'
          ? `UPI (${rzpUpi})`
          : rzpTab === 'netbanking'
            ? `Netbanking (${rzpBank})`
            : `Card •••• ${cardNumber.replace(/\s+/g, '').slice(-4) || '4242'}`;

      const fakePaymentId = `pay_test_${Date.now().toString(36)}`;
      const res = await api.post<{ verified: boolean; orderNumber: string; paymentStatus: string }>(
        '/checkout/verify-razorpay',
        {
          orderNumber: pendingRazorpayOrder.orderNumber,
          razorpay_order_id: pendingRazorpayOrder.razorpayOrderId,
          razorpay_payment_id: fakePaymentId,
          paymentLabel: label,
        }
      );
      setConfirmedOrderNumber(res.orderNumber);
      setConfirmedPaymentStatus(res.paymentStatus);
      setStep('confirmed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Razorpay verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FAF9F6] w-full max-w-3xl max-h-[92vh] overflow-y-auto border border-[#E7E1D8] shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E7E1D8] bg-white flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
              {step === 'form' && 'Boutique Checkout'}
              {step === 'stripe_sheet' && 'Stripe Secure Payment'}
              {step === 'razorpay_sheet' && 'Razorpay Checkout'}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-2 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'form' && (
          <form onSubmit={handlePlaceOrder} className="p-6 sm:p-8 space-y-6">
            {savedAddresses.length > 0 && (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-2">
                  Saved Addresses
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => fillSavedAddress(addr)}
                      className="text-left p-3 border border-[#D6CFC4] bg-white hover:border-[#8C2D19] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
                        <MapPin className="w-3.5 h-3.5 text-[#8C2D19]" />
                        <span>{addr.full_name}</span>
                      </div>
                      <div className="text-xs text-[#57534E] mt-1 line-clamp-2">
                        {addr.street}, {addr.city}, {addr.state} - {addr.pincode}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Full Name *</label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#8C2D19]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Phone Number *</label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#8C2D19]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#57534E] mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="For order receipt & live tracking updates"
                  className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#8C2D19]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#57534E] mb-1">Street Address *</label>
                <input
                  required
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="House/Flat No., Building, Street"
                  className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#8C2D19]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">City *</label>
                <input
                  required
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#8C2D19]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">State *</label>
                  <input
                    required
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#8C2D19]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Pincode *</label>
                  <input
                    required
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono focus:outline-none focus:border-[#8C2D19]"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-2.5">
                Payment Method
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {razorpayEnabled && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Razorpay')}
                    className={`p-4 border text-left transition-colors cursor-pointer ${
                      paymentMethod === 'Razorpay'
                        ? 'border-[#8C2D19] bg-[#8C2D19]/5'
                        : 'border-[#D6CFC4] bg-white hover:border-[#1C1917]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#1C1917]">Razorpay</span>
                      <Smartphone className="w-4 h-4 text-[#072654]" />
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      GPay, PhonePe, UPI, Cards & Netbanking
                    </p>
                  </button>
                )}

                {stripeEnabled && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Stripe Online')}
                    className={`p-4 border text-left transition-colors cursor-pointer ${
                      paymentMethod === 'Stripe Online'
                        ? 'border-[#8C2D19] bg-[#8C2D19]/5'
                        : 'border-[#D6CFC4] bg-white hover:border-[#1C1917]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#1C1917]">Stripe Online</span>
                      <CreditCard className="w-4 h-4 text-[#635BFF]" />
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      Global Cards & UPI via Stripe
                    </p>
                  </button>
                )}

                {codEnabled && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Cash on Delivery')}
                    className={`p-4 border text-left transition-colors cursor-pointer ${
                      paymentMethod === 'Cash on Delivery'
                        ? 'border-[#8C2D19] bg-[#8C2D19]/5'
                        : 'border-[#D6CFC4] bg-white hover:border-[#1C1917]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#1C1917]">Cash on Delivery</span>
                      <Truck className="w-4 h-4 text-[#57534E]" />
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      Pay in cash or UPI upon delivery
                    </p>
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#E7E1D8] p-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-[#57534E]">
                <span>Items ({cart.itemCount})</span>
                <span className="tabular-nums">{formatINR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>Insured Shipping</span>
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
              <div className="flex justify-between font-semibold text-base text-[#1C1917] pt-2 border-t border-[#E7E1D8]">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(cart.grandTotal)}</span>
              </div>
            </div>

            {error && <div className="text-sm text-[#DC2626] font-medium">{error}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 bg-[#8C2D19] hover:bg-[#732312] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Processing Order...'
                  : paymentMethod === 'Razorpay'
                    ? `Pay via Razorpay · ${formatINR(cart.grandTotal)}`
                    : paymentMethod === 'Stripe Online'
                      ? `Continue to Stripe Payment · ${formatINR(cart.grandTotal)}`
                      : `Place Cash on Delivery Order · ${formatINR(cart.grandTotal)}`}
              </span>
            </button>
          </form>
        )}

        {/* Razorpay Test Checkout Sheet (automatic fallback when live keys aren't set yet) */}
        {step === 'razorpay_sheet' && pendingRazorpayOrder && (
          <form onSubmit={handleConfirmRazorpaySandbox} className="p-6 sm:p-8 space-y-6">
            <div className="bg-[#072654] text-white p-5 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-white/75 font-mono">
                  Razorpay Trusted Business · {pendingRazorpayOrder.orderNumber}
                </div>
                <div className="text-2xl font-semibold tabular-nums mt-1">
                  {formatINR(pendingRazorpayOrder.grandTotal)}
                </div>
              </div>
              <div className="text-right text-xs text-white/80">
                <div className="font-mono">{pendingRazorpayOrder.razorpayKeyId}</div>
                <div className="text-[11px] text-emerald-300 mt-0.5">Test Mode Ready for Live Keys</div>
              </div>
            </div>

            <div className="flex border-b border-[#E7E1D8] gap-6">
              {[
                { id: 'upi', label: 'UPI / QR (GPay, PhonePe)' },
                { id: 'card', label: 'Card' },
                { id: 'netbanking', label: 'Netbanking' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRzpTab(t.id as typeof rzpTab)}
                  className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                    rzpTab === t.id ? 'border-[#072654] text-[#1C1917]' : 'border-transparent text-[#78716C]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {rzpTab === 'upi' && (
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">UPI ID / VPA</label>
                <input
                  required
                  type="text"
                  value={rzpUpi}
                  onChange={(e) => setRzpUpi(e.target.value)}
                  placeholder="yourname@okicici"
                  className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#072654]"
                />
              </div>
            )}

            {rzpTab === 'card' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Card Number</label>
                  <input
                    required
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono focus:outline-none focus:border-[#072654]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <input
                    required
                    type="text"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="MM/YY"
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono focus:outline-none focus:border-[#072654]"
                  />
                  <input
                    required
                    type="text"
                    value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value)}
                    placeholder="CVV"
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono focus:outline-none focus:border-[#072654]"
                  />
                </div>
              </div>
            )}

            {rzpTab === 'netbanking' && (
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Select Bank</label>
                <select
                  value={rzpBank}
                  onChange={(e) => setRzpBank(e.target.value)}
                  className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm"
                >
                  <option>HDFC Bank</option>
                  <option>ICICI Bank</option>
                  <option>State Bank of India</option>
                  <option>Axis Bank</option>
                  <option>Kotak Mahindra Bank</option>
                </select>
              </div>
            )}

            {error && <div className="text-sm text-[#DC2626]">{error}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 bg-[#072654] hover:bg-[#0B3573] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Verifying Razorpay Payment...'
                  : `Verify & Pay ${formatINR(pendingRazorpayOrder.grandTotal)}`}
              </span>
            </button>
          </form>
        )}

        {step === 'stripe_sheet' && pendingStripeOrder && (
          <form onSubmit={handleConfirmStripePayment} className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between bg-white border border-[#E7E1D8] p-4">
              <div>
                <div className="text-xs text-[#78716C] font-mono">
                  Order {pendingStripeOrder.orderNumber} · Stripe Checkout
                </div>
                <div className="text-lg font-semibold tabular-nums text-[#1C1917] mt-0.5">
                  {formatINR(pendingStripeOrder.grandTotal)}
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#16A34A]">
                <ShieldCheck className="w-4 h-4" />
                <span>256-bit Encrypted</span>
              </div>
            </div>

            <div className="flex border-b border-[#E7E1D8] gap-6">
              <button
                type="button"
                onClick={() => setStripeTab('card')}
                className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                  stripeTab === 'card'
                    ? 'border-[#635BFF] text-[#1C1917]'
                    : 'border-transparent text-[#78716C]'
                }`}
              >
                Credit / Debit Card
              </button>
              <button
                type="button"
                onClick={() => setStripeTab('upi')}
                className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                  stripeTab === 'upi'
                    ? 'border-[#635BFF] text-[#1C1917]'
                    : 'border-transparent text-[#78716C]'
                }`}
              >
                UPI Instant Pay
              </button>
            </div>

            {stripeTab === 'card' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Card Number</label>
                  <input
                    required
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono focus:outline-none focus:border-[#635BFF]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">Expiry (MM/YY)</label>
                    <input
                      required
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono focus:outline-none focus:border-[#635BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#57534E] mb-1">CVC</label>
                    <input
                      required
                      type="text"
                      value={cardCvc}
                      onChange={(e) => setCardCvc(e.target.value)}
                      className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm font-mono focus:outline-none focus:border-[#635BFF]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">UPI ID / VPA</label>
                <input
                  required
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okaxis"
                  className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#635BFF]"
                />
              </div>
            )}

            {error && <div className="text-sm text-[#DC2626]">{error}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 bg-[#635BFF] hover:bg-[#5249F5] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Authorizing Payment...'
                  : `Pay ${formatINR(pendingStripeOrder.grandTotal)} via Stripe`}
              </span>
            </button>
          </form>
        )}

        {step === 'confirmed' && (
          <div className="p-8 sm:p-10 text-center space-y-5">
            <CheckCircle2 className="w-12 h-12 text-[#16A34A] mx-auto" strokeWidth={1.5} />
            <div>
              <div className="text-xs uppercase tracking-widest text-[#78716C] font-medium">
                Thank you for shopping with {storeName}
              </div>
              <h3 className="font-display text-3xl font-semibold text-[#1C1917] mt-1">
                Order {confirmedOrderNumber} Confirmed
              </h3>
              <p className="text-sm text-[#57534E] mt-2">
                Payment Status: <span className="font-semibold text-[#1C1917]">{confirmedPaymentStatus}</span>
              </p>
            </div>

            <div className="bg-white border border-[#E7E1D8] p-4 max-w-md mx-auto text-left text-xs text-[#57534E] space-y-1">
              <div>
                <span className="font-semibold text-[#1C1917]">Delivering to: </span>
                {name} ({phone})
              </div>
              <div>
                {street}, {city}, {state} - {pincode}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOrderCompleted(confirmedOrderNumber)}
                className="px-6 py-3 bg-[#8C2D19] hover:bg-[#732312] text-white text-sm font-medium cursor-pointer"
              >
                Track Order Live
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 border border-[#D6CFC4] bg-white text-sm font-medium text-[#1C1917] cursor-pointer"
              >
                Continue Browsing
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
