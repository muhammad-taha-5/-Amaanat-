import NgoGuarantorSection from './NgoGuarantorSection.jsx';
import { formatCnic } from '../utils/storage.js';

const CNIC_PATTERN = '^\\d{5}-\\d{7}-\\d$';

/**
 * Structured Immediate Family Verification container used on Sign-Up:
 * - Father's & Mother's CNIC (mandatory unless parent-deceased fallback is enabled)
 * - Conditional NGO Guarantor proof panel
 * - Spouse's CNIC (optional) & dynamic Children CNICs
 */
export default function FamilyVerificationSection({
  form,
  onFieldChange,
  onToggleFallback,
  onGuarantorChange,
  onGuarantorFile,
  onChildChange,
  onAddChild,
  onRemoveChild,
}) {
  const fallbackOn = form.parentFallbackEnabled;
  const unavailableParent = form.guarantor.unavailableParent;
  const fatherRequired = !fallbackOn || unavailableParent === 'mother';
  const motherRequired = !fallbackOn || unavailableParent === 'father';

  return (
    <div className="border rounded-3 p-3 mb-3 bg-light">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <h2 className="h6 fw-bold mb-0 text-success">Immediate Family Verification</h2>
        <span className="badge text-bg-success">Shariah Anti-Fraud</span>
      </div>
      <p className="text-secondary small mb-3">
        Parent CNICs are required for lineage verification. Siblings, aunts, uncles, and cousins are not restricted.
      </p>

      <div className="row g-3">
        <div className="col-sm-6">
          <label className="form-label mb-1">
            Father&apos;s CNIC{' '}
            {fatherRequired ? (
              <span className="text-danger">*</span>
            ) : (
              <span className="text-secondary small">(Optional if unavailable)</span>
            )}
          </label>
          <input
            className="form-control"
            type="text"
            name="fatherCnic"
            placeholder="12345-1234567-1"
            pattern={CNIC_PATTERN}
            title="Enter Father's CNIC in XXXXX-XXXXXXX-X format"
            maxLength={15}
            required={fatherRequired}
            value={form.fatherCnic}
            onChange={onFieldChange}
          />
        </div>

        <div className="col-sm-6">
          <label className="form-label mb-1">
            Mother&apos;s CNIC{' '}
            {motherRequired ? (
              <span className="text-danger">*</span>
            ) : (
              <span className="text-secondary small">(Optional if unavailable)</span>
            )}
          </label>
          <input
            className="form-control"
            type="text"
            name="motherCnic"
            placeholder="12345-1234567-1"
            pattern={CNIC_PATTERN}
            title="Enter Mother's CNIC in XXXXX-XXXXXXX-X format"
            maxLength={15}
            required={motherRequired}
            value={form.motherCnic}
            onChange={onFieldChange}
          />
        </div>

        <div className="col-12">
          <div className="form-check border rounded p-2 px-3 bg-white">
            <input
              className="form-check-input ms-0 me-2"
              type="checkbox"
              id="parent-deceased-fallback"
              checked={form.parentFallbackEnabled}
              onChange={(e) => onToggleFallback(e.target.checked)}
            />
            <label className="form-check-label small fw-semibold" htmlFor="parent-deceased-fallback">
              Father / Mother is deceased or CNIC is unavailable (Requires NGO Manual Verification)
            </label>
          </div>

          {form.parentFallbackEnabled && (
            <NgoGuarantorSection
              applicantCnic={form.cnic}
              role={form.role}
              guarantor={form.guarantor}
              onChange={onGuarantorChange}
              onFileUpload={onGuarantorFile}
            />
          )}
        </div>

        <div className="col-12">
          <label className="form-label mb-1">
            Spouse&apos;s CNIC <span className="text-secondary small">(Optional - Required if married)</span>
          </label>
          <input
            className="form-control"
            type="text"
            name="spouseCnic"
            placeholder="12345-1234567-1"
            pattern={CNIC_PATTERN}
            title="Enter Spouse's CNIC in XXXXX-XXXXXXX-X format"
            maxLength={15}
            value={form.spouseCnic}
            onChange={onFieldChange}
          />
        </div>

        <div className="col-12">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="form-label mb-0">
              Children&apos;s CNIC(s) <span className="text-secondary small">(Optional - Adult children)</span>
            </span>
            <button type="button" className="btn btn-sm btn-outline-success" onClick={onAddChild}>
              + Add Child CNIC
            </button>
          </div>

          {form.childrenCnics.length === 0 && (
            <p className="text-secondary small mb-0">No child CNICs added.</p>
          )}

          {form.childrenCnics.map((childCnic, index) => (
            <div className="input-group mb-2" key={index}>
              <input
                className="form-control"
                type="text"
                placeholder={`Child #${index + 1} CNIC (12345-1234567-1)`}
                pattern={CNIC_PATTERN}
                title="Enter Child's CNIC in XXXXX-XXXXXXX-X format"
                maxLength={15}
                required
                value={childCnic}
                onChange={(e) => onChildChange(index, formatCnic(e.target.value))}
              />
              <button
                type="button"
                className="btn btn-outline-danger"
                onClick={() => onRemoveChild(index)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
