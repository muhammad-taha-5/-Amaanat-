import { useState } from 'react';
import { CLOTHES_KITS, formatPhone } from '../utils/storage.js';

/**
 * Reusable Recipient Clothes & Essentials Request form shared by
 * ClothesEssentialsPortal (Tab 3) and DonationModal.
 */
export default function ClothesRequestForm({
  user,
  onSaveEntry,
  submitLabel = 'Post Verified Clothes Request',
}) {
  const defaultKit = CLOTHES_KITS[0];
  const [form, setForm] = useState({
    kitId: defaultKit.id,
    quantity: '1',
    season: 'Winter',
    sizeRange: 'M–L / Ages 5–12',
    estimatedWeightKg: String(defaultKit.defaultWeightKg),
    weightEdited: false,
    cityArea: user.city || '',
    privateAddress: '',
    privatePhone: user.phone || '',
    urgencyNote: '',
  });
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

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback(null);

    const qty = Number(form.quantity);
    const weight = Number(form.estimatedWeightKg);
    if (!qty || qty < 1 || qty > 10) {
      setFeedback({ type: 'danger', text: 'Quantity must be between 1 and 10.' });
      return;
    }
    if (!weight || weight <= 0) {
      setFeedback({ type: 'danger', text: 'Please enter a valid Estimated Weight (kg).' });
      return;
    }
    if (!form.cityArea.trim() || !form.privateAddress.trim() || !form.privatePhone.trim()) {
      setFeedback({
        type: 'danger',
        text: 'Public City/Sector, Private Drop-off Street Address, and Phone are required.',
      });
      return;
    }

    const title = `${qty}x ${selectedKit.label}`;
    const details = `${qty} ${selectedKit.label} (${form.sizeRange.trim()}, ${form.season}, ~${weight} kg) • ${form.cityArea.trim()}`;

    onSaveEntry({
      category: 'clothes',
      type: 'receiver',
      by: user.cnic,
      name: user.name,
      city: form.cityArea.trim(),
      title,
      quantity: qty,
      remainingKits: qty,
      remainingPacks: qty,
      details,
      contributions: [],
      clothesKit: {
        kitId: selectedKit.id,
        kitLabel: selectedKit.label,
        contents: selectedKit.contents,
        packsCount: qty,
        remainingKits: qty,
        remainingPacks: qty,
        season: form.season,
        sizeRange: form.sizeRange.trim(),
        estimatedWeightKg: weight,
        cityArea: form.cityArea.trim(),
        privateAddress: form.privateAddress.trim(),
        privatePhone: form.privatePhone.trim(),
        condition: 'Brand New / Gently Used',
        urgencyNote: form.urgencyNote.trim(),
      },
      status: 'open',
    });

    setForm({
      kitId: defaultKit.id,
      quantity: '1',
      season: 'Winter',
      sizeRange: 'M–L / Ages 5–12',
      estimatedWeightKg: String(defaultKit.defaultWeightKg),
      weightEdited: false,
      cityArea: user.city || '',
      privateAddress: '',
      privatePhone: user.phone || '',
      urgencyNote: '',
    });
    setFeedback({ type: 'success', text: 'Clothes & Essentials request posted!' });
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

        <div className="col-sm-4 col-md-2">
          <label className="form-label small fw-semibold">Quantity (1–10) *</label>
          <input
            className="form-control"
            type="number"
            min="1"
            max="10"
            required
            value={form.quantity}
            onChange={(e) => handleKitOrQtyChange(form.kitId, e.target.value)}
          />
        </div>

        <div className="col-sm-4 col-md-2">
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

        <div className="col-sm-4 col-md-2">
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

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Size / Age Group *</label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="e.g. M–L, or Ages 6–12"
            value={form.sizeRange}
            onChange={(e) => setForm({ ...form, sizeRange: e.target.value })}
          />
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Public City / Sector *</label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="e.g. Johar Town, Lahore"
            value={form.cityArea}
            onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
          />
        </div>

        <div className="col-12">
          <div className="border rounded p-3 bg-light">
            <strong className="small d-block text-success-emphasis mb-1">
              🔒 Private Drop-off Contact (Volunteer-Only)
            </strong>
            <p className="text-muted small mb-2">
              Hidden from public feed &mdash; unlocked ONLY for your assigned Verified Volunteer.
            </p>
            <div className="row g-2">
              <div className="col-md-8">
                <label className="form-label small fw-semibold mb-1">
                  Private Drop-off Street Address *
                </label>
                <input
                  className="form-control form-control-sm"
                  type="text"
                  required
                  placeholder="House #, Street #, Block / Mohalla"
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
          <label className="form-label small fw-semibold">Optional Urgency Note</label>
          <input
            className="form-control"
            type="text"
            placeholder="e.g. Need warm bedding & kids sweaters before cold wave"
            value={form.urgencyNote}
            onChange={(e) => setForm({ ...form, urgencyNote: e.target.value })}
          />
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
