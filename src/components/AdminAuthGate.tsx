import { useEffect, useState, type FormEvent } from 'react';
import { Brand, Prism } from './Prism';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import '../admin/admin.css';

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
  const [visible, show] = useState(false);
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
          setError('Could not reach the store. Check your connection and reload.');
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
      // Check that the browser accepted the session before importing the private CRM bundle.
      const check = await fetch('/api/admin/auth-status', { headers: { Authorization: 'Bearer ' + data.token } });
      if (!check.ok || !(await check.json() as AuthStatusResponse).authenticated) {
        setError('Could not start your session. Allow cookies for this site and sign in again.');
        return;
      }
      onAuthenticated(data.token);
    } catch {
      setError('Network error while signing in.');
    } finally {
      setSubmitting(false);
    }
  };

  const first = Boolean(status?.needsBootstrap);
  return <div className="adm adm-gate">
    <header><Brand/><button type="button" className="adm-link" onClick={onBackToStore}><ArrowLeft size={16} aria-hidden="true" />Storefront</button></header>
    <div className="bb-gate-grid"><Prism/>
    <main className="adm-card">
      <p className="adm-wordmark"><LockKeyhole size={15}/>Store admin</p>
      {loading ? <div className="adm-wait" role="status" aria-label="Loading"><i /></div> : <>
        <h1>{first ? 'Choose an admin password' : 'Welcome back'}</h1>
        {!first && <p className="adm-note">Sign in to manage your BagaBay store.</p>}
        {first && <p className="adm-note">Use at least 10 characters, with a letter and a number.</p>}
        {error && <p className="adm-notice" data-bad role="alert">{error}</p>}
        <form onSubmit={handleSubmit}>
          <input type="text" name="username" autoComplete="username" value={status?.adminDomain ?? 'admin'} readOnly hidden />
          <label className="adm-field" htmlFor="admin-password"><span>Password</span><div className="bb-secret"><input id="admin-password" placeholder="Enter your password" type={visible?'text':'password'} required autoFocus minLength={first ? 10 : 1} maxLength={128} autoComplete={first ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} /><button className="adm-icon" type="button" onClick={()=>show(v=>!v)} aria-label={visible?'Hide password':'Show password'}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
          {first && <label className="adm-field" htmlFor="admin-password-confirm"><span>Password again</span><input id="admin-password-confirm" type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></label>}
          <button type="submit" className="adm-button adm-primary" disabled={submitting}>{submitting ? 'Checking' : first ? 'Save password' : 'Sign in'}<ArrowRight size={18}/></button>
        </form>

      </>}
    </main></div>
  </div>;
}
