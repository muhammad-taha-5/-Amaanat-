import { useState } from 'react';
import PaymentProofCard from './PaymentProofCard.jsx';
import VolunteerDeliveryCard from './VolunteerDeliveryCard.jsx';
import BloodSosAccordionBody from './BloodSosAccordionBody.jsx';
import FoodRationAccordionBody from './FoodRationAccordionBody.jsx';
import ClothesAccordionBody from './ClothesAccordionBody.jsx';
import MedicalAccordionBody from './MedicalAccordionBody.jsx';
import {
  formatCnic,
  getDonationFundLabel,
  getFundingStats,
  isDigitalCategory,
  isPhysicalCategory,
} from '../utils/storage.js';

/**
 * Reusable collapsible horizontal accordion item for Donor, Recipient, and NGO Admin dashboards.
 * - Collapsed bar: Category/Fund badge + Cause Title on left; Remaining + Status badge + chevron on right.
 * - Expanded panel: Full audit trail (Donor Name, Amount Sent, TID, Timestamp, Receipt Screenshot / Delivery Card).
 */
export default function DonationAccordionItem({
  entry,
  user,
  onUpdateEntry,
  hidePaymentFormByDefault = true,
  extraFooter = null,
}) {
  const [expanded, setExpanded] = useState(false);

  const fundLabel = getDonationFundLabel(entry, user?.cnic);
  const isDigital = isDigitalCategory(entry.category);
  const isPhysical = isPhysicalCategory(entry.category);
  const isBloodSos = entry.category === 'blood' && Boolean(entry.bloodSos);
  const isFoodRation = entry.category === 'food' && Boolean(entry.rationKit);
  const isClothesKit = entry.category === 'clothes' && Boolean(entry.clothesKit);
  const isMedicalAid = entry.category === 'medical' && Boolean(entry.medicalAid);
  const { availableRemaining, isFulfilled } = getFundingStats(entry);

  const proofsList = entry.paymentProofs?.length
    ? entry.paymentProofs
    : entry.paymentProof
    ? [{ id: entry.key, ...entry.paymentProof }]
    : [];

  const allConfirmed =
    isFulfilled ||
    (proofsList.length > 0 && proofsList.every((p) => p.status === 'COMPLETED')) ||
    entry.delivery?.stage === 'DELIVERED';

  const hasFlagged =
    proofsList.some((p) => p.status === 'FLAGGED_NGO_REVIEW') ||
    entry.delivery?.issueReported?.reported;

  const badgeTone =
    fundLabel === 'Zakat'
      ? 'text-bg-success'
      : fundLabel === 'General Financial Aid'
      ? 'text-bg-warning'
      : fundLabel === 'Blood'
      ? 'text-bg-danger'
      : 'text-bg-primary';

  const bloodBags = isBloodSos
    ? Number(entry.bloodSos.remainingBags ?? entry.bloodSos.bags ?? entry.quantity)
    : 0;

  const causeTitle = isBloodSos
    ? `${entry.bloodSos.bloodGroup} • ${bloodBags} ${bloodBags === 1 ? 'Bag' : 'Bags'} Remaining • ${
        entry.bloodSos.cityArea || entry.city || 'Pakistan'
      }`
    : entry.title || entry.details || `${fundLabel} Request`;

  const renderStatusBadge = () => {
    if (isBloodSos) {
      if (entry.status === 'FLAGGED_NGO_REVIEW' || entry.bloodFlag?.reported) {
        return <span className="badge text-bg-danger flex-shrink-0">Flagged &bull; Admin</span>;
      }
      if (
        entry.status === '✅ Donation Completed' ||
        entry.status === '✅ Donated' ||
        entry.status === '✓ Confirmed & Arranged'
      ) {
        return <span className="badge text-bg-success flex-shrink-0">{entry.status}</span>;
      }
      if (entry.status === 'Partially Donated') {
        return <span className="badge text-bg-info flex-shrink-0">Partially Donated</span>;
      }
      if (entry.status === '⏳ Reserved for Patient') {
        return <span className="badge text-bg-warning flex-shrink-0">⏳ Reserved for Patient</span>;
      }
      if (
        entry.status === '⏳ Arranged • Pending' ||
        entry.status === '⏳ Arranged • Receipt Sent to Patient' ||
        entry.status === '⏳ Arranged • Pending Recipient Confirmation'
      ) {
        return (
          <span className="badge text-bg-warning flex-shrink-0">
            ⏳ Arranged &bull; Pending{bloodBags > 0 ? ` (${bloodBags} Left)` : ''}
          </span>
        );
      }
      if (entry.type === 'donor' && (entry.bloodMatches || []).length > 0 && bloodBags > 0) {
        return (
          <span className="badge text-bg-warning flex-shrink-0">
            Partially Matched &bull; {bloodBags} Left
          </span>
        );
      }
      if (entry.status === 'Matched • Blood Bank Verified' || entry.status?.startsWith('Partially Matched')) {
        return <span className="badge text-bg-info flex-shrink-0">Matched &bull; Verified</span>;
      }
      return <span className="badge text-bg-secondary flex-shrink-0">{entry.status}</span>;
    }
    if (hasFlagged) {
      return <span className="badge text-bg-danger flex-shrink-0">Disputed &bull; Admin</span>;
    }
    if (allConfirmed) {
      return <span className="badge text-bg-success flex-shrink-0">✓ Confirmed by Receiver</span>;
    }
    if (isDigital && proofsList.length > 0) {
      return (
        <span className="badge text-bg-warning flex-shrink-0">
          Partially Funded &bull; Pending
        </span>
      );
    }
    if (isFoodRation) {
      if (entry.status === '⚠ Under Admin Audit (Repeated Denials)' || entry.rationDenialAudit?.reported) {
        return <span className="badge text-bg-danger flex-shrink-0">⚠ Under Admin Audit</span>;
      }
      if (
        entry.status === 'FULFILLED' ||
        entry.status === 'COMPLETED' ||
        entry.status === '✅ Ration Completed' ||
        entry.status === '✅ Donation Completed'
      ) {
        return <span className="badge text-bg-success flex-shrink-0">{entry.status}</span>;
      }
      if (
        entry.status === 'Partially Arranged' ||
        entry.status === '⏳ Arranged • Pending' ||
        entry.status === '⏳ Awaiting Store Receipt'
      ) {
        return <span className="badge text-bg-warning flex-shrink-0">{entry.status}</span>;
      }
    }
    if (isPhysical && entry.delivery) {
      return <span className="badge text-bg-warning flex-shrink-0">{entry.delivery.stage}</span>;
    }
    return <span className="badge text-bg-secondary flex-shrink-0">{entry.status}</span>;
  };

  return (
    <div className="border rounded-3 bg-white shadow-sm overflow-hidden">
      {/* Collapsed Horizontal Bar */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-100 btn btn-light bg-white border-0 rounded-0 px-3 py-2 d-flex justify-content-between align-items-center gap-2 text-start"
      >
        <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1" style={{ minWidth: 0 }}>
          <span className={`badge flex-shrink-0 ${badgeTone}`}>{fundLabel}</span>
          <span className="fw-semibold text-dark text-truncate">{causeTitle}</span>
        </div>

        <div className="d-flex align-items-center gap-2 flex-shrink-0 ms-2">
          {isDigital && !allConfirmed && !isMedicalAid && (
            <span className="badge text-bg-light border text-dark flex-shrink-0">
              Remaining: PKR {availableRemaining.toLocaleString()}
            </span>
          )}
          {isMedicalAid && !allConfirmed && (
            <span className="badge text-bg-light border text-dark flex-shrink-0">
              {entry.medicalAid.fulfillmentMode === 'physical'
                ? `Remaining: ${Number(entry.medicalAid.remainingPacks ?? entry.remainingPacks ?? entry.quantity)} Kits`
                : `Remaining: PKR ${availableRemaining.toLocaleString()}`}
            </span>
          )}
          {isFoodRation && (
            <span className="badge text-bg-light border text-dark flex-shrink-0">
              Remaining: {Number(entry.rationKit.remainingKits ?? entry.rationKit.kitsCount ?? entry.quantity)} Kits
            </span>
          )}
          {isClothesKit && (
            <span className="badge text-bg-light border text-dark flex-shrink-0">
              Remaining: {Number(entry.clothesKit.remainingKits ?? entry.clothesKit.remainingPacks ?? entry.remainingKits ?? entry.quantity)} Packs
            </span>
          )}
          {renderStatusBadge()}
          <span
            className="text-secondary small ms-1 flex-shrink-0"
            style={{
              display: 'inline-block',
              transition: 'transform 0.2s ease',
              transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
            }}
          >
            ▼
          </span>
        </div>
      </button>

      {/* Expanded Dropdown Panel */}
      {expanded && (
        <div className="border-top p-3 bg-light">
          {!isBloodSos && (
            <div className="small text-secondary mb-2">
              <strong>Posted By:</strong> {entry.name} ({formatCnic(entry.by)}) &bull;{' '}
              <strong>City:</strong> {entry.city || 'Pakistan'}
              {!isDigital && (
                <>
                  {' '}&bull; <strong>Quantity:</strong> {entry.quantity} &bull;{' '}
                  <strong>Details:</strong> {entry.details}
                </>
              )}
            </div>
          )}

          {isBloodSos && (
            <BloodSosAccordionBody
              entry={entry}
              user={user}
              onUpdateEntry={onUpdateEntry}
            />
          )}

          {isFoodRation && (
            <FoodRationAccordionBody
              entry={entry}
              user={user}
              onUpdateEntry={onUpdateEntry}
            />
          )}

          {isClothesKit && (
            <ClothesAccordionBody
              entry={entry}
              user={user}
              onUpdateEntry={onUpdateEntry}
            />
          )}

          {isMedicalAid && (
            <MedicalAccordionBody
              entry={entry}
              user={user}
              onUpdateEntry={onUpdateEntry}
            />
          )}

          {(isPhysical || (isMedicalAid && entry.delivery)) && entry.delivery && (
            <VolunteerDeliveryCard
              entry={entry}
              user={user}
              onUpdateEntry={onUpdateEntry}
            />
          )}

          {isDigital && !isMedicalAid && (
            <PaymentProofCard
              entry={entry}
              user={user}
              fundType={fundLabel === 'Zakat' || fundLabel === 'General Financial Aid' ? fundLabel : undefined}
              hideFormByDefault={hidePaymentFormByDefault}
              onUpdateEntry={onUpdateEntry}
            />
          )}

          {extraFooter}
        </div>
      )}
    </div>
  );
}
