import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';

interface AdminAuthGateProps {
  onAuthenticated: (token: string) => void;
  onBackToStore: () => void;
}

interface AuthStatusResponse {
  authenticated: boolean;
  needsBootstrap: boolean;
  envManaged: boolean;
  adminDomain: string;
}

export function AdminAuthGate({ onAuthenticated, onBackToStore }: AdminAuthGateProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth-status')
      .then((res) => res.json())
      .then((data: AuthStatusResponse) => {
        if (active) {
          setStatus(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError('Could not connect to BagaBay server.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const isBootstrap = Boolean(status?.needsBootstrap);
    if (isBootstrap) {
      if (password.length < 10 || password.length > 128) {
        setError('Please choose a password between 10 and 128 characters.');
        return;
      }
      if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setError('Password must include at least one letter and one number.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = isBootstrap ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      onAuthenticated(data.token);
    } catch {
      setError('Network error while signing in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F4] text-[#141210] flex flex-col">
      <header className="bg-white border-b border-neutral-200 px-6 h-16 flex items-center justify-between">
        <span className="font-display text-xl font-extrabold tracking-tight text-[#D91F26]">
          BagaBay CRM
        </span>
        <button
          type="button"
          onClick={onBackToStore}
          className="h-9 px-3.5 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Storefront
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 p-8 shadow-sm">
          {loading ? (
            <div className="space-y-4 animate-pulse py-6">
              <div className="h-6 w-44 bg-neutral-200 rounded" />
              <div className="h-4 w-full bg-neutral-100 rounded" />
              <div className="h-11 w-full bg-neutral-100 rounded-xl" />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-11 h-11 rounded-xl bg-[#D91F26] text-white flex items-center justify-center shrink-0">
                  {status?.needsBootstrap ? (
                    <KeyRound className="w-5 h-5" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-mono text-neutral-500">
                    {status?.adminDomain || 'admin@bagabay.in'}
                  </p>
                  <h1 className="font-display text-xl font-extrabold tracking-tight text-neutral-950">
                    {status?.needsBootstrap
                      ? 'Set Up BagaBay Admin Password'
                      : 'Sign in to Admin Dashboard'}
                  </h1>
                </div>
              </div>

              <p className="text-sm text-neutral-600 leading-relaxed mb-6">
                {status?.needsBootstrap
                  ? 'First-time setup: claim your private BagaBay CRM password to manage sacred artworks, design uploads, customer orders, and print fulfillment.'
                  : 'Enter your BagaBay admin password to access live order notifications, catalog pricing, design uploads, and print fulfillment sync.'}
              </p>

              {error && (
                <div
                  role="alert"
                  className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="admin-domain-display" className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Admin Workspace
                  </label>
                  <input
                    id="admin-domain-display"
                    type="text"
                    readOnly
                    value="bagabay.in / admin@bagabay.in"
                    className="w-full h-10 px-3 rounded-xl bg-neutral-50 border border-neutral-200 text-sm font-mono text-neutral-600"
                  />
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    {status?.needsBootstrap
                      ? 'Create Admin Password (min 10 chars, letter + number)'
                      : 'Admin Password'}
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    autoFocus
                    minLength={status?.needsBootstrap ? 10 : 1}
                    maxLength={128}
                    autoComplete={status?.needsBootstrap ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-neutral-300 text-sm focus:outline-none focus:border-[#D91F26]"
                  />
                </div>

                {status?.needsBootstrap && (
                  <div>
                    <label
                      htmlFor="admin-password-confirm"
                      className="block text-xs font-semibold text-neutral-700 mb-1.5"
                    >
                      Confirm Admin Password
                    </label>
                    <input
                      id="admin-password-confirm"
                      type="password"
                      required
                      minLength={10}
                      maxLength={128}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full h-11 px-3.5 rounded-xl bg-white border border-neutral-300 text-sm focus:outline-none focus:border-[#D91F26]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl bg-[#141210] hover:bg-neutral-800 disabled:opacity-60 text-white font-bold text-sm transition-colors"
                >
                  {submitting
                    ? 'Verifying...'
                    : status?.needsBootstrap
                      ? 'Claim Admin Access'
                      : 'Sign In to BagaBay CRM'}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-neutral-200 flex items-start gap-2.5 text-xs text-neutral-500">
                <ShieldCheck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
                <p>
                  {status?.envManaged
                    ? 'Your admin password is managed in Cloudflare Secrets.'
                    : 'Your admin password is salted and hashed on the server.'}
                </p>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
