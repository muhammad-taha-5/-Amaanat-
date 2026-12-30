import { useState } from 'react';
import {
  formatPhone,
  isValidPaymentAccount,
  load,
  MEDICAL_CARE_TYPES,
  PAYMENT_METHOD_LABELS,
  readProofFile,
} from '../utils/storage.js';
import { evaluateMedicalZakatEligibility } from '../utils/zakatRules.js';

/**
 * Reusable Recipient Medical Aid Request form shared by
 * MedicalAidPortal (Tab 3) and DonationModal.
 */
export default function MedicalRequestForm({
  user,
  onSaveEntry,
  submitLabel = 'Post Verified Medical Request',
}) {
  const defaultCare = MEDICAL_CARE_TYPES[0];
  const [form, setForm] = useState({
    careTypeId: defaultCare.id,
    caseTitle: '',
    treatmentSummary: '',
    hospitalName: '',
    fulfillmentMode: defaultCare.defaultWeightKg > 0 ? 'both' : 'funds',
    requiredAmount: '',
    paymentMethod: user.paymentDetails?.paymentMethod || 'jazzcash',
    accountNumber: user.paymentDetails?.accountNumber || '',
    kitsCount: '1',
    estimatedWeightKg: String(defaultCare.defaultWeightKg),
    weightEdited: false,
    cityArea: user.city || '',
    privateAddress: '',
    privatePhone: user.phone || '',
  });
  const [prescriptionProof, setPrescriptionProof] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const selectedCare = MEDICAL_CARE_TYPES.find((c) => c.id === form.careTypeId) || defaultCare;
  const supportsPhysical = selectedCare.defaultWeightKg > 0;
  const effectiveMode = supportsPhysical ? form.fulfillmentMode : 'funds';
  const includesFunds = effectiveMode === 'funds' || effectiveMode === 'both';
  const includesPhysical = effectiveMode === 'physical' || effectiveMode === 'both';

  // Automatic Shariah Zakat screening via shared zakatRules.js helper
  const zakatScreening = evaluateMedicalZakatEligibility(
    user,
    load('users'),
    load('entries')
  );

  const handleCareTypeChange = (nextCareId) => {
    const care = MEDICAL_CARE_TYPES.find((c) => c.id === nextCareId) || defaultCare;
    const qtyNum = Math.max(1, Number(form.kitsCount) || 1);
    setForm((prev) => ({
      ...prev,
      careTypeId: nextCareId,
      fulfillmentMode: care.defaultWeightKg > 0 ? prev.fulfillmentMode : 'funds',
      estimatedWeightKg:
        care.defaultWeightKg === 0
          ? '0'
          : prev.weightEdited
          ? prev.estimatedWeightKg
          : String(Number((qtyNum * care.defaultWeightKg).toFixed(1))),
    }));
  };

  const handleKitsChange = (nextQtyStr) => {
    const qtyNum = Math.max(1, Number(nextQtyStr) || 1);
    setForm((prev) => ({
      ...prev,
      kitsCount: nextQtyStr,
      estimatedWeightKg: prev.weightEdited
        ? prev.estimatedWeightKg
        : String(Number((qtyNum * selectedCare.defaultWeightKg).toFixed(1))),
    }));
  };

  const handleProofUpload = async (e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setPrescriptionProof(parsed);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!form.caseTitle.trim() || !form.treatmentSummary.trim() || !form.hospitalName.trim()) {
      setFeedback({
        type: 'danger',
        text: 'Patient / Case Title, Medicine List / Treatment Summary, and Hospital / Clinic & Doctor Name are required.',
      });
      return;
    }

    const amountNum = Number(form.requiredAmount);
    if (includesFunds && (!amountNum || amountNum < 500)) {
      setFeedback({
        type: 'danger',
        text: 'Please enter a valid Required Amount (minimum PKR 500).',
      });
      return;
    }

    if (includesFunds && !isValidPaymentAccount(form.paymentMethod, form.accountNumber)) {
      setFeedback({
        type: 'danger',
        text:
          form.paymentMethod === 'bank'
            ? 'Please enter a valid 24-character Pakistani Bank IBAN (e.g. PK36SCBL0000001123456702).'
            : `Please enter a valid ${PAYMENT_METHOD_LABELS[form.paymentMethod]} mobile number (03XX-XXXXXXX).`,
      });
      return;
    }

    const kitsNum = Number(form.kitsCount);
    const weightNum = Number(form.estimatedWeightKg);
    if (includesPhysical && (!kitsNum || kitsNum < 1 || kitsNum > 10)) {
      setFeedback({ type: 'danger', text: 'Kits / Units Needed must be between 1 and 10.' });
      return;
    }
    if (includesPhysical && (!weightNum || weightNum <= 0)) {
      setFeedback({ type: 'danger', text: 'Please enter a valid Estimated Weight (kg).' });
      return;
    }

    if (!form.cityArea.trim()) {
      setFeedback({ type: 'danger', text: 'Public City / Sector is required.' });
      return;
    }

    if (includesPhysical && (!form.privateAddress.trim() || !form.privatePhone.trim())) {
      setFeedback({
        type: 'danger',
        text: 'Private Home Drop-off Street Address and Phone are required for physical delivery.',
      });
      return;
    }

    if (!prescriptionProof?.dataUrl) {
      setFeedback({
        type: 'danger',
        text: 'Prescription / Hospital Bill / Lab Order photo (.jpg or .png) is mandatory.',
      });
      return;
    }

    const normalizedAccount =
      form.paymentMethod === 'bank'
        ? form.accountNumber.replace(/\s+/g, '').toUpperCase()
        : form.accountNumber.trim();

    onSaveEntry({
      category: 'medical',
      type: 'receiver',
      by: user.cnic,
      name: user.name,
      city: form.cityArea.trim(),
      title: form.caseTitle.trim(),
      quantity: includesFunds ? amountNum : kitsNum,
      goalAmount: includesFunds ? amountNum : 0,
      remainingAmount: includesFunds ? amountNum : 0,
      confirmedAmount: 0,
      pendingAmount: 0,
      remainingKits: includesPhysical ? kitsNum : 0,
      remainingPacks: includesPhysical ? kitsNum : 0,
      zakatEligible: zakatScreening.eligible,
      fundType: zakatScreening.eligible ? 'zakat' : 'sadaqah',
      paymentDetails: includesFunds
        ? { paymentMethod: form.paymentMethod, accountNumber: normalizedAccount }
        : null,
      details: `${form.treatmentSummary.trim()} • ${form.hospitalName.trim()} • ${form.cityArea.trim()}`,
      contributions: [],
      paymentProofs: [],
      shipments: [],
      medicalProof: prescriptionProof,
      medicalAid: {
        careTypeId: selectedCare.id,
        careTypeLabel: selectedCare.label,
        contents: form.treatmentSummary.trim(),
        hospitalName: form.hospitalName.trim(),
        cityArea: form.cityArea.trim(),
        fulfillmentMode: effectiveMode,
        kitsCount: includesPhysical ? kitsNum : 0,
        remainingKits: includesPhysical ? kitsNum : 0,
        estimatedWeightKg: includesPhysical ? weightNum : 0,
        privateAddress: includesPhysical ? form.privateAddress.trim() : '',
        privatePhone: includesPhysical ? form.privatePhone.trim() : '',
        zakatEligible: zakatScreening.eligible,
        prescriptionProof,
      },
      status: 'open',
    });

    setForm({
      careTypeId: defaultCare.id,
      caseTitle: '',
      treatmentSummary: '',
      hospitalName: '',
      fulfillmentMode: defaultCare.defaultWeightKg > 0 ? 'both' : 'funds',
      requiredAmount: '',
      paymentMethod: user.paymentDetails?.paymentMethod || 'jazzcash',
      accountNumber: user.paymentDetails?.accountNumber || '',
      kitsCount: '1',
      estimatedWeightKg: String(defaultCare.defaultWeightKg),
      weightEdited: false,
      cityArea: user.city || '',
      privateAddress: '',
      privatePhone: user.phone || '',
    });
    setPrescriptionProof(null);
    setFeedback({ type: 'success', text: 'Verified Medical Aid request posted!' });
  };

  return (
    <form onSubmit={handleSubmit}>
      {feedback && <div className={`alert alert-${feedback.type} small`}>{feedback.text}</div>}

      {/* Automatic Shariah Zakat Screening Badge */}
      <div className="border rounded p-2 px-3 mb-3 bg-light d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div className="small">
          <strong>Automatic Shariah Zakat Screening:</strong>{' '}
          <span className="text-secondary">{zakatScreening.reason}</span>
        </div>
        <span className={`badge ${zakatScreening.eligible ? 'text-bg-primary' : 'text-bg-secondary'}`}>
          {zakatScreening.eligible ? 'Zakat Eligible' : 'General Medical Aid'}
        </span>
      </div>

      <div className="row g-3">
        <div className="col-md-6">
          <label className="form-label small fw-semibold">Medical Care Type *</label>
          <select
            className="form-select"
            value={form.careTypeId}
            onChange={(e) => handleCareTypeChange(e.target.value)}
          >
            {MEDICAL_CARE_TYPES.map((care) => (
              <option key={care.id} value={care.id}>
                {care.label}
              </option>
            ))}
          </select>
          <small className="text-secondary d-block mt-1">{selectedCare.contents}</small>
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Fulfillment Mode *</label>
          <select
            className="form-select"
            value={effectiveMode}
            disabled={!supportsPhysical}
            onChange={(e) => setForm({ ...form, fulfillmentMode: e.target.value })}
          >
            <option value="funds">Financial Funds (PKR) Only</option>
            {supportsPhysical && (
              <>
                <option value="physical">Physical Medicine/Device Delivery Only</option>
                <option value="both">Either Funds or Physical Delivery (Both)</option>
              </>
            )}
          </select>
          {!supportsPhysical && (
            <small className="text-secondary d-block mt-1">
              Locked to Financial Funds (PKR) Only for surgeries &amp; lab diagnostics.
            </small>
          )}
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Patient / Case Title *</label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="e.g. Monthly Insulin & Cardiac Care"
            value={form.caseTitle}
            onChange={(e) => setForm({ ...form, caseTitle: e.target.value })}
          />
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">Hospital / Clinic &amp; Doctor Name *</label>
          <input
            className="form-control"
            type="text"
            required
            placeholder="e.g. Jinnah Hospital Lahore — Dr. Tariq"
            value={form.hospitalName}
            onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
          />
        </div>

        <div className="col-12">
          <label className="form-label small fw-semibold">Medicine List / Treatment Summary *</label>
          <textarea
            className="form-control"
            rows="2"
            required
            placeholder="Specify required medicines, dosages, lab test names, or surgical procedure"
            value={form.treatmentSummary}
            onChange={(e) => setForm({ ...form, treatmentSummary: e.target.value })}
          />
        </div>

        {includesFunds && (
          <>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Required Amount (PKR) *</label>
              <input
                className="form-control"
                type="number"
                min="500"
                required
                placeholder="e.g. 8500"
                value={form.requiredAmount}
                onChange={(e) => setForm({ ...form, requiredAmount: e.target.value })}
              />
            </div>

            <div className="col-md-4">
              <label className="form-label small fw-semibold">Verified Payout Method *</label>
              <select
                className="form-select"
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              >
                <option value="jazzcash">JazzCash</option>
                <option value="easypaisa">EasyPaisa</option>
                <option value="bank">Bank IBAN</option>
              </select>
            </div>

            <div className="col-md-4">
              <label className="form-label small fw-semibold">
                {PAYMENT_METHOD_LABELS[form.paymentMethod]} Account *
              </label>
              <input
                className="form-control"
                type="text"
                required
                placeholder={form.paymentMethod === 'bank' ? 'PK36SCBL0000001123456702' : '03XX-XXXXXXX'}
                value={form.accountNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    accountNumber:
                      form.paymentMethod === 'bank'
                        ? e.target.value
                        : formatPhone(e.target.value),
                  })
                }
              />
            </div>
          </>
        )}

        {includesPhysical && (
          <>
            <div className="col-sm-6">
              <label className="form-label small fw-semibold">Kits / Units Needed (1–10) *</label>
              <input
                className="form-control"
                type="number"
                min="1"
                max="10"
                required
                value={form.kitsCount}
                onChange={(e) => handleKitsChange(e.target.value)}
              />
            </div>

            <div className="col-sm-6">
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
          </>
        )}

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
          <small className="text-muted">Shown publicly on the case card.</small>
        </div>

        <div className="col-md-6">
          <label className="form-label small fw-semibold">
            Prescription / Hospital Bill / Lab Order (.jpg / .png) *
          </label>
          <input
            className="form-control"
            type="file"
            accept=".jpg,.jpeg,.png"
            required={!prescriptionProof}
            onChange={handleProofUpload}
          />
          {prescriptionProof && (
            <span className="badge text-bg-success mt-1">{prescriptionProof.fileName}</span>
          )}
        </div>

        {includesPhysical && (
          <>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">
                Private Home Drop-off Street Address *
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
              <label className="form-label small fw-semibold">Private Contact Phone *</label>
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
          </>
        )}
      </div>

      <button type="submit" className="btn btn-brand w-100 mt-3">
        {submitLabel}
      </button>
    </form>
  );
}
