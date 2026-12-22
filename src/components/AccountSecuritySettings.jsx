import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCnic } from '../utils/storage.js';

const genOtp = () => String(Math.floor(100000 + Math.random() * 900000));

/**
 * Account & Security Settings:
 * - Displays locked CNIC (permanent primary identifier, read-only).
 * - Allows updating the bound Email after verifying Current Password (or Phone OTP)
 *   plus a 6-digit OTP sent to the new email.
 */
export default function AccountSecuritySettings() {
  const { user, validateEmailUpdate, commitEmailUpdate } = useAuth();
  const [newEmail, setNewEmail] = useState('');
  const [authMethod, setAuthMethod] = useState('password'); // 'password' | 'phoneOtp'
  const [currentPassword, setCurrentPassword] = useState('');
  const [phoneOtpChallenge, setPhoneOtpChallenge] = useState(null);
  const [phoneOtpInput, setPhoneOtpInput] = useState('');
  const [emailOtpStep, setEmailOtpStep] = useState(null); // { targetEmail, expectedOtp, enteredOtp }
  const [alert, setAlert] = useState(null);

  if (!user) return null;

  const handleSendPhoneOtp = () => {
    setAlert(null);
    const code = genOtp();
    setPhoneOtpChallenge(code);
    setPhoneOtpInput('');
  };

  const handleRequestEmailOtp = async (e) => {
    e.preventDefault();
    setAlert(null);
    const usePhoneOtp = authMethod === 'phoneOtp';

    try {
      if (usePhoneOtp) {
        if (!phoneOtpChallenge || phoneOtpInput.trim() !== phoneOtpChallenge) {
          throw new Error('Please enter the valid 6-digit Phone OTP first.');
        }
      }

      const verifiedNewEmail = await validateEmailUpdate({
        newEmail,
        currentPassword,
        usePhoneOtp,
      });

      setEmailOtpStep({
        targetEmail: verifiedNewEmail,
        expectedOtp: genOtp(),
        enteredOtp: '',
      });
    } catch (err) {
      setAlert({ type: 'danger', text: err.message });
    }
  };

  const handleConfirmNewEmail = (e) => {
    e.preventDefault();
    if (!emailOtpStep) return;

    if (emailOtpStep.enteredOtp.trim() !== emailOtpStep.expectedOtp) {
      setAlert({ type: 'danger', text: 'Invalid 6-digit OTP for the new email.' });
      return;
    }

    commitEmailUpdate(emailOtpStep.targetEmail);
    setNewEmail('');
    setCurrentPassword('');
    setPhoneOtpChallenge(null);
    setPhoneOtpInput('');
    setEmailOtpStep(null);
    setAlert({
      type: 'success',
      text: `Email updated and bound to CNIC ${formatCnic(user.cnic)}.`,
    });
  };

  return (
    <div className="card mb-4">
      <div className="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h2 className="h6 fw-bold text-success mb-0">Account &amp; Security Settings</h2>
        <span className="badge text-bg-light border text-dark">1-to-1 CNIC Binding</span>
      </div>

      <div className="card-body">
        {alert && <div className={`alert alert-${alert.type} small`}>{alert.text}</div>}

        <div className="row g-3 mb-3">
          <div className="col-md-4">
            <label className="form-label small fw-semibold">
              Locked CNIC (Primary ID)
            </label>
            <input
              className="form-control bg-light"
              type="text"
              value={formatCnic(user.cnic)}
              readOnly
              disabled
            />
          </div>
          <div className="col-md-4">
            <label className="form-label small fw-semibold">Bound Email</label>
            <input className="form-control bg-light" type="text" value={user.email} readOnly disabled />
          </div>
          <div className="col-md-4">
            <label className="form-label small fw-semibold">Bound Phone</label>
            <input className="form-control bg-light" type="text" value={user.phone || '—'} readOnly disabled />
          </div>
        </div>

        <hr />
        <h3 className="h6 fw-bold mb-2">Update Email Address</h3>

        {!emailOtpStep ? (
          <form onSubmit={handleRequestEmailOtp}>
            <div className="row g-3 mb-3">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">New Email</label>
                <input
                  className="form-control"
                  type="email"
                  required
                  placeholder="newemail@example.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Verify Identity Via</label>
                <select
                  className="form-select"
                  value={authMethod}
                  onChange={(e) => {
                    setAuthMethod(e.target.value);
                    setAlert(null);
                  }}
                >
                  <option value="password">Current Password</option>
                  <option value="phoneOtp">Phone OTP ({user.phone || 'Registered Phone'})</option>
                </select>
              </div>

              {authMethod === 'password' ? (
                <div className="col-12">
                  <label className="form-label small fw-semibold">Current Password</label>
                  <input
                    className="form-control"
                    type="password"
                    required
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
              ) : (
                <div className="col-12">
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-success"
                      onClick={handleSendPhoneOtp}
                    >
                      {phoneOtpChallenge ? 'Resend Phone OTP' : `Send 6-Digit OTP to ${user.phone}`}
                    </button>
                    {phoneOtpChallenge && (
                      <span className="badge text-bg-info">
                        Demo Phone OTP: {phoneOtpChallenge}
                      </span>
                    )}
                  </div>
                  <input
                    className="form-control"
                    type="text"
                    maxLength={6}
                    required
                    placeholder="Enter 6-digit Phone OTP"
                    value={phoneOtpInput}
                    onChange={(e) => setPhoneOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-sm btn-brand">
              Send 6-Digit Verification OTP to New Email
            </button>
          </form>
        ) : (
          <form onSubmit={handleConfirmNewEmail}>
            <div className="alert alert-info small">
              Demo OTP sent to <strong>{emailOtpStep.targetEmail}</strong>:{' '}
              <strong>{emailOtpStep.expectedOtp}</strong>
            </div>
            <div className="row g-2 align-items-end">
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">
                  Enter 6-Digit New Email OTP
                </label>
                <input
                  className="form-control"
                  type="text"
                  maxLength={6}
                  pattern="^\d{6}$"
                  required
                  placeholder="123456"
                  value={emailOtpStep.enteredOtp}
                  onChange={(e) =>
                    setEmailOtpStep((prev) => ({
                      ...prev,
                      enteredOtp: e.target.value.replace(/\D/g, '').slice(0, 6),
                    }))
                  }
                />
              </div>
              <div className="col-sm-6 d-flex gap-2">
                <button type="submit" className="btn btn-sm btn-success">
                  Verify &amp; Save Email
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-light"
                  onClick={() => setEmailOtpStep(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
