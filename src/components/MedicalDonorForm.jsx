import { useState } from 'react';
import { formatPhone, MEDICAL_CARE_TYPES, readProofFile } from '../utils/storage.js';

const PHYSICAL_MEDICAL_TYPES = MEDICAL_CARE_TYPES.filter((m) => m.defaultWeightKg > 0);

/**
 * Reusable Donor Medicine & Medical Equipment Drive form shared by
 * MedicalAidPortal (Tab 3) and DonationModal.
 */
export default function MedicalDonorForm({
  user,
  onSaveEntry,
  submitLabel = 'Publish Medicine / Equipment Drive',
}) {
  const defaultCare = PHYSICAL_MEDICAL_TYPES[0];
  const [form, setForm] = useState({
    careTypeId: defaultCare.id,
    itemName: '',
    expiryDate: '',
    safetyConfirmed: false,
    kitsCount: '2',
    estimatedWeightKg: String(Number((defaultCare.defaultWeightKg * 2).toFixed(1))),
    weightEdited: false,
    cityArea: user.city || '',
    privateAddress: '',
    privatePhone: user.phone || '',
  });
  const [itemPhoto, setItemPhoto] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const selectedCare =
    PHYSICAL_MEDICAL_TYPES.find((c) => c.id === form.careTypeId) || defaultCare;

  const handleCareOrQtyChange = (nextCareId, nextQtyStr) => {
    const care = PHYSICAL_MEDICAL_TYPES.find((c) => c.id === nextCareId) || defaultCare;
    const qtyNum = Math.max(1, Number(nextQtyStr) || 1);
    setForm((prev) => ({
      ...prev,
      careTypeId: nextCareId,
      kitsCount: nextQtyStr,
      estimatedWeightKg: prev.weightEdited
        ? prev.estimatedWeightKg
        : String(Number((qtyNum * care.defaultWeightKg).toFixed(1))),
    }));
  };

  const isExpiryStrictlyFuture = (dateStr) => {
    if (!dateStr) return false;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    return dateStr > todayStr;
  };

  const handlePhotoUpload = async (e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setItemPhoto(parsed);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!form.itemName.trim()) {
      setFeedback({
        type: 'danger',
        text: 'Medicine / Device Name & Dosage/Specs is required.',
      });
      return;
    }

    if (!isExpiryStrictlyFuture(form.expiryDate)) {
      setFeedback({
        type: 'danger',
        text: 'Medical Safety Block: Expiry Date must be strictly in the future. Expired or expiring-today medicines/devices cannot be donated.',
      });
      return;
    }

    if (!form.safetyConfirmed) {
      setFeedback({
        type: 'danger',
        text: 'Please confirm that the medicine/device is factory-sealed, unopened, and stored safely.',
      });
      return;
    }

    const qty = Number(form.kitsCount);
    const weight = Number(form.estimatedWeightKg);
    if (!qty || qty < 1 || qty > 20) {
      setFeedback({ type: 'danger', text: 'Available Kits / Units must be between 1 and 20.' });
      return;
    }
    if (!weight || weight <= 0) {
      setFeedback({ type: 'danger', text: 'Please enter a valid Estimated Weight (kg).' });
      return;
    }

    if (!form.cityArea.trim() || !form.privateAddress.trim() || !form.privatePhone.trim()) {
      setFeedback({
        type: 'danger',
        text: 'Public City/Sector, Private Pickup Street Address, and Phone are required.',
      });
      return;
    }

    if (!itemPhoto?.dataUrl) {
      setFeedback({
        type: 'danger',
        text: 'Medicine Box / Expiry Label Photo (.jpg or .png) is mandatory.',
      });
      return;
    }

    const title = `${qty}x ${form.itemName.trim()}`;
    const details = `${qty}x ${form.itemName.trim()} (${selectedCare.label}) • Expiry: ${form.expiryDate} • ~${weight} kg • ${form.cityArea.trim()}`;

    onSaveEntry({
      category: 'medical',
      type: 'donor',
      by: user.cnic,
      name: user.name,
      city: form.cityArea.trim(),
      title,
      quantity: qty,
      remainingKits: qty,
      remainingPacks: qty,
      details,
      claims: [],
      medicalAid: {
        careTypeId: selectedCare.id,
        careTypeLabel: selectedCare.label,
        contents: form.itemName.trim(),
        packsCount: qty,
        remainingKits: qty,
        remainingPacks: qty,
        expiryDate: form.expiryDate,
        estimatedWeightKg: weight,
        cityArea: form.cityArea.trim(),
        privateAddress: form.privateAddress.trim(),
        privatePhone: form.privatePhone.trim(),
        condition: 'Unopened & Sealed',
        safetyConfirmed: true,
        itemPreview: itemPhoto,
      },
      status: 'open',
    });

    setForm({
      careTypeId: defaultCare.id,
      itemName: '',
      expiryDate: '',
      safetyConfirmed: false,
      kitsCount: '2',
      estimatedWeightKg: String(Number((defaultCare.defaultWeightKg * 2).toFixed(1))),
      weightEdited: false,
      cityArea: user.city || '',
      privateAddress: '',
      privatePhone: user.phone || '',
    });
    setItemPhoto(null);
    setFeedback({ type: 'success', text: 'Medicine & Equipment Drive published!' });
  };

  return (
    <form onSubmit={handleSubmit}>
      {feedback && <div className={`alert alert-${feedback.type} small`}>{feedback.text}</div>}

      <div className="row g-3">
        <div className="col-md-6">
          <label className="form-label small fw-semibold">Item Category *</label>
          <select
            className="form-select"
            value={form.careTypeId}
            onChange={(e) => handleCareOrQtyChange(e.target.value, form.kitsCount)}
          >
            {PHYSICAL_MEDICAL_TYPES.map((care) => (
              <option key={care.id} value={care.id}>
                {care.label} ({care.defaultWeightKg} kg/unit)
              </option>
            ))}
          </select>
          <small className="text-secondary d-block mt-1">{selectedCare.contents}</small>
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">
            Medicine / Device Name &amp; Dosage/Specs *
          </label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="e.g. Insulin Pens / Digital Glucometer"
            value={form.itemName}
            onChange={(e) => setForm({ ...form, itemName: e.target.value })}
          />
        </div>

        <div className="col-sm-4 col-md-4">
          <label className="form-label small fw-semibold">Expiry Date (Must Be Future) *</label>
          <input
            className="form-control"
            type="date"
            required
            value={form.expiryDate}
            onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
          />
        </div>

        <div className="col-sm-4 col-md-4">
          <label className="form-label small fw-semibold">Available Kits / Units (1–20) *</label>
          <input
            className="form-control"
            type="number"
            min="1"
            max="20"
            required
            value={form.kitsCount}
            onChange={(e) => handleCareOrQtyChange(form.careTypeId, e.target.value)}
          />
        </div>

        <div className="col-sm-4 col-md-4">
          <label className="form-label small fw-semibold">Estimated Weight (kg) *</label>
          <input
            className="form-control"
            type="number"
            step="0.5"
            min="0.5"
            required
            value={form.estimatedWeightKg}
            onChange={(e) =>
              setForm({ ...form, estimatedWeightKg: e.target.value, weightEdited: true })
            }
          />
        </div>

        <div className="col-12">
          <div className="form-check border rounded p-2 px-3 bg-light">
            <input
              className="form-check-input ms-0 me-2"
              type="checkbox"
              id="med-safety-confirm"
              checked={form.safetyConfirmed}
              onChange={(e) => setForm({ ...form, safetyConfirmed: e.target.checked })}
            />
            <label className="form-check-label small fw-semibold" htmlFor="med-safety-confirm">
              ✓ I confirm this medicine/device is factory-sealed, unopened, and stored safely.
            </label>
          </div>
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Public City / Sector *</label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="e.g. Gulberg, Lahore"
            value={form.cityArea}
            onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
          />
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">
            Medicine Box / Expiry Label Photo (.jpg / .png) *
          </label>
          <input
            className="form-control"
            type="file"
            accept=".jpg,.jpeg,.png"
            required={!itemPhoto}
            onChange={handlePhotoUpload}
          />
          {itemPhoto && (
            <span className="badge text-bg-success mt-1">{itemPhoto.fileName}</span>
          )}
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">
            Private Pickup Street Address *
          </label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="House #, Street #, Block (kept private)"
            value={form.privateAddress}
            onChange={(e) => setForm({ ...form, privateAddress: e.target.value })}
          />
          <small className="text-success-emphasis">
            Hidden from public feed — unlocked ONLY for your assigned Verified Volunteer
          </small>
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Private Pickup Phone *</label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="03XX-XXXXXXX"
            value={form.privatePhone}
            onChange={(e) => setForm({ ...form, privatePhone: formatPhone(e.target.value) })}
          />
          <small className="text-success-emphasis">
            Hidden from public feed — unlocked ONLY for your assigned Verified Volunteer
          </small>
        </div>
      </div>

      <button type="submit" className="btn btn-brand w-100 mt-3">
        {submitLabel}
      </button>
    </form>
  );
}
