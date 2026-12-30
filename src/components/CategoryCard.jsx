import { Link } from 'react-router-dom';
import styles from './CategoryCard.module.css';

export default function CategoryCard({ id, icon, title, tag, onSelect }) {
  const handleClick = (e) => {
    if (onSelect) {
      e.preventDefault();
      onSelect();
    }
  };

  return (
    <Link to={`/category/${id}`} onClick={handleClick} className={styles.card}>
      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
        <span className={styles.icon}>{icon}</span>
        {id === 'zakat' && (
          <span className={styles.verifiedBadge}>100% Zakat Verified</span>
        )}
        {id === 'food' && (
          <span className={styles.verifiedBadge}>Utility Store Verified</span>
        )}
        {id === 'clothes' && (
          <span className={styles.verifiedBadge}>Volunteer &amp; OTP Verified</span>
        )}
        {id === 'medical' && (
          <span className={styles.verifiedBadge}>Prescription &amp; Zakat Verified</span>
        )}
      </div>
      <h3 className="h5 fw-bold mb-1">{title}</h3>
      <p className="mb-0 text-secondary small">{tag}</p>
    </Link>
  );
}
