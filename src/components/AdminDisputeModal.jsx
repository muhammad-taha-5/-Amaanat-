import { useState } from 'react';
import { formatCnic, PAYMENT_METHOD_LABELS } from '../utils/storage.js';

/**
 * Detailed Case Investigation Modal for NGO Admin:
 * - Shows full End-to-End Trace (Donor, Recipient + Payment Account, Volunteer).
 * - Displays evidence (Pickup/Delivery photos OR Payment Screenshot + TID + timestamps).
 * - Provides Quick Copy Contact buttons, Resolution Note, Resolve / Reject, and Suspend User controls.
 */
export default function AdminDisputeModal({
  dispute,
  users = [],
  onClose,
  onResolve,
  onReject,
  onUpholdStrike,
  onBlockDonorForRecipient,
  onDismissStrike,
  onSuspendUser,
}) {
  const [adminNote, setAdminNote] = useState(
    () => dispute?.adminResolution?.note || ''
  );
  const [suspendTarget, setSuspendTarget] = useState(() =>
    dispute?.kind === 'physical' ? 'volunteer' : 'donor'
  );
  const [copiedLabel, setCopiedLabel] = useState('');

  if (!dispute) return null;

  const { entry, kind } = dispute;
  const fraudList =
    kind === 'ration_fraud'
      ? entry.rationFraudReports || []
      : kind === 'medical_fraud'
      ? entry.medicalFraudReports || []
      : entry.bloodFraudReports || [];
  const latestFraud =
    kind === 'ration_denial_audit'
      ? entry.rationDenialAudit
      : kind === 'recipient_ration_fraud'
      ? entry.recipientRationFraud
      : fraudList[fraudList.length - 1];
  const donorCnic =
    kind === 'blood_fraud'
      ? latestFraud?.donorCnic
      : entry.type === 'donor'
      ? entry.by
      : entry.matchedBy;
  const recipientCnic = entry.type === 'receiver' ? entry.by : entry.matchedBy;
  const volunteerCnic = entry.delivery?.volunteerCnic;

  const donor = users.find((u) => u.cnic === donorCnic);
  const recipient = users.find((u) => u.cnic === recipientCnic);
  const volunteer = volunteerCnic ? users.find((u) => u.cnic === volunteerCnic) : null;

  const copyContact = async (label, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      setTimeout(() => setCopiedLabel(''), 2000);
    } catch {
      setCopiedLabel(label);
    }
  };

  const getSuspendTargetUser = () => {
    if (suspendTarget === 'volunteer' && volunteer) return volunteer;
    if (suspendTarget === 'recipient' && recipient) return recipient;
    return donor;
  };

  const complaintText =
    kind === 'digital'
      ? entry.paymentProof?.flagReason
      : kind === 'blood_fraud'
      ? latestFraud?.reason
      : entry.delivery?.issueReported?.reason;

  const complaintTime =
    kind === 'digital'
      ? entry.paymentProof?.flaggedAt
      : kind === 'blood_fraud'
      ? latestFraud?.reportedAt
      : entry.delivery?.issueReported?.reportedAt;

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      role="dialog"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.58)' }}
      onClick={onClose}
    >
      <div
        className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header" style={{ background: '#0F5132', color: '#fff' }}>
            <div>
              <h2 className="modal-title h5 mb-0">
                Case Investigation #{entry.key} ({kind === 'digital' ? 'Digital Payment Dispute' : 'Physical Delivery Issue'})
              </h2>
              <small className="opacity-75 text-capitalize">
                Category: {entry.category} &bull; Amount/Qty: {entry.quantity}
              </small>
            </div>
            <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={onClose} />
          </div>

          <div className="modal-body small">
            {copiedLabel && (
              <div className="alert alert-success py-1 px-2 small">
                Copied {copiedLabel} contact info to clipboard.
              </div>
            )}

            {/* Complaint Summary */}
            <div className="alert alert-danger mb-3">
              <div><strong>Complaint / Flag Reason:</strong> {complaintText || 'No reason text'}</div>
              {complaintTime && (
                <div className="text-secondary mt-1">
                  <strong>Reported At:</strong> {new Date(complaintTime).toLocaleString()}
                </div>
              )}
            </div>

            {/* End-to-End Trace: Donor, Recipient, Volunteer */}
            <div className="row g-3 mb-3">
              <div className="col-md-6">
                <div className="border rounded p-2 px-3 h-100 bg-light">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <strong className="text-success">Donor Details</strong>
                    {donor?.phone && (
                      <button
                        type="button"
                        className="btn btn-xs btn-outline-secondary py-0 px-2"
                        style={{ fontSize: '0.75rem' }}
                        onClick={() => copyContact('Donor', `${donor.name} | ${donor.phone} | ${donor.email}`)}
                      >
                        Copy Phone
                      </button>
                    )}
                  </div>
                  {donor ? (
                    <>
                      <div><strong>Name:</strong> {donor.name} {donor.suspended && <span className="badge text-bg-danger">SUSPENDED</span>}</div>
                      <div><strong>CNIC:</strong> <code>{formatCnic(donor.cnic)}</code></div>
                      <div><strong>Phone:</strong> {donor.phone || '—'}</div>
                      <div><strong>Email:</strong> {donor.email}</div>
                    </>
                  ) : (
                    <span className="text-secondary">Not matched / unknown donor.</span>
                  )}
                </div>
              </div>

              <div className="col-md-6">
                <div className="border rounded p-2 px-3 h-100 bg-light">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <strong className="text-success">Recipient Details</strong>
                    {recipient?.phone && (
                      <button
                        type="button"
                        className="btn btn-xs btn-outline-secondary py-0 px-2"
                        style={{ fontSize: '0.75rem' }}
                        onClick={() => copyContact('Recipient', `${recipient.name} | ${recipient.phone} | ${recipient.email}`)}
                      >
                        Copy Phone
                      </button>
                    )}
                  </div>
                  {recipient ? (
                    <>
                      <div><strong>Name:</strong> {recipient.name} {recipient.suspended && <span className="badge text-bg-danger">SUSPENDED</span>}</div>
                      <div><strong>CNIC:</strong> <code>{formatCnic(recipient.cnic)}</code></div>
                      <div><strong>Phone:</strong> {recipient.phone || '—'}</div>
                      <div><strong>Email:</strong> {recipient.email}</div>
                      <div className="mt-1">
                        <strong>Payment Account:</strong>{' '}
                        {recipient.paymentDetails ? (
                          <span>
                            {PAYMENT_METHOD_LABELS[recipient.paymentDetails.paymentMethod] || recipient.paymentDetails.paymentMethod}{' '}
                            (<code>{recipient.paymentDetails.accountNumber}</code>)
                          </span>
                        ) : (
                          '—'
                        )}
                      </div>
                    </>
                  ) : (
                    <span className="text-secondary">Unknown recipient.</span>
                  )}
                </div>
              </div>

              {volunteer && (
                <div className="col-12">
                  <div className="border rounded p-2 px-3 bg-light">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <strong className="text-success">Volunteer Chain-of-Custody Details</strong>
                      {volunteer.phone && (
                        <button
                          type="button"
                          className="btn btn-xs btn-outline-secondary py-0 px-2"
                          style={{ fontSize: '0.75rem' }}
                          onClick={() => copyContact('Volunteer', `${volunteer.name} | ${volunteer.phone} | ${volunteer.email}`)}
                        >
                          Copy Phone
                        </button>
                      )}
                    </div>
                    <div className="row g-2">
                      <div className="col-sm-6">
                        <div><strong>Name:</strong> {volunteer.name} {volunteer.suspended && <span className="badge text-bg-danger">SUSPENDED</span>}</div>
                        <div><strong>CNIC:</strong> <code>{formatCnic(volunteer.cnic)}</code></div>
                        <div><strong>Phone:</strong> {volunteer.phone || '—'} &bull; <strong>Email:</strong> {volunteer.email}</div>
                      </div>
                      <div className="col-sm-6">
                        <div><strong>Trust Score:</strong> {volunteer.trustScore ?? 100}%</div>
                        <div><strong>Completed Deliveries:</strong> {volunteer.completedDeliveries || 0}</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Evidence & Proofs */}
            <div className="border rounded p-3 mb-3 bg-white">
              <strong className="d-block mb-2 text-success">Evidence &amp; Uploaded Proofs</strong>
              {kind === 'digital' && entry.paymentProof && (
                <div>
                  <p className="mb-1">
                    <strong>Transaction ID (TID):</strong> <code>{entry.paymentProof.tid}</code> &bull;{' '}
                    <strong>Submitted:</strong> {new Date(entry.paymentProof.submittedAt).toLocaleString()}
                  </p>
                  {entry.paymentProof.screenshot?.dataUrl && (
                    <img
                      src={entry.paymentProof.screenshot.dataUrl}
                      alt="Payment screenshot"
                      className="img-fluid rounded border"
                      style={{ maxHeight: '200px', objectFit: 'contain' }}
                    />
                  )}
                </div>
              )}

              {(kind === 'blood_fraud' ||
                kind === 'ration_fraud' ||
                kind === 'medical_fraud' ||
                kind === 'ration_denial_audit' ||
                kind === 'recipient_ration_fraud') &&
                latestFraud && (
                <div>
                  <p className="mb-1">
                    <strong>
                      {kind === 'ration_denial_audit' || kind === 'recipient_ration_fraud'
                        ? 'Donor:'
                        : 'Reported Donor:'}
                    </strong>{' '}
                    {latestFraud.donorName} ({formatCnic(latestFraud.donorCnic)}) &bull;{' '}
                    {kind === 'ration_denial_audit' ? (
                      <span className="badge text-bg-danger">
                        ⚠ {latestFraud.denialCount || 3} Denials on Request
                      </span>
                    ) : kind === 'recipient_ration_fraud' ? (
                      <span className="badge text-bg-danger">
                        ⚠ Donor Contested Denial (Store Pickup Claimed)
                      </span>
                    ) : (
                      <>
                        <strong>Strikes:</strong>{' '}
                        <span className="badge text-bg-danger">
                          ⚠ {donor?.fraudStrikes || 1}/3 Fraud Strikes
                        </span>
                      </>
                    )}
                    {latestFraud.voucherPin && (
                      <span className="badge text-bg-light border text-dark ms-2">
                        Voucher PIN: <code>{latestFraud.voucherPin}</code>
                      </span>
                    )}
                  </p>
                  {kind === 'recipient_ration_fraud' && (
                    <div className="small text-secondary mb-2">
                      <strong>Store:</strong> {latestFraud.storeName || 'Utility Store'} &bull;{' '}
                      <strong>Store Phone:</strong> <code>{latestFraud.storePhone || 'N/A'}</code>
                      <br />
                      <strong>Recipient Denial Reason:</strong> {latestFraud.denialReason || '—'}
                      <br />
                      <strong>Donor Counter-Note:</strong> {latestFraud.reason}
                    </div>
                  )}
                  <div className="row g-2 mt-1">
                    {latestFraud.donorReceipt?.dataUrl && (
                      <div className="col-sm-6">
                        <strong className="d-block small mb-1">Donor Payment Receipt:</strong>
                        <img
                          src={latestFraud.donorReceipt.dataUrl}
                          alt="Reported fake donor receipt"
                          className="img-fluid rounded border"
                          style={{ maxHeight: '180px', objectFit: 'contain' }}
                        />
                      </div>
                    )}
                    {(latestFraud.quotationSlip?.dataUrl || entry.rationKit?.quotationSlip?.dataUrl) && (
                      <div className="col-sm-6">
                        <strong className="d-block small mb-1">Recipient Store Quotation Slip:</strong>
                        <img
                          src={latestFraud.quotationSlip?.dataUrl || entry.rationKit?.quotationSlip?.dataUrl}
                          alt="Recipient store quotation slip"
                          className="img-fluid rounded border"
                          style={{ maxHeight: '180px', objectFit: 'contain' }}
                        />
                      </div>
                    )}
                    {(latestFraud.prescriptionProof?.dataUrl ||
                      entry.medicalAid?.prescriptionProof?.dataUrl ||
                      entry.medicalProof?.dataUrl) && (
                      <div className="col-sm-6">
                        <strong className="d-block small mb-1">Prescription / Hospital Bill:</strong>
                        <img
                          src={
                            latestFraud.prescriptionProof?.dataUrl ||
                            entry.medicalAid?.prescriptionProof?.dataUrl ||
                            entry.medicalProof?.dataUrl
                          }
                          alt="Medical prescription or hospital bill"
                          className="img-fluid rounded border"
                          style={{ maxHeight: '180px', objectFit: 'contain' }}
                        />
                      </div>
                    )}
                    {(entry.medicalAid?.itemPreview?.dataUrl || entry.shipments?.[0]?.itemPhoto?.dataUrl) && (
                      <div className="col-sm-6">
                        <strong className="d-block small mb-1">Medicine Box / Expiry Photo:</strong>
                        <img
                          src={
                            entry.medicalAid?.itemPreview?.dataUrl ||
                            entry.shipments?.[0]?.itemPhoto?.dataUrl
                          }
                          alt="Medicine box photo"
                          className="img-fluid rounded border"
                          style={{ maxHeight: '180px', objectFit: 'contain' }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {kind === 'physical' && entry.delivery && (
                <div className="row g-2">
                  <div className="col-sm-6">
                    <strong>Pickup Proof:</strong>{' '}
                    {entry.delivery.pickedUpAt ? new Date(entry.delivery.pickedUpAt).toLocaleString() : 'Not uploaded'}
                    {entry.delivery.pickupPhoto?.dataUrl && (
                      <img
                        src={entry.delivery.pickupPhoto.dataUrl}
                        alt="Pickup proof"
                        className="img-fluid rounded border mt-1"
                        style={{ maxHeight: '160px', objectFit: 'cover', width: '100%' }}
                      />
                    )}
                  </div>
                  <div className="col-sm-6">
                    <strong>Delivery Proof:</strong>{' '}
                    {entry.delivery.deliveredAt ? new Date(entry.delivery.deliveredAt).toLocaleString() : 'Not uploaded'}
                    {entry.delivery.deliveryPhoto?.dataUrl && (
                      <img
                        src={entry.delivery.deliveryPhoto.dataUrl}
                        alt="Delivery proof"
                        className="img-fluid rounded border mt-1"
                        style={{ maxHeight: '160px', objectFit: 'cover', width: '100%' }}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            {entry.adminResolution && (
              <div className="alert alert-info py-2 mb-3">
                <strong>Admin Decision ({entry.adminResolution.decision}):</strong> {entry.adminResolution.note}{' '}
                <span className="text-secondary">
                  ({new Date(entry.adminResolution.decidedAt).toLocaleString()})
                </span>
              </div>
            )}

            {/* Admin Resolution Note & Action Controls */}
            <div className="border rounded p-3 bg-light">
              <label className="form-label fw-semibold mb-1">Admin Resolution Note</label>
              <textarea
                className="form-control form-control-sm mb-3"
                rows="2"
                placeholder="Write investigation findings, call verification summary, or action taken..."
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
              />

              <div className="d-flex flex-column gap-2">
                {kind === 'recipient_ration_fraud' && recipient && (
                  <div className="d-flex flex-wrap gap-2 pb-2 border-bottom">
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => onSuspendUser(recipient, adminNote)}
                    >
                      Suspend Recipient CNIC
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => onReject(entry, kind, adminNote || 'Contest dismissed after store verification')}
                    >
                      Dismiss Contest
                    </button>
                  </div>
                )}

                {(kind === 'blood_fraud' ||
                  kind === 'ration_fraud' ||
                  kind === 'medical_fraud' ||
                  kind === 'blood' ||
                  kind === 'digital') &&
                  donor && (
                  <div className="d-flex flex-wrap gap-2 pb-2 border-bottom">
                    {onUpholdStrike && (
                      <button
                        type="button"
                        className="btn btn-sm btn-warning fw-semibold"
                        onClick={() => onUpholdStrike(entry, kind, donor, adminNote)}
                      >
                        Uphold Strike &amp; Issue Conduct Warning
                      </button>
                    )}
                    {onBlockDonorForRecipient && recipient && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-dark"
                        onClick={() => onBlockDonorForRecipient(entry, kind, donor, recipient, adminNote)}
                      >
                        Block Donor from This Recipient
                      </button>
                    )}
                    {onDismissStrike && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-success"
                        onClick={() => onDismissStrike(entry, kind, donor, adminNote)}
                      >
                        Dismiss &amp; Clear Strike
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => onSuspendUser(donor, adminNote)}
                    >
                      Suspend Donor CNIC
                    </button>
                  </div>
                )}

                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-success"
                      onClick={() => onResolve(entry, kind, adminNote)}
                    >
                      Resolve Dispute
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => onReject(entry, kind, adminNote)}
                    >
                      {kind === 'digital' ? 'Reject Fraudulent / Unreceived Payment' : 'Reject Claim'}
                    </button>
                  </div>

                  {kind === 'physical' && (
                    <div className="d-flex align-items-center gap-2">
                      <select
                        className="form-select form-select-sm"
                        style={{ width: '140px' }}
                        value={suspendTarget}
                        onChange={(e) => setSuspendTarget(e.target.value)}
                      >
                        {volunteer && <option value="volunteer">Volunteer</option>}
                        {donor && <option value="donor">Donor</option>}
                        {recipient && <option value="recipient">Recipient</option>}
                      </select>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => {
                          const target = getSuspendTargetUser();
                          if (target) onSuspendUser(target, adminNote);
                        }}
                      >
                        Suspend CNIC
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
