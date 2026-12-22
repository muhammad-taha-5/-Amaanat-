import { useAuth } from '../context/AuthContext.jsx';
import DonorDashboard from '../components/dashboards/DonorDashboard.jsx';
import RecipientDashboard from '../components/dashboards/RecipientDashboard.jsx';
import VolunteerDashboard from '../components/dashboards/VolunteerDashboard.jsx';
import NgoVerificationQueue from './NgoVerificationQueue.jsx';

/**
 * Role-based portal switcher:
 * Renders the dedicated dashboard for Donor, Recipient, Volunteer, or Admin.
 */
export default function Dashboard() {
  const { user } = useAuth();
  if (!user) return null;

  if (user.role === 'admin') return <NgoVerificationQueue />;
  if (user.role === 'volunteer') return <VolunteerDashboard />;
  if (user.role === 'receiver') return <RecipientDashboard />;
  return <DonorDashboard />;
}
