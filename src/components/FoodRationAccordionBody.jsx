import { useState } from 'react';
import {
  generateStoreVoucherPin,
  incrementRecipientDenialCount,
  load,
  readProofFile,
  recordDonorFraudStrike,
  recordVerifiedDonationForDonor,
  save,
} from '../utils/storage.js';

const DENIAL_REASONS = [
  'Store rejected payment receipt',
  'Store out of stock',
  'Wrong branch/kit',
  'Other',
];

/**
 * Expanded accordion body for Food & Ration entries:
 * - Shows Kit Type, Family Size, Utility Store Name & Phone, Urgency Note, and Store Quotation Slip.
 * - Lists every contribution (Kit count, Donor Name, status, Store Payment Receipt preview/download).
 * - Allows the linked Donor to upload their Store Payment Receipt when status is awaiting_receipt.
 * - Renders the 3-action Recipient verification bar (Confirm, Deny / Release Kits, Reject & Report Fake)
 *   for arranged_pending contributions, reusing storage.js governance helpers.
 */
export default function FoodRationAccordionBody({ entry, user, onUpdateEntry }) {
  const [receiptDraft, setReceiptDraft] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [invoiceReceipts, setInvoiceReceipts] = useState({});
  const [thankYouNotes, setThankYouNotes] = useState({});
  const [fakeOpenId, setFakeOpenId] = useState(null);
  const [fakeReasons, setFakeReasons] = useState({});
  const [denyOpenId, setDenyOpenId] = useState(null);
  const [denyReasons, setDenyReasons] = useState({});
  const [denyCustomNotes, setDenyCustomNotes] = useState({});
  const [contestOpenId, setContestOpenId] = useState(null);
  const [contestNotes, setContestNotes] = useState({});
  const [feedback, setFeedback] = useState(null);

  const kit = entry.rationKit || {};
  const contributions = entry.contributions || [];
  const totalKits = Number(kit.kitsCount ?? entry.quantity ?? 1);
  const remainingKits = Number(kit.remainingKits ?? 0);
  const isRecipientOwner = user?.role === 'receiver' && user?.cnic === entry.by;

  const handlePhotoUpload = async (setter, e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setter(parsed);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
      e.target.value = '';
    }
  };

  const computeParentRationStatus = (nextRemaining, contribs) => {
    const hasPending = contribs.some((c) => c.status === 'arranged_pending');
    if (hasPending) return '⏳ Arranged • Pending';
    const hasAwaiting = contribs.some((c) => c.status === 'awaiting_receipt');
    if (hasAwaiting) return '⏳ Awaiting Store Receipt';
    const hasConfirmed = contribs.some((c) => c.status === 'COMPLETED');
    if (nextRemaining === 0 && hasConfirmed) return '✅ Donation Completed';
    if (hasConfirmed) return 'Partially Arranged';
    return 'open';
  };

  const releaseLinkedDonorDriveKits = (offerKey, kitsToRelease) => {
    const targetKey = offerKey || entry.linkedOfferKey;
    if (!targetKey) return;
    const allEntries = load('entries');
    const updated = allEntries.map((item) => {
      if (String(item.key) !== String(targetKey)) return item;
      const maxKits = Number(item.rationKit?.kitsCount ?? item.quantity ?? 0);
      const currRem = Number(item.rationKit?.remainingKits ?? item.remainingKits ?? 0);
      const restored = Math.min(maxKits, currRem + Number(kitsToRelease || 0));
      return {
        ...item,
        status: restored === maxKits ? 'open' : 'Partially Claimed',
        remainingKits: restored,
        rationKit: { ...item.rationKit, remainingKits: restored },
      };
    });
    save('entries', updated);
  };

  const handleSubmitDonorReceipt = (contributionId) => {
    setFeedback(null);
    if (!receiptDraft?.dataUrl) {
      setFeedback({ type: 'danger', text: 'Please upload the Utility Store Payment / Reservation Receipt (.jpg/.png).' });
      return;
    }

    const updatedContributions = contributions.map((c) =>
      c.id === contributionId
        ? {
            ...c,
            voucherPin: c.voucherPin || generateStoreVoucherPin(),
            paymentReceipt: receiptDraft,
            donorMessage: noteDraft.trim() || c.donorMessage,
            status: 'arranged_pending',
            receiptUploadedAt: new Date().toISOString(),
          }
        : c
    );

    onUpdateEntry(entry.key, {
      contributions: updatedContributions,
      status: remainingKits > 0 ? 'Partially Arranged' : '⏳ Arranged • Pending',
    });

    setReceiptDraft(null);
    setNoteDraft('');
    setFeedback({ type: 'success', text: 'Store Payment Receipt submitted for Recipient verification.' });
  };

  // Action 1: ✓ Confirm Ration Received
  const handleConfirmRation = (contrib, e) => {
    e.preventDefault();
    setFeedback(null);
    const invoice = invoiceReceipts[contrib.id];
    if (!invoice?.dataUrl) {
      setFeedback({
        type: 'danger',
        text: 'Stamped Final Utility Store Invoice / Issuance Receipt (.jpg/.png) is required.',
      });
      return;
    }

    const confirmedAt = new Date().toISOString();
    const updatedContributions = contributions.map((c) =>
      c.id === contrib.id
        ? {
            ...c,
            status: 'COMPLETED',
            finalInvoiceReceipt: invoice,
            thankYouNote: (thankYouNotes[contrib.id] || '').trim(),
            confirmedAt,
          }
        : c
    );

    const nextStatus = computeParentRationStatus(remainingKits, updatedContributions);

    try {
      recordVerifiedDonationForDonor(contrib.donorCnic);
      onUpdateEntry(entry.key, {
        contributions: updatedContributions,
        status: nextStatus,
      });
      setInvoiceReceipts((prev) => ({ ...prev, [contrib.id]: null }));
      setThankYouNotes((prev) => ({ ...prev, [contrib.id]: '' }));
      setFeedback({
        type: 'success',
        text: `Confirmed ${contrib.kitsSponsored} kit(s) received from ${contrib.donorName}. Donor's verified donation count updated.`,
      });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  // Action 2: ✕ Deny / Release Kits (Mandatory Reason + 2-Denial Rate-Limit Guard)
  const handleDenyRation = (contrib, e) => {
    e.preventDefault();
    setFeedback(null);
    const selectedReason = denyReasons[contrib.id] || DENIAL_REASONS[0];
    const customDetail = (denyCustomNotes[contrib.id] || '').trim();
    const denialReason = customDetail ? `${selectedReason} — ${customDetail}` : selectedReason;
    const deniedAt = new Date().toISOString();
    const nextDenialCount = (entry.denialCount || 0) + 1;

    const updatedContributions = contributions.map((c) =>
      c.id === contrib.id
        ? { ...c, status: 'DENIED_BY_RECIPIENT', denialReason, deniedAt }
        : c
    );

    try {
      incrementRecipientDenialCount(entry.by);

      if (nextDenialCount >= 3) {
        // 3rd+ denial: block automatic kit restoration and lock under NGO Admin Audit
        onUpdateEntry(entry.key, {
          status: '⚠ Under Admin Audit (Repeated Denials)',
          denialCount: nextDenialCount,
          contributions: updatedContributions,
          rationDenialAudit: {
            reported: true,
            denialCount: nextDenialCount,
            contributionId: contrib.id,
            donorCnic: contrib.donorCnic,
            donorName: contrib.donorName,
            kitsSponsored: contrib.kitsSponsored,
            voucherPin: contrib.voucherPin || null,
            reason: denialReason,
            donorReceipt: contrib.paymentReceipt || null,
            quotationSlip: kit.quotationSlip || null,
            flaggedAt: deniedAt,
          },
        });
        setDenyOpenId(null);
        setFeedback({
          type: 'danger',
          text: `Rate-limit reached (${nextDenialCount} denials). Automatic kit restoration blocked; request locked under ⚠ Under Admin Audit (Repeated Denials) and routed to NGO Admin.`,
        });
        return;
      }

      const restoredRemaining = Math.min(totalKits, remainingKits + Number(contrib.kitsSponsored || 0));
      const nextStatus = computeParentRationStatus(restoredRemaining, updatedContributions);
      releaseLinkedDonorDriveKits(contrib.linkedOfferKey, contrib.kitsSponsored);
      onUpdateEntry(entry.key, {
        status: nextStatus,
        denialCount: nextDenialCount,
        remainingKits: restoredRemaining,
        rationKit: { ...kit, remainingKits: restoredRemaining },
        contributions: updatedContributions,
      });
      setDenyOpenId(null);
      setDenyCustomNotes((prev) => ({ ...prev, [contrib.id]: '' }));
      setFeedback({
        type: 'info',
        text: `Denied contribution from ${contrib.donorName} (${denialReason}) and restored ${contrib.kitsSponsored} kit(s). Denial ${nextDenialCount}/2 allowed before Admin Audit.`,
      });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  // Donor Counter-Dispute: Contest Denial (Store Confirmed Pickup)
  const handleContestDenial = (contrib, e) => {
    e.preventDefault();
    setFeedback(null);
    const reason =
      (contestNotes[contrib.id] || '').trim() ||
      'Called Store Manager; Recipient already picked up the ration';
    const contestedAt = new Date().toISOString();

    const updatedContributions = contributions.map((c) =>
      c.id === contrib.id
        ? { ...c, status: 'CONTESTED_BY_DONOR', contestNote: reason, contestedAt }
        : c
    );

    onUpdateEntry(entry.key, {
      contributions: updatedContributions,
      recipientRationFraud: {
        reported: true,
        contributionId: contrib.id,
        donorCnic: contrib.donorCnic,
        donorName: contrib.donorName,
        recipientCnic: entry.by,
        recipientName: entry.name,
        kitsSponsored: contrib.kitsSponsored,
        voucherPin: contrib.voucherPin || null,
        storeName: kit.storeName || '',
        storePhone: kit.storePhone || '',
        denialReason: contrib.denialReason || '',
        reason,
        donorReceipt: contrib.paymentReceipt || null,
        quotationSlip: kit.quotationSlip || null,
        reportedAt: contestedAt,
      },
    });

    setContestOpenId(null);
    setContestNotes((prev) => ({ ...prev, [contrib.id]: '' }));
    setFeedback({
      type: 'warning',
      text: 'Counter-dispute filed with NGO Admin (recipient_ration_fraud). Admin will verify with the Utility Store Manager.',
    });
  };

  // Action 3: ⚠ Reject & Report Fake (Immediate Kit Release + Donor Strike + NGO Admin Queue)
  const handleRejectFakeRation = (contrib, e) => {
    e.preventDefault();
    setFeedback(null);
    const reason = (fakeReasons[contrib.id] || '').trim() || 'Fake/invalid Utility Store payment receipt';
    const restoredRemaining = Math.min(totalKits, remainingKits + Number(contrib.kitsSponsored || 0));
    const rejectedAt = new Date().toISOString();

    const updatedContributions = contributions.map((c) =>
      c.id === contrib.id ? { ...c, status: 'REJECTED_FAKE', fakeReason: reason, rejectedAt } : c
    );
    const nextStatus = computeParentRationStatus(restoredRemaining, updatedContributions);

    const fraudReport = {
      id: Date.now(),
      contributionId: contrib.id,
      donorCnic: contrib.donorCnic,
      donorName: contrib.donorName,
      kitsSponsored: contrib.kitsSponsored,
      reason,
      donorReceipt: contrib.paymentReceipt || null,
      quotationSlip: kit.quotationSlip || null,
      reportedAt: rejectedAt,
      reportedBy: user.cnic,
    };

    try {
      releaseLinkedDonorDriveKits(contrib.linkedOfferKey, contrib.kitsSponsored);
      const updatedDonor = recordDonorFraudStrike(contrib.donorCnic, reason);
      onUpdateEntry(entry.key, {
        status: nextStatus,
        remainingKits: restoredRemaining,
        rationKit: { ...kit, remainingKits: restoredRemaining },
        contributions: updatedContributions,
        rationFraudReports: [...(entry.rationFraudReports || []), fraudReport],
      });
      setFakeOpenId(null);
      setFakeReasons((prev) => ({ ...prev, [contrib.id]: '' }));
      setFeedback({
        type: 'warning',
        text: `Rejected as Fake & restored ${contrib.kitsSponsored} kit(s). Donor ${contrib.donorName} now has ${updatedDonor?.fraudStrikes || 1}/3 fraud strike(s).`,
      });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  return (
    <div className="d-flex flex-column gap-2">
      {feedback && <div className={`alert alert-${feedback.type} py-2 small mb-0`}>{feedback.text}</div>}

      <div className="border rounded p-2 bg-white small">
        <div className="d-flex flex-wrap justify-content-between gap-2 mb-1">
          <span>
            <strong>Kit:</strong> {kit.kitLabel}
            {kit.includeInfantPack && ' + Infant Pack'}
          </span>
          {kit.familyMembers && (
            <span><strong>Family Size:</strong> {kit.familyMembers} Members</span>
          )}
        </div>
        <div className="text-secondary mb-1">
          <strong>Utility Store:</strong> {kit.storeName || 'Government Utility Store'}
          {kit.storePhone && (
            <> &bull; <strong>Phone:</strong> <code>{kit.storePhone}</code></>
          )}
        </div>
        {kit.urgencyNote && (
          <div className="text-secondary mb-2">
            <strong>Note:</strong> {kit.urgencyNote}
          </div>
        )}
        {kit.quotationSlip?.dataUrl && (
          <div className="mt-2">
            <strong className="d-block mb-1">Store Quotation Slip:</strong>
            <img
              src={kit.quotationSlip.dataUrl}
              alt="Store Quotation Slip"
              className="img-thumbnail d-block mb-1"
              style={{ maxHeight: '150px' }}
            />
            <a
              href={kit.quotationSlip.dataUrl}
              download={kit.quotationSlip.fileName || 'quotation-slip.png'}
              className="btn btn-sm btn-outline-success"
            >
              ⬇ Download ({kit.quotationSlip.fileName || 'quotation-slip.png'})
            </a>
          </div>
        )}
      </div>

      {contributions.length > 0 && (
        <div className="d-flex flex-column gap-2">
          <div className="small fw-bold text-secondary">
            Sponsorship Contributions ({contributions.length})
          </div>
          {contributions.map((c) => {
            const isThisDonor = user?.cnic && (user.cnic === c.donorCnic || user.cnic === entry.matchedBy);
            return (
              <div key={c.id} className="border rounded p-2 bg-white small">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                  <div>
                    <strong>
                      {c.donorName} &bull; {c.kitsSponsored} Kit(s)
                    </strong>
                    {c.voucherPin && (
                      <span className="badge text-bg-light border text-dark ms-2">
                        Voucher PIN: <code>{c.voucherPin}</code>
                      </span>
                    )}
                  </div>
                  <span
                    className={`badge ${
                      c.status === 'COMPLETED'
                        ? 'text-bg-success'
                        : c.status === 'DENIED_BY_RECIPIENT'
                        ? 'text-bg-secondary'
                        : c.status === 'CONTESTED_BY_DONOR'
                        ? 'text-bg-danger'
                        : c.status === 'REJECTED_FAKE'
                        ? 'text-bg-danger'
                        : c.status === 'awaiting_receipt'
                        ? 'text-bg-info'
                        : 'text-bg-warning'
                    }`}
                  >
                    {c.status === 'COMPLETED'
                      ? '✓ Confirmed by Receiver'
                      : c.status === 'DENIED_BY_RECIPIENT'
                      ? 'Denied by Recipient — Kits Released'
                      : c.status === 'CONTESTED_BY_DONOR'
                      ? '⚠ Contested by Donor — Admin Review'
                      : c.status === 'REJECTED_FAKE'
                      ? '⚠ Rejected as Fake — Admin Notified'
                      : c.status === 'awaiting_receipt'
                      ? '⏳ Awaiting Store Receipt'
                      : '⏳ Arranged • Pending'}
                  </span>
                </div>

                {c.donorMessage && <p className="text-secondary mb-2">{c.donorMessage}</p>}

                {c.paymentReceipt?.dataUrl && (
                  <div className="mb-2">
                    <strong className="d-block mb-1">Store Payment Receipt:</strong>
                    <img
                      src={c.paymentReceipt.dataUrl}
                      alt="Store Payment Receipt"
                      className="img-thumbnail d-block mb-1"
                      style={{ maxHeight: '150px' }}
                    />
                    <a
                      href={c.paymentReceipt.dataUrl}
                      download={c.paymentReceipt.fileName || 'store-payment-receipt.png'}
                      className="btn btn-sm btn-outline-success"
                    >
                      ⬇ Download Receipt
                    </a>
                  </div>
                )}

                {c.status === 'COMPLETED' && c.finalInvoiceReceipt?.dataUrl && (
                  <div className="border-top pt-2 mt-2">
                    <strong className="d-block text-success mb-1">
                      Stamped Final Utility Store Invoice / Issuance Receipt:
                    </strong>
                    <img
                      src={c.finalInvoiceReceipt.dataUrl}
                      alt="Final Utility Store Invoice"
                      className="img-thumbnail d-block mb-1"
                      style={{ maxHeight: '150px' }}
                    />
                    {c.thankYouNote && (
                      <div className="text-secondary fst-italic">
                        Thank-you note: &ldquo;{c.thankYouNote}&rdquo;
                      </div>
                    )}
                  </div>
                )}

                {c.status === 'DENIED_BY_RECIPIENT' && c.denialReason && (
                  <div className="text-warning-emphasis mt-1">
                    <strong>Denial Reason:</strong> {c.denialReason}
                  </div>
                )}

                {c.status === 'DENIED_BY_RECIPIENT' && isThisDonor && (
                  <div className="border-top pt-2 mt-2">
                    <div className="small text-secondary mb-2">
                      <strong>Utility Store Manager Direct Phone:</strong>{' '}
                      <code>{kit.storePhone || 'N/A'}</code>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() =>
                        setContestOpenId((prev) => (prev === c.id ? null : c.id))
                      }
                    >
                      ⚠ Contest Denial (Store Confirmed Pickup)
                    </button>

                    {contestOpenId === c.id && (
                      <form className="input-group input-group-sm mt-2" onSubmit={(e) => handleContestDenial(c, e)}>
                        <input
                          className="form-control"
                          type="text"
                          placeholder="e.g. Called Store Manager; Recipient already picked up the ration"
                          value={contestNotes[c.id] || ''}
                          onChange={(e) =>
                            setContestNotes((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                        />
                        <button type="submit" className="btn btn-danger">
                          Submit Counter-Dispute
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {c.status === 'CONTESTED_BY_DONOR' && c.contestNote && (
                  <div className="text-danger mt-1">
                    <strong>Donor Counter-Dispute:</strong> {c.contestNote}
                  </div>
                )}

                {c.status === 'REJECTED_FAKE' && c.fakeReason && (
                  <div className="text-danger mt-1">
                    <strong>Rejection Reason:</strong> {c.fakeReason}
                  </div>
                )}

                {c.status === 'awaiting_receipt' && isThisDonor && (
                  <div className="border-top pt-2 mt-2">
                    <label className="form-label small fw-semibold mb-1">
                      Upload Utility Store Payment / Reservation Receipt (.jpg/.png) *
                    </label>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png"
                      className="form-control form-control-sm mb-2"
                      onChange={(e) => handlePhotoUpload(setReceiptDraft, e)}
                    />
                    {receiptDraft?.dataUrl && (
                      <img
                        src={receiptDraft.dataUrl}
                        alt="Receipt Preview"
                        className="img-thumbnail d-block mb-2"
                        style={{ maxHeight: '120px' }}
                      />
                    )}
                    <input
                      type="text"
                      className="form-control form-control-sm mb-2"
                      placeholder="Optional note for the family..."
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-brand"
                      onClick={() => handleSubmitDonorReceipt(c.id)}
                    >
                      Submit Store Payment Receipt
                    </button>
                  </div>
                )}

                {c.status === 'arranged_pending' && isRecipientOwner && (
                  <form className="border-top pt-2 mt-2" onSubmit={(e) => handleConfirmRation(c, e)}>
                    <label className="form-label small fw-semibold mb-1">
                      Stamped Final Utility Store Invoice / Issuance Receipt (.jpg/.png) *
                    </label>
                    <input
                      className="form-control form-control-sm mb-2"
                      type="file"
                      accept=".jpg,.jpeg,.png"
                      required={!invoiceReceipts[c.id]}
                      onChange={(e) =>
                        handlePhotoUpload(
                          (parsed) => setInvoiceReceipts((prev) => ({ ...prev, [c.id]: parsed })),
                          e
                        )
                      }
                    />
                    <input
                      className="form-control form-control-sm mb-2"
                      type="text"
                      placeholder="Optional Thank-You Note to Donor..."
                      value={thankYouNotes[c.id] || ''}
                      onChange={(e) =>
                        setThankYouNotes((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                    />
                    <div className="d-flex flex-wrap gap-2">
                      <button type="submit" className="btn btn-sm btn-success">
                        ✓ Confirm Ration Received
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-warning text-dark"
                        onClick={() => {
                          setFakeOpenId(null);
                          setDenyOpenId((prev) => (prev === c.id ? null : c.id));
                        }}
                      >
                        ✕ Deny / Release Kits
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => {
                          setDenyOpenId(null);
                          setFakeOpenId((prev) => (prev === c.id ? null : c.id));
                        }}
                      >
                        ⚠ Reject &amp; Report Fake
                      </button>
                    </div>

                    {denyOpenId === c.id && (
                      <div className="border rounded p-2 bg-light mt-2">
                        <label className="form-label small fw-semibold mb-1">
                          Select Denial Reason (Required) *
                        </label>
                        <select
                          className="form-select form-select-sm mb-2"
                          value={denyReasons[c.id] || DENIAL_REASONS[0]}
                          onChange={(e) =>
                            setDenyReasons((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                        >
                          {DENIAL_REASONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <input
                          className="form-control form-control-sm mb-2"
                          type="text"
                          placeholder="Optional extra detail..."
                          value={denyCustomNotes[c.id] || ''}
                          onChange={(e) =>
                            setDenyCustomNotes((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-warning text-dark fw-semibold"
                          onClick={(e) => handleDenyRation(c, e)}
                        >
                          Confirm Deny &amp; Release Kits ({(entry.denialCount || 0) + 1}/2 before Admin Audit)
                        </button>
                      </div>
                    )}

                    {fakeOpenId === c.id && (
                      <div className="input-group input-group-sm mt-2">
                        <input
                          className="form-control"
                          type="text"
                          placeholder="Reason (e.g. Fake/invalid Utility Store payment receipt)..."
                          value={fakeReasons[c.id] || ''}
                          onChange={(e) =>
                            setFakeReasons((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={(e) => handleRejectFakeRation(c, e)}
                        >
                          Submit Fraud Report &amp; Release
                        </button>
                      </div>
                    )}
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
