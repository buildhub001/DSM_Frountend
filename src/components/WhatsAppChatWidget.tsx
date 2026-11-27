import { ArrowUpRight, CheckCircle2, MessageCircle, Send, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../lib/api';

interface WhatsAppChatWidgetProps {
  storeName?: string;
  whatsappNumber?: string;
  whatsappGreeting?: string;
}

const QUERY_TOPICS = [
  'Saree / Fabric Inquiry',
  'Bridal Trousseau Styling',
  'Order & Delivery Help',
  'Custom Blouse / Sizing',
];

export function WhatsAppChatWidget({
  storeName = 'DSM',
  whatsappNumber = '9193604 20131',
  whatsappGreeting = 'Hello DSM! I have a boutique inquiry regarding:',
}: WhatsAppChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState(QUERY_TOPICS[0]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedWaUrl, setSubmittedWaUrl] = useState('');
  const [error, setError] = useState('');

  const liveWaUrl = useMemo(() => {
    const digits = whatsappNumber.replace(/[^\d]/g, '') || '919876543210';
    const text = [
      whatsappGreeting,
      `Topic: ${topic}`,
      customerName ? `Name: ${customerName}` : '',
      customerPhone ? `Phone: ${customerPhone}` : '',
      message ? `Query: ${message}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }, [whatsappNumber, whatsappGreeting, topic, customerName, customerPhone, message]);

  const handleSubmitQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Please type your question before continuing to WhatsApp.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{ saved: boolean; whatsappUrl: string }>('/support/whatsapp-query', {
        customerName,
        customerPhone,
        topic,
        message,
      });
      setSubmittedWaUrl(res.whatsappUrl || liveWaUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare WhatsApp chat.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <div className="mb-3 w-[340px] sm:w-[370px] bg-[#FAF9F6] border border-[#D6CFC4] shadow-2xl overflow-hidden">
          <div className="bg-[#1C1917] text-[#FAF9F6] px-4 py-3.5 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">{storeName} Concierge</div>
              <div className="text-[11px] text-[#D6CFC4]">
                Ask any query & continue directly on WhatsApp
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp chat"
              className="p-1 text-[#A8A29E] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {submittedWaUrl ? (
            <div className="p-5 space-y-4">
              <div className="flex items-start gap-2.5 text-[#16A34A]">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-[#1C1917]">Query Saved</div>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    Click below to send your message directly to our WhatsApp stylist desk.
                  </p>
                </div>
              </div>

              <a
                href={submittedWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Open WhatsApp Chat</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={() => {
                  setSubmittedWaUrl('');
                  setMessage('');
                }}
                className="w-full py-2 text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                Ask another question
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitQuery} className="p-4 space-y-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C] mb-1.5">
                  Select Topic
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUERY_TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTopic(t)}
                      className={`px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                        topic === t
                          ? 'bg-[#8C2D19] border-[#8C2D19] text-white'
                          : 'bg-white border-[#D6CFC4] text-[#57534E] hover:border-[#1C1917]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your Name"
                  className="h-9 px-2.5 border border-[#D6CFC4] bg-white text-xs focus:outline-none focus:border-[#8C2D19]"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone (Optional)"
                  className="h-9 px-2.5 border border-[#D6CFC4] bg-white text-xs focus:outline-none focus:border-[#8C2D19]"
                />
              </div>

              <div>
                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type your question about silk weaves, sizing, or delivery..."
                  className="w-full p-2.5 border border-[#D6CFC4] bg-white text-xs focus:outline-none focus:border-[#8C2D19]"
                />
              </div>

              {error && <p className="text-xs text-[#DC2626]">{error}</p>}

              <div className="flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Preparing WhatsApp...' : 'Submit & Redirect to WhatsApp'}</span>
                </button>
                <a
                  href={liveWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-center text-[11px] text-[#57534E] hover:text-[#16A34A] underline"
                >
                  Direct WhatsApp Link →
                </a>
              </div>
            </form>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open WhatsApp Query Chat"
        className="ml-auto h-12 px-4 bg-[#16A34A] hover:bg-[#15803D] text-white shadow-lg flex items-center gap-2 text-xs font-semibold transition-transform hover:-translate-y-0.5 cursor-pointer"
      >
        <MessageCircle className="w-5 h-5" />
        <span>Chat on WhatsApp</span>
      </button>
    </div>
  );
}
