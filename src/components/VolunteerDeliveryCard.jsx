import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCnic, readProofFile, recordVerifiedDonationForDonor } from '../utils/storage.js';

const STAGES = ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'];
const STAGE_LABELS = {
  ASSIGNED: '1. Assigned',
  PICKED_UP: '2. Picked Up',
  IN_TRANSIT: '3. In Transit',
  DELIVERED: '4. Delivered',
};

/**
 * Chain-of-Custody delivery card for physical donations (Food & Clothes):
 * - Volunteer: uploads Pickup Photo -> In Transit -> Delivery Photo + 6-digit Recipient OTP.
 * - Donor / Recipient: views 6-digit Delivery OTP, proof photos, timestamps, and Volunteer CNIC.
 * - Recipient: can report missing item / issue, flagging the Volunteer account.
 */
export default function VolunteerDeliveryCard({ entry, user, onUpdateEntry }) {
  const { updateVolunteerStats } = useAuth();
  const [pickupPhoto, setPickupPhoto] = useState(null);
  const [deliveryPhoto, setDeliveryPhoto] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [issueReason, setIssueReason] = useState('');
  const [showIssueBox, setShowIssueBox] = useState(false);
  const [error, setError] = useState('');

  const delivery = entry.delivery;
  if (!delivery) return null;

  const isVolunteer = user.role === 'volunteer' && delivery.volunteerCnic === user.cnic;
  const isDonor =
    entry.type === 'donor' ? entry.by === user.cnic : entry.matchedBy === user.cnic;
  const isRecipient =
    entry.type === 'receiver' ? entry.by === user.cnic : entry.matchedBy === user.cnic;

  // OTP is visible ONLY to the Recipient and Donor, never to the Volunteer
  const canSeeOtp = (isRecipient || isDonor) && !isVolunteer;
  const currentIdx = STAGES.indexOf(delivery.stage);

  const handlePhotoUpload = async (setter, e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setter(parsed);
    } catch (err) {
      setError(err.message);
      e.target.value = '';
    }
  };

  const handleMarkPickedUp = () => {
    if (!pickupPhoto) {
      setError('Please upload a Pickup Photo (.jpg or .png) before marking Picked Up.');
      return;
    }
    setError('');
    try {
      const pickedUpAt = new Date().toISOString();
      onUpdateEntry(entry.key, {
        deliveryStatus: 'IN_TRANSIT',
        status: entry.category === 'clothes' ? 'IN_TRANSIT' : entry.status,
        shipments: (entry.shipments || []).map((s) => ({
          ...s,
          deliveryStatus: 'IN_TRANSIT',
          pickupProofImage: pickupPhoto,
          pickedUpAt,
        })),
        delivery: {
          ...delivery,
          stage: 'IN_TRANSIT',
          pickupPhoto,
          pickupProofImage: pickupPhoto,
          pickedUpAt,
        },
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkInTransit = () => {
    setError('');
    try {
      onUpdateEntry(entry.key, {
        delivery: {
          ...delivery,
          stage: 'IN_TRANSIT',
          inTransitAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkDelivered = (e) => {
    e.preventDefault();
    setError('');

    const isClothes = entry.category === 'clothes';
    const isMedicalPhysical = entry.category === 'medical';
    const isOptionalPhoto = isClothes || isMedicalPhysical;
    if (!isOptionalPhoto && !deliveryPhoto) {
      setError('Please upload a Delivery Photo (.jpg or .png) showing items/receipt.');
      return;
    }

    const expectedOtp = String(entry.shipments?.[0]?.deliveryOtp || delivery.deliveryOtp || '');
    if (otpInput.trim() !== expectedOtp) {
      setError('Incorrect 6-digit Delivery OTP. Ask the Recipient for the exact code.');
      return;
    }

    const deliveredAt = new Date().toISOString();
    const updatedShipments = (entry.shipments || []).map((s) => ({
      ...s,
      deliveryStatus: 'DELIVERED',
      deliveryPhoto: deliveryPhoto || s.deliveryPhoto || null,
      deliveredAt,
    }));

    const remKits = isClothes
      ? Number(entry.clothesKit?.remainingKits ?? entry.clothesKit?.remainingPacks ?? entry.remainingKits ?? 0)
      : Number(entry.medicalAid?.remainingPacks ?? entry.remainingPacks ?? 0);
    const remAmount = isMedicalPhysical
      ? Math.max(0, Number(entry.goalAmount ?? 0) - Number(entry.confirmedAmount ?? 0) - Number(entry.pendingAmount ?? 0))
      : 0;
    const hasPendingFinancial = isMedicalPhysical
      ? (entry.medicalContributions || entry.paymentProofs || []).some(
          (c) => c.status === 'pending_verification' || c.status === 'PROOF_SUBMITTED'
        )
      : false;
    const allShipmentsDelivered =
      updatedShipments.length === 0 ||
      updatedShipments.every((s) => s.deliveryStatus === 'DELIVERED');
    const nextParentStatus = isOptionalPhoto
      ? remKits <= 0 && remAmount <= 0 && !hasPendingFinancial && allShipmentsDelivered
        ? '✅ Donation Completed'
        : 'Partially Delivered'
      : 'delivered';

    try {
      onUpdateEntry(entry.key, {
        status: nextParentStatus,
        deliveryStatus: 'DELIVERED',
        shipments: updatedShipments,
        delivery: {
          ...delivery,
          stage: 'DELIVERED',
          deliveryPhoto: deliveryPhoto || null,
          deliveredAt,
        },
      });

      // Increment Volunteer's Completed Deliveries and Trust Score via AuthContext
      updateVolunteerStats(delivery.volunteerCnic, (u) => ({
        completedDeliveries: (u.completedDeliveries || 0) + 1,
        trustScore: Math.min(100, (u.trustScore ?? 100) + 5),
      }));

      // Count verified physical donation toward Donor's Trust Score & 3-donation Conduct Probation unlock
      const donorCnics = Array.from(
        new Set([
          ...updatedShipments.map((s) => s.donorCnic).filter(Boolean),
          ...(entry.donorCnics || []),
          ...(entry.type === 'donor' ? [entry.by] : entry.matchedBy ? [entry.matchedBy] : []),
        ])
      );
      donorCnics.forEach((dCnic) => recordVerifiedDonationForDonor(dCnic));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReportIssue = (e) => {
    e.preventDefault();
    if (!issueReason.trim()) return;
    setError('');
    const reportedAt = new Date().toISOString();

    try {
      onUpdateEntry(entry.key, {
        delivery: {
          ...delivery,
          issueReported: {
            reported: true,
            reason: issueReason.trim(),
            reportedAt,
            reportedBy: user.cnic,
          },
        },
      });

      // Flag the Volunteer account for NGO review and lower trust score via AuthContext
      updateVolunteerStats(delivery.volunteerCnic, (u) => ({
        trustScore: Math.max(0, (u.trustScore ?? 100) - 20),
        volunteerFlag: {
          flagged: true,
          reason: `Recipient reported missing item / issue: ${issueReason.trim()}`,
          flaggedAt: reportedAt,
        },
      }));
      setShowIssueBox(false);
      setIssueReason('');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="border rounded-3 p-3 mt-2 bg-light">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div className="small">
          <strong>Chain of Custody</strong> &bull; Volunteer: {delivery.volunteerName} (CNIC:{' '}
          {formatCnic(delivery.volunteerCnic)})
        </div>
        <span className={`badge ${delivery.stage === 'DELIVERED' ? 'text-bg-success' : 'text-bg-warning'}`}>
          {STAGE_LABELS[delivery.stage]}
        </span>
      </div>

      {/* 4-Step Progress Bar */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        {STAGES.map((stage, idx) => (
          <span
            key={stage}
            className={`badge ${idx <= currentIdx ? 'text-bg-success' : 'text-bg-secondary opacity-50'}`}
          >
            {STAGE_LABELS[stage]}
          </span>
        ))}
      </div>

      {/* Delivery OTP shown ONLY to Recipient and Donor */}
      {canSeeOtp && delivery.stage !== 'DELIVERED' && (
        <div className="alert alert-info py-2 small mb-2">
          <strong>6-Digit Delivery OTP:</strong>{' '}
          <span className="fs-6 fw-bold">{delivery.deliveryOtp}</span>{' '}
          <span className="text-secondary">
            (Recipient: share this OTP with the Volunteer only when items arrive safely)
          </span>
        </div>
      )}

      {delivery.issueReported?.reported && (
        <div className="alert alert-danger py-2 small mb-2">
          <strong>Issue Reported ({new Date(delivery.issueReported.reportedAt).toLocaleString()}):</strong>{' '}
          {delivery.issueReported.reason}
        </div>
      )}

      {error && <div className="alert alert-danger py-2 small mb-2">{error}</div>}

      {/* Volunteer Step Actions */}
      {isVolunteer && delivery.stage === 'ASSIGNED' && (
        <div className="border rounded p-2 bg-white">
          <label className="form-label small fw-semibold mb-1">
            Step 2: Upload Pickup Photo (.jpg / .png) *
          </label>
          <input
            className="form-control form-control-sm mb-2"
            type="file"
            accept=".jpg,.jpeg,.png"
            onChange={(e) => handlePhotoUpload(setPickupPhoto, e)}
          />
          <button type="button" className="btn btn-sm btn-brand" onClick={handleMarkPickedUp}>
            📦 Confirm Picked Up from Donor
          </button>
        </div>
      )}

      {isVolunteer && delivery.stage === 'PICKED_UP' && (
        <button type="button" className="btn btn-sm btn-primary" onClick={handleMarkInTransit}>
          Mark as In Transit
        </button>
      )}

      {isVolunteer && delivery.stage === 'IN_TRANSIT' && (
        <form className="border rounded p-2 bg-white" onSubmit={handleMarkDelivered}>
          <div className="small fw-bold text-success-emphasis mb-2">
            Complete Doorstep Delivery
          </div>
          <label className="form-label small fw-semibold mb-1">
            {entry.category === 'clothes' || entry.category === 'medical'
              ? 'Optional Doorstep Handover Photo Proof (.jpg / .png)'
              : 'Step 4: Upload Delivery Photo (items/receipt only, .jpg / .png) *'}
          </label>
          <input
            className="form-control form-control-sm mb-2"
            type="file"
            accept=".jpg,.jpeg,.png"
            required={entry.category !== 'clothes' && entry.category !== 'medical'}
            onChange={(e) => handlePhotoUpload(setDeliveryPhoto, e)}
          />
          <label className="form-label small fw-semibold mb-1">
            Enter Recipient&apos;s 6-Digit Delivery OTP *
          </label>
          <div className="input-group input-group-sm">
            <input
              className="form-control"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              placeholder="6-digit OTP"
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            <button type="submit" className="btn btn-success">
              Complete Doorstep Delivery
            </button>
          </div>
        </form>
      )}

      {/* Audit Trail Photos & Timestamps */}
      {(delivery.pickupPhoto || delivery.deliveryPhoto) && (
        <div className="row g-2 mt-2">
          {delivery.pickupPhoto && (
            <div className="col-sm-6">
              <div className="border rounded p-2 bg-white small">
                <strong>Pickup Proof</strong> ({new Date(delivery.pickedUpAt).toLocaleString()})
                <img
                  src={delivery.pickupPhoto.dataUrl}
                  alt="Pickup proof"
                  className="img-fluid rounded mt-1"
                  style={{ maxHeight: '130px', objectFit: 'cover', width: '100%' }}
                />
              </div>
            </div>
          )}
          {delivery.deliveryPhoto && (
            <div className="col-sm-6">
              <div className="border rounded p-2 bg-white small">
                <strong>Delivery Proof</strong> ({new Date(delivery.deliveredAt).toLocaleString()})
                <img
                  src={delivery.deliveryPhoto.dataUrl}
                  alt="Delivery proof"
                  className="img-fluid rounded mt-1"
                  style={{ maxHeight: '130px', objectFit: 'cover', width: '100%' }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recipient Issue Report Button */}
      {isRecipient && !delivery.issueReported?.reported && (
        <div className="mt-2">
          {!showIssueBox ? (
            <button
              type="button"
              className="btn btn-sm btn-outline-danger"
              onClick={() => setShowIssueBox(true)}
            >
              Report Issue / Missing Item
            </button>
          ) : (
            <form className="mt-2" onSubmit={handleReportIssue}>
              <div className="input-group input-group-sm">
                <input
                  className="form-control"
                  type="text"
                  required
                  placeholder="Describe missing item or delivery issue..."
                  value={issueReason}
                  onChange={(e) => setIssueReason(e.target.value)}
                />
                <button type="submit" className="btn btn-danger">Submit Flag</button>
                <button type="button" className="btn btn-light" onClick={() => setShowIssueBox(false)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
