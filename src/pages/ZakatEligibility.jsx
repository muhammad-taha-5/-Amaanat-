import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ZakatCalculatorForm from '../components/ZakatCalculatorForm.jsx';
import { load } from '../utils/storage.js';
import { checkHiddenFamilyWealth } from '../utils/zakatRules.js';

export default function ZakatEligibility() {
  const { user, updateUser } = useAuth();
  const [result, setResult] = useState(() => user?.zakatEligibility || null);

  const isReceiver = user?.role === 'receiver';
  const liveWealthFlag = isReceiver
    ? checkHiddenFamilyWealth(user, load('users'), load('entries'))
    : { flagged: false, reason: '' };
  const isFlagged = Boolean(user?.reviewFlag?.flagged || liveWealthFlag.flagged);
  const flagReason = user?.reviewFlag?.reason || liveWealthFlag.reason;

  const handleCalculated = (record, nonSyed) => {
    setResult(record);
    if (user) {
      updateUser({
        zakatEligibility: record,
        shariahDeclared: record.eligible ? nonSyed : user.shariahDeclared,
        ...(liveWealthFlag.flagged
          ? { reviewFlag: { flagged: true, reason: liveWealthFlag.reason, flaggedAt: new Date().toISOString() } }
          : {}),
      });
    }
  };

  return (
    <div className="form-box" style={{ maxWidth: '580px' }}>
      <h1 className="h3 mb-2">Zakat eligibility &amp; calculator</h1>
      <p className="text-secondary small mb-3">
        Calculate Net Wealth = (Salary + Savings + Gold/Assets) &minus; Expenses against Silver Nisab (612.36g).
      </p>

      {user?.accountStatus === 'PENDING_NGO_VERIFICATION' && (
        <div className="alert alert-warning small">
          <strong>Account Status: PENDING_NGO_VERIFICATION.</strong> You can calculate Nisab, but Zakat requests/claims remain blocked until NGO Admin approval.
        </div>
      )}

      {isFlagged && (
        <div className="alert alert-danger small">
          <strong>Manual NGO Admin Review Required:</strong> {flagReason}
        </div>
      )}

      <ZakatCalculatorForm
        initialNonSyed={Boolean(user?.shariahDeclared)}
        submitLabel="Calculate & Verify"
        onCalculated={handleCalculated}
      />

      {result && (
        <div className={`alert mt-3 mb-0 ${result.eligible ? 'alert-success' : 'alert-warning'}`}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
            <strong>Silver Nisab: PKR {result.nisab.toLocaleString()}</strong>
            <span className={`badge ${result.eligible ? 'text-bg-success' : 'text-bg-dark'}`}>
              {result.eligible ? 'Eligible to Receive Zakat' : 'Above Nisab'}
            </span>
          </div>
          <div><strong>Net Wealth:</strong> PKR {result.netWealth.toLocaleString()}</div>
          {result.eligible ? (
            <p className="mb-2 mt-1">
              {isFlagged
                ? 'Your net wealth is below Nisab, but your account is flagged for NGO admin review.'
                : 'You are eligible to apply for Zakat aid.'}
            </p>
          ) : (
            <p className="mb-2 mt-1">
              Estimated 2.5% Zakat payable: <strong>PKR {result.zakatDue.toLocaleString()}</strong>.
            </p>
          )}
          <Link to="/category/zakat?verified=1" className="btn btn-sm btn-success">
            {result.eligible ? 'Apply for Zakat Aid' : 'View 100% Zakat-Verified Recipients'}
          </Link>
        </div>
      )}
    </div>
  );
}
