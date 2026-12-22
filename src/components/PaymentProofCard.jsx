import { useState } from 'react';
import {
  formatCnic,
  getFundingStats,
  load,
  PAYMENT_METHOD_LABELS,
  readProofFile,
  recordVerifiedDonationForDonor,
} from '../utils/storage.js';

/**
 * Digital Payment Proof card for Crowdfunded Cash/Zakat & Medical donations:
 * - Displays Recipient's verified JazzCash / EasyPaisa / Bank IBAN linked to their CNIC.
 * - Donor submits Amount Sent (capped at availableRemaining), TID, and Receipt Screenshot.
 * - Reserves amountSent in pendingAmount until Recipient confirms or reports an issue.
 */
export default function PaymentProofCard({
  entry,
  user,
  onUpdateEntry,
  fundType,
  hideFormByDefault = false,
}) {
  const [amountSent, setAmountSent] = useState('');
  const [tid, setTid] = useState('');
  const [screenshot, setScreenshot] = useState(null);
  const [flagReasons, setFlagReasons] = useState({});
  const [openFlagId, setOpenFlagId] = useState(null);
  const [showExtraForm, setShowExtraForm] = useState(!hideFormByDefault);
  const [error, setError] = useState('');

  const recipientCnic = entry.type === 'receiver' ? entry.by : entry.matchedBy;
  const isRecipient = user.cnic === recipientCnic;
  const isDonor = user.role === 'donor' && !isRecipient;

  const recipientUser = load('users').find((u) => u.cnic === recipientCnic);
  const payment = recipientUser?.paymentDetails;

  const {
    goalAmount,
    confirmedAmount,
    pendingAmount,
    availableRemaining,
    isFulfilled,
  } = getFundingStats(entry);

  // Support both new array `paymentProofs` and legacy single `paymentProof`
  const proofsList = entry.paymentProofs?.length
    ? entry.paymentProofs
    : entry.paymentProof
    ? [{ id: entry.key, ...entry.paymentProof }]
    : [];

  const visibleProofs = isRecipient
    ? proofsList
    : proofsList.filter((p) => p.donorCnic === user.cnic);

  const handleScreenshot = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setScreenshot(parsed);
    } catch (err) {
      setError(err.message);
      e.target.value = '';
    }
  };

  const handleSubmitProof = (e) => {
    e.preventDefault();
    setError('');

    const numericAmount = Number(amountSent);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Amount Sent must be greater than PKR 0.');
      return;
    }
    if (numericAmount > availableRemaining) {
      setError(
        `Amount Sent (PKR ${numericAmount.toLocaleString()}) cannot exceed Remaining Needed (PKR ${availableRemaining.toLocaleString()}).`
      );
      return;
    }

    const cleanTid = tid.trim();
    if (cleanTid.length < 4) {
      setError('Please enter a valid Transaction ID (TID).');
      return;
    }
    if (!screenshot?.dataUrl) {
      setError('Please upload a Payment Receipt Screenshot (.jpg or .png).');
      return;
    }

    // Duplicate TID check across all entries and all partial paymentProofs
    const allEntries = load('entries');
    const duplicate = allEntries.find((item) => {
      if (item.paymentProof?.tid?.toLowerCase() === cleanTid.toLowerCase()) return true;
      return (item.paymentProofs || []).some(
        (p) => p.tid?.toLowerCase() === cleanTid.toLowerCase()
      );
    });
    if (duplicate) {
      setError(
        `Duplicate Transaction ID "${cleanTid}" detected. This TID was already used on another donation.`
      );
      return;
    }

    const isNonZakatCause =
      (entry.causeType && entry.causeType !== 'individual') || Boolean(entry.isSyed);
    const resolvedFundType =
      fundType || (isNonZakatCause ? 'General Financial Aid' : entry.fundType || 'Zakat');

    const newProof = {
      id: Date.now(),
      fundType: resolvedFundType,
      amountSent: numericAmount,
      tid: cleanTid,
      screenshot,
      donorCnic: user.cnic,
      donorName: user.name,
      submittedAt: new Date().toISOString(),
      status: 'PROOF_SUBMITTED',
      confirmedAt: null,
      flaggedAt: null,
      flagReason: '',
    };

    const nextPending = pendingAmount + numericAmount;
    const nextDonorCnics = Array.from(new Set([...(entry.donorCnics || []), user.cnic]));

    try {
      onUpdateEntry(entry.key, {
        status: 'partially_funded',
        fundType: resolvedFundType,
        goalAmount,
        confirmedAmount,
        pendingAmount: nextPending,
        donorCnics: nextDonorCnics,
        paymentProofs: [...proofsList, newProof],
        paymentProof: newProof,
      });
      setAmountSent('');
      setTid('');
      setScreenshot(null);
      if (hideFormByDefault) setShowExtraForm(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleConfirmPayment = (proofItem) => {
    setError('');
    const amt = Number(proofItem.amountSent ?? goalAmount);
    const nextConfirmed = confirmedAmount + amt;
    const nextPending = Math.max(0, pendingAmount - amt);
    const completedAll = nextConfirmed >= goalAmount && nextPending === 0;
    const confirmedAt = new Date().toISOString();

    const nextProofs = proofsList.map((p) =>
      p.id === proofItem.id ? { ...p, status: 'COMPLETED', confirmedAt } : p
    );

    try {
      if (proofItem.donorCnic) {
        recordVerifiedDonationForDonor(proofItem.donorCnic);
      }
      onUpdateEntry(entry.key, {
        status: completedAll ? 'COMPLETED' : 'partially_funded',
        confirmedAmount: nextConfirmed,
        pendingAmount: nextPending,
        paymentProofs: nextProofs,
        paymentProof: { ...proofItem, status: 'COMPLETED', confirmedAt },
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFlagPayment = (proofItem, e) => {
    e.preventDefault();
    const reason = (flagReasons[proofItem.id] || '').trim();
    if (!reason) return;
    setError('');

    const flaggedAt = new Date().toISOString();

    const flaggedProof = {
      ...proofItem,
      status: 'FLAGGED_NGO_REVIEW',
      flaggedAt,
      flagReason: reason,
    };

    const nextProofs = proofsList.map((p) =>
      p.id === proofItem.id ? flaggedProof : p
    );

    try {
      // Hold pendingAmount in dispute until NGO Admin rejects or resolves the claim
      onUpdateEntry(entry.key, {
        status: 'DISPUTED',
        paymentProofs: nextProofs,
        paymentProof: flaggedProof,
      });
      setOpenFlagId(null);
      setFlagReasons((prev) => ({ ...prev, [proofItem.id]: '' }));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="border rounded-3 p-3 mt-2 bg-light">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <strong className="small text-success">Digital Payment Proof (Direct Transfer)</strong>
        <span className={`badge ${isFulfilled ? 'text-bg-success' : 'text-bg-info'}`}>
          {isFulfilled ? 'FULFILLED / COMPLETED' : `Remaining: PKR ${availableRemaining.toLocaleString()}`}
        </span>
      </div>

      {/* Verified Recipient Payment Account */}
      <div className="border rounded p-2 px-3 bg-white small mb-2">
        <strong>Recipient Verified Account</strong> (CNIC: {formatCnic(recipientCnic || '')}):{' '}
        {payment ? (
          <span>
            <strong>{PAYMENT_METHOD_LABELS[payment.paymentMethod] || payment.paymentMethod}</strong> &mdash;{' '}
            <code>{payment.accountNumber}</code>
          </span>
        ) : (
          <span className="text-danger">No verified payment account on file.</span>
        )}
      </div>

      {error && <div className="alert alert-danger py-2 small mb-2">{error}</div>}

      {/* Donor Submission Form (Collapsed behind link in tracking history) */}
      {isDonor && availableRemaining > 0 && !isFulfilled && !showExtraForm && (
        <div className="mb-2 d-flex flex-wrap align-items-center gap-2">
          <button
            type="button"
            className="btn btn-link btn-sm p-0 text-success fw-semibold text-decoration-none"
            onClick={() => setShowExtraForm(true)}
          >
            + Send Additional Contribution (Remaining: PKR {availableRemaining.toLocaleString()})
          </button>
          {pendingAmount > 0 && (
            <span className="text-warning-emphasis small">
              (⏳ PKR {pendingAmount.toLocaleString()} awaiting Recipient confirmation)
            </span>
          )}
        </div>
      )}

      {isDonor && availableRemaining > 0 && !isFulfilled && showExtraForm && (
        <form className="border rounded p-2 bg-white mb-2" onSubmit={handleSubmitProof}>
          <div className="row g-2">
            <div className="col-sm-4">
              <label className="form-label small fw-semibold mb-1">
                Amount Sent (PKR) *
              </label>
              <input
                className="form-control form-control-sm"
                type="number"
                min="1"
                max={availableRemaining}
                required
                placeholder={`Max ${availableRemaining}`}
                value={amountSent}
                onChange={(e) => setAmountSent(e.target.value)}
              />
            </div>
            <div className="col-sm-4">
              <label className="form-label small fw-semibold mb-1">Transaction ID (TID) *</label>
              <input
                className="form-control form-control-sm"
                type="text"
                required
                placeholder="e.g. TXN-98451203"
                value={tid}
                onChange={(e) => setTid(e.target.value)}
              />
            </div>
            <div className="col-sm-4">
              <label className="form-label small fw-semibold mb-1">Receipt (.jpg/.png) *</label>
              <input
                className="form-control form-control-sm"
                type="file"
                accept=".jpg,.jpeg,.png"
                required
                onChange={handleScreenshot}
              />
            </div>
          </div>
          <div className="d-flex justify-content-between align-items-center mt-2">
            <small className="text-secondary">
              Max allowed now: PKR {availableRemaining.toLocaleString()}
            </small>
            <button type="submit" className="btn btn-sm btn-brand">
              Submit Payment Proof
            </button>
          </div>
        </form>
      )}

      {/* Submitted Proofs List */}
      {visibleProofs.length > 0 && (
        <div className="d-flex flex-column gap-2">
          {visibleProofs.map((proof) => (
            <div className="border rounded p-2 bg-white small" key={proof.id}>
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                <span>
                  {proof.fundType && (
                    <span
                      className={`badge me-2 ${
                        proof.fundType === 'Zakat' ? 'text-bg-success' : 'text-bg-warning'
                      }`}
                    >
                      {proof.fundType}
                    </span>
                  )}
                  <strong>{proof.donorName || 'Donor'}:</strong>{' '}
                  PKR {Number(proof.amountSent ?? goalAmount).toLocaleString()} &bull;{' '}
                  <strong>TID:</strong> <code>{proof.tid}</code>
                </span>
                <span
                  className={`badge ${
                    proof.status === 'COMPLETED'
                      ? 'text-bg-success'
                      : proof.status === 'FLAGGED_NGO_REVIEW'
                      ? 'text-bg-danger'
                      : 'text-bg-warning'
                  }`}
                >
                  {proof.status}
                </span>
              </div>

              <div className="text-secondary mb-1" style={{ fontSize: '0.75rem' }}>
                Submitted: {new Date(proof.submittedAt).toLocaleString()}
              </div>

              {proof.screenshot?.dataUrl && (
                <img
                  src={proof.screenshot.dataUrl}
                  alt="Payment receipt screenshot"
                  className="img-fluid rounded border mt-1 mb-2"
                  style={{ maxHeight: '140px', objectFit: 'contain' }}
                />
              )}

              {proof.status === 'COMPLETED' && (
                <div className="alert alert-success py-1 px-2 mb-0 small">
                  <strong>COMPLETED</strong> &mdash; Confirmed on{' '}
                  {new Date(proof.confirmedAt).toLocaleString()}.
                </div>
              )}

              {proof.status === 'FLAGGED_NGO_REVIEW' && (
                <div className="alert alert-danger py-1 px-2 mb-0 small">
                  <strong>Disputed &bull; In Admin Queue:</strong> {proof.flagReason}
                </div>
              )}

              {proof.status === 'REJECTED_BY_ADMIN' && (
                <div className="alert alert-secondary py-1 px-2 mb-0 small">
                  <strong>Rejected by NGO Admin:</strong> Unreceived/fraudulent payment released back to Remaining Needed.
                </div>
              )}

              {isRecipient && (proof.status === 'PROOF_SUBMITTED' || proof.status === 'pending') && (
                <div className="mt-2">
                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-success"
                      onClick={() => handleConfirmPayment(proof)}
                    >
                      ✓ Confirm Payment Received
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() =>
                        setOpenFlagId((prev) => (prev === proof.id ? null : proof.id))
                      }
                    >
                      Report Missing / Partial Amount
                    </button>
                  </div>

                  {openFlagId === proof.id && (
                    <form className="mt-2" onSubmit={(e) => handleFlagPayment(proof, e)}>
                      <div className="input-group input-group-sm">
                        <input
                          className="form-control"
                          type="text"
                          required
                          placeholder="Describe missing or partial payment..."
                          value={flagReasons[proof.id] || ''}
                          onChange={(e) =>
                            setFlagReasons((prev) => ({
                              ...prev,
                              [proof.id]: e.target.value,
                            }))
                          }
                        />
                        <button type="submit" className="btn btn-danger">
                          Submit Dispute
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
