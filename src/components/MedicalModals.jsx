import { useState } from 'react';
import {
  formatPhone,
  getFundingStats,
  isDuplicateTid,
  MEDICAL_CARE_TYPES,
  PAYMENT_METHOD_LABELS,
  readProofFile,
} from '../utils/storage.js';

/**
 * Tab 1 Patient Case Sponsorship Modal (SponsorMedicalModal):
 * Supports 'financial' (PKR via duplicate-blocked TID + receipt screenshot),
 * 'physical' (Volunteer delivery with linkedOfferKey auto-deduction), or 'both'.
 */
export function SponsorMedicalModal({
  entry,
  user,
  activeOffers = [],
  onClose,
  onSubmitFinancial,
  onSubmitPhysical,
}) {
  const med = entry.medicalAid || {};
  const modeAllowed = med.fulfillmentMode || 'financial';
  const [selectedOption, setSelectedOption] = useState(
    modeAllowed === 'physical' ? 'physical' : 'financial'
  );

  // Financial (Option A) state
  const { availableRemaining } = getFundingStats(entry);
  const [amountPkr, setAmountPkr] = useState(String(availableRemaining || ''));
  const [tid, setTid] = useState('');
  const [screenshot, setScreenshot] = useState(null);
  const [showProof, setShowProof] = useState(false);

  // Physical (Option B) state
  const requestKitsRemaining = Number(
    med.remainingPacks ?? med.packsCount ?? entry.remainingPacks ?? entry.quantity ?? 1
  );
  const defaultOffer =
    activeOffers.find(
      (o) =>
        o.medicalAid?.careTypeId === med.careTypeId &&
        (o.medicalAid?.cityArea || o.city || '').toLowerCase() ===
          (med.cityArea || entry.city || '').toLowerCase()
    ) ||
    activeOffers.find((o) => o.medicalAid?.careTypeId === med.careTypeId) ||
    activeOffers[0] ||
    null;

  const [selectedOfferKey, setSelectedOfferKey] = useState(() =>
    defaultOffer ? String(defaultOffer.key) : ''
  );
  const selectedOffer =
    activeOffers.find((o) => String(o.key) === String(selectedOfferKey)) || null;
  const maxKits = selectedOffer
    ? Math.min(
        requestKitsRemaining,
        Number(
          selectedOffer.medicalAid?.remainingPacks ??
            selectedOffer.remainingPacks ??
            selectedOffer.medicalAid?.packsCount ??
            1
        )
      )
    : requestKitsRemaining;

  const [kitsSponsored, setKitsSponsored] = useState('1');
  const [pickupAddress, setPickupAddress] = useState(
    () => selectedOffer?.medicalAid?.privateAddress || ''
  );
  const [pickupPhone, setPickupPhone] = useState(
    () => selectedOffer?.medicalAid?.privatePhone || user.phone || ''
  );
  const [boxPhoto, setBoxPhoto] = useState(() => selectedOffer?.medicalAid?.itemPreview || null);
  const [error, setError] = useState('');

  const careDef =
    MEDICAL_CARE_TYPES.find((c) => c.id === med.careTypeId) || MEDICAL_CARE_TYPES[0];
  const unitWeight = Number(med.estimatedWeightKg || careDef.defaultWeightKg || 1.5);
  const estWeightKg = Number((Number(kitsSponsored || 1) * unitWeight).toFixed(1));

  const proofUrl = med.prescriptionProof?.dataUrl || entry.medicalProof?.dataUrl;
  const payLabel = entry.paymentDetails?.paymentMethod
    ? PAYMENT_METHOD_LABELS[entry.paymentDetails.paymentMethod] ||
      entry.paymentDetails.paymentMethod
    : null;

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

  const handleFinancialSubmit = (e) => {
    e.preventDefault();
    setError('');
    const numericAmount = Number(amountPkr);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Amount Sent (PKR) must be greater than 0.');
      return;
    }
    if (numericAmount > availableRemaining) {
      setError(
        `Amount (PKR ${numericAmount.toLocaleString()}) cannot exceed Remaining Needed (PKR ${availableRemaining.toLocaleString()}).`
      );
      return;
    }
    const cleanTid = tid.trim();
    if (cleanTid.length < 4) {
      setError('Please enter a valid Transaction ID (TID).');
      return;
    }
    if (isDuplicateTid(cleanTid)) {
      setError(
        `Duplicate Transaction ID "${cleanTid}" detected. This TID was already used on another donation.`
      );
      return;
    }
    if (!screenshot?.dataUrl) {
      setError('Payment Receipt Screenshot (.jpg/.png) is mandatory.');
      return;
    }
    onSubmitFinancial({
      amountPkr: numericAmount,
      tid: cleanTid,
      screenshot,
    });
  };

  const handlePhysicalSubmit = (e) => {
    e.preventDefault();
    setError('');
    const count = Number(kitsSponsored);
    if (!count || count < 1 || count > maxKits) {
      setError(`Please enter between 1 and ${maxKits} kit(s).`);
      return;
    }
    if (!pickupAddress.trim() || !pickupPhone.trim()) {
      setError('Private Pickup Street Address and Phone are required for the Volunteer.');
      return;
    }
    if (!boxPhoto?.dataUrl) {
      setError('Unopened Medicine Box / Expiry Label Photo (.jpg/.png) is mandatory.');
      return;
    }
    onSubmitPhysical({
      kitsSponsored: count,
      estimatedWeightKg: estWeightKg,
      pickupAddress: pickupAddress.trim(),
      pickupPhone: pickupPhone.trim(),
      boxPhoto,
      linkedOfferKey: selectedOffer ? selectedOffer.key : null,
    });
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      role="dialog"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
      onClick={onClose}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header" style={{ background: '#0F5132', color: '#fff' }}>
            <h3 className="modal-title h6 mb-0">
              Sponsor / Fulfill Medical Aid &bull; {entry.name}
            </h3>
            <button
              type="button"
              className="btn-close btn-close-white"
              aria-label="Close"
              onClick={onClose}
            />
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger small">{error}</div>}

            <div className="border rounded p-3 bg-light small mb-3">
              <div className="d-flex flex-wrap justify-content-between gap-2">
                <span>
                  <strong>Case:</strong> {med.careTypeLabel} &bull; <strong>Hospital:</strong>{' '}
                  {med.hospitalName}
                </span>
                <span className={`badge ${entry.zakatEligible ? 'text-bg-success' : 'text-bg-secondary'}`}>
                  {entry.zakatEligible ? 'Zakat Eligible' : 'General Medical Aid'}
                </span>
              </div>
              <div className="text-secondary mt-1">
                <strong>City / Sector:</strong> {med.cityArea || entry.city} &bull;{' '}
                <strong>Remaining Needed:</strong> PKR {availableRemaining.toLocaleString()}
              </div>
              {proofUrl && (
                <div className="mt-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => setShowProof((v) => !v)}
                  >
                    {showProof ? 'Hide Prescription / Bill' : '📄 View Prescription / Bill'}
                  </button>
                  {showProof && (
                    <div className="mt-2">
                      <img
                        src={proofUrl}
                        alt="Patient Prescription or Bill"
                        className="img-fluid rounded border"
                        style={{ maxHeight: '220px' }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {modeAllowed === 'both' && (
              <div className="btn-group w-100 mb-3" role="group">
                <button
                  type="button"
                  className={`btn btn-sm ${
                    selectedOption === 'financial' ? 'btn-success' : 'btn-outline-success'
                  }`}
                  onClick={() => {
                    setError('');
                    setSelectedOption('financial');
                  }}
                >
                  Option A: Financial Sponsorship (PKR)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    selectedOption === 'physical' ? 'btn-success' : 'btn-outline-success'
                  }`}
                  onClick={() => {
                    setError('');
                    setSelectedOption('physical');
                  }}
                >
                  Option B: Physical Medicine / Device Delivery (Volunteer)
                </button>
              </div>
            )}

            {selectedOption === 'financial' ? (
              <form onSubmit={handleFinancialSubmit}>
                <div className="alert alert-light border small mb-3">
                  <strong>Verified Payout Account:</strong>{' '}
                  {payLabel && entry.paymentDetails?.accountNumber ? (
                    <>
                      {payLabel} &mdash; <code>{entry.paymentDetails.accountNumber}</code>
                    </>
                  ) : (
                    'Not configured'
                  )}
                </div>

                <div className="row g-3">
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">
                      Amount Sent (PKR, max {availableRemaining.toLocaleString()}) *
                    </label>
                    <input
                      className="form-control"
                      type="number"
                      min="1"
                      max={availableRemaining}
                      required
                      value={amountPkr}
                      onChange={(e) => setAmountPkr(e.target.value)}
                    />
                  </div>

                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">
                      Unique Transaction ID (TID) *
                    </label>
                    <input
                      className="form-control"
                      type="text"
                      required
                      placeholder="e.g. JC-99887766"
                      value={tid}
                      onChange={(e) => setTid(e.target.value)}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label small fw-semibold">
                      Payment Receipt Screenshot (.jpg/.png) *
                    </label>
                    <input
                      className="form-control form-control-sm"
                      type="file"
                      accept=".jpg,.jpeg,.png"
                      required={!screenshot}
                      onChange={(e) => handlePhotoUpload(setScreenshot, e)}
                    />
                    {screenshot?.dataUrl && (
                      <div className="mt-2">
                        <img
                          src={screenshot.dataUrl}
                          alt="Payment Screenshot Preview"
                          className="img-thumbnail"
                          style={{ maxHeight: '120px' }}
                        />
                        <div className="small text-success mt-1">✓ {screenshot.fileName}</div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="d-flex justify-content-end gap-2 mt-3 pt-2 border-top">
                  <button type="button" className="btn btn-light" onClick={onClose}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-brand">
                    Submit Financial Proof ({user.name})
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handlePhysicalSubmit}>
                <div className="row g-3">
                  {activeOffers.length > 0 && (
                    <div className="col-12">
                      <label className="form-label small fw-semibold">
                        Deduct from My Active Medicine Drive
                      </label>
                      <select
                        className="form-select form-select-sm"
                        value={selectedOfferKey}
                        onChange={(e) => {
                          const nextKey = e.target.value;
                          setSelectedOfferKey(nextKey);
                          setKitsSponsored('1');
                          const nextOffer = activeOffers.find(
                            (o) => String(o.key) === String(nextKey)
                          );
                          if (nextOffer?.medicalAid?.privateAddress) {
                            setPickupAddress(nextOffer.medicalAid.privateAddress);
                          }
                          if (nextOffer?.medicalAid?.itemPreview) {
                            setBoxPhoto(nextOffer.medicalAid.itemPreview);
                          }
                        }}
                      >
                        {activeOffers.map((offer) => (
                          <option key={offer.key} value={String(offer.key)}>
                            {offer.title || offer.medicalAid?.careTypeLabel} &bull;{' '}
                            {offer.medicalAid?.cityArea || offer.city} (
                            {offer.medicalAid?.remainingPacks ?? offer.remainingPacks ?? 0} /{' '}
                            {offer.medicalAid?.packsCount ?? offer.quantity} Kits Left)
                          </option>
                        ))}
                        <option value="">
                          Separate Physical Fulfillment (Do not deduct from existing offer)
                        </option>
                      </select>
                    </div>
                  )}

                  <div className="col-sm-4">
                    <label className="form-label small fw-semibold">
                      Kits / Units (1–{maxKits}) *
                    </label>
                    <input
                      className="form-control"
                      type="number"
                      min="1"
                      max={maxKits}
                      required
                      value={kitsSponsored}
                      onChange={(e) => setKitsSponsored(e.target.value)}
                    />
                    <small className="text-muted">Est. Weight: ~{estWeightKg} kg</small>
                  </div>

                  <div className="col-sm-8">
                    <label className="form-label small fw-semibold">
                      Private Pickup Contact Phone (Volunteer-Only) *
                    </label>
                    <input
                      className="form-control"
                      type="tel"
                      required
                      placeholder="03XX-XXXXXXX"
                      value={pickupPhone}
                      onChange={(e) => setPickupPhone(formatPhone(e.target.value))}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label small fw-semibold">
                      Private Pickup Street Address (Unlocked ONLY for assigned Volunteer) *
                    </label>
                    <input
                      className="form-control"
                      type="text"
                      required
                      placeholder="House #, Street #, Block / Sector"
                      value={pickupAddress}
                      onChange={(e) => setPickupAddress(e.target.value)}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label small fw-semibold">
                      Unopened Medicine Box / Expiry Label Photo (.jpg/.png) *
                    </label>
                    <input
                      className="form-control form-control-sm"
                      type="file"
                      accept=".jpg,.jpeg,.png"
                      required={!boxPhoto}
                      onChange={(e) => handlePhotoUpload(setBoxPhoto, e)}
                    />
                    {boxPhoto?.dataUrl && (
                      <div className="mt-2">
                        <img
                          src={boxPhoto.dataUrl}
                          alt="Medicine Box Preview"
                          className="img-thumbnail"
                          style={{ maxHeight: '120px' }}
                        />
                        <div className="small text-success mt-1">✓ {boxPhoto.fileName}</div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="d-flex justify-content-end gap-2 mt-3 pt-2 border-top">
                  <button type="button" className="btn btn-light" onClick={onClose}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-brand">
                    Dispatch Physical Medicine via Volunteer
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Tab 2 Prescription-Gated Claim Modal (ClaimMedicalDriveModal):
 * Requires Units Needed (1..remaining), Hospital / Doctor Name, Mandatory Doctor's Prescription Upload,
 * and Private Drop-off Street Address & Phone (unlocked ONLY for assigned Volunteer).
 */
export function ClaimMedicalDriveModal({ offer, user, onClose, onSubmit }) {
  const med = offer.medicalAid || {};
  const maxUnits = Number(
    med.remainingPacks ?? offer.remainingPacks ?? med.packsCount ?? offer.quantity ?? 1
  );
  const [form, setForm] = useState({
    unitsNeeded: '1',
    hospitalName: '',
    cityArea: user.city || '',
    dropoffAddress: '',
    dropoffPhone: user.phone || '',
  });
  const [prescriptionProof, setPrescriptionProof] = useState(null);
  const [error, setError] = useState('');

  const careDef =
    MEDICAL_CARE_TYPES.find((c) => c.id === med.careTypeId) || MEDICAL_CARE_TYPES[0];
  const unitWeight = Number(med.estimatedWeightKg || careDef.defaultWeightKg || 1.5);
  const estWeightKg = Number((Number(form.unitsNeeded || 1) * unitWeight).toFixed(1));

  const handlePrescriptionUpload = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setPrescriptionProof(parsed);
    } catch (err) {
      setError(err.message);
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const count = Number(form.unitsNeeded);
    if (!count || count < 1 || count > maxUnits) {
      setError(`Please enter between 1 and ${maxUnits} unit(s).`);
      return;
    }
    if (
      !form.hospitalName.trim() ||
      !form.cityArea.trim() ||
      !form.dropoffAddress.trim() ||
      !form.dropoffPhone.trim()
    ) {
      setError('Hospital/Doctor Name, City/Sector, Private Drop-off Address, and Phone are required.');
      return;
    }
    if (!prescriptionProof?.dataUrl) {
      setError("Doctor's Prescription Upload (.jpg/.png) is mandatory to claim prescription medicines.");
      return;
    }
    onSubmit({
      unitsNeeded: count,
      estimatedWeightKg: estWeightKg,
      hospitalName: form.hospitalName.trim(),
      cityArea: form.cityArea.trim(),
      dropoffAddress: form.dropoffAddress.trim(),
      dropoffPhone: form.dropoffPhone.trim(),
      prescriptionProof,
    });
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      role="dialog"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
      onClick={onClose}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header" style={{ background: '#0F5132', color: '#fff' }}>
            <h3 className="modal-title h6 mb-0">
              Request Medicine / Supply from {offer.name}
            </h3>
            <button
              type="button"
              className="btn-close btn-close-white"
              aria-label="Close"
              onClick={onClose}
            />
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {error && <div className="alert alert-danger small">{error}</div>}

              <div className="alert alert-light border small mb-3">
                <strong>Donor Drive:</strong> {offer.title || med.careTypeLabel} &bull;{' '}
                <strong>Available:</strong> {maxUnits} Kit(s) in {med.cityArea || offer.city}
                {med.expiryDate && (
                  <>
                    {' '}
                    &bull; <strong>Expiry:</strong> {med.expiryDate}
                  </>
                )}
              </div>

              <div className="row g-3">
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">
                    Units Needed (1–{maxUnits}) *
                  </label>
                  <input
                    className="form-control"
                    type="number"
                    min="1"
                    max={maxUnits}
                    required
                    value={form.unitsNeeded}
                    onChange={(e) => setForm({ ...form, unitsNeeded: e.target.value })}
                  />
                  <small className="text-muted">Est. Weight: ~{estWeightKg} kg</small>
                </div>

                <div className="col-sm-8">
                  <label className="form-label small fw-semibold">
                    Hospital / Doctor Name *
                  </label>
                  <input
                    className="form-control"
                    type="text"
                    required
                    placeholder="e.g. Services Hospital / Dr. Tariq"
                    value={form.hospitalName}
                    onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                  />
                </div>

                <div className="col-12">
                  <label className="form-label small fw-semibold">
                    Mandatory Doctor&apos;s Prescription Upload (.jpg/.png) *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    required={!prescriptionProof}
                    onChange={handlePrescriptionUpload}
                  />
                  {prescriptionProof?.dataUrl && (
                    <div className="mt-2">
                      <img
                        src={prescriptionProof.dataUrl}
                        alt="Prescription Preview"
                        className="img-thumbnail"
                        style={{ maxHeight: '120px' }}
                      />
                      <div className="small text-success mt-1">✓ {prescriptionProof.fileName}</div>
                    </div>
                  )}
                </div>

                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">City / Sector Only *</label>
                  <input
                    className="form-control"
                    type="text"
                    required
                    placeholder="e.g. Johar Town, Lahore"
                    value={form.cityArea}
                    onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
                  />
                </div>

                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">
                    Private Contact Phone *
                  </label>
                  <input
                    className="form-control"
                    type="tel"
                    required
                    placeholder="03XX-XXXXXXX"
                    value={form.dropoffPhone}
                    onChange={(e) =>
                      setForm({ ...form, dropoffPhone: formatPhone(e.target.value) })
                    }
                  />
                </div>

                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">
                    Private Drop-off Street Address *
                  </label>
                  <input
                    className="form-control"
                    type="text"
                    required
                    placeholder="House #, Street #, Block"
                    value={form.dropoffAddress}
                    onChange={(e) => setForm({ ...form, dropoffAddress: e.target.value })}
                  />
                  <small className="text-muted">
                    Hidden from public feed &mdash; unlocked ONLY for your assigned Verified Volunteer.
                  </small>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-light" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-brand">
                Claim Medicine &amp; Generate Delivery OTP
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
