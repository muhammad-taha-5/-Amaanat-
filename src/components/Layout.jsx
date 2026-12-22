import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import styles from './Layout.module.css';

export default function Layout() {
  return (
    <div className={styles.shell}>
      <Navbar />
      <main className={styles.main}><Outlet /></main>
      <footer className={styles.footer}>
        Amaanat: Every Act of Kindness, Verified &amp; Delivered.
      </footer>
    </div>
  );
}
