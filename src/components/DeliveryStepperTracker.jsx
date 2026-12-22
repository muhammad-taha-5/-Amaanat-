/**
 * Reusable 4-Step Live Delivery Tracker for physical shipments
 * (Clothes & Essentials, and reusable by Medical & Medicine Aid).
 */
const STEPS = [
  { key: 'AWAITING_VOLUNTEER', label: '1. Awaiting Volunteer' },
  { key: 'VOLUNTEER_ASSIGNED', label: '2. Volunteer Assigned' },
  { key: 'IN_TRANSIT', label: '3. Picked Up (In Transit)' },
  { key: 'DELIVERED', label: '4. Delivered & OTP Verified' },
];

function resolveStepIndex(entry) {
  const status = entry?.deliveryStatus || entry?.delivery?.stage || entry?.shipments?.[0]?.deliveryStatus || 'AWAITING_VOLUNTEER';
  if (status === 'DELIVERED' || status === 'delivered' || status === '✅ Donation Completed') return 3;
  if (status === 'IN_TRANSIT' || status === 'PICKED_UP') return 2;
  if (status === 'VOLUNTEER_ASSIGNED' || status === 'ASSIGNED') return 1;
  return 0;
}

export default function DeliveryStepperTracker({ entry, compact = false }) {
  const stepIdx = resolveStepIndex(entry);
  const delivery = entry?.delivery || {};
  const shipment = entry?.shipments?.[0] || {};
  const volunteerName = delivery.volunteerName || shipment.volunteerName;
  const volunteerPhone = delivery.volunteerPhone || shipment.volunteerPhone;
  const volunteerRating = delivery.volunteerRating ?? shipment.volunteerRating;
  const volunteerDeliveries = delivery.volunteerDeliveries ?? shipment.volunteerDeliveries;
  const pickupImg =
    delivery.pickupProofImage?.dataUrl ||
    delivery.pickupPhoto?.dataUrl ||
    shipment.pickupProofImage?.dataUrl;

  return (
    <div className={`border rounded bg-white ${compact ? 'p-2' : 'p-3'} small`}>
      <div className="d-flex flex-wrap gap-1 mb-2">
        {STEPS.map((step, idx) => {
          const isDone = idx <= stepIdx;
          const isCurrent = idx === stepIdx;
          return (
            <span
              key={step.key}
              className={`badge ${
                isCurrent
                  ? 'text-bg-success'
                  : isDone
                  ? 'bg-success-subtle text-success-emphasis border border-success-subtle'
                  : 'text-bg-light border text-secondary'
              }`}
            >
              {isDone && !isCurrent ? '✓ ' : ''}
              {step.label}
            </span>
          );
        })}
      </div>

      {volunteerName && (
        <div className="d-flex flex-wrap align-items-center gap-2 text-secondary">
          <span>
            <strong>Volunteer:</strong> {volunteerName}
          </span>
          {volunteerPhone && (
            <span>
              &bull; <strong>Phone:</strong> <code>{volunteerPhone}</code>
            </span>
          )}
          {volunteerRating !== undefined && volunteerRating !== null && (
            <span>
              &bull; ★ <strong>{Number(volunteerRating).toFixed(1)}</strong>
            </span>
          )}
          {volunteerDeliveries !== undefined && volunteerDeliveries !== null && (
            <span>
              &bull; <strong>{volunteerDeliveries}</strong> deliveries
            </span>
          )}
          {(entry?.hasRated || delivery.volunteerRating) && (
            <span className="badge text-bg-success">
              Rated {'⭐'.repeat(entry?.givenRating || delivery.volunteerRating)} (
              {entry?.givenRating || delivery.volunteerRating}/5)
            </span>
          )}
        </div>
      )}

      {!compact && pickupImg && (
        <div className="mt-2 pt-2 border-top">
          <strong className="d-block mb-1 text-success-emphasis">
            📦 Pickup Photo Proof:
          </strong>
          <img
            src={pickupImg}
            alt="Pickup Proof"
            className="img-thumbnail"
            style={{ maxHeight: '130px' }}
          />
        </div>
      )}
    </div>
  );
}
