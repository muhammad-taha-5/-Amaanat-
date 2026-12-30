import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { recordDonorFraudStrike, recordVerifiedDonationForDonor } from '../utils/storage.js';
import DeliveryStepperTracker from './DeliveryStepperTracker.jsx';

/**
 * Expanded accordion body for Medical & Medicine Aid entries:
 * - Shows Care Type, Zakat Eligible badge, Hospital/Doctor Name, Prescription/Bill preview & download.
 * - Shows Financial Contributions (PKR, TID, status, Payment Screenshot preview & download)
 *   with 3-action Recipient verification (Confirm Funds, Deny / Release, Reject & Report Fake TID/Slip).
 * - Shows Physical Medicine Shipments with DeliveryStepperTracker and Recipient-only 6-digit deliveryOtp.
 */
export default function MedicalAccordionBody({ entry, user, onUpdateEntry }) {
  const { updateVolunteerStats } = useAuth();
  const [fakeOpenId, setFakeOpenId] = useState(null);
  const [fakeReasons, setFakeReasons] = useState({});
  const [stars, setStars] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueReason, setIssueReason] = useState('');
  const [feedback, setFeedback] = useState(null);

  const med = entry.medicalAid || {};
  const financialContribs = entry.medicalContributions?.length
    ? entry.medicalContributions
    : entry.paymentProofs || [];
  const shipments = entry.shipments || [];

  const isVolunteer = user?.role === 'volunteer' && entry.delivery?.volunteerCnic === user?.cnic;
  const recipientCnic = entry.type === 'receiver' ? entry.by : entry.matchedBy;
  const donorCnic = entry.type === 'donor' ? entry.by : entry.matchedBy;
  const isRecipientOwner = user?.role === 'receiver' && user?.cnic === recipientCnic;
  const isDonorParty =
    user?.role === 'donor' &&
    (user?.cnic === donorCnic || (entry.donorCnics || []).includes(user?.cnic));
  const isPhysicalDelivered =
    entry.deliveryStatus === 'DELIVERED' ||
    entry.delivery?.stage === 'DELIVERED' ||
    shipments.some((s) => s.deliveryStatus === 'DELIVERED');
  const assignedVolunteerCnic = entry.delivery?.volunteerCnic || shipments[0]?.volunteerCnic;
  const assignedVolunteerName =
    entry.delivery?.volunteerName || shipments[0]?.volunteerName || 'Volunteer';
  const alreadyRated = Boolean(entry.hasRated || entry.delivery?.volunteerRating);
  const givenRating = entry.givenRating || entry.delivery?.volunteerRating;

  const handleSubmitRating = (e) => {
    e.preventDefault();
    if (!assignedVolunteerCnic || alreadyRated || !onUpdateEntry) return;
    const score = Number(stars || 5);
    const ratedAt = new Date().toISOString();

    onUpdateEntry(entry.key, {
      hasRated: true,
      givenRating: score,
      ratingFeedback: ratingFeedback.trim(),
      delivery: entry.delivery
        ? {
            ...entry.delivery,
            volunteerRating: score,
            ratingFeedback: ratingFeedback.trim(),
            ratedAt,
          }
        : undefined,
    });

    updateVolunteerStats(assignedVolunteerCnic, (u) => {
      const nextSum = (u.ratingSum || 0) + score;
      const nextCount = (u.ratingCount || 0) + 1;
      return {
        ratingSum: nextSum,
        ratingCount: nextCount,
        averageRating: Number((nextSum / nextCount).toFixed(2)),
      };
    });

    setRatingFeedback('');
    setFeedback({ type: 'success', text: `Rated ${assignedVolunteerName} ${score}/5 stars!` });
  };

  const handleReportIssue = (e) => {
    e.preventDefault();
    if (!issueReason.trim() || !onUpdateEntry) return;
    const reportedAt = new Date().toISOString();

    onUpdateEntry(entry.key, {
      delivery: {
        ...(entry.delivery || {
          volunteerCnic: assignedVolunteerCnic || '',
          volunteerName: assignedVolunteerName,
          stage: entry.deliveryStatus || 'DELIVERED',
        }),
        issueReported: {
          reported: true,
          reason: issueReason.trim(),
          reportedAt,
          reportedBy: user.cnic,
        },
      },
    });

    setIssueOpen(false);
    setIssueReason('');
    setFeedback({
      type: 'warning',
      text: 'Delivery issue reported and routed to NGO Admin Command Center.',
    });
  };
  const proofUrl = med.prescriptionProof?.dataUrl || entry.medicalProof?.dataUrl;
  const proofName =
    med.prescriptionProof?.fileName || entry.medicalProof?.fileName || 'medical-prescription.png';

  const goalAmount = Number(entry.goalAmount ?? entry.quantity ?? 0);
  const confirmedAmount = Number(entry.confirmedAmount ?? 0);
  const pendingAmount = Number(entry.pendingAmount ?? 0);
  const remainingPacks = Number(med.remainingPacks ?? entry.remainingPacks ?? 0);

  const computeParentMedicalStatus = (nextConfirmed, nextPending, nextContribs) => {
    const nextRemaining = Math.max(0, goalAmount - (nextConfirmed + nextPending));
    const hasPendingFinancial = nextContribs.some((c) => c.status === 'pending_verification');
    const allShipmentsDelivered =
      shipments.length === 0 || shipments.every((s) => s.deliveryStatus === 'DELIVERED');
    const hasConfirmed =
      nextContribs.some((c) => c.status === 'COMPLETED') ||
      shipments.some((s) => s.deliveryStatus === 'DELIVERED');

    if (nextRemaining <= 0 && nextPending === 0 && remainingPacks <= 0 && allShipmentsDelivered && !hasPendingFinancial && hasConfirmed) {
      return '✅ Donation Completed';
    }
    if (hasPendingFinancial) return '⏳ Pending Verification';
    if (hasConfirmed || nextConfirmed > 0) return 'Partially Funded';
    return 'open';
  };

  // Action 1: ✓ Confirm Funds Received
  const handleConfirmFunds = (contrib) => {
    if (!onUpdateEntry) return;
    setFeedback(null);
    const amount = Number(contrib.amountPkr ?? contrib.amountSent ?? 0);
    const confirmedAt = new Date().toISOString();

    const nextContribs = financialContribs.map((c) =>
      c.id === contrib.id ? { ...c, status: 'COMPLETED', confirmedAt } : c
    );
    const nextProofs = (entry.paymentProofs || []).map((p) =>
      p.id === contrib.id ? { ...p, status: 'COMPLETED', confirmedAt } : p
    );

    const nextConfirmed = confirmedAmount + amount;
    const nextPending = Math.max(0, pendingAmount - amount);
    const nextRemaining = Math.max(0, goalAmount - (nextConfirmed + nextPending));
    const nextStatus = computeParentMedicalStatus(nextConfirmed, nextPending, nextContribs);

    recordVerifiedDonationForDonor(contrib.donorCnic);
    onUpdateEntry(entry.key, {
      confirmedAmount: nextConfirmed,
      pendingAmount: nextPending,
      remainingAmount: nextRemaining,
      status: nextStatus,
      medicalContributions: nextContribs,
      paymentProofs: nextProofs,
      medicalAid: { ...med, remainingAmount: nextRemaining },
    });

    setFeedback({
      type: 'success',
      text: `Confirmed PKR ${amount.toLocaleString()} received from ${contrib.donorName}.`,
    });
  };

  // Action 2: ✕ Deny / Release Amount (Immediate Release, No Admin Queue)
  const handleDenyFunds = (contrib) => {
    if (!onUpdateEntry) return;
    setFeedback(null);
    const amount = Number(contrib.amountPkr ?? contrib.amountSent ?? 0);
    const deniedAt = new Date().toISOString();

    const nextContribs = financialContribs.map((c) =>
      c.id === contrib.id ? { ...c, status: 'DENIED_BY_RECIPIENT', deniedAt } : c
    );
    const nextProofs = (entry.paymentProofs || []).map((p) =>
      p.id === contrib.id ? { ...p, status: 'DENIED_BY_RECIPIENT', deniedAt } : p
    );

    const nextPending = Math.max(0, pendingAmount - amount);
    const nextRemaining = Math.max(0, goalAmount - (confirmedAmount + nextPending));
    const nextStatus = computeParentMedicalStatus(confirmedAmount, nextPending, nextContribs);

    onUpdateEntry(entry.key, {
      pendingAmount: nextPending,
      remainingAmount: nextRemaining,
      status: nextStatus,
      medicalContributions: nextContribs,
      paymentProofs: nextProofs,
      medicalAid: { ...med, remainingAmount: nextRemaining },
    });

    setFeedback({
      type: 'info',
      text: `Denied PKR ${amount.toLocaleString()} from ${contrib.donorName} and restored amount to Remaining Needed.`,
    });
  };

  // Action 3: ⚠ Reject & Report Fake TID/Slip (Immediate Release + Donor Strike + NGO Admin Queue)
  const handleRejectFakeFunds = (contrib, e) => {
    e.preventDefault();
    if (!onUpdateEntry) return;
    setFeedback(null);
    const amount = Number(contrib.amountPkr ?? contrib.amountSent ?? 0);
    const reason = (fakeReasons[contrib.id] || '').trim() || 'Fake/invalid TID or payment screenshot';
    const rejectedAt = new Date().toISOString();

    const nextContribs = financialContribs.map((c) =>
      c.id === contrib.id ? { ...c, status: 'REJECTED_FAKE', fakeReason: reason, rejectedAt } : c
    );
    const nextProofs = (entry.paymentProofs || []).map((p) =>
      p.id === contrib.id ? { ...p, status: 'REJECTED_FAKE', fakeReason: reason, rejectedAt } : p
    );

    const nextPending = Math.max(0, pendingAmount - amount);
    const nextRemaining = Math.max(0, goalAmount - (confirmedAmount + nextPending));
    const nextStatus = computeParentMedicalStatus(confirmedAmount, nextPending, nextContribs);

    const fraudReport = {
      id: Date.now(),
      contributionId: contrib.id,
      donorCnic: contrib.donorCnic,
      donorName: contrib.donorName,
      amountPkr: amount,
      tid: contrib.tid,
      reason,
      donorReceipt: contrib.screenshot || null,
      prescriptionProof: med.prescriptionProof || entry.medicalProof || null,
      reportedAt: rejectedAt,
      reportedBy: user.cnic,
    };

    const updatedDonor = recordDonorFraudStrike(contrib.donorCnic, reason);
    onUpdateEntry(entry.key, {
      pendingAmount: nextPending,
      remainingAmount: nextRemaining,
      status: nextStatus,
      medicalContributions: nextContribs,
      paymentProofs: nextProofs,
      medicalFraudReports: [...(entry.medicalFraudReports || []), fraudReport],
      medicalAid: { ...med, remainingAmount: nextRemaining },
    });

    setFakeOpenId(null);
    setFakeReasons((prev) => ({ ...prev, [contrib.id]: '' }));
    setFeedback({
      type: 'warning',
      text: `Rejected as Fake & restored PKR ${amount.toLocaleString()}. Donor ${contrib.donorName} now has ${updatedDonor?.fraudStrikes || 1}/3 fraud strike(s).`,
    });
  };

  return (
    <div className="d-flex flex-column gap-2">
      {feedback && (
        <div className={`alert alert-${feedback.type} py-2 small mb-0`}>{feedback.text}</div>
      )}

      {(entry.delivery || entry.deliveryStatus || shipments.length > 0) && (
        <DeliveryStepperTracker entry={entry} />
      )}

      <div className="border rounded p-2 bg-white small">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
          <span>
            <strong>Care Type:</strong> {med.careTypeLabel || 'Medical Aid'}
          </span>
          <span className={`badge ${entry.zakatEligible ? 'text-bg-success' : 'text-bg-secondary'}`}>
            {entry.zakatEligible ? 'Zakat Eligible' : 'General Medical Aid'}
          </span>
        </div>

        {med.hospitalName && (
          <div className="text-secondary mb-1">
            <strong>Hospital / Doctor:</strong> {med.hospitalName}
          </div>
        )}
        <div className="text-secondary mb-1">
          <strong>City / Sector:</strong> {med.cityArea || entry.city || 'Pakistan'}
          {med.estimatedWeightKg > 0 && (
            <>
              {' '}
              &bull; <strong>Weight:</strong> ~{med.estimatedWeightKg} kg
            </>
          )}
        </div>

        {(isVolunteer || user?.cnic === entry.by) && med.privateAddress && (
          <div className="border-top pt-1 mt-1 text-dark">
            <strong>🔒 Private Address:</strong> {med.privateAddress} ({med.privatePhone})
          </div>
        )}

        {proofUrl && (
          <div className="mt-2">
            <strong className="d-block mb-1">Prescription / Hospital Bill:</strong>
            <img
              src={proofUrl}
              alt="Prescription or Hospital Bill"
              className="img-thumbnail d-block mb-1"
              style={{ maxHeight: '150px' }}
            />
            <a href={proofUrl} download={proofName} className="btn btn-sm btn-outline-success">
              ⬇ Download ({proofName})
            </a>
          </div>
        )}

        {med.itemPreview?.dataUrl && (
          <div className="mt-2">
            <strong className="d-block mb-1">Medicine Box / Expiry Photo:</strong>
            <img
              src={med.itemPreview.dataUrl}
              alt="Medicine Box Preview"
              className="img-thumbnail d-block"
              style={{ maxHeight: '140px' }}
            />
          </div>
        )}
      </div>

      {/* Financial Contributions */}
      {financialContribs.length > 0 && (
        <div className="d-flex flex-column gap-2">
          <div className="small fw-bold text-secondary">
            Financial Medical Contributions ({financialContribs.length})
          </div>
          {financialContribs.map((c) => (
            <div key={c.id} className="border rounded p-2 bg-white small">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                <strong>
                  {c.donorName} &bull; PKR {Number(c.amountPkr ?? c.amountSent ?? 0).toLocaleString()}
                </strong>
                <span
                  className={`badge ${
                    c.status === 'COMPLETED'
                      ? 'text-bg-success'
                      : c.status === 'REJECTED_FAKE' || c.status === 'FLAGGED_NGO_REVIEW'
                      ? 'text-bg-danger'
                      : c.status === 'DENIED_BY_RECIPIENT'
                      ? 'text-bg-secondary'
                      : 'text-bg-warning'
                  }`}
                >
                  {c.status === 'COMPLETED'
                    ? '✓ Confirmed by Receiver'
                    : c.status === 'REJECTED_FAKE'
                    ? '⚠ Rejected as Fake — Admin Notified'
                    : c.status === 'DENIED_BY_RECIPIENT'
                    ? 'Denied by Recipient — Amount Released'
                    : '⏳ Pending Verification'}
                </span>
              </div>
              <div className="text-secondary mb-1">
                <strong>TID:</strong> <code>{c.tid}</code> &bull;{' '}
                <strong>Submitted:</strong> {new Date(c.submittedAt).toLocaleString()}
              </div>
              {c.screenshot?.dataUrl && (
                <div className="mt-1 mb-2">
                  <img
                    src={c.screenshot.dataUrl}
                    alt="Payment Screenshot"
                    className="img-thumbnail d-block mb-1"
                    style={{ maxHeight: '140px' }}
                  />
                  <a
                    href={c.screenshot.dataUrl}
                    download={c.screenshot.fileName || `tid-${c.tid}.png`}
                    className="btn btn-sm btn-outline-success"
                  >
                    ⬇ Download Receipt
                  </a>
                </div>
              )}

              {c.status === 'REJECTED_FAKE' && c.fakeReason && (
                <div className="text-danger mt-1">
                  <strong>Rejection Reason:</strong> {c.fakeReason}
                </div>
              )}

              {(c.status === 'pending_verification' || c.status === 'PROOF_SUBMITTED') &&
                isRecipientOwner && (
                  <div className="border-top pt-2 mt-2">
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-success"
                        onClick={() => handleConfirmFunds(c)}
                      >
                        ✓ Confirm Funds Received
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-warning text-dark"
                        onClick={() => handleDenyFunds(c)}
                      >
                        ✕ Deny / Release Amount
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => setFakeOpenId((prev) => (prev === c.id ? null : c.id))}
                      >
                        ⚠ Reject &amp; Report Fake TID/Slip
                      </button>
                    </div>

                    {fakeOpenId === c.id && (
                      <form
                        className="input-group input-group-sm mt-2"
                        onSubmit={(e) => handleRejectFakeFunds(c, e)}
                      >
                        <input
                          className="form-control"
                          type="text"
                          placeholder="Reason (e.g. Fake/invalid TID or payment screenshot)..."
                          value={fakeReasons[c.id] || ''}
                          onChange={(e) =>
                            setFakeReasons((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                        />
                        <button type="submit" className="btn btn-danger">
                          Submit Fraud Report &amp; Release
                        </button>
                      </form>
                    )}
                  </div>
                )}
            </div>
          ))}
        </div>
      )}

      {/* Physical Medicine Shipments */}
      {shipments.length > 0 && (
        <div className="d-flex flex-column gap-2">
          <div className="small fw-bold text-secondary">
            Physical Medicine Shipments ({shipments.length})
          </div>
          {shipments.map((s) => {
            const isThisRecipient = user?.role === 'receiver' && user?.cnic === s.recipientCnic;
            return (
              <div key={s.id} className="border rounded p-2 bg-white small">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                  <strong>
                    {s.donorName} &rarr; {s.recipientName} &bull; {s.kitsCount} Kit(s) (~
                    {s.estimatedWeightKg} kg)
                  </strong>
                  <span className="badge text-bg-warning text-dark">
                    {s.deliveryStatus || 'AWAITING_VOLUNTEER'}
                  </span>
                </div>
                <div className="text-secondary">
                  <strong>City / Sector:</strong> {s.cityArea}
                </div>

                {(isThisRecipient || isRecipientOwner) && s.deliveryOtp && (
                  <div className="alert alert-success py-1 px-2 mt-2 mb-1 small">
                    <strong>🔐 Your Secret Delivery OTP:</strong>{' '}
                    <code className="fs-6">{s.deliveryOtp}</code>{' '}
                    <span className="text-muted">
                      (Share ONLY with the Volunteer upon receiving your medicines)
                    </span>
                  </div>
                )}

                {isVolunteer && (
                  <div className="border-top pt-1 mt-1">
                    <div>
                      <strong>Pickup:</strong> {s.pickupAddress} ({s.pickupPhone})
                    </div>
                    <div>
                      <strong>Drop-off:</strong> {s.dropoffAddress} ({s.dropoffPhone})
                    </div>
                  </div>
                )}

                {s.itemPhoto?.dataUrl && (
                  <img
                    src={s.itemPhoto.dataUrl}
                    alt="Medicine Box Photo"
                    className="img-thumbnail d-block mt-2"
                    style={{ maxHeight: '120px' }}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 1–5 Star Volunteer Rating Widget for Recipient after DELIVERED */}
      {isRecipientOwner && isPhysicalDelivered && assignedVolunteerCnic && (
        <div className="border rounded p-2 bg-white small">
          {alreadyRated ? (
            <div className="text-success fw-semibold">
              ✓ You rated {assignedVolunteerName}: {'⭐'.repeat(givenRating)} ({givenRating}/5)
              {entry.ratingFeedback && (
                <span className="text-secondary fw-normal ms-2">
                  &ldquo;{entry.ratingFeedback}&rdquo;
                </span>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmitRating} className="d-flex flex-column gap-2">
              <strong className="text-success-emphasis">
                Rate Volunteer ({assignedVolunteerName})
              </strong>
              <div className="d-flex flex-wrap gap-2">
                <select
                  className="form-select form-select-sm"
                  style={{ width: '160px' }}
                  value={stars}
                  onChange={(e) => setStars(Number(e.target.value))}
                >
                  <option value={5}>5 Stars ⭐⭐⭐⭐⭐</option>
                  <option value={4}>4 Stars ⭐⭐⭐⭐</option>
                  <option value={3}>3 Stars ⭐⭐⭐</option>
                  <option value={2}>2 Stars ⭐⭐</option>
                  <option value={1}>1 Star ⭐</option>
                </select>
                <input
                  className="form-control form-control-sm flex-grow-1"
                  type="text"
                  placeholder="Optional feedback on medicine condition & delivery..."
                  value={ratingFeedback}
                  onChange={(e) => setRatingFeedback(e.target.value)}
                />
                <button type="submit" className="btn btn-sm btn-brand">
                  Submit Rating
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Delivery Dispute Guard: Report Delivery Issue */}
      {(isRecipientOwner || isDonorParty) && (entry.delivery || shipments.length > 0) && (
        <div className="border rounded p-2 bg-white small">
          {entry.delivery?.issueReported?.reported ? (
            <div className="text-danger">
              <strong>⚠ Delivery Issue Reported to NGO Admin:</strong>{' '}
              {entry.delivery.issueReported.reason}
            </div>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                onClick={() => setIssueOpen((v) => !v)}
              >
                ⚠ Report Delivery Issue
              </button>
              {issueOpen && (
                <form className="input-group input-group-sm mt-2" onSubmit={handleReportIssue}>
                  <input
                    className="form-control"
                    type="text"
                    required
                    placeholder="Describe missing/damaged medicine or conduct issue..."
                    value={issueReason}
                    onChange={(e) => setIssueReason(e.target.value)}
                  />
                  <button type="submit" className="btn btn-danger">
                    Submit Dispute
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
