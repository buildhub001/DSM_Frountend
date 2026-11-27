import { Lock, User as UserIcon, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { api, getGuestSessionId, setAuthToken } from '../lib/api';
import type { User } from '../types';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  onAuthSuccess: (user: User) => void;
}

export function AccountModal({ open, onClose, onAuthSuccess }: AccountModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const guestSessionId = getGuestSessionId();
      if (mode === 'login') {
        const res = await api.post<{ token: string; user: User }>('/auth/login', {
          identifier,
          password,
          guestSessionId,
        });
        setAuthToken(res.token);
        onAuthSuccess(res.user);
        onClose();
      } else {
        const res = await api.post<{ token: string; user: User }>('/auth/register', {
          name,
          identifier,
          password,
          guestSessionId,
        });
        setAuthToken(res.token);
        onAuthSuccess(res.user);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="bg-[#FAF9F6] w-full max-w-md border border-[#E7E1D8] shadow-2xl p-6 sm:p-8"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#1C1917]">
              {mode === 'login' ? 'Welcome Back' : 'Create Account'}
            </h2>
            <p className="text-xs text-[#78716C] mt-1">
              {mode === 'login'
                ? 'Sign in with customer or administrator credentials.'
                : 'Register to save addresses, wishlist pieces, and track orders.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-[#E7E1D8] mt-5 gap-6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              mode === 'login' ? 'border-[#8C2D19] text-[#1C1917]' : 'border-transparent text-[#78716C]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              mode === 'register' ? 'border-[#8C2D19] text-[#1C1917]' : 'border-transparent text-[#78716C]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">Full Name</label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Meera Krishnan"
                className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#8C2D19]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              Email, Phone, or Admin Username
            </label>
            <input
              required
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="priya@example.com or admin@anayahandloom.com"
              className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#8C2D19]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1">Password</label>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full h-10 px-3 border border-[#D6CFC4] bg-white text-sm focus:outline-none focus:border-[#8C2D19]"
            />
          </div>

          {error && <p className="text-xs text-[#DC2626] font-medium">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-[#8C2D19] hover:bg-[#732312] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Customer Account'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-5 pt-4 border-t border-[#E7E1D8] space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
              Demo Credentials
            </div>

            <div className="flex items-center justify-between gap-2 bg-white border border-[#E7E1D8] p-2.5 text-xs">
              <div className="min-w-0">
                <div className="font-medium text-[#1C1917] flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 text-[#57534E]" />
                  <span>Customer Account</span>
                </div>
                <div className="text-[11px] text-[#78716C] font-mono truncate">
                  priya@example.com · Customer@123
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIdentifier('priya@example.com');
                  setPassword('Customer@123');
                }}
                className="px-2.5 py-1 border border-[#D6CFC4] hover:border-[#8C2D19] text-[11px] font-medium text-[#8C2D19] shrink-0 cursor-pointer"
              >
                Fill Customer
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 bg-white border border-[#E7E1D8] p-2.5 text-xs">
              <div className="min-w-0">
                <div className="font-medium text-[#1C1917] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#8C2D19]" />
                  <span>Admin Panel Access</span>
                </div>
                <div className="text-[11px] text-[#78716C] font-mono truncate">
                  admin@anayahandloom.com · Admin@1234
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIdentifier('admin@anayahandloom.com');
                  setPassword('Admin@1234');
                }}
                className="px-2.5 py-1 bg-[#1C1917] hover:bg-[#8C2D19] text-white text-[11px] font-medium shrink-0 cursor-pointer"
              >
                Fill Admin
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
