import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CategoryCard from '../components/CategoryCard.jsx';
import DonationModal from '../components/DonationModal.jsx';
import ZakatModal from '../components/ZakatModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchCategories, load } from '../utils/storage.js';
import { checkHiddenFamilyWealth } from '../utils/zakatRules.js';
import styles from './Home.module.css';

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [activeCategory, setActiveCategory] = useState(null);
  const [showZakatModal, setShowZakatModal] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);

  const liveWealthCheck =
    user?.role === 'receiver'
      ? checkHiddenFamilyWealth(user, load('users'), load('entries'))
      : { flagged: false, reason: '' };
  const isFlagged = Boolean(user?.reviewFlag?.flagged || liveWealthCheck.flagged);
  const flagReason = user?.reviewFlag?.reason || liveWealthCheck.reason;
  const isPendingNgo = user?.accountStatus === 'PENDING_NGO_VERIFICATION';

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => setError('Categories did not load. Refresh the page.'));
  }, []);

  const handleDonateNow = () => {
    if (!user) {
      navigate('/login', { state: { from: '/' } });
      return;
    }
    document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleOpenZakat = () => {
    if (!user) {
      navigate('/login', { state: { from: '/' } });
      return;
    }
    setShowZakatModal(true);
  };

  const handleSelectCategory = (category) => {
    if (!user) {
      navigate('/login', { state: { from: '/' } });
      return;
    }
    if (category.id === 'zakat') {
      navigate('/category/zakat');
      return;
    }
    setActiveCategory(category);
  };

  const handleApplyForZakatAid = () => {
    setShowZakatModal(false);
    navigate('/category/zakat');
  };

  return (
    <>
      {isPendingNgo && (
        <div className="alert alert-warning rounded-0 mb-0 text-center">
          <strong>Account Status: PENDING_NGO_VERIFICATION.</strong> Zakat features are locked until an NGO Admin verifies your parent proof &amp; Imam guarantor.{' '}
          <Link to="/dashboard" className="alert-link">Check Verification Status</Link>
        </div>
      )}
      {isFlagged && (
        <div className="alert alert-danger rounded-0 mb-0 text-center">
          <strong>Account Flagged for NGO Admin Review:</strong> {flagReason}
        </div>
      )}

      {/* 2-Column Split Emerald Hero Section */}
      <section className={styles.hero}>
        <div className={styles.heroColumns}>
          <div className={styles.heroGrid}>
            <h1 className={styles.heroTitle}>
              <span className={styles.highlight}>One Platform</span> for Every Kind of Giving
            </h1>
            <p className={styles.heroSub}>
              Donate funds, Zakat, food, clothes, or blood. Seamless, transparent, and verified from donor to recipient.
            </p>
            <div className="d-flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleDonateNow}
                className={`btn btn-lg ${styles.primaryBtn}`}
              >
                Donate Now
              </button>
              <button
                type="button"
                onClick={handleOpenZakat}
                className={`btn btn-lg ${styles.secondaryBtn}`}
              >
                Check Zakat Eligibility
              </button>
            </div>
          </div>

          <div className={styles.heroImageWrap}>
            <img
              src="/hero-community.png"
              alt="Smiling community volunteers handing food and ration boxes to families and children"
              className={styles.heroImg}
            />
            <div className={styles.heroImageFade} />
          </div>
        </div>

        {/* Bottom Trust & Impact Strip */}
        <div className={styles.trustBar}>
          <div className={styles.trustItems}>
            <span>13-Digit CNIC Verified</span>
            <span className={styles.dot} aria-hidden="true">&bull;</span>
            <span>100% Shariah Compliant</span>
            <span className={styles.dot} aria-hidden="true">&bull;</span>
            <span>Zero Platform Fee</span>
            <span className={styles.dot} aria-hidden="true">&bull;</span>
            <span>Direct NGO Audit</span>
          </div>
        </div>
      </section>

      {/* Every Kind of Kindness Supported */}
      <section className="container py-5" id="categories">
        <div className="text-center mb-4">
          <h2 className={styles.sectionHeading}>Every Kind of Kindness Supported</h2>
          <p className="text-secondary mb-0">
            Choose a verified giving channel — every transfer is tracked with CNIC &amp; Shariah safeguards.
          </p>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}
        <div className="row g-4 justify-content-center">
          {categories.map((c) => (
            <div className="col-md-6 col-lg-4" key={c.id}>
              <CategoryCard {...c} onSelect={() => handleSelectCategory(c)} />
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className={`py-5 ${styles.howSection}`} id="how-it-works">
        <div className="container">
          <div className="text-center mb-4">
            <h2 className={styles.howHeading}>How Amaanat Works</h2>
            <p className={`mb-0 ${styles.howSubtitle}`}>
              Built for transparency, dignity, and Shariah-compliant verification.
            </p>
          </div>
          <div className="row g-3">
            <div className="col-md-4">
              <div className={styles.stepCard}>
                <span className={styles.stepNum}>1</span>
                <h3 className="h6 fw-bold">CNIC &amp; Lineage Verification</h3>
                <p className="small text-secondary mb-0">
                  Every donor and recipient registers with a unique 13-digit CNIC and immediate family verification (or Mosque Imam guarantor review).
                </p>
              </div>
            </div>
            <div className="col-md-4">
              <div className={styles.stepCard}>
                <span className={styles.stepNum}>2</span>
                <h3 className="h6 fw-bold">Shariah &amp; Nisab Screening</h3>
                <p className="small text-secondary mb-0">
                  Zakat recipients pass Nisab checks, Syed/Hashmi exclusion declarations, and bidirectional Usool/Furoo/Azwaj safeguards.
                </p>
              </div>
            </div>
            <div className="col-md-4">
              <div className={styles.stepCard}>
                <span className={styles.stepNum}>3</span>
                <h3 className="h6 fw-bold">Direct, Zero-Fee Delivery</h3>
                <p className="small text-secondary mb-0">
                  Match directly with verified recipients or urgent blood/ration requests with zero platform deductions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Subtle Shariah Trust Line above Footer */}
      <section className="py-4 bg-white border-top">
        <div className="container text-center">
          <p className={`mb-1 ${styles.arabicVerse}`} dir="rtl" lang="ar">
            إِنَّ اللَّهَ يَأْمُرُكُمْ أَن تُؤَدُّوا الْأَمَانَاتِ إِلَىٰ أَهْلِهَا
          </p>
          <p className="small text-secondary mb-0">
            &ldquo;Indeed, Allah commands you to render trusts to whom they are due.&rdquo; &mdash; (Surah An-Nisa 4:58)
            {' '}&bull;{' '}
            <button
              type="button"
              className="btn btn-link btn-sm p-0 align-baseline text-success fw-semibold text-decoration-none"
              onClick={() => setShowPolicy((v) => !v)}
            >
              Terms &amp; Anti-Fraud Policy
            </button>
          </p>
          {showPolicy && (
            <div className="alert alert-light border small text-start mx-auto mt-3 mb-0" style={{ maxWidth: '720px' }}>
              <strong>Terms &amp; Anti-Fraud Policy:</strong> Amaanat enforces 1-to-1 CNIC-to-account binding, mandatory immediate family lineage checks (Usool, Furoo &amp; Azwaj), NGO admin verification for deceased-parent claims, Nisab &amp; non-Syed declarations for Zakat, and photo + OTP chain-of-custody for physical deliveries.
            </div>
          )}
        </div>
      </section>

      {activeCategory && (
        <DonationModal
          category={activeCategory}
          onClose={() => setActiveCategory(null)}
        />
      )}

      {showZakatModal && (
        <ZakatModal
          onClose={() => setShowZakatModal(false)}
          onApplyForAid={handleApplyForZakatAid}
        />
      )}
    </>
  );
}
