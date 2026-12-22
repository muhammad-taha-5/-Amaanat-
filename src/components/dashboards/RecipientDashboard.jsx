import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import AccountSecuritySettings from '../AccountSecuritySettings.jsx';
import DonationAccordionItem from '../DonationAccordionItem.jsx';
import {
  formatCnic,
  isPhysicalCategory,
  isValidTrackedEntry,
  load,
  PAYMENT_METHOD_LABELS,
  save,
} from '../../utils/storage.js';
import { checkHiddenFamilyWealth, getImmediateFamilyList } from '../../utils/zakatRules.js';

export default function RecipientDashboard() {
  const { user, updateVolunteerStats } = useAuth();
  const [entries, setEntries] = useState(() => load('entries'));
  const [ratingDrafts, setRatingDrafts] = useState({});
  const users = load('users');

  const myEntries = entries.filter(
    (e) => isValidTrackedEntry(e) && (e.by === user.cnic || e.matchedBy === user.cnic)
  );
  const familyList = getImmediateFamilyList(user);

  const liveWealthCheck = checkHiddenFamilyWealth(user, users, entries);
  const isFlagged = Boolean(user.reviewFlag?.flagged || liveWealthCheck.flagged);
  const flagReason = user.reviewFlag?.reason || liveWealthCheck.reason;
  const accountStatus = user.accountStatus || 'VERIFIED';

  const handleUpdateEntry = (entryKey, patch) => {
    const next = load('entries').map((x) => (x.key === entryKey ? { ...x, ...patch } : x));
    save('entries', next);
    setEntries(next);
  };

  const handleRateVolunteer = (entry) => {
    const stars = Number(ratingDrafts[entry.key] || 5);
    if (!entry.delivery?.volunteerCnic || entry.delivery?.volunteerRating) return;

    handleUpdateEntry(entry.key, {
      delivery: {
        ...entry.delivery,
        volunteerRating: stars,
        ratedAt: new Date().toISOString(),
      },
    });

    updateVolunteerStats(entry.delivery.volunteerCnic, (u) => {
      const nextSum = (u.ratingSum || 0) + stars;
      const nextCount = (u.ratingCount || 0) + 1;
      return {
        ratingSum: nextSum,
        ratingCount: nextCount,
        averageRating: Number((nextSum / nextCount).toFixed(2)),
      };
    });
  };

  return (
    <div className="container py-4" style={{ maxWidth: '920px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 mb-0">Recipient Dashboard</h1>
          <p className="text-secondary small mb-0">
            Manage aid requests, verify digital payments, view your 6-digit Delivery OTP, and rate volunteers.
          </p>
        </div>
        <Link to="/zakat-eligibility" className="btn btn-sm btn-outline-success">
          Update Zakat Check
        </Link>
      </div>

      {accountStatus === 'PENDING_NGO_VERIFICATION' && (
        <div className="alert alert-warning small">
          <strong>Account Status: PENDING_NGO_VERIFICATION.</strong> Zakat requests and claims remain locked until NGO Admin approval.
        </div>
      )}

      {isFlagged && (
        <div className="alert alert-danger small">
          <strong>NGO Admin Review Required:</strong> {flagReason}
        </div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-body small">
              <h2 className="h6 fw-bold text-success">Verified Payment &amp; Identity</h2>
              <p className="mb-1"><strong>CNIC:</strong> {formatCnic(user.cnic)}</p>
              <p className="mb-1"><strong>Status:</strong> {accountStatus}</p>
              <p className="mb-1">
                <strong>Payment Account:</strong>{' '}
                {user.paymentDetails ? (
                  <>
                    {PAYMENT_METHOD_LABELS[user.paymentDetails.paymentMethod] || user.paymentDetails.paymentMethod} &mdash;{' '}
                    <code>{user.paymentDetails.accountNumber}</code>
                  </>
                ) : (
                  'Not configured'
                )}
              </p>
              <p className="mb-0"><strong>City / Phone:</strong> {user.city || '—'} / {user.phone || '—'}</p>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-body small">
              <h2 className="h6 fw-bold text-success">Zakat &amp; Family Verification</h2>
              <p className="mb-1">
                <strong>Nisab Status:</strong>{' '}
                {user.zakatEligibility
                  ? user.zakatEligibility.eligible
                    ? 'Eligible (Below Nisab)'
                    : 'Sahib-e-Nisab (Above Nisab)'
                  : 'Not checked yet'}
              </p>
              <p className="mb-2">
                <strong>Shariah / Syed Declaration:</strong> {user.shariahDeclared ? 'Confirmed' : 'Pending'}
              </p>
              <div className="text-secondary">
                <strong>Immediate Family ({familyList.length}):</strong>
                <ul className="mb-0 ps-3">
                  {familyList.map((m, idx) => (
                    <li key={idx}>{m.relation}: {formatCnic(m.cnic)}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AccountSecuritySettings />

      <h2 className="h5 mb-3">My Aid Requests &amp; Incoming Support ({myEntries.length})</h2>
      {myEntries.length === 0 ? (
        <p className="text-secondary">
          No active requests yet. <Link to="/">Browse categories</Link> to request aid.
        </p>
      ) : (
        <div className="d-flex flex-column gap-2">
          {myEntries.map((x) => {
            const ratingFooter =
              isPhysicalCategory(x.category) && x.delivery?.stage === 'DELIVERED' ? (
                <div className="border rounded p-2 px-3 mt-2 bg-white small">
                  {x.delivery.volunteerRating ? (
                    <span className="text-success fw-semibold">
                      You rated {x.delivery.volunteerName}: {'⭐'.repeat(x.delivery.volunteerRating)} ({x.delivery.volunteerRating}/5)
                    </span>
                  ) : (
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <strong>Rate Volunteer ({x.delivery.volunteerName}):</strong>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: '130px' }}
                        value={ratingDrafts[x.key] || 5}
                        onChange={(e) =>
                          setRatingDrafts((prev) => ({ ...prev, [x.key]: Number(e.target.value) }))
                        }
                      >
                        <option value={5}>5 Stars ⭐⭐⭐⭐⭐</option>
                        <option value={4}>4 Stars ⭐⭐⭐⭐</option>
                        <option value={3}>3 Stars ⭐⭐⭐</option>
                        <option value={2}>2 Stars ⭐⭐</option>
                        <option value={1}>1 Star ⭐</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn-sm btn-brand"
                        onClick={() => handleRateVolunteer(x)}
                      >
                        Submit Rating
                      </button>
                    </div>
                  )}
                </div>
              ) : null;

            return (
              <DonationAccordionItem
                key={x.key}
                entry={x}
                user={user}
                hidePaymentFormByDefault={true}
                onUpdateEntry={handleUpdateEntry}
                extraFooter={ratingFooter}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
