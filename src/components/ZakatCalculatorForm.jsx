import { useState } from 'react';
import { calculateZakat } from '../utils/zakatRules.js';

/**
 * Reusable Zakat & Nisab calculator form shared by ZakatEligibility page and ZakatModal.
 */
export default function ZakatCalculatorForm({
  initialNonSyed = false,
  submitLabel = 'Calculate & Verify',
  onCalculated,
}) {
  const [form, setForm] = useState({
    silverRate: '260',
    salary: '',
    savings: '',
    goldAssets: '',
    expenses: '',
  });
  const [nonSyed, setNonSyed] = useState(initialNonSyed);
  const [error, setError] = useState('');

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const record = calculateZakat(form);
    if (record.eligible && !nonSyed) {
      setError('Please check the non-Syed / Hashmi declaration to confirm Zakat eligibility.');
      return;
    }

    onCalculated(record, nonSyed);
  };

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="alert alert-danger small">{error}</div>}

      <div className="row g-3 mb-3">
        <div className="col-sm-6">
          <label className="form-label small fw-semibold">Salary / Income (PKR)</label>
          <input
            className="form-control"
            type="number"
            min="0"
            required
            name="salary"
            placeholder="e.g. 45000"
            value={form.salary}
            onChange={handleChange}
          />
        </div>
        <div className="col-sm-6">
          <label className="form-label small fw-semibold">Cash &amp; Bank Savings (PKR)</label>
          <input
            className="form-control"
            type="number"
            min="0"
            required
            name="savings"
            placeholder="e.g. 50000"
            value={form.savings}
            onChange={handleChange}
          />
        </div>
        <div className="col-sm-6">
          <label className="form-label small fw-semibold">Gold, Silver &amp; Assets (PKR)</label>
          <input
            className="form-control"
            type="number"
            min="0"
            required
            name="goldAssets"
            placeholder="e.g. 120000"
            value={form.goldAssets}
            onChange={handleChange}
          />
        </div>
        <div className="col-sm-6">
          <label className="form-label small fw-semibold">Debts &amp; Essential Expenses (PKR)</label>
          <input
            className="form-control"
            type="number"
            min="0"
            required
            name="expenses"
            placeholder="e.g. 30000"
            value={form.expenses}
            onChange={handleChange}
          />
        </div>
        <div className="col-12">
          <label className="form-label small fw-semibold">
            Today&apos;s Silver Rate (PKR / gram &mdash; Nisab = 612.36g)
          </label>
          <input
            className="form-control"
            type="number"
            min="1"
            required
            name="silverRate"
            value={form.silverRate}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-check border rounded p-2 px-3 mb-3 bg-light">
        <input
          className="form-check-input ms-0 me-2"
          type="checkbox"
          id="zakat-calc-nonsyed"
          checked={nonSyed}
          onChange={(e) => setNonSyed(e.target.checked)}
        />
        <label className="form-check-label small" htmlFor="zakat-calc-nonsyed">
          <strong>Non-Syed Declaration:</strong> I confirm I do not belong to the Syed / Hashmi family (required to receive Zakat).
        </label>
      </div>

      <button type="submit" className="btn btn-brand w-100">
        {submitLabel}
      </button>
    </form>
  );
}
