import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import DeliveryStepperTracker from './DeliveryStepperTracker.jsx';

/**
 * Expanded accordion body for Clothes & Essentials entries:
 * - Shows Kit Type, Condition, Season, Size/Age, Estimated Weight (kg), City/Sector, and Item Photo.
 * - Renders DeliveryStepperTracker when a shipment/delivery is active.
 * - Enforces privacy: secret 6-digit deliveryOtp is visible ONLY to the Recipient,
 *   and private pickup/drop-off addresses are unlocked ONLY for the assigned Volunteer (or owner).
 * - Provides 1–5 Star Volunteer Rating after delivery and ⚠ Report Delivery Issue for NGO Admin review.
 */
export default function ClothesAccordionBody({ entry, user, onUpdateEntry }) {
  const { updateVolunteerStats } = useAuth();
  const [stars, setStars] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueReason, setIssueReason] = useState('');
  const [notice, setNotice] = useState('');

  const kit = entry.clothesKit || {};
  const shipments = entry.shipments || [];
  const isVolunteer = user?.role === 'volunteer' && entry.delivery?.volunteerCnic === user?.cnic;
  const recipientCnic = entry.type === 'receiver' ? entry.by : entry.matchedBy;
  const donorCnic = entry.type === 'donor' ? entry.by : entry.matchedBy;
  const isRecipientOwner = user?.role === 'receiver' && user?.cnic === recipientCnic;
  const isDonorParty =
    user?.role === 'donor' &&
    (user?.cnic === donorCnic || (entry.donorCnics || []).includes(user?.cnic));

  const isDelivered =
    entry.deliveryStatus === 'DELIVERED' ||
    entry.delivery?.stage === 'DELIVERED' ||
    entry.status === '✅ Donation Completed' ||
    shipments.some((s) => s.deliveryStatus === 'DELIVERED');

  const assignedVolunteerCnic = entry.delivery?.volunteerCnic || shipments[0]?.volunteerCnic;
  const assignedVolunteerName = entry.delivery?.volunteerName || shipments[0]?.volunteerName || 'Volunteer';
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
    setNotice(`Rated ${assignedVolunteerName} ${score}/5 stars!`);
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
    setNotice('Delivery issue reported and routed to NGO Admin Command Center.');
  };

  return (
    <div className="d-flex flex-column gap-2">
      {notice && <div className="alert alert-info py-2 small mb-0">{notice}</div>}

      {(entry.delivery || entry.deliveryStatus || shipments.length > 0) && (
        <DeliveryStepperTracker entry={entry} />
      )}

      <div className="border rounded p-2 bg-white small">
        <div className="d-flex flex-wrap justify-content-between gap-2 mb-1">
          <span>
            <strong>Kit:</strong> {kit.kitLabel}
          </span>
          <span>
            <strong>Weight:</strong> ~{kit.estimatedWeightKg ?? entry.estimatedWeightKg ?? 2} kg
          </span>
        </div>
        <div className="text-secondary mb-1">
          <strong>Condition:</strong> {kit.condition || 'Brand New / Gently Used'} &bull;{' '}
          <strong>Season:</strong> {kit.season || 'All-Season'} &bull;{' '}
          <strong>Size / Age:</strong> {kit.sizeRange || 'Standard'}
        </div>
        <div className="text-secondary mb-1">
          <strong>Public City / Sector:</strong> {kit.cityArea || entry.city || 'Pakistan'}
        </div>

        {(isVolunteer || user?.cnic === entry.by) && kit.privateAddress && (
          <div className="border-top pt-1 mt-1 text-dark">
            <strong>🔒 Private Address:</strong> {kit.privateAddress} ({kit.privatePhone})
          </div>
        )}

        {kit.urgencyNote && (
          <div className="text-secondary mt-1">
            <strong>Note:</strong> {kit.urgencyNote}
          </div>
        )}

        {kit.itemPreview?.dataUrl && (
          <div className="mt-2">
            <strong className="d-block mb-1">Item Photo / Preview:</strong>
            <img
              src={kit.itemPreview.dataUrl}
              alt="Clothes Item Preview"
              className="img-thumbnail d-block"
              style={{ maxHeight: '140px' }}
            />
          </div>
        )}
      </div>

      {shipments.length > 0 && (
        <div className="d-flex flex-column gap-2">
          <div className="small fw-bold text-secondary">
            Clothes Shipments ({shipments.length})
          </div>
          {shipments.map((s) => {
            const isThisRecipient = user?.role === 'receiver' && user?.cnic === s.recipientCnic;
            return (
              <div key={s.id} className="border rounded p-2 bg-white small">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                  <strong>
                    {s.donorName} &rarr; {s.recipientName} &bull; {s.packsCount} Pack(s) (~{s.estimatedWeightKg} kg)
                  </strong>
                  <span className="badge text-bg-warning text-dark">
                    {s.deliveryStatus || 'AWAITING_VOLUNTEER'}
                  </span>
                </div>
                <div className="text-secondary">
                  <strong>City / Sector:</strong> {s.cityArea}
                </div>

                {/* Secret 6-digit Delivery OTP visible ONLY to the Recipient */}
                {(isThisRecipient || isRecipientOwner) && s.deliveryOtp && (
                  <div className="alert alert-success py-1 px-2 mt-2 mb-1 small">
                    <strong>🔐 Your Secret Delivery OTP:</strong>{' '}
                    <code className="fs-6">{s.deliveryOtp}</code>{' '}
                    <span className="text-muted">(Share ONLY with the Volunteer upon receiving your clothes)</span>
                  </div>
                )}

                {isVolunteer && (
                  <div className="border-top pt-1 mt-1">
                    <div><strong>Pickup:</strong> {s.pickupAddress} ({s.pickupPhone})</div>
                    <div><strong>Drop-off:</strong> {s.dropoffAddress} ({s.dropoffPhone})</div>
                  </div>
                )}

                {s.itemPhoto?.dataUrl && (
                  <img
                    src={s.itemPhoto.dataUrl}
                    alt="Shipment Item Photo"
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
      {isRecipientOwner && isDelivered && assignedVolunteerCnic && (
        <div className="border rounded p-2 bg-white small">
          {alreadyRated ? (
            <div className="text-success fw-semibold">
              ✓ You rated {assignedVolunteerName}: {'⭐'.repeat(givenRating)} ({givenRating}/5)
              {entry.ratingFeedback && (
                <span className="text-secondary fw-normal ms-2">&ldquo;{entry.ratingFeedback}&rdquo;</span>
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
                  placeholder="Optional feedback on condition & delivery..."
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
                    placeholder="Describe missing/damaged parcel or conduct issue..."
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
