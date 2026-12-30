import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AdminDisputeModal from '../components/AdminDisputeModal.jsx';
import AdminUserDirectory from '../components/AdminUserDirectory.jsx';
import DonationAccordionItem from '../components/DonationAccordionItem.jsx';
import {
  blockDonorForRecipient,
  dismissDonorStrike,
  formatCnic,
  load,
  save,
  setUserSuspensionByCnic,
  upholdDonorStrike,
} from '../utils/storage.js';

export default function NgoVerificationQueue() {
  const { user, reviewNgoVerification, updateVolunteerStats } = useAuth();
  const [activeTab, setActiveTab] = useState('verifications'); // 'verifications' | 'disputes' | 'users'
  const [refreshTick, setRefreshTick] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [selectedDispute, setSelectedDispute] = useState(null);

  const allUsers = load('users');
  const allEntries = load('entries');

  const verificationApplicants = allUsers.filter((u) => u.ngoVerification);
  const pendingVerificationsCount = verificationApplicants.filter(
    (u) => (u.accountStatus || 'PENDING_NGO_VERIFICATION') === 'PENDING_NGO_VERIFICATION'
  ).length;

  // Collect all digital payment disputes and physical delivery complaints
  const disputes = allEntries.flatMap((entry) => {
    const items = [];
    const hasFlaggedDigital =
      entry.paymentProof?.status === 'FLAGGED_NGO_REVIEW' ||
      (entry.paymentProofs || []).some((p) => p.status === 'FLAGGED_NGO_REVIEW');
    if (hasFlaggedDigital || entry.adminResolution?.kind === 'digital') {
      items.push({ entry, kind: 'digital' });
    }
    if (entry.delivery?.issueReported?.reported || entry.adminResolution?.kind === 'physical') {
      items.push({ entry, kind: 'physical' });
    }
    if (entry.bloodFlag?.reported || entry.adminResolution?.kind === 'blood') {
      items.push({ entry, kind: 'blood' });
    }
    if ((entry.bloodFraudReports || []).length > 0 || entry.adminResolution?.kind === 'blood_fraud') {
      items.push({ entry, kind: 'blood_fraud' });
    }
    if ((entry.rationFraudReports || []).length > 0 || entry.adminResolution?.kind === 'ration_fraud') {
      items.push({ entry, kind: 'ration_fraud' });
    }
    if (entry.rationDenialAudit?.reported || entry.adminResolution?.kind === 'ration_denial_audit') {
      items.push({ entry, kind: 'ration_denial_audit' });
    }
    if (entry.recipientRationFraud?.reported || entry.adminResolution?.kind === 'recipient_ration_fraud') {
      items.push({ entry, kind: 'recipient_ration_fraud' });
    }
    if ((entry.medicalFraudReports || []).length > 0 || entry.adminResolution?.kind === 'medical_fraud') {
      items.push({ entry, kind: 'medical_fraud' });
    }
    return items;
  });

  const openDisputesCount = disputes.filter(
    (d) => !d.entry.adminResolution || d.entry.adminResolution.decision !== 'RESOLVED'
  ).length;
  const totalDisputesCount = disputes.length;
  const flaggedOrSuspendedCount = allUsers.filter(
    (u) =>
      u.isSuspended ||
      u.suspended ||
      (u.fraudStrikes || 0) > 0 ||
      u.conductWarning ||
      (u.blockedByRecipients?.length || 0) > 0 ||
      u.reviewFlag?.flagged ||
      u.volunteerFlag?.flagged
  ).length;

  const refresh = () => setRefreshTick((t) => t + 1);

  const handleDecision = (targetUser, decision) => {
    const notes =
      decision === 'APPROVED'
        ? 'Death certificate & Imam guarantor verified by NGO Admin.'
        : 'Verification rejected by NGO Admin. Resubmission required.';
    reviewNgoVerification(targetUser.cnic, decision, notes);
    setFeedback(`${targetUser.name} (${formatCnic(targetUser.cnic)}) marked as ${decision}.`);
    refresh();
  };

  const handleResolveDispute = (entry, kind, note) => {
    const decidedAt = new Date().toISOString();
    const cleanNote = note.trim() || 'Dispute reviewed and resolved by NGO Admin.';
    const updatedEntries = allEntries.map((x) => {
      if (x.key !== entry.key) return x;

      if (kind === 'digital') {
        const goal = Number(x.goalAmount ?? x.quantity ?? 0);
        const flaggedSum = (x.paymentProofs || []).reduce(
          (acc, p) => (p.status === 'FLAGGED_NGO_REVIEW' ? acc + Number(p.amountSent || 0) : acc),
          0
        );
        const fallbackAmt = flaggedSum || Number(x.paymentProof?.amountSent || 0);
        const nextConfirmed = Number(x.confirmedAmount ?? 0) + fallbackAmt;
        const nextPending = Math.max(0, Number(x.pendingAmount ?? 0) - fallbackAmt);
        const isDone = nextConfirmed >= goal && nextPending === 0;

        return {
          ...x,
          status: isDone ? 'FULFILLED' : 'partially_funded',
          confirmedAmount: nextConfirmed,
          pendingAmount: nextPending,
          paymentProof: x.paymentProof
            ? { ...x.paymentProof, status: 'COMPLETED', confirmedAt: decidedAt }
            : x.paymentProof,
          paymentProofs: (x.paymentProofs || []).map((p) =>
            p.status === 'FLAGGED_NGO_REVIEW' ? { ...p, status: 'COMPLETED', confirmedAt: decidedAt } : p
          ),
          adminResolution: { decision: 'RESOLVED', kind, note: cleanNote, decidedAt },
        };
      }

      return {
        ...x,
        adminResolution: { decision: 'RESOLVED', kind, note: cleanNote, decidedAt },
      };
    });
    save('entries', updatedEntries);

    if (kind === 'physical' && entry.delivery?.volunteerCnic) {
      updateVolunteerStats(entry.delivery.volunteerCnic, (u) => ({
        volunteerFlag: { flagged: false, reason: '' },
        trustScore: Math.min(100, (u.trustScore ?? 100) + 10),
      }));
    }

    setFeedback(`Case #${entry.key} marked RESOLVED.`);
    setSelectedDispute(null);
    refresh();
  };

  const handleRejectDispute = (entry, kind, note) => {
    const decidedAt = new Date().toISOString();
    const cleanNote =
      note.trim() || 'Fraudulent / unreceived payment rejected by NGO Admin. Pending balance restored.';
    const updatedEntries = allEntries.map((x) => {
      if (x.key !== entry.key) return x;

      if (kind === 'digital') {
        const flaggedSum = (x.paymentProofs || []).reduce(
          (acc, p) => (p.status === 'FLAGGED_NGO_REVIEW' ? acc + Number(p.amountSent || 0) : acc),
          0
        );
        const releaseAmt = flaggedSum || Number(x.paymentProof?.amountSent || 0);
        const nextPending = Math.max(0, Number(x.pendingAmount ?? 0) - releaseAmt);
        const confirmed = Number(x.confirmedAmount ?? 0);

        return {
          ...x,
          status: confirmed > 0 ? 'partially_funded' : 'open',
          pendingAmount: nextPending,
          paymentProof: x.paymentProof
            ? { ...x.paymentProof, status: 'REJECTED_BY_ADMIN' }
            : x.paymentProof,
          paymentProofs: (x.paymentProofs || []).map((p) =>
            p.status === 'FLAGGED_NGO_REVIEW' ? { ...p, status: 'REJECTED_BY_ADMIN' } : p
          ),
          adminResolution: { decision: 'REJECTED', kind, note: cleanNote, decidedAt },
        };
      }

      return {
        ...x,
        adminResolution: { decision: 'REJECTED', kind, note: cleanNote, decidedAt },
      };
    });
    save('entries', updatedEntries);
    setFeedback(
      kind === 'digital'
        ? `Case #${entry.key} rejected — pending amount restored to Remaining Needed.`
        : `Case #${entry.key} marked REJECTED.`
    );
    setSelectedDispute(null);
    refresh();
  };

  const handleSuspendUser = (targetUser, note) => {
    const reason =
      note.trim() || 'Account suspended by NGO Admin due to confirmed dispute / fraud.';
    setUserSuspensionByCnic(targetUser.cnic, true, reason);
    updateVolunteerStats(targetUser.cnic, (u) => ({
      isSuspended: true,
      suspended: true,
      suspensionReason: reason,
      suspendedAt: new Date().toISOString(),
      trustScore: Math.max(0, (u.trustScore ?? 100) - 40),
      volunteerFlag: { flagged: true, reason, flaggedAt: new Date().toISOString() },
    }));
    setFeedback(`Account ${targetUser.name} (${formatCnic(targetUser.cnic)}) suspended.`);
    setSelectedDispute(null);
    refresh();
  };

  const markEntryAdminDecision = (entryKey, decision, kind, note) => {
    const decidedAt = new Date().toISOString();
    const updatedEntries = load('entries').map((x) =>
      x.key === entryKey
        ? { ...x, adminResolution: { decision, kind, note, decidedAt } }
        : x
    );
    save('entries', updatedEntries);
  };

  const handleUpholdStrike = (entry, kind, donorUser, note) => {
    const cleanNote = note.trim() || 'Strike upheld and Conduct Warning issued by NGO Admin.';
    const updated = upholdDonorStrike(donorUser.cnic, cleanNote);
    markEntryAdminDecision(entry.key, 'STRIKE_UPHELD', kind, cleanNote);
    setFeedback(
      `Strike upheld for ${donorUser.name} (${updated?.fraudStrikes || 1}/3 strikes, Trust Score: ${updated?.trustScore ?? 75}%). Conduct Warning issued.`
    );
    setSelectedDispute(null);
    refresh();
  };

  const handleBlockDonorFromRecipient = (entry, kind, donorUser, recipientUser, note) => {
    const cleanNote =
      note.trim() ||
      `Donor ${donorUser.name} blocked from viewing or responding to ${recipientUser.name}'s requests.`;
    blockDonorForRecipient(recipientUser.cnic, donorUser.cnic);
    markEntryAdminDecision(entry.key, 'DONOR_BLOCKED_FOR_RECIPIENT', kind, cleanNote);
    setFeedback(
      `Blocked ${donorUser.name} from all requests by ${recipientUser.name}.`
    );
    setSelectedDispute(null);
    refresh();
  };

  const handleDismissStrike = (entry, kind, donorUser, note) => {
    const cleanNote = note.trim() || 'Report dismissed — strike cleared and trust score restored.';
    const updated = dismissDonorStrike(donorUser.cnic);
    markEntryAdminDecision(entry.key, 'DISMISSED_CLEARED', kind, cleanNote);
    setFeedback(
      `Report dismissed for ${donorUser.name}. Strikes: ${updated?.fraudStrikes ?? 0}/3, Trust Score: ${updated?.trustScore ?? 100}%.`
    );
    setSelectedDispute(null);
    refresh();
  };

  const handleToggleSuspendDirectory = (targetUser, shouldSuspend) => {
    setUserSuspensionByCnic(
      targetUser.cnic,
      shouldSuspend,
      shouldSuspend ? 'Suspended by NGO Admin from directory.' : ''
    );
    setFeedback(
      `${targetUser.name} (${formatCnic(targetUser.cnic)}) ${
        shouldSuspend ? 'suspended' : 'reinstated'
      }.`
    );
    refresh();
  };

  return (
    <div className="container py-4" style={{ maxWidth: '1040px' }} data-tick={refreshTick}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 mb-1 text-success fw-bold">NGO Admin Command Center</h1>
          <p className="text-secondary small mb-0">
            Verify parent/Imam guarantors, investigate payment &amp; delivery disputes, and audit registered users.
          </p>
        </div>
        <Link to="/dashboard" className="btn btn-sm btn-outline-secondary">
          Back to My Activity
        </Link>
      </div>

      {/* Live Summary Stats */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-md-3">
          <div className="card border-warning h-100">
            <div className="card-body py-2 px-3">
              <div className="small text-secondary">Pending Verifications</div>
              <div className="h4 fw-bold mb-0 text-warning">{pendingVerificationsCount}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-danger h-100">
            <div className="card-body py-2 px-3">
              <div className="small text-secondary">Open Disputes</div>
              <div className="h4 fw-bold mb-0 text-danger">{openDisputesCount}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-secondary h-100">
            <div className="card-body py-2 px-3">
              <div className="small text-secondary">Flagged / Suspended</div>
              <div className="h4 fw-bold mb-0">{flaggedOrSuspendedCount}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-success h-100">
            <div className="card-body py-2 px-3">
              <div className="small text-secondary">Registered Users</div>
              <div className="h4 fw-bold mb-0 text-success">{allUsers.length}</div>
            </div>
          </div>
        </div>
      </div>

      {feedback && <div className="alert alert-info py-2 small">{feedback}</div>}

      {/* Command Center Tabs */}
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'verifications' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('verifications')}
          >
            Pending Account Verifications{' '}
            {pendingVerificationsCount > 0 && (
              <span className="badge text-bg-warning ms-1">{pendingVerificationsCount}</span>
            )}
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'disputes' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('disputes')}
          >
            Disputes &amp; Complaints Inbox{' '}
            <span className={`badge ms-1 ${openDisputesCount > 0 ? 'text-bg-danger' : 'text-bg-secondary'}`}>
              {openDisputesCount} Open / {totalDisputesCount} Total
            </span>
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'users' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            All Users Directory ({allUsers.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'entries' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('entries')}
          >
            All Donations &amp; Entries ({allEntries.length})
          </button>
        </li>
      </ul>

      {/* Tab 1: Pending Verifications */}
      {activeTab === 'verifications' && (
        verificationApplicants.length === 0 ? (
          <div className="alert alert-light border">
            No applicants currently require or have submitted NGO manual parent verification.
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {verificationApplicants.map((applicant) => {
              const v = applicant.ngoVerification;
              const status = applicant.accountStatus || 'PENDING_NGO_VERIFICATION';
              const badgeClass =
                status === 'VERIFIED'
                  ? 'text-bg-success'
                  : status === 'REJECTED_NGO_VERIFICATION'
                  ? 'text-bg-danger'
                  : 'text-bg-warning';

              return (
                <div className="card" key={applicant.cnic}>
                  <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 bg-white">
                    <div>
                      <strong>{applicant.name}</strong> ({applicant.role}) &bull; CNIC: {formatCnic(applicant.cnic)}
                    </div>
                    <span className={`badge ${badgeClass}`}>{status}</span>
                  </div>

                  <div className="card-body">
                    <div className="row g-3 small">
                      <div className="col-md-6">
                        <h2 className="h6 fw-bold text-success">Applicant &amp; Proof Details</h2>
                        <p className="mb-1"><strong>Unavailable Parent:</strong> {v.unavailableParent}</p>
                        <p className="mb-1"><strong>Phone / City:</strong> {applicant.phone} ({applicant.city})</p>
                        <p className="mb-1"><strong>Submitted:</strong> {new Date(v.submittedAt).toLocaleString()}</p>
                        <div className="d-flex flex-wrap gap-2 mt-2">
                          {v.officialDocument?.dataUrl && (
                            <a
                              href={v.officialDocument.dataUrl}
                              download={v.officialDocument.fileName}
                              className="btn btn-sm btn-outline-primary"
                            >
                              View/Download Proof ({v.officialDocument.fileName})
                            </a>
                          )}
                          {v.signedLetter?.dataUrl && (
                            <a
                              href={v.signedLetter.dataUrl}
                              download={v.signedLetter.fileName}
                              className="btn btn-sm btn-outline-primary"
                            >
                              View/Download Imam Letter ({v.signedLetter.fileName})
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="col-md-6">
                        <h2 className="h6 fw-bold text-success">Guarantor Audit Trail</h2>
                        <p className="mb-1"><strong>Imam / Nikah Khawan:</strong> {v.imamName}</p>
                        <p className="mb-1"><strong>Imam CNIC:</strong> {formatCnic(v.imamCnic)}</p>
                        <p className="mb-1"><strong>Mosque Reg. No.:</strong> {v.mosqueRegNumber}</p>
                        <p className="mb-1"><strong>Imam Phone:</strong> {v.imamPhone}</p>
                        <p className="mb-0"><strong>Mosque Address:</strong> {v.mosqueAddress}</p>
                      </div>
                    </div>

                    {v.reviewedAt && (
                      <div className="alert alert-light border mt-3 mb-0 py-2 small">
                        <strong>Review Log:</strong> {v.reviewDecision} on {new Date(v.reviewedAt).toLocaleString()} &mdash; {v.reviewNotes}
                      </div>
                    )}
                  </div>

                  {status === 'PENDING_NGO_VERIFICATION' && (
                    <div className="card-footer bg-white d-flex gap-2 justify-content-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleDecision(applicant, 'REJECTED')}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-success"
                        onClick={() => handleDecision(applicant, 'APPROVED')}
                      >
                        Approve &amp; Verify Account
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Tab 2: Disputes & Complaints Inbox */}
      {activeTab === 'disputes' && (
        disputes.length === 0 ? (
          <div className="alert alert-light border">
            No digital payment disputes or physical delivery complaints reported yet.
          </div>
        ) : (
          <div className="list-group">
            {disputes.map(({ entry, kind }) => {
              const latestFraud = (entry.bloodFraudReports || [])[
                (entry.bloodFraudReports || []).length - 1
              ];
              const latestRationFraud = (entry.rationFraudReports || [])[
                (entry.rationFraudReports || []).length - 1
              ];
              const latestMedicalFraud = (entry.medicalFraudReports || [])[
                (entry.medicalFraudReports || []).length - 1
              ];
              const reason =
                kind === 'digital'
                  ? entry.paymentProof?.flagReason
                  : kind === 'blood_fraud'
                  ? `${latestFraud?.donorName || 'Donor'} (${latestFraud?.bagsArranged || 1} bag): ${latestFraud?.reason || 'Fake receipt reported'}`
                  : kind === 'ration_fraud'
                  ? `${latestRationFraud?.donorName || 'Donor'} (${latestRationFraud?.kitsSponsored || 1} kit): ${latestRationFraud?.reason || 'Fake receipt reported'}`
                  : kind === 'medical_fraud'
                  ? `${latestMedicalFraud?.donorName || 'Donor'} (PKR ${Number(latestMedicalFraud?.amountPkr || 0).toLocaleString()}): ${latestMedicalFraud?.reason || 'Fake TID/slip reported'}`
                  : kind === 'ration_denial_audit'
                  ? `Repeated Denials (${entry.rationDenialAudit?.denialCount || 3}x): ${entry.rationDenialAudit?.reason || 'Admin audit required'}`
                  : kind === 'recipient_ration_fraud'
                  ? `Counter-Dispute (${entry.recipientRationFraud?.donorName || 'Donor'}): ${entry.recipientRationFraud?.reason || 'Store confirmed pickup'}`
                  : kind === 'blood'
                  ? entry.bloodFlag?.reason
                  : entry.delivery?.issueReported?.reason;
              const timestamp =
                kind === 'digital'
                  ? entry.paymentProof?.flaggedAt
                  : kind === 'blood_fraud'
                  ? latestFraud?.reportedAt
                  : kind === 'ration_fraud'
                  ? latestRationFraud?.reportedAt
                  : kind === 'medical_fraud'
                  ? latestMedicalFraud?.reportedAt
                  : kind === 'ration_denial_audit'
                  ? entry.rationDenialAudit?.flaggedAt
                  : kind === 'recipient_ration_fraud'
                  ? entry.recipientRationFraud?.reportedAt
                  : kind === 'blood'
                  ? entry.bloodFlag?.flaggedAt
                  : entry.delivery?.issueReported?.reportedAt;
              const resolution = entry.adminResolution;

              return (
                <button
                  type="button"
                  key={`${entry.key}-${kind}`}
                  className="list-group-item list-group-item-action d-flex flex-wrap justify-content-between align-items-center gap-2"
                  onClick={() => setSelectedDispute({ entry, kind })}
                >
                  <div>
                    <div className="fw-bold small">
                      Case #{entry.key} &bull;{' '}
                      <span className="text-capitalize">{entry.category}</span> ({entry.quantity}) &bull;{' '}
                      <span className="text-danger">
                        {kind === 'digital'
                          ? 'Digital Payment Dispute'
                          : kind === 'blood_fraud'
                          ? 'HIGH PRIORITY: Fake Blood Receipt'
                          : kind === 'blood'
                          ? 'Blood SOS Invalid Slip'
                          : 'Physical Delivery Issue'}
                      </span>
                    </div>
                    <div className="small text-secondary">{reason}</div>
                    {timestamp && (
                      <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                        Reported: {new Date(timestamp).toLocaleString()}
                      </div>
                    )}
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <span
                      className={`badge ${
                        resolution?.decision === 'RESOLVED'
                          ? 'text-bg-success'
                          : resolution?.decision === 'REJECTED'
                          ? 'text-bg-secondary'
                          : 'text-bg-danger'
                      }`}
                    >
                      {resolution ? resolution.decision : 'OPEN CASE'}
                    </span>
                    <span className="btn btn-sm btn-outline-success">Investigate</span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      )}

      {/* Tab 3: All Users Directory */}
      {activeTab === 'users' && (
        <AdminUserDirectory users={allUsers} onToggleSuspend={handleToggleSuspendDirectory} />
      )}

      {/* Tab 4: All Donations & Entries */}
      {activeTab === 'entries' && (
        allEntries.length === 0 ? (
          <div className="alert alert-light border">No donations or requests have been posted yet.</div>
        ) : (
          <div className="d-flex flex-column gap-2">
            {allEntries.map((entry) => (
              <DonationAccordionItem
                key={entry.key}
                entry={entry}
                user={user}
                hidePaymentFormByDefault={true}
                onUpdateEntry={(key, patch) => {
                  save(
                    'entries',
                    allEntries.map((x) => (x.key === key ? { ...x, ...patch } : x))
                  );
                  refresh();
                }}
              />
            ))}
          </div>
        )
      )}

      {selectedDispute && (
        <AdminDisputeModal
          dispute={selectedDispute}
          users={allUsers}
          onClose={() => setSelectedDispute(null)}
          onResolve={handleResolveDispute}
          onReject={handleRejectDispute}
          onUpholdStrike={handleUpholdStrike}
          onBlockDonorForRecipient={handleBlockDonorFromRecipient}
          onDismissStrike={handleDismissStrike}
          onSuspendUser={handleSuspendUser}
        />
      )}
    </div>
  );
}
