import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PaymentProofCard from './PaymentProofCard.jsx';
import {
  formatPhone,
  getFundingStats,
  isValidPaymentAccount,
  load,
  PAYMENT_METHOD_LABELS,
  save,
  seedFinancialDemoData,
} from '../utils/storage.js';
import { checkBidirectionalZakatBlock, checkHiddenFamilyWealth } from '../utils/zakatRules.js';

const CAUSE_LABELS = {
  individual: 'Individual Need',
  mosque: 'Mosque / Masjid Construction',
  committee: 'Community Committee',
};

/**
 * Financial & Zakat Portal:
 * - Strictly separates Mode 1 (Give Zakat) from Mode 2 (General Fund / Sadaqah).
 * - Mode 1 shows ONLY verified non-Syed individuals safe under Usool/Furoo/Azwaj.
 * - Mode 2 shows all verified causes (Mosques, Committees, Syed families, Individuals).
 */
export default function FinancialZakatSection({ user, updateUser }) {
  const [mode, setMode] = useState('zakat'); // 'zakat' | 'general'
  const [entries, setEntries] = useState(() => {
    seedFinancialDemoData();
    return load('entries');
  });
  const [users, setUsers] = useState(() => load('users'));
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [activeDonationKey, setActiveDonationKey] = useState(null);
  const [alert, setAlert] = useState(null);

  const [reqForm, setReqForm] = useState({
    causeType: 'individual',
    title: '',
    city: user.city || '',
    amount: '',
    paymentMethod: user.paymentDetails?.paymentMethod || 'jazzcash',
    accountNumber: user.paymentDetails?.accountNumber || '',
  });

  const isDonor = user.role === 'donor';
  const isReceiver = user.role === 'receiver';
  const isVolunteer = user.role === 'volunteer';
  const isPendingNgo = user.accountStatus === 'PENDING_NGO_VERIFICATION';
  const isRejectedNgo = user.accountStatus === 'REJECTED_NGO_VERIFICATION';

  const liveWealth = isReceiver ? checkHiddenFamilyWealth(user, users, entries) : { flagged: false, reason: '' };
  const isFlagged = Boolean(user.reviewFlag?.flagged || liveWealth.flagged);
  const flagReason = user.reviewFlag?.reason || liveWealth.reason;

  useEffect(() => {
    seedFinancialDemoData();
    setEntries(load('entries'));
    setUsers(load('users'));
  }, []);

  const updateEntries = (next) => {
    save('entries', next);
    setEntries(next);
  };

  const handleEntryUpdate = (entryKey, patch) => {
    updateEntries(entries.map((x) => (x.key === entryKey ? { ...x, ...patch } : x)));
  };

  const handleRequestSubmit = (e) => {
    e.preventDefault();
    setAlert(null);

    if (isPendingNgo || isRejectedNgo) {
      setAlert({ type: 'danger', text: 'Your account is pending NGO verification and cannot post financial requests yet.' });
      return;
    }
    if (isFlagged) {
      setAlert({ type: 'danger', text: flagReason });
      return;
    }
    if (reqForm.causeType === 'individual' && !user.isSyed && !user.zakatEligibility?.eligible) {
      setAlert({
        type: 'warning',
        text: 'Please complete your Zakat Nisab eligibility check first, or post under a Mosque / Committee cause.',
      });
      return;
    }
    if (!isValidPaymentAccount(reqForm.paymentMethod, reqForm.accountNumber)) {
      setAlert({
        type: 'danger',
        text:
          reqForm.paymentMethod === 'bank'
            ? 'Please enter a valid 24-character Pakistani Bank IBAN (e.g. PK36SCBL0000001123456702).'
            : 'Please enter a valid JazzCash / EasyPaisa number (03XX-XXXXXXX).',
      });
      return;
    }

    const normalizedAccount =
      reqForm.paymentMethod === 'bank'
        ? reqForm.accountNumber.replace(/\s+/g, '').toUpperCase()
        : reqForm.accountNumber.trim();

    updateUser({
      paymentDetails: { paymentMethod: reqForm.paymentMethod, accountNumber: normalizedAccount },
    });

    const isGeneralCause = reqForm.causeType !== 'individual' || Boolean(user.isSyed);
    const newEntry = {
      key: Date.now(),
      category: 'zakat',
      type: 'receiver',
      causeType: reqForm.causeType,
      fundType: isGeneralCause ? 'General Financial Aid' : 'Zakat',
      isSyed: Boolean(user.isSyed),
      by: user.cnic,
      name:
        reqForm.causeType === 'individual'
          ? user.name
          : `${reqForm.title.trim()} (${user.name})`,
      city: reqForm.city.trim(),
      title: reqForm.title.trim(),
      quantity: Number(reqForm.amount),
      goalAmount: Number(reqForm.amount),
      confirmedAmount: 0,
      pendingAmount: 0,
      details: reqForm.title.trim(),
      shariahDeclared: Boolean(user.shariahDeclared),
      status: 'open',
    };

    updateEntries([newEntry, ...entries]);
    setUsers(load('users'));
    setReqForm((prev) => ({ ...prev, title: '', amount: '' }));
    setShowRequestForm(false);
    setAlert({ type: 'success', text: 'Your financial aid request is now live!' });
  };

  const handleDonateClick = (entry) => {
    setAlert(null);
    if (isVolunteer) {
      setAlert({ type: 'warning', text: 'Volunteers handle physical donations only. Cash/Zakat transfers are direct digital only.' });
      return;
    }

    const owner = users.find((u) => u.cnic === entry.by);
    if (mode === 'zakat') {
      const shariahCheck = checkBidirectionalZakatBlock(user, owner);
      if (shariahCheck.blocked) {
        setAlert({ type: 'danger', text: shariahCheck.reason });
        return;
      }
    }

    setActiveDonationKey(entry.key);
  };

  // Filter verified financial causes according to Mode 1 (Zakat) vs Mode 2 (General Fund)
  const financialEntries = entries.filter((x) => x.category === 'zakat' && x.type === 'receiver');

  const filteredCards = financialEntries.filter((entry) => {
    const owner = users.find((u) => u.cnic === entry.by);
    if (!owner || owner.suspended) return false;
    if ((owner.accountStatus || 'VERIFIED') !== 'VERIFIED') return false;
    if (owner.reviewFlag?.flagged) return false;

    const { isFulfilled } = getFundingStats(entry);
    // Auto-hide completed/fulfilled cards from active suggestions
    if (isFulfilled) return false;

    const causeType = entry.causeType || 'individual';
    const isSyed = Boolean(entry.isSyed ?? owner.isSyed);

    if (mode === 'zakat') {
      if (causeType !== 'individual') return false;
      if (isSyed) return false;
      if (checkBidirectionalZakatBlock(user, owner).blocked) return false;
      return true;
    }

    return true;
  });

  const activeEntry = entries.find((x) => x.key === activeDonationKey) || null;

  return (
    <div className="container py-4">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 className="h2 fw-bold mb-1">💰 Financial &amp; Zakat</h1>
          <p className="text-secondary mb-0">
            Choose your giving mode &mdash; strictly separated by Shariah &amp; CNIC rules
          </p>
        </div>

        {isReceiver && (
          <button
            type="button"
            className="btn btn-brand"
            onClick={() => setShowRequestForm((v) => !v)}
          >
            {showRequestForm ? 'Close Form' : '+ Request Financial Aid'}
          </button>
        )}
      </div>

      {isVolunteer && (
        <div className="alert alert-warning">
          <strong>Cash / Zakat Restricted for Volunteers:</strong> Volunteers handle physical donations only (Food &amp; Clothes). Financial transfers are direct digital only.
        </div>
      )}

      {alert && <div className={`alert alert-${alert.type}`}>{alert.text}</div>}

      {/* Two Clear Mode Selector Cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-6">
          <button
            type="button"
            onClick={() => setMode('zakat')}
            className={`w-100 text-start p-3 rounded-3 border-2 btn ${
              mode === 'zakat'
                ? 'border-success bg-success-subtle text-dark shadow-sm'
                : 'border bg-white text-dark'
            }`}
          >
            <div className="fw-bold fs-5">🟢 Mode 1: Give Zakat</div>
            <div className="small text-secondary mt-1">
              Individuals only &bull; Non-Syed &bull; Lineage &amp; Nisab Verified
            </div>
          </button>
        </div>

        <div className="col-md-6">
          <button
            type="button"
            onClick={() => setMode('general')}
            className={`w-100 text-start p-3 rounded-3 border-2 btn ${
              mode === 'general'
                ? 'border-warning bg-warning-subtle text-dark shadow-sm'
                : 'border bg-white text-dark'
            }`}
          >
            <div className="fw-bold fs-5">🟠 Mode 2: General Fund / Sadaqah</div>
            <div className="small text-secondary mt-1">
              Mosques, Committees, Syed &amp; All Verified Causes Included
            </div>
          </button>
        </div>
      </div>

      {/* Recipient / Committee Aid Request Form */}
      {isReceiver && showRequestForm && (
        <form className="card p-3 mb-4 border-success" onSubmit={handleRequestSubmit}>
          <h2 className="h5 fw-bold text-success mb-3">Post Financial / Committee Aid Request</h2>

          {!user.isSyed && !user.zakatEligibility?.eligible && (
            <div className="alert alert-warning small">
              Individual Zakat requests require Nisab verification first.{' '}
              <Link to="/zakat-eligibility" className="alert-link">Check Zakat Eligibility</Link>
            </div>
          )}

          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Cause Type *</label>
              <select
                className="form-select"
                value={reqForm.causeType}
                onChange={(e) => setReqForm({ ...reqForm, causeType: e.target.value })}
              >
                <option value="individual">Individual Need</option>
                <option value="mosque">Mosque / Masjid Construction</option>
                <option value="committee">Community Committee</option>
              </select>
            </div>

            <div className="col-md-4">
              <label className="form-label small fw-semibold">Title / Cause *</label>
              <input
                className="form-control"
                type="text"
                required
                placeholder="e.g. Solar & Roof Repair"
                value={reqForm.title}
                onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })}
              />
            </div>

            <div className="col-md-4">
              <label className="form-label small fw-semibold">City / Area *</label>
              <input
                className="form-control"
                type="text"
                required
                placeholder="e.g. Lahore"
                value={reqForm.city}
                onChange={(e) => setReqForm({ ...reqForm, city: e.target.value })}
              />
            </div>

            <div className="col-md-4">
              <label className="form-label small fw-semibold">Required Amount (PKR) *</label>
              <input
                className="form-control"
                type="number"
                min="100"
                required
                placeholder="25000"
                value={reqForm.amount}
                onChange={(e) => setReqForm({ ...reqForm, amount: e.target.value })}
              />
            </div>

            <div className="col-md-4">
              <label className="form-label small fw-semibold">Payment Method *</label>
              <select
                className="form-select"
                value={reqForm.paymentMethod}
                onChange={(e) =>
                  setReqForm({ ...reqForm, paymentMethod: e.target.value, accountNumber: '' })
                }
              >
                <option value="jazzcash">JazzCash</option>
                <option value="easypaisa">EasyPaisa</option>
                <option value="bank">Bank IBAN</option>
              </select>
            </div>

            <div className="col-md-4">
              <label className="form-label small fw-semibold">Verified Account / IBAN *</label>
              <input
                className="form-control"
                type="text"
                required
                maxLength={reqForm.paymentMethod === 'bank' ? 24 : 12}
                placeholder={reqForm.paymentMethod === 'bank' ? 'PK36SCBL0000001123456702' : '03XX-XXXXXXX'}
                value={reqForm.accountNumber}
                onChange={(e) =>
                  setReqForm({
                    ...reqForm,
                    accountNumber:
                      reqForm.paymentMethod === 'bank'
                        ? e.target.value.replace(/\s+/g, '').toUpperCase()
                        : formatPhone(e.target.value),
                  })
                }
              />
            </div>
          </div>

          <div className="mt-3 d-flex justify-content-end">
            <button type="submit" className="btn btn-brand">
              Publish Financial Request
            </button>
          </div>
        </form>
      )}

      {/* Clean 2/3-Column Card Grid */}
      {filteredCards.length === 0 ? (
        <div className="alert alert-light border">
          No verified requests available in this mode right now.
        </div>
      ) : (
        <div className="row g-3">
          {filteredCards.map((entry) => {
            const owner = users.find((u) => u.cnic === entry.by);
            const causeType = entry.causeType || 'individual';
            const isSyed = Boolean(entry.isSyed ?? owner?.isSyed);
            const isZakatEligibleCard = causeType === 'individual' && !isSyed;
            const payment = owner?.paymentDetails;
            const {
              goalAmount,
              confirmedAmount,
              pendingAmount,
              availableRemaining,
              isFulfilled,
              confirmedPct,
              pendingPct,
            } = getFundingStats(entry);

            return (
              <div className="col-md-6 col-lg-4" key={entry.key}>
                <div className="card h-100 shadow-sm">
                  <div className="card-body d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex flex-wrap justify-content-between gap-1 mb-2">
                        {mode === 'zakat' ? (
                          <span className="badge text-bg-success">
                            ✓ Zakat Eligible (Non-Syed)
                          </span>
                        ) : isZakatEligibleCard ? (
                          <span className="badge text-bg-success">
                            ✓ Verified Recipient
                          </span>
                        ) : (
                          <span className="badge text-bg-warning">
                            ⚠ General Fund Only &bull; Not Zakat Eligible
                          </span>
                        )}
                        {isFulfilled && (
                          <span className="badge text-bg-dark">FULFILLED / COMPLETED</span>
                        )}
                      </div>

                      <h3 className="h6 fw-bold mb-1">
                        {causeType === 'mosque' ? '🕌 ' : causeType === 'committee' ? '🤝 ' : ''}
                        {entry.name} &bull; {entry.city || owner?.city || 'Pakistan'}
                      </h3>

                      <p className="small text-secondary mb-2">
                        <strong>{CAUSE_LABELS[causeType] || 'Need'}:</strong>{' '}
                        {entry.title || entry.details}
                      </p>

                      {/* Progress Bar & Crowdfunding Breakdown */}
                      <div className="progress mb-2" style={{ height: '8px' }}>
                        <div
                          className="progress-bar bg-success"
                          style={{ width: `${confirmedPct}%` }}
                          title={`Confirmed: PKR ${confirmedAmount.toLocaleString()}`}
                        />
                        <div
                          className="progress-bar bg-warning"
                          style={{ width: `${pendingPct}%` }}
                          title={`Pending: PKR ${pendingAmount.toLocaleString()}`}
                        />
                      </div>

                      <div className="border rounded p-2 bg-light small mb-2">
                        <div className="d-flex justify-content-between">
                          <span>Goal:</span>
                          <strong>PKR {goalAmount.toLocaleString()}</strong>
                        </div>
                        <div className="d-flex justify-content-between text-success">
                          <span>Confirmed:</span>
                          <strong>PKR {confirmedAmount.toLocaleString()}</strong>
                        </div>
                        <div className="d-flex justify-content-between text-warning-emphasis">
                          <span>Pending Confirmation:</span>
                          <strong>PKR {pendingAmount.toLocaleString()}</strong>
                        </div>
                        <div className="d-flex justify-content-between border-top pt-1 mt-1 fw-bold">
                          <span>Remaining Needed:</span>
                          <span>PKR {availableRemaining.toLocaleString()}</span>
                        </div>
                      </div>

                      {payment && (
                        <div className="small text-secondary mb-2">
                          {PAYMENT_METHOD_LABELS[payment.paymentMethod] || payment.paymentMethod}:{' '}
                          <code>{payment.accountNumber}</code>
                        </div>
                      )}

                      {mode === 'zakat' && isZakatEligibleCard && (
                        <div className="small text-success fw-semibold mb-2">
                          ✓ Lineage Safe (Not Family)
                        </div>
                      )}
                    </div>

                    <div className="mt-2">
                      {entry.by === user.cnic ? (
                        <span className="badge text-bg-light border text-dark w-100 py-2">
                          Your Posted Request ({isFulfilled ? 'FULFILLED' : entry.status})
                        </span>
                      ) : isFulfilled ? (
                        <span className="badge text-bg-success w-100 py-2">
                          FULFILLED / COMPLETED
                        </span>
                      ) : availableRemaining <= 0 ? (
                        <button type="button" className="btn btn-secondary w-100" disabled>
                          Fully Funded (Pending Confirmation)
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isVolunteer}
                          className={`btn w-100 ${mode === 'zakat' ? 'btn-success' : 'btn-brand'}`}
                          onClick={() => handleDonateClick(entry)}
                        >
                          {confirmedAmount > 0 || pendingAmount > 0
                            ? `Donate Remaining (PKR ${availableRemaining.toLocaleString()})`
                            : mode === 'zakat'
                            ? 'Donate Zakat'
                            : 'Donate General Fund'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Donate Now Modal (TID + Receipt Screenshot via PaymentProofCard) */}
      {activeEntry && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
          onClick={() => setActiveDonationKey(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg">
              <div className="modal-header" style={{ background: '#0F5132', color: '#fff' }}>
                <h2 className="modal-title h5 mb-0">
                  {mode === 'zakat' ? 'Donate Zakat' : 'Donate General Fund'} &mdash; {activeEntry.name}
                </h2>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  aria-label="Close"
                  onClick={() => setActiveDonationKey(null)}
                />
              </div>
              <div className="modal-body">
                <p className="small mb-2">
                  <strong>Cause:</strong> {activeEntry.title || activeEntry.details} &bull;{' '}
                  <strong>Required:</strong> PKR {Number(activeEntry.quantity).toLocaleString()}
                </p>
                <PaymentProofCard
                  entry={activeEntry}
                  user={user}
                  fundType={mode === 'zakat' ? 'Zakat' : 'General Financial Aid'}
                  onUpdateEntry={handleEntryUpdate}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
