import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ZakatCalculatorForm from './ZakatCalculatorForm.jsx';
import { load, save } from '../utils/storage.js';
import { checkBidirectionalZakatBlock, checkHiddenFamilyWealth } from '../utils/zakatRules.js';

/**
 * Interactive Zakat Eligibility Checker modal using shared ZakatCalculatorForm.
 */
export default function ZakatModal({ onClose, onApplyForAid }) {
  const { user, updateUser } = useAuth();
  const [matchAlert, setMatchAlert] = useState(null);
  const [entries, setEntries] = useState(() => load('entries'));
  const [result, setResult] = useState(() => user?.zakatEligibility || null);

  if (!user) return null;

  const users = load('users');
  const isReceiver = user.role === 'receiver';
  const liveWealth = isReceiver ? checkHiddenFamilyWealth(user, users, entries) : { flagged: false, reason: '' };
  const isFlagged = Boolean(user.reviewFlag?.flagged || liveWealth.flagged);
  const isPendingNgo = user.accountStatus === 'PENDING_NGO_VERIFICATION';

  const handleCalculated = (record, nonSyed) => {
    setMatchAlert(null);
    setResult(record);
    updateUser({
      zakatEligibility: record,
      shariahDeclared: record.eligible ? nonSyed : user.shariahDeclared,
    });
  };

  // Filter Zakat campaigns/requests to 100% Zakat-verified recipients only
  const verifiedRecipients = entries.filter((entry) => {
    if (entry.category !== 'zakat' || entry.type !== 'receiver' || entry.status !== 'open') {
      return false;
    }
    const owner = users.find((u) => u.cnic === entry.by);
    if (!owner) return false;
    return (
      owner.accountStatus === 'VERIFIED' &&
      !owner.reviewFlag?.flagged &&
      Boolean(owner.zakatEligibility?.eligible) &&
      Boolean(owner.shariahDeclared)
    );
  });

  const handleDonateToVerified = (entry) => {
    setMatchAlert(null);
    const recipientUser = users.find((u) => u.cnic === entry.by);
    const block = checkBidirectionalZakatBlock(user, recipientUser);
    if (block.blocked) {
      setMatchAlert({ type: 'danger', text: block.reason });
      return;
    }
    const next = entries.map((x) =>
      x.key === entry.key ? { ...x, status: `matched with ${user.name}` } : x
    );
    save('entries', next);
    setEntries(next);
    setMatchAlert({ type: 'success', text: `Matched your Zakat with ${entry.name}!` });
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      role="dialog"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
      onClick={onClose}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header" style={{ background: '#0F5132', color: '#fff' }}>
            <h2 className="modal-title h5 mb-0">Zakat Eligibility Checker</h2>
            <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={onClose} />
          </div>

          <div className="modal-body">
            {isPendingNgo && (
              <div className="alert alert-warning small">
                <strong>Account Status: PENDING_NGO_VERIFICATION.</strong> You can calculate Nisab, but Zakat applications remain blocked until NGO Admin approval.
              </div>
            )}
            {isFlagged && (
              <div className="alert alert-danger small">
                <strong>NGO Review Required:</strong> {user.reviewFlag?.reason || liveWealth.reason}
              </div>
            )}

            <ZakatCalculatorForm
              initialNonSyed={Boolean(user?.shariahDeclared)}
              submitLabel="Calculate Net Wealth & Eligibility"
              onCalculated={handleCalculated}
            />

            {result && (
              <div className="mt-4 border-top pt-3">
                <div className={`alert ${result.eligible ? 'alert-success' : 'alert-warning'}`}>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <strong>Silver Nisab: PKR {result.nisab.toLocaleString()}</strong>
                    {result.eligible ? (
                      <span className="badge text-bg-success fs-6">Eligible to Receive Zakat</span>
                    ) : (
                      <span className="badge text-bg-dark fs-6">Above Nisab (Sahib-e-Nisab)</span>
                    )}
                  </div>
                  <p className="mb-1 small">
                    <strong>Net Wealth (Assets - Expenses):</strong> PKR {result.netWealth.toLocaleString()}
                  </p>

                  {result.eligible ? (
                    <div className="mt-2">
                      <p className="small mb-2">
                        Your net wealth is below the Nisab threshold. You qualify to apply for Zakat aid (subject to NGO verification checks).
                      </p>
                      <button
                        type="button"
                        className="btn btn-sm btn-success"
                        disabled={isPendingNgo || isFlagged}
                        onClick={onApplyForAid}
                      >
                        Apply for Aid
                      </button>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <p className="mb-2">
                        <strong>Estimated 2.5% Zakat Payable:</strong>{' '}
                        <span className="fs-5 fw-bold text-success">
                          PKR {result.zakatDue.toLocaleString()}
                        </span>
                      </p>
                      <Link
                        to="/category/zakat?verified=1"
                        className="btn btn-sm btn-outline-success"
                        onClick={onClose}
                      >
                        View All Filtered Zakat Campaigns
                      </Link>
                    </div>
                  )}
                </div>

                {!result.eligible && (
                  <div className="mt-3">
                    <h3 className="h6 fw-bold text-success mb-2">
                      100% Zakat-Verified Recipients ({verifiedRecipients.length})
                    </h3>
                    {matchAlert && (
                      <div className={`alert alert-${matchAlert.type} small`}>{matchAlert.text}</div>
                    )}
                    {verifiedRecipients.length === 0 ? (
                      <p className="text-secondary small mb-0">
                        No open requests from verified Zakat-eligible recipients right now.
                      </p>
                    ) : (
                      <ul className="list-group">
                        {verifiedRecipients.map((entry) => (
                          <li
                            key={entry.key}
                            className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2"
                          >
                            <div className="small">
                              <strong>{entry.name}</strong> ({entry.city || 'Pakistan'}) &bull;{' '}
                              PKR {entry.quantity.toLocaleString()}
                              <div className="text-secondary">{entry.details}</div>
                            </div>
                            {user.role === 'donor' && entry.by !== user.cnic && (
                              <button
                                type="button"
                                className="btn btn-sm btn-success"
                                onClick={() => handleDonateToVerified(entry)}
                              >
                                Donate Zakat
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
