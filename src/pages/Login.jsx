import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { DEMO_ACCOUNTS, load, save } from '../utils/storage.js';

const LOCKOUT_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const GUARD_KEY = 'login_guard';

function formatCountdown(ms) {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [guard, setGuard] = useState(() => load(GUARD_KEY, { attempts: 0, lockedUntil: 0 }));
  const [now, setNow] = useState(Date.now());
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = location.state?.from || '/';

  const remainingMs = Math.max(0, (guard.lockedUntil || 0) - now);
  const isLocked = remainingMs > 0;

  useEffect(() => {
    if (!isLocked) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isLocked]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isLocked) return;

    try {
      await login(identifier, password);
      localStorage.removeItem(GUARD_KEY);
      navigate(destination, { replace: true });
    } catch (err) {
      const nextAttempts = (guard.lockedUntil && Date.now() >= guard.lockedUntil ? 0 : guard.attempts) + 1;
      const lockedUntil = nextAttempts >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
      const nextGuard = { attempts: nextAttempts, lockedUntil };
      save(GUARD_KEY, nextGuard);
      setGuard(nextGuard);
      setNow(Date.now());

      if (lockedUntil) {
        setError('Too many failed login attempts. Account locked for 15 minutes.');
      } else {
        setError(`${err.message} (${MAX_ATTEMPTS - nextAttempts} attempts left before 15-min lock).`);
      }
    }
  };

  const handleQuickFill = (account) => {
    localStorage.removeItem(GUARD_KEY);
    setGuard({ attempts: 0, lockedUntil: 0 });
    setError('');
    setIdentifier(account.email);
    setPassword(account.passwordPlain);
  };

  return (
    <div className="form-box">
      <form onSubmit={handleSubmit}>
        <h1 className="h3 mb-3">Log in</h1>

        {isLocked && (
          <div className="alert alert-warning small">
            Login temporarily locked after 5 failed attempts. Try again in{' '}
            <strong>{formatCountdown(remainingMs)}</strong>.
          </div>
        )}

        {error && !isLocked && <div className="alert alert-danger small">{error}</div>}

        <label className="d-block mb-3">
          Email or 13-Digit CNIC
          <input
            className="form-control"
            type="text"
            placeholder="name@example.com or 12345-1234567-1"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
        </label>

        <label className="d-block mb-2">
          Password
          <input
            className="form-control"
            type="password"
            placeholder="Password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <div className="d-flex justify-content-end mb-3">
          <button
            type="button"
            className="btn btn-link btn-sm p-0 text-decoration-none"
            onClick={() => setShowForgot((v) => !v)}
          >
            Forgot password?
          </button>
        </div>

        {showForgot && (
          <div className="alert alert-info small">
            To reset your password securely, verify your registered 13-digit CNIC and phone number with Amaanat support or create a fresh demo account.
          </div>
        )}

        <button className="btn btn-brand w-100" disabled={isLocked}>
          {isLocked ? `Locked (${formatCountdown(remainingMs)})` : 'Log in'}
        </button>

        <p className="mt-3 mb-0">
          New here? <Link to="/signup">Create an account</Link>
        </p>
      </form>

      {/* Quick Test Accounts Auto-Fill Strip */}
      <div className="border-top pt-3 mt-3">
        <div className="small fw-bold text-success mb-2">
          Quick Test Accounts (Click to Auto-Fill)
        </div>
        <div className="d-flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((acct) => (
            <button
              key={acct.cnic}
              type="button"
              className="btn btn-sm btn-outline-success"
              onClick={() => handleQuickFill(acct)}
            >
              {acct.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
