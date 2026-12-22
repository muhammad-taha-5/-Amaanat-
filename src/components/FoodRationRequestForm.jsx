import { useState } from 'react';
import { RATION_KITS, readProofFile } from '../utils/storage.js';

/**
 * Reusable Recipient Ration Request form shared by FoodRationPortal (Tab 3)
 * and DonationModal (when logged in as a receiver).
 */
export default function FoodRationRequestForm({ user, onSaveEntry, submitLabel = 'Post Verified Ration Request' }) {
  const [form, setForm] = useState({
    kitId: RATION_KITS[0].id,
    includeInfantPack: false,
    kitsCount: '1',
    familyMembers: '',
    storeName: '',
    cityArea: user.city || '',
    storePhone: '',
    urgencyNote: '',
  });
  const [quotationSlip, setQuotationSlip] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const selectedKit = RATION_KITS.find((k) => k.id === form.kitId) || RATION_KITS[0];
  const isFamilyKit = selectedKit.id === 'standard_family' || selectedKit.id === 'large_family';

  const handleSlipUpload = async (e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setQuotationSlip(parsed);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback(null);

    const kitsCount = Number(form.kitsCount);
    const familyMembers = Number(form.familyMembers);

    if (!kitsCount || kitsCount < 1 || kitsCount > 10) {
      setFeedback({ type: 'danger', text: 'Kits Needed must be between 1 and 10.' });
      return;
    }
    if (!familyMembers || familyMembers < 1) {
      setFeedback({ type: 'danger', text: 'Please enter a valid Family Members Count.' });
      return;
    }
    if (!form.storeName.trim() || !form.cityArea.trim() || !form.storePhone.trim()) {
      setFeedback({ type: 'danger', text: 'All Government Utility Store / Verified Store details are required.' });
      return;
    }
    if (!quotationSlip?.dataUrl) {
      setFeedback({
        type: 'danger',
        text: 'Store Estimated Bill / Quotation Slip (.jpg/.png) is mandatory.',
      });
      return;
    }

    const includeInfant = isFamilyKit && Boolean(form.includeInfantPack);
    const title = `${kitsCount}x ${selectedKit.label}${includeInfant ? ' + Infant Pack' : ''}`;
    const details = `${kitsCount} ${selectedKit.label}${includeInfant ? ' + Infant & Child Nutrition Pack' : ''} • ${form.storeName.trim()}, ${form.cityArea.trim()}`;

    onSaveEntry({
      category: 'food',
      type: 'receiver',
      by: user.cnic,
      name: user.name,
      city: form.cityArea.trim(),
      title,
      quantity: kitsCount,
      details,
      contributions: [],
      rationKit: {
        kitId: selectedKit.id,
        kitLabel: selectedKit.label,
        contents: selectedKit.contents,
        kitsCount,
        remainingKits: kitsCount,
        familyMembers,
        includeInfantPack: includeInfant,
        cityArea: form.cityArea.trim(),
        storeName: form.storeName.trim(),
        storePhone: form.storePhone.trim(),
        quotationSlip,
        urgencyNote: form.urgencyNote.trim(),
      },
      status: 'open',
    });

    setForm({
      kitId: RATION_KITS[0].id,
      includeInfantPack: false,
      kitsCount: '1',
      familyMembers: '',
      storeName: '',
      cityArea: user.city || '',
      storePhone: '',
      urgencyNote: '',
    });
    setQuotationSlip(null);
    setFeedback({ type: 'success', text: 'Verified Family Ration Request posted!' });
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

        <div className="col-sm-6 col-md-3">
          <label className="form-label small fw-semibold">Kits Needed (1–10) *</label>
          <input
            className="form-control"
            type="number"
            min="1"
            max="10"
            required
            value={form.kitsCount}
            onChange={(e) => setForm({ ...form, kitsCount: e.target.value })}
          />
        </div>

        <div className="col-sm-6 col-md-3">
          <label className="form-label small fw-semibold">Family Members Count *</label>
          <input
            className="form-control"
            type="number"
            min="1"
            max="25"
            required
            placeholder="e.g. 5"
            value={form.familyMembers}
            onChange={(e) => setForm({ ...form, familyMembers: e.target.value })}
          />
        </div>

        {isFamilyKit && (
          <div className="col-12">
            <div className="form-check">
              <input
                className="form-check-input"
                type="checkbox"
                id="ration-req-infant-pack"
                checked={form.includeInfantPack}
                onChange={(e) => setForm({ ...form, includeInfantPack: e.target.checked })}
              />
              <label className="form-check-label small fw-semibold" htmlFor="ration-req-infant-pack">
                + Also include Infant &amp; Child Nutrition Pack
              </label>
            </div>
          </div>
        )}

        {/* Government Utility Store / Verified Store Box (reusing BloodSosForm verification box style) */}
        <div className="col-12">
          <div className="border rounded p-3 bg-light">
            <strong className="small d-block text-success-emphasis mb-2">
              Government Utility Store / Verified Store Details (Mandatory)
            </strong>
            <div className="row g-2">
              <div className="col-md-6">
                <label className="form-label small fw-semibold mb-1">
                  Utility Store / Verified Kiryana Store Name &amp; Branch Code *
                </label>
                <input
                  className="form-control form-control-sm"
                  type="text"
                  required
                  placeholder="e.g. USC Utility Store Branch #0412, Township"
                  value={form.storeName}
                  onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold mb-1">
                  Store Manager Direct Contact Number *
                </label>
                <input
                  className="form-control form-control-sm"
                  type="tel"
                  required
                  placeholder="e.g. 042-35112233 or 03XX-XXXXXXX"
                  value={form.storePhone}
                  onChange={(e) => setForm({ ...form, storePhone: e.target.value })}
                />
              </div>

              <div className="col-12">
                <label className="form-label small fw-semibold mb-1">
                  City / Sector Only *
                </label>
                <input
                  className="form-control form-control-sm"
                  type="text"
                  required
                  placeholder="e.g. Johar Town, Lahore"
                  value={form.cityArea}
                  onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
                />
                <small className="text-muted d-block mt-1">
                  Do NOT enter full home street address to protect family dignity &amp; privacy.
                </small>
              </div>

              <div className="col-12 mt-2">
                <label className="form-label small fw-semibold mb-1">
                  Store Estimated Bill / Quotation Slip (.jpg/.png) *
                </label>
                <input
                  className="form-control form-control-sm"
                  type="file"
                  accept=".jpg,.jpeg,.png"
                  required={!quotationSlip}
                  onChange={handleSlipUpload}
                />
                {quotationSlip?.dataUrl && (
                  <div className="mt-2">
                    <img
                      src={quotationSlip.dataUrl}
                      alt="Store Quotation Slip Preview"
                      className="img-thumbnail"
                      style={{ maxHeight: '140px' }}
                    />
                    <div className="small text-success mt-1">✓ {quotationSlip.fileName}</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="col-12">
          <label className="form-label small fw-semibold">Brief Household / Urgency Note (optional)</label>
          <input
            className="form-control"
            type="text"
            placeholder="e.g. Daily-wage earner unwell this month; urgent monthly ration needed"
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
