import { useState } from 'react';
import { CLOTHES_KITS, formatPhone, readProofFile } from '../utils/storage.js';

/**
 * Reusable Donor Wardrobe & Essentials Offer form shared by
 * ClothesEssentialsPortal (Tab 3) and DonationModal.
 */
export default function ClothesDonorForm({
  user,
  onSaveEntry,
  submitLabel = 'Publish Wardrobe Offer',
}) {
  const defaultKit = CLOTHES_KITS[0];
  const [form, setForm] = useState({
    kitId: defaultKit.id,
    condition: 'Brand New',
    quantity: '2',
    season: 'Winter',
    sizeRange: 'M–L / Ages 5–12',
    estimatedWeightKg: String(defaultKit.defaultWeightKg * 2),
    weightEdited: false,
    cityArea: user.city || '',
    privateAddress: '',
    privatePhone: user.phone || '',
  });
  const [itemPhoto, setItemPhoto] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const selectedKit = CLOTHES_KITS.find((k) => k.id === form.kitId) || defaultKit;

  const handleKitOrQtyChange = (nextKitId, nextQtyStr) => {
    const kit = CLOTHES_KITS.find((k) => k.id === nextKitId) || defaultKit;
    const qtyNum = Math.max(1, Number(nextQtyStr) || 1);
    setForm((prev) => ({
      ...prev,
      kitId: nextKitId,
      quantity: nextQtyStr,
      estimatedWeightKg: prev.weightEdited
        ? prev.estimatedWeightKg
        : String(Number((qtyNum * kit.defaultWeightKg).toFixed(1))),
    }));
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

    const qty = Number(form.quantity);
    const weight = Number(form.estimatedWeightKg);
    if (!qty || qty < 1 || qty > 20) {
      setFeedback({ type: 'danger', text: 'Quantity must be between 1 and 20.' });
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
      setFeedback({ type: 'danger', text: 'Item Photo Upload (.jpg/.png) is mandatory.' });
      return;
    }

    const title = `${qty}x ${selectedKit.label} (${form.condition})`;
    const details = `${qty} ${selectedKit.label} • ${form.condition} • ~${weight} kg • ${form.cityArea.trim()}`;

    onSaveEntry({
      category: 'clothes',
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
      clothesKit: {
        kitId: selectedKit.id,
        kitLabel: selectedKit.label,
        contents: selectedKit.contents,
        packsCount: qty,
        remainingKits: qty,
        remainingPacks: qty,
        condition: form.condition,
        season: form.season,
        sizeRange: form.sizeRange.trim(),
        estimatedWeightKg: weight,
        cityArea: form.cityArea.trim(),
        privateAddress: form.privateAddress.trim(),
        privatePhone: form.privatePhone.trim(),
        itemPreview: itemPhoto,
      },
      status: 'open',
    });

    setForm({
      kitId: defaultKit.id,
      condition: 'Brand New',
      quantity: '2',
      season: 'Winter',
      sizeRange: 'M–L / Ages 5–12',
      estimatedWeightKg: String(defaultKit.defaultWeightKg * 2),
      weightEdited: false,
      cityArea: user.city || '',
      privateAddress: '',
      privatePhone: user.phone || '',
    });
    setItemPhoto(null);
    setFeedback({ type: 'success', text: 'Wardrobe & Essentials Offer published!' });
  };

  return (
    <form onSubmit={handleSubmit}>
      {feedback && <div className={`alert alert-${feedback.type} small`}>{feedback.text}</div>}

      <div className="row g-3">
        <div className="col-md-6">
          <label className="form-label small fw-semibold">Kit Type *</label>
          <select
            className="form-select"
            value={form.kitId}
            onChange={(e) => handleKitOrQtyChange(e.target.value, form.quantity)}
          >
            {CLOTHES_KITS.map((kit) => (
              <option key={kit.id} value={kit.id}>
                {kit.label} ({kit.defaultWeightKg} kg/kit)
              </option>
            ))}
          </select>
          <small className="text-secondary d-block mt-1">{selectedKit.contents}</small>
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Condition *</label>
          <select
            className="form-select"
            value={form.condition}
            onChange={(e) => setForm({ ...form, condition: e.target.value })}
          >
            <option value="Brand New">Brand New</option>
            <option value="Gently Used, Washed & Ironed">Gently Used, Washed &amp; Ironed</option>
          </select>
        </div>

        <div className="col-sm-4 col-md-3">
          <label className="form-label small fw-semibold">Quantity (1–20) *</label>
          <input
            className="form-control"
            type="number"
            min="1"
            max="20"
            required
            value={form.quantity}
            onChange={(e) => handleKitOrQtyChange(form.kitId, e.target.value)}
          />
        </div>

        <div className="col-sm-4 col-md-3">
          <label className="form-label small fw-semibold">Season *</label>
          <select
            className="form-select"
            value={form.season}
            onChange={(e) => setForm({ ...form, season: e.target.value })}
          >
            <option value="Winter">Winter</option>
            <option value="Summer">Summer</option>
            <option value="All-Season">All-Season</option>
          </select>
        </div>

        <div className="col-sm-4 col-md-3">
          <label className="form-label small fw-semibold">Est. Weight (kg) *</label>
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

        <div className="col-md-3">
          <label className="form-label small fw-semibold">Size / Age Group *</label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="e.g. M–L"
            value={form.sizeRange}
            onChange={(e) => setForm({ ...form, sizeRange: e.target.value })}
          />
        </div>

        <div className="col-12">
          <label className="form-label small fw-semibold">Public City / Sector *</label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="e.g. Model Town, Lahore"
            value={form.cityArea}
            onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
          />
        </div>

        <div className="col-12">
          <div className="border rounded p-3 bg-light">
            <strong className="small d-block text-success-emphasis mb-1">
              🔒 Private Pickup Contact (Volunteer-Only)
            </strong>
            <p className="text-muted small mb-2">
              Unlocked ONLY for assigned Volunteer.
            </p>
            <div className="row g-2">
              <div className="col-md-8">
                <label className="form-label small fw-semibold mb-1">
                  Private Pickup Street Address *
                </label>
                <input
                  className="form-control form-control-sm"
                  type="text"
                  required
                  placeholder="House #, Street #, Block"
                  value={form.privateAddress}
                  onChange={(e) => setForm({ ...form, privateAddress: e.target.value })}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold mb-1">
                  Private Contact Phone *
                </label>
                <input
                  className="form-control form-control-sm"
                  type="tel"
                  required
                  placeholder="03XX-XXXXXXX"
                  value={form.privatePhone}
                  onChange={(e) => setForm({ ...form, privatePhone: formatPhone(e.target.value) })}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="col-12">
          <label className="form-label small fw-semibold">
            Item Photo Upload (.jpg/.png) *
          </label>
          <input
            className="form-control form-control-sm"
            type="file"
            accept=".jpg,.jpeg,.png"
            required={!itemPhoto}
            onChange={handlePhotoUpload}
          />
          {itemPhoto?.dataUrl && (
            <div className="mt-2">
              <img
                src={itemPhoto.dataUrl}
                alt="Clothes Item Preview"
                className="img-thumbnail"
                style={{ maxHeight: '140px' }}
              />
              <div className="small text-success mt-1">✓ {itemPhoto.fileName}</div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 d-flex justify-content-end">
        <button type="submit" className="btn btn-brand">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
