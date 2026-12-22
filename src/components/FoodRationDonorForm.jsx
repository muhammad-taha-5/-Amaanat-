import { useState } from 'react';
import { formatPhone, RATION_KITS } from '../utils/storage.js';

/**
 * Reusable Donor Sponsorship Drive form shared by FoodRationPortal (Tab 3)
 * and DonationModal (when logged in as a donor).
 */
export default function FoodRationDonorForm({ user, onSaveEntry, submitLabel = 'Publish Ration Sponsorship Drive' }) {
  const [form, setForm] = useState({
    kitId: RATION_KITS[0].id,
    includeInfantPack: false,
    totalKits: '5',
    cityArea: user.city || '',
    donorPhone: user.phone || '',
  });
  const [feedback, setFeedback] = useState(null);

  const selectedKit = RATION_KITS.find((k) => k.id === form.kitId) || RATION_KITS[0];
  const isFamilyKit = selectedKit.id === 'standard_family' || selectedKit.id === 'large_family';

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback(null);

    const totalKits = Number(form.totalKits);
    if (!totalKits || totalKits < 1 || totalKits > 20) {
      setFeedback({ type: 'danger', text: 'Total Kits Available to Sponsor must be between 1 and 20.' });
      return;
    }
    if (!form.cityArea.trim() || !form.donorPhone.trim()) {
      setFeedback({ type: 'danger', text: 'City / Coverage Area and Donor Contact Phone are required.' });
      return;
    }

    const includeInfant = isFamilyKit && Boolean(form.includeInfantPack);
    const title = `${totalKits}x ${selectedKit.label}${includeInfant ? ' + Infant Pack' : ''} (Utility Store Drive)`;
    const details = `${totalKits} ${selectedKit.label}${includeInfant ? ' + Infant & Child Nutrition Pack' : ''} • ${form.cityArea.trim()}`;

    onSaveEntry({
      category: 'food',
      type: 'donor',
      by: user.cnic,
      name: user.name,
      city: form.cityArea.trim(),
      title,
      quantity: totalKits,
      details,
      claims: [],
      rationKit: {
        kitId: selectedKit.id,
        kitLabel: selectedKit.label,
        contents: selectedKit.contents,
        kitsCount: totalKits,
        remainingKits: totalKits,
        includeInfantPack: includeInfant,
        cityArea: form.cityArea.trim(),
        donorPhone: form.donorPhone.trim(),
        storeName: 'Government Utility Store',
        fulfillmentMode: 'utility_store',
      },
      status: 'open',
    });

    setForm({
      kitId: RATION_KITS[0].id,
      includeInfantPack: false,
      totalKits: '5',
      cityArea: user.city || '',
      donorPhone: user.phone || '',
    });
    setFeedback({ type: 'success', text: 'Ration Sponsorship Drive published!' });
  };

  return (
    <form onSubmit={handleSubmit}>
      {feedback && <div className={`alert alert-${feedback.type} small`}>{feedback.text}</div>}

      <div className="row g-3">
        <div className="col-md-6">
          <label className="form-label small fw-semibold">Ration Kit Type *</label>
          <select
            className="form-select"
            value={form.kitId}
            onChange={(e) =>
              setForm({
                ...form,
                kitId: e.target.value,
                includeInfantPack: e.target.value === 'infant_pack' ? false : form.includeInfantPack,
              })
            }
          >
            {RATION_KITS.map((kit) => (
              <option key={kit.id} value={kit.id}>
                {kit.label}
              </option>
            ))}
          </select>
          <small className="text-secondary d-block mt-1">{selectedKit.contents}</small>
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Total Kits Available to Sponsor (1–20) *</label>
          <input
            className="form-control"
            type="number"
            min="1"
            max="20"
            required
            value={form.totalKits}
            onChange={(e) => setForm({ ...form, totalKits: e.target.value })}
          />
        </div>

        {isFamilyKit && (
          <div className="col-12">
            <div className="form-check">
              <input
                className="form-check-input"
                type="checkbox"
                id="ration-donor-infant-pack"
                checked={form.includeInfantPack}
                onChange={(e) => setForm({ ...form, includeInfantPack: e.target.checked })}
              />
              <label className="form-check-label small fw-semibold" htmlFor="ration-donor-infant-pack">
                + Also include Infant &amp; Child Nutrition Pack
              </label>
            </div>
          </div>
        )}

        <div className="col-md-6">
          <label className="form-label small fw-semibold">City / Coverage Area *</label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="e.g. Lahore"
            value={form.cityArea}
            onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
          />
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Donor Contact Phone *</label>
          <input
            className="form-control"
            type="tel"
            required
            placeholder="03XX-XXXXXXX"
            value={form.donorPhone}
            onChange={(e) => setForm({ ...form, donorPhone: formatPhone(e.target.value) })}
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
