import { useState } from 'react';

/**
 * Reusable 6-digit OTP verification modal for Sign-Up and security actions.
 */
export default function OtpVerificationModal({
  title = '6-Digit OTP Verification',
  targetLabel,
  expectedOtp,
  submitLabel = 'Verify & Continue',
  onVerify,
  onClose,
}) {
  const [enteredOtp, setEnteredOtp] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (enteredOtp.trim() !== expectedOtp) {
      setError('Invalid 6-digit OTP code. Please try again.');
      return;
    }
    setError('');
    await onVerify();
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      role="dialog"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
      onClick={onClose}
    >
      <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header" style={{ background: '#0F5132', color: '#fff' }}>
            <h2 className="modal-title h5 mb-0">{title}</h2>
            <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={onClose} />
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              <p className="small text-secondary mb-2">
                Enter the 6-digit verification code sent to <strong>{targetLabel}</strong>.
              </p>
              <div className="alert alert-info py-2 small">
                Demo OTP Code: <strong>{expectedOtp}</strong>
              </div>
              {error && <div className="alert alert-danger py-2 small">{error}</div>}
              <label className="form-label small fw-semibold">6-Digit OTP</label>
              <input
                className="form-control text-center fs-5 fw-bold"
                type="text"
                inputMode="numeric"
                maxLength={6}
                pattern="^\d{6}$"
                placeholder="123456"
                required
                value={enteredOtp}
                onChange={(e) => {
                  setEnteredOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
              />
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-light" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-brand">
                {submitLabel}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
