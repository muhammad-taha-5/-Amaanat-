import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import styles from './Navbar.module.css';

function BrandLogo() {
  return (
    <Link to="/" className={styles.brandLink}>
      <svg
        width="38"
        height="38"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={styles.logoSvg}
      >
        {/* Crescent moon in rich emerald green */}
        <path
          d="M27.5 31.2C20.2 31.2 14.3 25.3 14.3 18C14.3 12.6 17.6 8 22.3 6C20.8 5.5 19.2 5.2 17.5 5.2C9.8 5.2 3.5 11.5 3.5 19.2C3.5 26.9 9.8 33.2 17.5 33.2C22.4 33.2 26.7 30.7 29.2 26.9C28.6 28.5 28.1 30 27.5 31.2Z"
          fill="#0F5132"
        />
        {/* Warm-gold heart cradled inside the crescent */}
        <path
          d="M26.5 13.2C25.1 11.8 22.8 11.9 21.5 13.4C20.2 11.9 17.9 11.8 16.5 13.2C15 14.7 15 17.2 16.6 18.7L21.5 23.4L26.4 18.7C28 17.2 28 14.7 26.5 13.2Z"
          fill="#F59E0B"
          stroke="#D97706"
          strokeWidth="0.9"
        />
      </svg>
      <span className={styles.brandTextGroup}>
        <span className={styles.brandName}>Amaanat</span>
        <span className={styles.tagline}>Every Act of Kindness, Verified &amp; Delivered.</span>
      </span>
    </Link>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const isAuthPage = pathname === '/login' || pathname === '/signup';
  const showFullNav = Boolean(user) && !isAuthPage;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const scrollToSection = (sectionId) => {
    if (!user && sectionId === 'categories') {
      navigate('/login', { state: { from: '/' } });
      return;
    }
    if (pathname !== '/') {
      navigate(`/#${sectionId}`);
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className={styles.header}>
      <nav className={styles.nav} aria-label="Main navigation">
        <BrandLogo />

        {showFullNav ? (
          <div className={styles.navActions}>
            <div className={styles.navLinks}>
              {user.role === 'admin' ? (
                <>
                  <Link to="/ngo-verification" className={styles.navLink}>
                    Admin Queue
                  </Link>
                  <button
                    type="button"
                    className={styles.navLinkBtn}
                    onClick={() => scrollToSection('categories')}
                  >
                    Campaigns
                  </button>
                  <button
                    type="button"
                    className={styles.navLinkBtn}
                    onClick={() => scrollToSection('how-it-works')}
                  >
                    How It Works
                  </button>
                </>
              ) : user.role === 'volunteer' ? (
                <>
                  <Link to="/dashboard" className={styles.navLink}>
                    Pickup Board
                  </Link>
                  <Link to="/category/food" className={styles.navLink}>
                    Food &amp; Ration
                  </Link>
                  <Link to="/category/clothes" className={styles.navLink}>
                    Clothes &amp; Essentials
                  </Link>
                  <Link to="/category/medical" className={styles.navLink}>
                    Medical Aid
                  </Link>
                  <button
                    type="button"
                    className={styles.navLinkBtn}
                    onClick={() => scrollToSection('how-it-works')}
                  >
                    How It Works
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={styles.navLinkBtn}
                    onClick={() => scrollToSection('categories')}
                  >
                    Campaigns
                  </button>
                  <Link to="/zakat-eligibility" className={styles.navLink}>
                    Zakat Eligibility
                  </Link>
                  <Link to="/category/blood" className={`${styles.navLink} ${styles.bloodLink}`}>
                    Emergency Blood
                  </Link>
                  <button
                    type="button"
                    className={styles.navLinkBtn}
                    onClick={() => scrollToSection('how-it-works')}
                  >
                    How It Works
                  </button>
                </>
              )}
            </div>

            <div className={styles.userControls}>
              {(user.role === 'donor' || user.role === 'receiver') && (
                <button
                  type="button"
                  className={`btn btn-sm ${styles.quickDonateBtn}`}
                  onClick={() => scrollToSection('categories')}
                >
                  Quick Donate
                </button>
              )}
              <Link to="/dashboard" className={styles.userBadge}>
                {user.name} ({user.role})
              </Link>
              <button
                type="button"
                className="btn btn-sm btn-outline-success"
                onClick={handleLogout}
              >
                Log out
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.authButtons}>
            <Link to="/login" className={styles.loginLink}>
              Log In
            </Link>
            <Link to="/signup" className={`btn btn-sm ${styles.signupBtn}`}>
              Sign Up
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}

