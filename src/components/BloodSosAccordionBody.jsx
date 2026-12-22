import { useState } from 'react';
import {
  formatCnic,
  formatPhone,
  isDonorBlockedByRecipient,
  load,
  readProofFile,
  recordDonorFraudStrike,
  recordVerifiedDonationForDonor,
  save,
} from '../utils/storage.js';

const COMPLETION_MODES = [
  'Donated Blood Directly',
  'Paid Blood Bank Fee / Reserved Bag',
  'Arranged via Cross-Bank Exchange',
];

function DualDocumentPreview({ prescriptionSlip, requisitionReceipt }) {
  return (
    <div className="row g-2 mt-2">
      {prescriptionSlip?.dataUrl && (
        <div className="col-sm-6">
          <div className="border rounded p-2 bg-light">
            <div className="fw-semibold mb-1" style={{ fontSize: '0.75rem' }}>
              Doctor&apos;s Prescription Slip
            </div>
            <img
              src={prescriptionSlip.dataUrl}
              alt="Doctor prescription slip"
              className="img-fluid rounded border mb-1"
              style={{ maxHeight: '140px', objectFit: 'cover', width: '100%' }}
            />
            <a
              href={prescriptionSlip.dataUrl}
              download={prescriptionSlip.fileName}
              className="btn btn-sm btn-outline-primary py-0 px-2"
              style={{ fontSize: '0.75rem' }}
            >
              Download ({prescriptionSlip.fileName})
            </a>
          </div>
        </div>
      )}
      {requisitionReceipt?.dataUrl && (
        <div className="col-sm-6">
          <div className="border rounded p-2 bg-light">
            <div className="fw-semibold mb-1" style={{ fontSize: '0.75rem' }}>
              Blood Bank Stock Confirmation Receipt
            </div>
            <img
              src={requisitionReceipt.dataUrl}
              alt="Blood bank stock confirmation receipt"
              className="img-fluid rounded border mb-1"
              style={{ maxHeight: '140px', objectFit: 'cover', width: '100%' }}
            />
            <a
              href={requisitionReceipt.dataUrl}
              download={requisitionReceipt.fileName}
              className="btn btn-sm btn-outline-primary py-0 px-2"
              style={{ fontSize: '0.75rem' }}
            >
              Download ({requisitionReceipt.fileName})
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Expanded body for structured Blood SOS accordion items:
 * - Supports multiple partial bag matches, inline dual-document inspection,
 *   single-select 3-way arrangement at completion, and invalid slip rejection.
 */
export default function BloodSosAccordionBody({ entry, user, onUpdateEntry }) {
  const blood = entry.bloodSos;
  const remainingBags = Number(blood.remainingBags ?? blood.bags ?? entry.quantity ?? 0);

  const [reqForm, setReqForm] = useState({
    bagsNeeded: '1',
    bloodBankNameAddress: '',
    bloodBankContact: '',
    stockConfirmed: false,
    attendantPhone: user.phone || '',
    urgentNote: '',
  });
  const [prescriptionSlip, setPrescriptionSlip] = useState(null);
  const [requisitionReceipt, setRequisitionReceipt] = useState(null);

  // Donor completion & rejection state (per match id or 'direct')
  const [arrangementChoices, setArrangementChoices] = useState({});
  const [donorReceipts, setDonorReceipts] = useState({});
  const [donorMessage, setDonorMessage] = useState(
    'I have contacted the Blood Bank and arranged/paid for your required bags. Please show this receipt at the counter to collect the blood.'
  );
  const [bagsArranging, setBagsArranging] = useState('1');
  const [linkOfferChecked, setLinkOfferChecked] = useState(false);
  const [issuanceReceipts, setIssuanceReceipts] = useState({});
  const [thankYouNotes, setThankYouNotes] = useState({});
  const [rejectOpenId, setRejectOpenId] = useState(null);
  const [rejectReasons, setRejectReasons] = useState({});
  const [fakeOpenId, setFakeOpenId] = useState(null);
  const [fakeReasons, setFakeReasons] = useState({});
  const [feedback, setFeedback] = useState(null);

  const latestCurrentUser = load('users').find((u) => u.cnic === user.cnic) || user;
  const isDonorSuspendedOrStruck =
    user.role === 'donor' &&
    Boolean(
      latestCurrentUser.isSuspended ||
        latestCurrentUser.suspended ||
        (latestCurrentUser.fraudStrikes || 0) >= 3
    );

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

  const handleDonorReceiptUpload = async (matchId, e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setDonorReceipts((prev) => ({ ...prev, [matchId]: parsed }));
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
      e.target.value = '';
    }
  };

  const handleRequestBloodSubmit = (e) => {
    e.preventDefault();
    setFeedback(null);

    const bags = Number(reqForm.bagsNeeded);
    if (!Number.isFinite(bags) || bags < 1 || bags > remainingBags) {
      setFeedback({ type: 'danger', text: `Bags Needed must be between 1 and ${remainingBags}.` });
      return;
    }
    if (!reqForm.stockConfirmed) {
      setFeedback({
        type: 'danger',
        text: 'Please confirm with the Blood Bank that this blood group is available/reservable.',
      });
      return;
    }
    if (!prescriptionSlip?.dataUrl || !requisitionReceipt?.dataUrl) {
      setFeedback({
        type: 'danger',
        text: "Both Doctor's Prescription Slip and Blood Bank Requisition Receipt (.jpg/.png) are required.",
      });
      return;
    }

    const nextRemaining = Math.max(0, remainingBags - bags);
    const newMatch = {
      id: Date.now(),
      recipientCnic: user.cnic,
      recipientName: user.name,
      bagsNeeded: bags,
      bloodBankNameAddress: reqForm.bloodBankNameAddress.trim(),
      bloodBankContact: reqForm.bloodBankContact.trim(),
      stockConfirmed: true,
      attendantPhone: reqForm.attendantPhone.trim(),
      urgentNote: reqForm.urgentNote.trim(),
      prescriptionSlip,
      requisitionReceipt,
      status: 'Matched • Blood Bank Verified',
      requestedAt: new Date().toISOString(),
    };

    try {
      onUpdateEntry(entry.key, {
        status: nextRemaining > 0 ? `Partially Matched • ${nextRemaining} Bags Remaining` : 'Matched • Blood Bank Verified',
        matchedBy: user.cnic,
        matchedName: user.name,
        bloodSos: { ...blood, remainingBags: nextRemaining },
        bloodMatches: [...(entry.bloodMatches || []), newMatch],
      });
      setPrescriptionSlip(null);
      setRequisitionReceipt(null);
      setReqForm((prev) => ({
        ...prev,
        bagsNeeded: '1',
        bloodBankNameAddress: '',
        bloodBankContact: '',
        stockConfirmed: false,
        urgentNote: '',
      }));
      setFeedback({
        type: 'success',
        text: 'Matched • Blood Bank Verified! Donor can now inspect your Blood Bank slip & contact.',
      });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  // Donor confirms Blood Arranged for a match on a Donor Offer
  const handleConfirmMatchArranged = (match) => {
    setFeedback(null);
    const chosenMethod = arrangementChoices[match.id] || COMPLETION_MODES[0];
    const receipt = donorReceipts[match.id] || null;
    const confirmedAt = new Date().toISOString();

    const nextMatches = (entry.bloodMatches || []).map((m) =>
      m.id === match.id
        ? {
            ...m,
            status: '✓ Confirmed & Arranged',
            arrangementMethod: chosenMethod,
            donorReceipt: receipt,
            confirmedAt,
          }
        : m
    );
    const allMatchesDone =
      remainingBags === 0 && nextMatches.every((m) => m.status === '✓ Confirmed & Arranged');

    onUpdateEntry(entry.key, {
      status: allMatchesDone ? '✓ Confirmed & Arranged' : entry.status,
      bloodMatches: nextMatches,
    });
    setFeedback({
      type: 'success',
      text: `✓ Confirmed & Arranged (${chosenMethod}) for ${match.recipientName}!`,
    });
  };

  // Donor rejects invalid slip on a match -> restores bags to remainingBags + flags for NGO Admin
  const handleRejectInvalidMatch = (match, e) => {
    e.preventDefault();
    const reason = (rejectReasons[match.id] || '').trim() || 'Invalid or unverified blood bank slip.';
    const flaggedAt = new Date().toISOString();
    const restoredRemaining = Math.min(
      Number(blood.bags ?? entry.quantity),
      remainingBags + Number(match.bagsNeeded || 0)
    );

    const nextMatches = (entry.bloodMatches || []).map((m) =>
      m.id === match.id
        ? { ...m, status: 'FLAGGED_NGO_REVIEW', flagReason: reason, flaggedAt }
        : m
    );

    onUpdateEntry(entry.key, {
      status: restoredRemaining > 0 ? 'open' : entry.status,
      bloodSos: { ...blood, remainingBags: restoredRemaining },
      bloodMatches: nextMatches,
      bloodFlag: { reported: true, reason, flaggedAt, reportedBy: user.cnic },
    });
    setRejectOpenId(null);
    setRejectReasons((prev) => ({ ...prev, [match.id]: '' }));
    setFeedback({
      type: 'warning',
      text: `Restored ${match.bagsNeeded} bag(s) to Available Bags and flagged request for NGO Admin review.`,
    });
  };

  // Find an active open Donor Offer for this logged-in Donor matching the patient's bloodGroup
  const matchingOpenOffer =
    entry.type === 'receiver' && user.role === 'donor'
      ? load('entries').find((item) => {
          if (item.category !== 'blood' || item.type !== 'donor' || item.by !== user.cnic) {
            return false;
          }
          if (item.bloodSos?.bloodGroup !== blood.bloodGroup) return false;
          const rem = Number(item.bloodSos?.remainingBags ?? item.bloodSos?.bags ?? item.quantity ?? 0);
          return rem > 0 && (item.status === 'open' || item.status === 'Partially Donated');
        })
      : null;

  // Donor arranges blood for an open/partially-fulfilled Patient Request -> deducts bagsArranged
  const handleArrangeForPatient = () => {
    setFeedback(null);
    const chosenMethod = arrangementChoices.direct || COMPLETION_MODES[0];
    const receipt = donorReceipts.direct || null;
    const bagsArranged = Number(bagsArranging);

    if (!Number.isFinite(bagsArranged) || bagsArranged < 1 || bagsArranged > remainingBags) {
      setFeedback({
        type: 'danger',
        text: `Bags Arranging Now must be between 1 and ${remainingBags}.`,
      });
      return;
    }

    if (!receipt?.dataUrl) {
      setFeedback({
        type: 'danger',
        text: "Please upload the Donor's Blood Bank Receipt / Payment Screenshot (.jpg/.png) before submitting.",
      });
      return;
    }

    try {
      let linkedOfferId = null;

      // Only deduct from an open Donor Offer when the Donor explicitly checks the link option
      if (linkOfferChecked && matchingOpenOffer) {
        linkedOfferId = matchingOpenOffer.key;
        const allEntries = load('entries');
        const updatedAll = allEntries.map((item) => {
          if (item.key !== linkedOfferId) return item;
          const offerRemaining = Number(
            item.bloodSos?.remainingBags ?? item.bloodSos?.bags ?? item.quantity ?? 0
          );
          const nextOfferRemaining = Math.max(0, offerRemaining - bagsArranged);
          return {
            ...item,
            status: '⏳ Reserved for Patient',
            linkedPatientRequestKey: entry.key,
            bloodSos: {
              ...item.bloodSos,
              remainingBags: nextOfferRemaining,
            },
          };
        });
        save('entries', updatedAll);
      }

      const nextRemaining = Math.max(0, remainingBags - bagsArranged);
      const newContribution = {
        id: Date.now(),
        donorCnic: user.cnic,
        donorName: user.name,
        bagsArranged,
        arrangementMethod: chosenMethod,
        donorReceipt: receipt,
        donorConfirmationMessage: donorMessage.trim(),
        linkedOfferId,
        arrangedAt: new Date().toISOString(),
        status: '⏳ Arranged • Pending',
        issuanceReceipt: null,
        thankYouNote: '',
        completedAt: null,
      };

      const existingContributions = entry.bloodContributions || [];
      const nextDonorCnics = Array.from(new Set([...(entry.donorCnics || []), user.cnic]));

      onUpdateEntry(entry.key, {
        status: '⏳ Arranged • Pending',
        matchedBy: user.cnic,
        matchedName: user.name,
        donorCnics: nextDonorCnics,
        linkedOfferId,
        bagsArranged,
        arrangementMethod: chosenMethod,
        donorReceipt: receipt,
        donorConfirmationMessage: donorMessage.trim(),
        arrangedAt: newContribution.arrangedAt,
        bloodSos: {
          ...blood,
          remainingBags: nextRemaining,
        },
        bloodContributions: [...existingContributions, newContribution],
      });

      setBagsArranging('1');
      setLinkOfferChecked(false);
      setDonorReceipts((prev) => ({ ...prev, direct: null }));
      setFeedback({
        type: 'success',
        text: `Arranged ${bagsArranged} bag(s) via ${chosenMethod}! ${
          nextRemaining > 0 ? `${nextRemaining} bag(s) still remaining.` : 'All bags arranged; awaiting Recipient confirmation.'
        }`,
      });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  // Recipient confirms blood received for a contribution (or legacy single entry)
  const handleRecipientConfirmBloodReceived = (contributionId, e) => {
    e.preventDefault();
    setFeedback(null);
    const receiptFile = issuanceReceipts[contributionId];
    const noteText = (thankYouNotes[contributionId] || '').trim();

    if (!receiptFile?.dataUrl) {
      setFeedback({
        type: 'danger',
        text: 'Please upload the Blood Bank Issuance / Delivery Receipt (.jpg or .png) first.',
      });
      return;
    }

    try {
      const existingContributions = entry.bloodContributions || [];
      const targetContrib = existingContributions.find((c) => c.id === contributionId);
      const donorToCredit = targetContrib?.donorCnic || entry.matchedBy;
      if (donorToCredit) {
        recordVerifiedDonationForDonor(donorToCredit);
      }
      const targetOfferId = targetContrib?.linkedOfferId || entry.linkedOfferId || entry.linkedDonorOfferKey;

      if (targetOfferId) {
        const allEntries = load('entries');
        const updatedAll = allEntries.map((item) => {
          if (item.key !== targetOfferId) return item;
          const offerRemaining = Number(item.bloodSos?.remainingBags ?? 0);
          return {
            ...item,
            status: offerRemaining === 0 ? '✅ Donated' : 'Partially Donated',
          };
        });
        save('entries', updatedAll);
      }

      const completedAt = new Date().toISOString();
      const nextContributions = existingContributions.map((c) =>
        c.id === contributionId
          ? {
              ...c,
              status: '✅ Donation Completed',
              issuanceReceipt: receiptFile,
              thankYouNote: noteText,
              completedAt,
            }
          : c
      );

      const allContribsConfirmed =
        nextContributions.length === 0 ||
        nextContributions.every((c) => c.status === '✅ Donation Completed');
      const hasPendingContribs = nextContributions.some((c) => c.status === '⏳ Arranged • Pending');

      const nextStatus =
        remainingBags === 0 && allContribsConfirmed
          ? '✅ Donation Completed'
          : hasPendingContribs
          ? '⏳ Arranged • Pending'
          : 'Partially Donated';

      onUpdateEntry(entry.key, {
        status: nextStatus,
        bloodContributions: nextContributions,
        issuanceReceipt: receiptFile,
        thankYouNote: noteText,
        completedAt,
      });

      setIssuanceReceipts((prev) => ({ ...prev, [contributionId]: null }));
      setThankYouNotes((prev) => ({ ...prev, [contributionId]: '' }));
      setFeedback({
        type: 'success',
        text:
          nextStatus === '✅ Donation Completed'
            ? '✅ Donation Completed! All required bags confirmed received.'
            : 'Confirmed receipt for this contribution!',
      });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  // Helper to recompute parent Patient Request status after a deny or reject-fake
  const computeParentBloodStatus = (nextRemaining, contribs) => {
    const hasPending = contribs.some(
      (x) => x.status === '⏳ Arranged • Pending' || x.status === 'arranged_pending'
    );
    if (hasPending) return '⏳ Arranged • Pending';
    const hasConfirmed = contribs.some((x) => x.status === '✅ Donation Completed');
    if (nextRemaining === 0 && hasConfirmed) return '✅ Donation Completed';
    if (hasConfirmed) return 'Partially Donated';
    return 'open';
  };

  // Helper to release any linked Donor Offer bags when a contribution is denied or rejected
  const releaseLinkedOfferBags = (linkedOfferId, bagsToRelease) => {
    if (!linkedOfferId) return;
    const allEntries = load('entries');
    const updated = allEntries.map((item) => {
      if (item.key !== linkedOfferId) return item;
      const maxBags = Number(item.bloodSos?.bags ?? item.quantity ?? 0);
      const currRem = Number(item.bloodSos?.remainingBags ?? 0);
      const restored = Math.min(maxBags, currRem + Number(bagsToRelease || 0));
      return {
        ...item,
        status: restored === maxBags ? 'open' : 'Partially Donated',
        bloodSos: { ...item.bloodSos, remainingBags: restored },
      };
    });
    save('entries', updated);
  };

  // Action 2: ✕ Deny / Release Bags (Immediate Release, No Admin Queue)
  const handleDenyContribution = (contrib) => {
    setFeedback(null);
    const maxBags = Number(blood.bags ?? entry.quantity ?? 0);
    const restoredRemaining = Math.min(maxBags, remainingBags + Number(contrib.bagsArranged || 0));
    const deniedAt = new Date().toISOString();

    const nextContributions = (entry.bloodContributions || []).map((c) =>
      c.id === contrib.id ? { ...c, status: 'DENIED_BY_RECIPIENT', deniedAt } : c
    );
    const nextStatus = computeParentBloodStatus(restoredRemaining, nextContributions);

    try {
      releaseLinkedOfferBags(contrib.linkedOfferId, contrib.bagsArranged);
      onUpdateEntry(entry.key, {
        status: nextStatus,
        bloodSos: { ...blood, remainingBags: restoredRemaining },
        bloodContributions: nextContributions,
      });
      setFeedback({
        type: 'info',
        text: `Denied contribution from ${contrib.donorName} and immediately restored ${contrib.bagsArranged} bag(s) to Remaining Needed.`,
      });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  // Action 3: ⚠ Reject & Report Fake (Immediate Bag Release + Donor Strike + NGO Admin Queue)
  const handleRejectFakeContribution = (contrib, e) => {
    e.preventDefault();
    setFeedback(null);
    const reason = (fakeReasons[contrib.id] || '').trim() || 'Random/fake receipt uploaded';
    const maxBags = Number(blood.bags ?? entry.quantity ?? 0);
    const restoredRemaining = Math.min(maxBags, remainingBags + Number(contrib.bagsArranged || 0));
    const rejectedAt = new Date().toISOString();

    const nextContributions = (entry.bloodContributions || []).map((c) =>
      c.id === contrib.id
        ? { ...c, status: 'REJECTED_FAKE', fakeReason: reason, rejectedAt }
        : c
    );
    const nextStatus = computeParentBloodStatus(restoredRemaining, nextContributions);

    const fraudReport = {
      id: Date.now(),
      contributionId: contrib.id,
      donorCnic: contrib.donorCnic,
      donorName: contrib.donorName,
      bagsArranged: contrib.bagsArranged,
      reason,
      donorReceipt: contrib.donorReceipt || null,
      reportedAt: rejectedAt,
      reportedBy: user.cnic,
    };

    try {
      releaseLinkedOfferBags(contrib.linkedOfferId, contrib.bagsArranged);
      const updatedDonor = recordDonorFraudStrike(contrib.donorCnic, reason);
      onUpdateEntry(entry.key, {
        status: nextStatus,
        bloodSos: { ...blood, remainingBags: restoredRemaining },
        bloodContributions: nextContributions,
        bloodFraudReports: [...(entry.bloodFraudReports || []), fraudReport],
      });
      setFakeOpenId(null);
      setFakeReasons((prev) => ({ ...prev, [contrib.id]: '' }));
      setFeedback({
        type: 'warning',
        text: `Rejected as Fake & restored ${contrib.bagsArranged} bag(s). Donor ${contrib.donorName} now has ${updatedDonor?.fraudStrikes || 1}/3 fraud strike(s).`,
      });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  const handleRejectDirectRequest = (e) => {
    e.preventDefault();
    const reason = (rejectReasons.direct || '').trim() || 'Invalid or unverified blood bank slip.';
    const flaggedAt = new Date().toISOString();
    onUpdateEntry(entry.key, {
      status: 'FLAGGED_NGO_REVIEW',
      bloodFlag: { reported: true, reason, flaggedAt, reportedBy: user.cnic },
    });
    setRejectOpenId(null);
    setFeedback({
      type: 'warning',
      text: 'Request flagged for NGO Admin review.',
    });
  };

  const canRecipientRequestDonorOffer =
    entry.type === 'donor' &&
    user.role === 'receiver' &&
    entry.by !== user.cnic &&
    remainingBags > 0;

  const isOfferOwnerDonor = entry.type === 'donor' && user.cnic === entry.by;
  const isBlockedByThisRecipient =
    entry.type === 'receiver' &&
    user.role === 'donor' &&
    isDonorBlockedByRecipient(entry.by, user.cnic);

  const canDonorArrangeOpenRequest =
    entry.type === 'receiver' &&
    user.role === 'donor' &&
    entry.by !== user.cnic &&
    remainingBags > 0 &&
    !isBlockedByThisRecipient &&
    entry.status !== 'FLAGGED_NGO_REVIEW';
  const isRecipientPendingFinalConfirm =
    entry.type === 'receiver' &&
    user.cnic === entry.by &&
    !(entry.bloodContributions?.length > 0) &&
    (entry.status === '⏳ Arranged • Pending' ||
      entry.status === '⏳ Arranged • Receipt Sent to Patient' ||
      entry.status === '⏳ Arranged • Pending Recipient Confirmation');

  const renderCompletionControls = (
    idKey,
    onConfirm,
    onReject,
    confirmLabel = '✓ Confirm Blood Arranged',
    requireReceipt = false
  ) => (
    <div className="border-top pt-2 mt-2">
      <div className="fw-semibold mb-1 text-success">
        Step 2: Contact Blood Bank &amp; Select Arrangement Method (Pick One)
      </div>
      <div className="d-flex flex-column gap-1 mb-2">
        {COMPLETION_MODES.map((mode) => (
          <label className="form-check small mb-0" key={mode}>
            <input
              className="form-check-input"
              type="radio"
              name={`arrange-${idKey}`}
              checked={(arrangementChoices[idKey] || COMPLETION_MODES[0]) === mode}
              onChange={() => setArrangementChoices((prev) => ({ ...prev, [idKey]: mode }))}
            />
            <span className="form-check-label">{mode}</span>
          </label>
        ))}
      </div>

      {requireReceipt && (
        <div className="mb-2">
          <label className="form-label fw-semibold mb-1" style={{ fontSize: '0.78rem' }}>
            Bags Arranging Now (1&ndash;{remainingBags}) *
          </label>
          <input
            className="form-control form-control-sm"
            type="number"
            min="1"
            max={remainingBags}
            required
            value={bagsArranging}
            onChange={(e) => setBagsArranging(e.target.value)}
          />
        </div>
      )}

      <div className="mb-2">
        <label className="form-label fw-semibold mb-1" style={{ fontSize: '0.78rem' }}>
          Donor&apos;s Blood Bank Receipt / Payment Screenshot (.jpg/.png){' '}
          {requireReceipt ? <span className="text-danger">* (Required)</span> : '(Optional)'}
        </label>
        <input
          className="form-control form-control-sm"
          type="file"
          accept=".jpg,.jpeg,.png"
          onChange={(e) => handleDonorReceiptUpload(idKey, e)}
        />
        {donorReceipts[idKey] && (
          <span className="badge text-bg-success mt-1">{donorReceipts[idKey].fileName}</span>
        )}
      </div>

      {requireReceipt && (
        <div className="mb-2">
          <label className="form-label fw-semibold mb-1" style={{ fontSize: '0.78rem' }}>
            Confirmation Message to Recipient
          </label>
          <textarea
            className="form-control form-control-sm"
            rows="2"
            value={donorMessage}
            onChange={(e) => setDonorMessage(e.target.value)}
          />
        </div>
      )}

      {requireReceipt && matchingOpenOffer && (
        <div className="form-check border rounded p-2 px-3 mb-2 bg-light">
          <input
            className="form-check-input ms-0 me-2"
            type="checkbox"
            id={`link-offer-${entry.key}`}
            checked={linkOfferChecked}
            onChange={(e) => setLinkOfferChecked(e.target.checked)}
          />
          <label className="form-check-label small fw-semibold" htmlFor={`link-offer-${entry.key}`}>
            Also deduct these bags from my open {blood.bloodGroup} Donor Offer (
            {matchingOpenOffer.bloodSos?.remainingBags ?? matchingOpenOffer.bloodSos?.bags} bags available)
          </label>
        </div>
      )}

      <div className="d-flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm btn-success" onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline-danger"
          onClick={() => setRejectOpenId((prev) => (prev === idKey ? null : idKey))}
        >
          Reject / Report Invalid Slip
        </button>
      </div>

      {rejectOpenId === idKey && (
        <form className="mt-2" onSubmit={onReject}>
          <div className="input-group input-group-sm">
            <input
              className="form-control"
              type="text"
              required
              placeholder="Explain why slip/request is invalid..."
              value={rejectReasons[idKey] || ''}
              onChange={(e) =>
                setRejectReasons((prev) => ({ ...prev, [idKey]: e.target.value }))
              }
            />
            <button type="submit" className="btn btn-danger">
              Submit &amp; Restore Bags
            </button>
          </div>
        </form>
      )}
    </div>
  );

  return (
    <div className="small">
      {feedback && <div className={`alert alert-${feedback.type} py-2 small`}>{feedback.text}</div>}

      {entry.type === 'donor' ? (
        <>
          <div className="border rounded p-2 px-3 bg-white mb-2">
            <div className="row g-2">
              <div className="col-sm-6">
                <div><strong>Donor Name:</strong> {entry.name} ({formatCnic(entry.by)})</div>
                <div><strong>City &amp; Area:</strong> {blood.cityArea || entry.city || 'Pakistan'}</div>
                <div><strong>Remaining Bags:</strong> {remainingBags}</div>
              </div>
              <div className="col-sm-6">
                <div><strong>Donor Phone:</strong> <strong>{blood.contactNumber || '—'}</strong></div>
                <div><strong>Donor Email:</strong> <strong>{blood.email || '—'}</strong></div>
              </div>
            </div>
          </div>

          {/* Matched Patient Requests (Multiple partial bag requests supported) */}
          {(entry.bloodMatches || []).length > 0 && (
            <div className="mb-2 d-flex flex-column gap-2">
              {entry.bloodMatches.map((m) => (
                <div className="border rounded p-2 px-3 bg-white" key={m.id}>
                  <div className="d-flex flex-wrap justify-content-between gap-2 mb-1">
                    <strong>
                      Recipient: {m.recipientName} &bull; {m.bagsNeeded} {m.bagsNeeded === 1 ? 'Bag' : 'Bags'} Requested
                    </strong>
                    <span
                      className={`badge ${
                        m.status === '✓ Confirmed & Arranged'
                          ? 'text-bg-success'
                          : m.status === 'FLAGGED_NGO_REVIEW'
                          ? 'text-bg-danger'
                          : 'text-bg-info'
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <div><strong>Attendant Phone:</strong> {m.attendantPhone}</div>
                  <div><strong>Blood Bank / Hospital:</strong> {m.bloodBankNameAddress}</div>
                  <div><strong>Blood Bank Direct Contact:</strong> {m.bloodBankContact}</div>
                  {m.urgentNote && <div><strong>Urgent Note:</strong> {m.urgentNote}</div>}

                  <DualDocumentPreview
                    prescriptionSlip={m.prescriptionSlip}
                    requisitionReceipt={m.requisitionReceipt}
                  />

                  {m.status === '✓ Confirmed & Arranged' && (
                    <div className="alert alert-success py-1 px-2 mt-2 mb-0 small">
                      <strong>✓ Confirmed &amp; Arranged</strong> via{' '}
                      <strong>{m.arrangementMethod}</strong> ({new Date(m.confirmedAt).toLocaleString()})
                    </div>
                  )}

                  {m.status === 'FLAGGED_NGO_REVIEW' && (
                    <div className="alert alert-danger py-1 px-2 mt-2 mb-0 small">
                      <strong>Flagged for NGO Admin:</strong> {m.flagReason}
                    </div>
                  )}

                  {isOfferOwnerDonor && m.status === 'Matched • Blood Bank Verified' &&
                    renderCompletionControls(
                      m.id,
                      () => handleConfirmMatchArranged(m),
                      (e) => handleRejectInvalidMatch(m, e)
                    )}
                </div>
              ))}
            </div>
          )}

          {/* Recipient Request Form inside Donor Offer */}
          {canRecipientRequestDonorOffer && (
            <form className="border rounded p-3 bg-white" onSubmit={handleRequestBloodSubmit}>
              <h3 className="h6 fw-bold text-danger mb-2">
                Request Blood &amp; Share Blood Bank Details
              </h3>
              <div className="row g-2">
                <div className="col-sm-4">
                  <label className="form-label fw-semibold mb-1">
                    Bags Needed (Max {remainingBags}) *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="number"
                    min="1"
                    max={remainingBags}
                    required
                    value={reqForm.bagsNeeded}
                    onChange={(e) => setReqForm({ ...reqForm, bagsNeeded: e.target.value })}
                  />
                </div>
                <div className="col-sm-8">
                  <label className="form-label fw-semibold mb-1">
                    Blood Bank Name &amp; Full Address *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="text"
                    required
                    placeholder="Hospital / Blood Bank name & full address"
                    value={reqForm.bloodBankNameAddress}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, bloodBankNameAddress: e.target.value })
                    }
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label fw-semibold mb-1">
                    Blood Bank Direct Contact *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="tel"
                    required
                    placeholder="042-XXXXXXX or 03XX-XXXXXXX"
                    value={reqForm.bloodBankContact}
                    onChange={(e) => setReqForm({ ...reqForm, bloodBankContact: e.target.value })}
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label fw-semibold mb-1">
                    Patient / Attendant Phone *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="tel"
                    required
                    placeholder="03XX-XXXXXXX"
                    value={reqForm.attendantPhone}
                    onChange={(e) =>
                      setReqForm({ ...reqForm, attendantPhone: formatPhone(e.target.value) })
                    }
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label fw-semibold mb-1">
                    Doctor&apos;s Prescription Slip (.jpg/.png) *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    required={!prescriptionSlip}
                    onChange={(e) => handlePhotoUpload(setPrescriptionSlip, e)}
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label fw-semibold mb-1">
                    Blood Bank Requisition Receipt (.jpg/.png) *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    required={!requisitionReceipt}
                    onChange={(e) => handlePhotoUpload(setRequisitionReceipt, e)}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold mb-1">Urgent Note *</label>
                  <input
                    className="form-control form-control-sm"
                    type="text"
                    required
                    placeholder="e.g. Surgery at 5 PM, Ward 2"
                    value={reqForm.urgentNote}
                    onChange={(e) => setReqForm({ ...reqForm, urgentNote: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id={`stock-confirm-${entry.key}`}
                      required
                      checked={reqForm.stockConfirmed}
                      onChange={(e) =>
                        setReqForm({ ...reqForm, stockConfirmed: e.target.checked })
                      }
                    />
                    <label className="form-check-label" htmlFor={`stock-confirm-${entry.key}`}>
                      Confirmed with Blood Bank that this blood group is available/reservable
                    </label>
                  </div>
                </div>
                <div className="col-12">
                  <button type="submit" className="btn btn-sm btn-danger">
                    Submit Blood Request &amp; Verify Bank
                  </button>
                </div>
              </div>
            </form>
          )}
        </>
      ) : (
        <div className="border rounded p-2 px-3 bg-white">
          <div className="d-flex flex-wrap justify-content-between gap-2 mb-1">
            <strong>Patient / Recipient: {entry.name} ({formatCnic(entry.by)})</strong>
            <span className="badge text-bg-success">✓ Blood Bank Stock Confirmed</span>
          </div>
          <div><strong>Blood Bank / Hospital:</strong> {blood.bloodBankNameAddress}</div>
          <div className="alert alert-info py-2 px-3 my-2 small d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span>
              <strong>📞 Blood Bank Direct Contact Number:</strong>{' '}
              <span className="fs-6 fw-bold text-dark">{blood.bloodBankContact}</span>
            </span>
            <span className="text-secondary">Call Blood Bank first to confirm &amp; reserve bag</span>
          </div>
          <div>
            <strong>Doctor Phone:</strong> {blood.doctorContact || '—'} &bull;{' '}
            <strong>Attendant:</strong> {blood.attendantContact}
          </div>
          {blood.urgencyNote && <div><strong>Urgent Note:</strong> {blood.urgencyNote}</div>}

          <DualDocumentPreview
            prescriptionSlip={blood.prescriptionSlip}
            requisitionReceipt={blood.requisitionReceipt}
          />

          {/* Partial / Full Donor Contributions on this Patient Request */}
          {(entry.bloodContributions || []).length > 0 && (
            <div className="mt-2 d-flex flex-column gap-2">
              {entry.bloodContributions.map((c) => {
                const isDone = c.status === '✅ Donation Completed';
                const isDenied = c.status === 'DENIED_BY_RECIPIENT';
                const isFake = c.status === 'REJECTED_FAKE';
                const isPending =
                  c.status === '⏳ Arranged • Pending' || c.status === 'arranged_pending';

                const alertTone = isDone
                  ? 'alert-success'
                  : isFake
                  ? 'alert-danger'
                  : isDenied
                  ? 'alert-secondary'
                  : 'alert-warning';
                const badgeTone = isDone
                  ? 'text-bg-success'
                  : isFake
                  ? 'text-bg-danger'
                  : isDenied
                  ? 'text-bg-secondary'
                  : 'text-bg-warning';

                return (
                  <div key={c.id} className={`alert py-2 px-3 mb-0 small ${alertTone}`}>
                    <div className="d-flex flex-wrap justify-content-between gap-2">
                      <strong>
                        {c.donorName} &bull; {c.bagsArranged} {c.bagsArranged === 1 ? 'Bag' : 'Bags'} ({c.arrangementMethod})
                      </strong>
                      <span className={`badge ${badgeTone}`}>
                        {isDenied
                          ? 'Denied by Recipient — Bags Released'
                          : isFake
                          ? 'Rejected as Fake — Fraud Strike Logged'
                          : c.status}
                      </span>
                    </div>
                    {c.donorConfirmationMessage && (
                      <div className="mt-1">
                        <strong>Donor Message:</strong> &ldquo;{c.donorConfirmationMessage}&rdquo;
                      </div>
                    )}
                    {isFake && c.fakeReason && (
                      <div className="mt-1 text-danger">
                        <strong>Fraud Report Reason:</strong> {c.fakeReason}
                      </div>
                    )}
                    {c.donorReceipt?.dataUrl && (
                      <div className="mt-2">
                        <div className="fw-semibold mb-1">Donor Blood Bank Receipt:</div>
                        <img
                          src={c.donorReceipt.dataUrl}
                          alt="Donor Blood Bank Receipt"
                          className="img-fluid rounded border"
                          style={{ maxHeight: '130px', objectFit: 'contain' }}
                        />
                      </div>
                    )}
                    {c.issuanceReceipt?.dataUrl && (
                      <div className="mt-2">
                        <div className="fw-semibold mb-1">Final Blood Bank Issuance Receipt:</div>
                        <img
                          src={c.issuanceReceipt.dataUrl}
                          alt="Final Blood Bank Issuance Receipt"
                          className="img-fluid rounded border"
                          style={{ maxHeight: '130px', objectFit: 'contain' }}
                        />
                      </div>
                    )}
                    {c.thankYouNote && (
                      <div className="mt-1"><strong>Recipient Note:</strong> &ldquo;{c.thankYouNote}&rdquo;</div>
                    )}

                    {entry.by === user.cnic && isPending && (
                      <form
                        className="border rounded p-2 mt-2 bg-white text-dark"
                        onSubmit={(e) => handleRecipientConfirmBloodReceived(c.id, e)}
                      >
                        <div className="fw-bold text-success mb-1">
                          Confirm {c.bagsArranged} Bag(s) Received from Blood Bank
                        </div>
                        <input
                          className="form-control form-control-sm mb-2"
                          type="file"
                          accept=".jpg,.jpeg,.png"
                          required={!issuanceReceipts[c.id]}
                          onChange={(e) =>
                            handlePhotoUpload(
                              (parsed) => setIssuanceReceipts((prev) => ({ ...prev, [c.id]: parsed })),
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
                            ✓ Confirm Blood Received
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-warning text-dark"
                            onClick={() => handleDenyContribution(c)}
                          >
                            ✕ Deny / Release Bags
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              setFakeOpenId((prev) => (prev === c.id ? null : c.id))
                            }
                          >
                            ⚠ Reject &amp; Report Fake
                          </button>
                        </div>

                        {fakeOpenId === c.id && (
                          <div className="input-group input-group-sm mt-2">
                            <input
                              className="form-control"
                              type="text"
                              placeholder="Reason (e.g. Random/fake receipt uploaded)..."
                              value={fakeReasons[c.id] || ''}
                              onChange={(e) =>
                                setFakeReasons((prev) => ({ ...prev, [c.id]: e.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="btn btn-danger"
                              onClick={(e) => handleRejectFakeContribution(c, e)}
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

          {/* Legacy single-donor display (when bloodContributions is empty) */}
          {!(entry.bloodContributions?.length > 0) &&
            (entry.status === '⏳ Arranged • Receipt Sent to Patient' ||
              entry.status === '⏳ Arranged • Pending Recipient Confirmation') && (
              <div className="alert alert-warning py-2 px-3 mt-2 mb-0 small">
                <div>
                  <strong>{entry.status}</strong> by {entry.matchedName} via{' '}
                  <strong>{entry.arrangementMethod}</strong> ({new Date(entry.arrangedAt).toLocaleString()}).
                </div>
                {entry.donorConfirmationMessage && (
                  <div className="mt-1">
                    <strong>Donor Message:</strong> &ldquo;{entry.donorConfirmationMessage}&rdquo;
                  </div>
                )}
                {entry.donorReceipt?.dataUrl && (
                  <div className="mt-2">
                    <div className="fw-semibold mb-1">Donor Blood Bank Receipt / Payment Screenshot:</div>
                    <img
                      src={entry.donorReceipt.dataUrl}
                      alt="Donor Blood Bank Receipt"
                      className="img-fluid rounded border"
                      style={{ maxHeight: '150px', objectFit: 'contain' }}
                    />
                  </div>
                )}
              </div>
            )}

          {!(entry.bloodContributions?.length > 0) &&
            (entry.status === '✅ Donation Completed' || entry.status === '✓ Confirmed & Arranged') && (
              <div className="alert alert-success py-2 px-3 mt-2 mb-0 small">
                <div>
                  <strong>{entry.status}</strong> via <strong>{entry.arrangementMethod}</strong>{' '}
                  ({new Date(entry.completedAt || entry.confirmedAt).toLocaleString()})
                </div>
                {entry.thankYouNote && (
                  <div className="mt-1"><strong>Recipient Note:</strong> &ldquo;{entry.thankYouNote}&rdquo;</div>
                )}
                {entry.issuanceReceipt?.dataUrl && (
                  <div className="mt-2">
                    <div className="fw-semibold mb-1">Final Blood Bank Issuance / Delivery Receipt:</div>
                    <img
                      src={entry.issuanceReceipt.dataUrl}
                      alt="Final Blood Bank Issuance Receipt"
                      className="img-fluid rounded border"
                      style={{ maxHeight: '150px', objectFit: 'contain' }}
                    />
                  </div>
                )}
              </div>
            )}

          {entry.status === 'FLAGGED_NGO_REVIEW' && (
            <div className="alert alert-danger py-1 px-2 mt-2 mb-0 small">
              <strong>Flagged for NGO Admin:</strong> {entry.bloodFlag?.reason}
            </div>
          )}

          {canDonorArrangeOpenRequest && isDonorSuspendedOrStruck && (
            <div className="alert alert-danger py-2 px-3 mt-2 mb-0 small">
              <strong>⚠ Account Suspended / Blocked ({latestCurrentUser.fraudStrikes || 0}/3 Fraud Strikes):</strong>{' '}
              You are blocked from arranging or reserving Blood SOS requests until reinstated by an NGO Admin.
            </div>
          )}

          {canDonorArrangeOpenRequest &&
            !isDonorSuspendedOrStruck &&
            renderCompletionControls(
              'direct',
              handleArrangeForPatient,
              handleRejectDirectRequest,
              'Arrange Blood for Patient',
              true
            )}

          {isRecipientPendingFinalConfirm && (
            <form
              className="border rounded p-3 mt-2 bg-light"
              onSubmit={(e) => handleRecipientConfirmBloodReceived('legacy', e)}
            >
              <h3 className="h6 fw-bold text-success mb-2">
                Confirm Blood Received from Blood Bank
              </h3>
              <div className="mb-2">
                <label className="form-label fw-semibold mb-1">
                  Blood Bank Issuance / Delivery Receipt (.jpg/.png) *
                </label>
                <input
                  className="form-control form-control-sm"
                  type="file"
                  accept=".jpg,.jpeg,.png"
                  required={!issuanceReceipts.legacy}
                  onChange={(e) =>
                    handlePhotoUpload(
                      (parsed) => setIssuanceReceipts((prev) => ({ ...prev, legacy: parsed })),
                      e
                    )
                  }
                />
                {issuanceReceipts.legacy && (
                  <span className="badge text-bg-success mt-1">{issuanceReceipts.legacy.fileName}</span>
                )}
              </div>
              <div className="mb-2">
                <label className="form-label fw-semibold mb-1">
                  Thank-You / Confirmation Note to Donor (Optional)
                </label>
                <input
                  className="form-control form-control-sm"
                  type="text"
                  placeholder="e.g. Received 2 bags from Jinnah Blood Bank. JazakAllah!"
                  value={thankYouNotes.legacy || ''}
                  onChange={(e) =>
                    setThankYouNotes((prev) => ({ ...prev, legacy: e.target.value }))
                  }
                />
              </div>
              <button type="submit" className="btn btn-sm btn-success">
                ✓ Confirm Blood Received
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
