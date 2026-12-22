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
  save,
} from '../../utils/storage.js';

export default function DonorDashboard() {
  const { user } = useAuth();
  const [entries, setEntries] = useState(() => load('entries'));
  const [requestNotice, setRequestNotice] = useState('');
  const users = load('users');
  const latestDonor = users.find((u) => u.cnic === user.cnic) || user;
  const donorStrikes = latestDonor.fraudStrikes || 0;
  const donorTrustScore = latestDonor.trustScore ?? 100;
  const hasConductWarning = Boolean(latestDonor.conductWarning || (donorStrikes > 0 && donorStrikes < 3));
  const probationCleanCount = latestDonor.probationCleanCount || 0;
  const verifiedDonationsCount = latestDonor.verifiedDonationsCount || 0;
  const isDonorSuspended = Boolean(latestDonor.isSuspended || latestDonor.suspended || donorStrikes >= 3);

  const handlePrintCertificate = () => {
    const issuedOn = new Date().toLocaleDateString();
    const certHtml = `<!DOCTYPE html>
<html><head><title>Amaanat Exemplary Conduct Certificate</title>
<style>
  body { font-family: Georgia, serif; background: #f3f6f2; padding: 40px; text-align: center; color: #1a2820; }
  .cert { max-width: 720px; margin: 0 auto; background: #fff; border: 8px double #0F5132; padding: 48px 36px; border-radius: 10px; }
  h1 { color: #0F5132; margin: 0 0 8px; font-size: 32px; }
  .sub { color: #D97706; font-weight: bold; letter-spacing: 2px; font-size: 13px; text-transform: uppercase; margin-bottom: 28px; }
  .name { font-size: 28px; font-weight: bold; color: #0F5132; margin: 16px 0 8px; border-bottom: 2px solid #d1e7dd; display: inline-block; padding: 0 24px 6px; }
  .meta { font-size: 14px; color: #4b5563; margin: 18px 0; line-height: 1.7; }
  .badge { display: inline-block; background: #dcfce7; color: #15803d; padding: 6px 16px; border-radius: 999px; font-weight: bold; font-size: 13px; }
</style></head>
<body onload="window.print()">
  <div class="cert">
    <h1>Amaanat</h1>
    <div class="sub">Exemplary Conduct Certificate</div>
    <p>This certifies that</p>
    <div class="name">${latestDonor.name}</div>
    <div class="meta">
      CNIC: <strong>${formatCnic(latestDonor.cnic)}</strong> &bull; City: <strong>${latestDonor.city || 'Pakistan'}</strong><br/>
      Trust Score: <strong>${donorTrustScore}%</strong> &bull; Active Fraud Strikes: <strong>${donorStrikes}/3</strong> &bull; Verified Donations: <strong>${verifiedDonationsCount}</strong><br/>
      Issued On: <strong>${issuedOn}</strong>
    </div>
    <div class="badge">✓ Verified Shariah &amp; Anti-Fraud Good Standing</div>
  </div>
</body></html>`;
    const win = window.open('', '_blank', 'width=840,height=640');
    if (win) {
      win.document.write(certHtml);
      win.document.close();
    }
  };

  // Strict schema filter: only structured Blood SOS, financial contributions, and physical donations
  const myEntries = entries.filter((e) => {
    if (!isValidTrackedEntry(e)) return false;
    return (
      e.by === user.cnic ||
      e.matchedBy === user.cnic ||
      (e.donorCnics || []).includes(user.cnic)
    );
  });

  const topVolunteers = users
    .filter((u) => u.role === 'volunteer' && !u.suspended)
    .sort(
      (a, b) =>
        (b.averageRating || 0) - (a.averageRating || 0) ||
        (b.completedDeliveries || 0) - (a.completedDeliveries || 0)
    )
    .slice(0, 6);

  const handleUpdateEntry = (entryKey, patch) => {
    const next = load('entries').map((x) => (x.key === entryKey ? { ...x, ...patch } : x));
    save('entries', next);
    setEntries(next);
  };

  const handleRequestVolunteer = (volunteer) => {
    const targetEntry = myEntries.find(
      (e) => isPhysicalCategory(e.category) && e.status !== 'open' && !e.delivery
    );
    if (!targetEntry) {
      setRequestNotice(
        `No unassigned matched physical donation found. Match a Food or Clothes donation first, then assign ${volunteer.name}.`
      );
      return;
    }

    const deliveryOtp = String(Math.floor(100000 + Math.random() * 900000));
    handleUpdateEntry(targetEntry.key, {
      delivery: {
        volunteerCnic: volunteer.cnic,
        volunteerName: volunteer.name,
        deliveryOtp,
        stage: 'ASSIGNED',
        assignedAt: new Date().toISOString(),
        pickupPhoto: null,
        deliveryPhoto: null,
        issueReported: { reported: false, reason: '', reportedAt: null },
      },
    });
    setRequestNotice(
      `Requested ${volunteer.name} for your ${targetEntry.category} donation! 6-digit Delivery OTP generated.`
    );
  };

  return (
    <div className="container py-4" style={{ maxWidth: '920px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 mb-0">
            Donor Dashboard{' '}
            {donorStrikes > 0 && (
              <span className="badge text-bg-danger ms-2 fs-6">
                ⚠ {donorStrikes}/3 Fraud Strikes
              </span>
            )}
          </h1>
          <p className="text-secondary small mb-0">
            Track physical deliveries, review Zakat/General Aid proofs, and request top-rated volunteers.
          </p>
        </div>
        <Link to="/" className="btn btn-sm btn-brand">
          Donate Now
        </Link>
      </div>

      {isDonorSuspended && (
        <div className="alert alert-danger small">
          <strong>Account Suspended ({donorStrikes}/3 Fraud Strikes):</strong>{' '}
          {latestDonor.suspensionReason || 'You are blocked from arranging Blood SOS requests until reinstated by an NGO Admin.'}
        </div>
      )}

      {/* Trust & Discipline Card + VIS / Donor Certificate Check */}
      <div className="card mb-4 border-success">
        <div className="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
          <h2 className="h6 fw-bold text-success mb-0">Trust &amp; Discipline Card</h2>
          {hasConductWarning && !isDonorSuspended && (
            <span className="badge text-bg-warning">⚠ Conduct Warning</span>
          )}
          {isDonorSuspended && (
            <span className="badge text-bg-danger">Suspended</span>
          )}
          {!isDonorSuspended && donorStrikes === 0 && (
            <span className="badge text-bg-success">Good Standing</span>
          )}
        </div>
        <div className="card-body">
          <div className="row g-3 text-center text-sm-start mb-3">
            <div className="col-sm-4">
              <div className="small text-secondary">Trust Score</div>
              <div className={`h4 fw-bold mb-0 ${donorTrustScore >= 75 ? 'text-success' : donorTrustScore >= 50 ? 'text-warning' : 'text-danger'}`}>
                {donorTrustScore}%
              </div>
            </div>
            <div className="col-sm-4">
              <div className="small text-secondary">Active Strikes</div>
              <div className={`h4 fw-bold mb-0 ${donorStrikes === 0 ? 'text-success' : 'text-danger'}`}>
                {donorStrikes}/3
              </div>
            </div>
            <div className="col-sm-4">
              <div className="small text-secondary">Verified Donations</div>
              <div className="h4 fw-bold mb-0 text-primary">{verifiedDonationsCount}</div>
            </div>
          </div>

          {isDonorSuspended || donorStrikes >= 3 ? (
            <div className="alert alert-danger py-2 mb-0 small">
              <strong>Certificate Status:</strong> Certificate Revoked &mdash; Account Suspended. Contact NGO Admin to appeal or request reinstatement.
            </div>
          ) : donorStrikes > 0 ? (
            <div className="alert alert-warning py-2 mb-0 small">
              <strong>Certificate Status:</strong> Certificate Locked (Conduct Probation). Complete{' '}
              <strong>{Math.max(0, 3 - probationCleanCount)}</strong> more verified, confirmed donation(s) ({probationCleanCount}/3 completed) without issues to automatically clear the warning tag and unlock your certificate.
              {latestDonor.conductWarningReason && (
                <div className="mt-1 text-dark">
                  <strong>Latest Warning Note:</strong> {latestDonor.conductWarningReason}
                </div>
              )}
            </div>
          ) : (
            <div className="alert alert-success py-2 mb-0 small d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span>
                <strong>Certificate Status:</strong> Eligible &mdash; Exemplary Conduct Certificate
              </span>
              <button
                type="button"
                className="btn btn-sm btn-success"
                onClick={handlePrintCertificate}
              >
                Print / Download Certificate
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Top-Rated Volunteers */}
      <div className="card mb-4">
        <div className="card-header bg-white d-flex justify-content-between align-items-center">
          <h2 className="h6 fw-bold text-success mb-0">Top-Rated Volunteers</h2>
          <span className="small text-secondary">{topVolunteers.length} available</span>
        </div>
        <div className="card-body">
          {requestNotice && <div className="alert alert-info py-2 small">{requestNotice}</div>}
          {topVolunteers.length === 0 ? (
            <p className="text-secondary small mb-0">No active volunteers registered yet.</p>
          ) : (
            <div className="row g-3">
              {topVolunteers.map((v) => (
                <div className="col-md-4" key={v.cnic}>
                  <div className="border rounded p-2 px-3 h-100 bg-light d-flex flex-column justify-content-between">
                    <div className="small">
                      <div className="fw-bold">{v.name}</div>
                      <div className="text-secondary">{v.city || 'Pakistan'}</div>
                      <div className="mt-1">
                        ⭐ <strong>{v.averageRating ? v.averageRating.toFixed(1) : 'New'}</strong>{' '}
                        {v.ratingCount ? `(${v.ratingCount})` : ''} &bull;{' '}
                        {v.completedDeliveries || 0} deliveries
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-success mt-2"
                      onClick={() => handleRequestVolunteer(v)}
                    >
                      Request Volunteer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <AccountSecuritySettings />

      <div className="card mb-4">
        <div className="card-body small">
          <h2 className="h6 fw-bold text-success">Identity Summary</h2>
          <span>
            <strong>CNIC:</strong> {formatCnic(user.cnic)} &bull; <strong>City:</strong>{' '}
            {user.city || '—'} &bull; <strong>Phone:</strong> {user.phone || '—'}
          </span>
        </div>
      </div>

      <h2 className="h5 mb-3">My Donations &amp; Tracking ({myEntries.length})</h2>
      {myEntries.length === 0 ? (
        <p className="text-secondary">
          You have not posted or matched any donations yet. <Link to="/">Browse categories</Link>.
        </p>
      ) : (
        <div className="d-flex flex-column gap-2">
          {myEntries.map((x) => (
            <DonationAccordionItem
              key={x.key}
              entry={x}
              user={user}
              hidePaymentFormByDefault={true}
              onUpdateEntry={handleUpdateEntry}
            />
          ))}
        </div>
      )}
    </div>
  );
}
