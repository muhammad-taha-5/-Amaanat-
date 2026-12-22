import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import FamilyVerificationSection from '../components/FamilyVerificationSection.jsx';
import OtpVerificationModal from '../components/OtpVerificationModal.jsx';
import { formatCnic, formatPhone, readProofFile } from '../utils/storage.js';

const CNIC_PATTERN = '^\\d{5}-\\d{7}-\\d$';

const emptyGuarantor = {
  unavailableParent: 'father',
  officialDocument: null,
  imamName: '',
  imamCnic: '',
  mosqueRegNumber: '',
  mosqueAddress: '',
  imamPhone: '',
  signedLetter: null,
};

const emptyForm = {
  name: '',
  email: '',
  password: '',
  cnic: '',
  phone: '',
  city: '',
  role: 'donor',
  isSyed: false,
  paymentMethod: 'jazzcash',
  accountNumber: '',
  cnicFront: null,
  cnicBack: null,
  fatherCnic: '',
  motherCnic: '',
  spouseCnic: '',
  childrenCnics: [],
  parentFallbackEnabled: false,
  guarantor: emptyGuarantor,
  acceptedTerms: false,
  nonSyedConfirmed: false,
};

export default function Signup() {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [expectedOtp, setExpectedOtp] = useState(null);
  const { validateSignup, signup } = useAuth();
  const navigate = useNavigate();

  const cnicFields = new Set(['cnic', 'fatherCnic', 'motherCnic', 'spouseCnic']);
  const requiresCnicPhotos = form.role === 'receiver' || form.role === 'volunteer';

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let nextValue = type === 'checkbox' ? checked : value;
    if (cnicFields.has(name)) nextValue = formatCnic(value);
    if (name === 'phone') nextValue = formatPhone(value);
    if (name === 'accountNumber') {
      nextValue = form.paymentMethod === 'bank'
        ? value.replace(/\s+/g, '').toUpperCase()
        : formatPhone(value);
    }
    setForm((prev) => ({
      ...prev,
      [name]: nextValue,
      ...(name === 'paymentMethod' ? { accountNumber: '' } : {}),
    }));
  };

  const handleCnicUpload = async (field, e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file);
      setForm((prev) => ({ ...prev, [field]: parsed }));
    } catch (err) {
      setError(err.message);
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    try {
      validateSignup(form);
      setExpectedOtp(String(Math.floor(100000 + Math.random() * 900000)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleVerifyOtp = async () => {
    try {
      await signup(form);
      setExpectedOtp(null);
      navigate('/dashboard');
    } catch (err) {
      setExpectedOtp(null);
      setError(err.message);
    }
  };

  return (
    <>
      <form className="form-box" style={{ maxWidth: '650px' }} onSubmit={handleSubmit}>
        <h1 className="h3 mb-1">Create your account</h1>
        <p className="text-secondary small mb-3">
          Every user is verified by CNIC and immediate lineage to protect Zakat integrity.
        </p>

        {error && <div className="alert alert-danger">{error}</div>}

        <div className="mb-3">
          <label className="form-label mb-1">I want to join as *</label>
          <select className="form-select" name="role" value={form.role} onChange={handleChange}>
            <option value="donor">Donor</option>
            <option value="receiver">Recipient (Receiver)</option>
            <option value="volunteer">Volunteer</option>
          </select>
        </div>

        <div className="row g-3 mb-3">
          <div className="col-sm-6">
            <label className="form-label mb-1">Full name *</label>
            <input className="form-control" name="name" required value={form.name} onChange={handleChange} />
          </div>
          <div className="col-sm-6">
            <label className="form-label mb-1">Email *</label>
            <input className="form-control" type="email" name="email" required value={form.email} onChange={handleChange} />
          </div>
          <div className="col-sm-6">
            <label className="form-label mb-1">Your CNIC (13 digits) *</label>
            <input
              className="form-control"
              type="text"
              name="cnic"
              placeholder="12345-1234567-1"
              pattern={CNIC_PATTERN}
              title="Enter CNIC in XXXXX-XXXXXXX-X format"
              maxLength={15}
              required
              value={form.cnic}
              onChange={handleChange}
            />
          </div>
          <div className="col-sm-6">
            <label className="form-label mb-1">Password (8+ characters) *</label>
            <input className="form-control" type="password" name="password" minLength={8} required value={form.password} onChange={handleChange} />
          </div>

          <div className="col-sm-6">
            <label className="form-label mb-1">
              CNIC Front {requiresCnicPhotos ? <span className="text-danger">*</span> : <span className="text-secondary small">(Optional)</span>}
            </label>
            <input
              className="form-control"
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              required={requiresCnicPhotos && !form.cnicFront}
              onChange={(e) => handleCnicUpload('cnicFront', e)}
            />
            {form.cnicFront && <span className="badge text-bg-success mt-1">{form.cnicFront.fileName}</span>}
          </div>

          <div className="col-sm-6">
            <label className="form-label mb-1">
              CNIC Back {requiresCnicPhotos ? <span className="text-danger">*</span> : <span className="text-secondary small">(Optional)</span>}
            </label>
            <input
              className="form-control"
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              required={requiresCnicPhotos && !form.cnicBack}
              onChange={(e) => handleCnicUpload('cnicBack', e)}
            />
            {form.cnicBack && <span className="badge text-bg-success mt-1">{form.cnicBack.fileName}</span>}
          </div>

          <div className="col-sm-6">
            <label className="form-label mb-1">Phone number *</label>
            <input className="form-control" type="tel" name="phone" placeholder="03XX-XXXXXXX" required value={form.phone} onChange={handleChange} />
          </div>
          <div className="col-sm-6">
            <label className="form-label mb-1">City *</label>
            <input className="form-control" type="text" name="city" placeholder="e.g. Lahore" required value={form.city} onChange={handleChange} />
          </div>
        </div>

        {form.role === 'receiver' && (
          <div className="border rounded-3 p-3 mb-3 bg-light">
            <div className="mb-3">
              <label className="form-label small fw-bold mb-1">
                Are you from a Syed / Hashmi family? <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                name="isSyed"
                value={form.isSyed ? 'yes' : 'no'}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    isSyed: e.target.value === 'yes',
                    nonSyedConfirmed: e.target.value === 'yes' ? false : prev.nonSyedConfirmed,
                  }))
                }
              >
                <option value="no">No &mdash; Non-Syed (Eligible for Zakat if below Nisab)</option>
                <option value="yes">Yes &mdash; Syed / Hashmi (Eligible for General Sadaqah only)</option>
              </select>
            </div>

            <h2 className="h6 fw-bold mb-1 text-success">Recipient Verified Payment Account *</h2>
            <p className="text-secondary small mb-2">
              Required so Donors can send Zakat / Medical funds directly to an account linked to your CNIC.
            </p>
            <div className="row g-2">
              <div className="col-sm-5">
                <label className="form-label small fw-semibold mb-1">Payment Method *</label>
                <select
                  className="form-select"
                  name="paymentMethod"
                  value={form.paymentMethod}
                  onChange={handleChange}
                >
                  <option value="jazzcash">JazzCash</option>
                  <option value="easypaisa">EasyPaisa</option>
                  <option value="bank">Bank IBAN</option>
                </select>
              </div>
              <div className="col-sm-7">
                <label className="form-label small fw-semibold mb-1">
                  {form.paymentMethod === 'bank' ? 'Pakistani Bank IBAN (24 chars) *' : 'Mobile Account Number (03XX-XXXXXXX) *'}
                </label>
                <input
                  className="form-control"
                  type="text"
                  name="accountNumber"
                  required
                  maxLength={form.paymentMethod === 'bank' ? 24 : 12}
                  placeholder={form.paymentMethod === 'bank' ? 'PK36SCBL0000001123456702' : '03XX-XXXXXXX'}
                  value={form.accountNumber}
                  onChange={handleChange}
                />
              </div>
            </div>
          </div>
        )}

        <FamilyVerificationSection
          form={form}
          onFieldChange={handleChange}
          onToggleFallback={(checked) => setForm((prev) => ({ ...prev, parentFallbackEnabled: checked }))}
          onGuarantorChange={(e) =>
            setForm((prev) => ({ ...prev, guarantor: { ...prev.guarantor, [e.target.name]: e.target.value } }))
          }
          onGuarantorFile={(field, fileData) =>
            setForm((prev) => ({ ...prev, guarantor: { ...prev.guarantor, [field]: fileData } }))
          }
          onChildChange={(index, value) =>
            setForm((prev) => ({
              ...prev,
              childrenCnics: prev.childrenCnics.map((item, i) => (i === index ? value : item)),
            }))
          }
          onAddChild={() => setForm((prev) => ({ ...prev, childrenCnics: [...prev.childrenCnics, ''] }))}
          onRemoveChild={(index) =>
            setForm((prev) => ({ ...prev, childrenCnics: prev.childrenCnics.filter((_, i) => i !== index) }))
          }
        />

        <div className="form-check border rounded p-2 px-3 mb-2 bg-light">
          <input
            className="form-check-input ms-0 me-2"
            type="checkbox"
            id="signup-terms-check"
            name="acceptedTerms"
            required
            checked={form.acceptedTerms}
            onChange={handleChange}
          />
          <label className="form-check-label small" htmlFor="signup-terms-check">
            <strong>Shariah &amp; Legal Terms Declaration *:</strong> I agree to Amaanat&apos;s Shariah &amp; Legal Terms and confirm all CNIC and family information is truthful.
          </label>
        </div>

        {form.role === 'receiver' && !form.isSyed && (
          <div className="form-check border rounded p-2 px-3 mb-3 bg-light">
            <input
              className="form-check-input ms-0 me-2"
              type="checkbox"
              id="signup-nonsyed-check"
              name="nonSyedConfirmed"
              required
              checked={form.nonSyedConfirmed}
              onChange={handleChange}
            />
            <label className="form-check-label small" htmlFor="signup-nonsyed-check">
              <strong>Zakat Eligibility &amp; Non-Syed Declaration *:</strong> I confirm I do not belong to the Syed / Hashmi family and meet the Zakat Nisab eligibility criteria.
            </label>
          </div>
        )}

        <button className="btn btn-brand w-100 mt-2">Sign up</button>
        <p className="mt-3 mb-0">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>

      {expectedOtp && (
        <OtpVerificationModal
          targetLabel={form.phone}
          expectedOtp={expectedOtp}
          submitLabel="Verify & Activate Account"
          onVerify={handleVerifyOtp}
          onClose={() => setExpectedOtp(null)}
        />
      )}
    </>
  );
}
