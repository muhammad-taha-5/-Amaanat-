import { useState } from 'react';
import { cleanCnic, formatCnic, formatPhone, readProofFile } from '../utils/storage.js';

const CNIC_PATTERN = '^\\d{5}-\\d{7}-\\d$';

/**
 * Conditional sub-panel revealed on Sign-Up when a parent is deceased
 * or their CNIC is unavailable. Collects documentary proof + Mosque Imam guarantor.
 */
export default function NgoGuarantorSection({
  applicantCnic,
  role,
  guarantor,
  onChange,
  onFileUpload,
}) {
  const [fileError, setFileError] = useState('');

  const handleFile = async (field, e) => {
    setFileError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file);
      onFileUpload(field, parsed);
    } catch (err) {
      setFileError(err.message);
      e.target.value = '';
    }
  };

  const imamMatchesSelf =
    cleanCnic(applicantCnic).length === 13 &&
    cleanCnic(guarantor.imamCnic) === cleanCnic(applicantCnic);

  return (
    <div className="border border-warning rounded-3 p-3 mt-3 bg-white">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h3 className="h6 fw-bold text-dark mb-0">
          Mandatory NGO Verification &amp; Guarantor Proof
        </h3>
        <span className="badge text-bg-warning">Status: PENDING_NGO_VERIFICATION</span>
      </div>

      <p className="text-secondary small mb-3">
        {role === 'receiver'
          ? 'Required for Zakat Recipients when a parent is deceased or CNIC is unavailable. Zakat claims stay locked until an NGO Admin verifies these documents.'
          : 'Your account will remain in PENDING_NGO_VERIFICATION until an NGO Admin reviews your submitted proof.'}
      </p>

      {fileError && <div className="alert alert-danger py-2 small">{fileError}</div>}

      <div className="mb-3">
        <label className="form-label mb-1">
          Which parent is deceased or CNIC unavailable? <span className="text-danger">*</span>
        </label>
        <select
          className="form-select"
          name="unavailableParent"
          value={guarantor.unavailableParent}
          onChange={onChange}
        >
          <option value="father">Father is deceased / CNIC unavailable</option>
          <option value="mother">Mother is deceased / CNIC unavailable</option>
          <option value="both">Both parents are deceased / CNICs unavailable</option>
        </select>
      </div>

      <div className="mb-3">
        <label className="form-label mb-1">
          Official Documentary Proof <span className="text-danger">*</span>
        </label>
        <input
          className="form-control"
          type="file"
          accept=".jpg,.jpeg,.png,.pdf"
          required={!guarantor.officialDocument}
          onChange={(e) => handleFile('officialDocument', e)}
        />
        <small className="text-secondary d-block mt-1">
          Upload Union Council Death Certificate, Burial Slip, or Applicant CNIC Back / B-Form / FRC (.jpg, .png, .pdf).
        </small>
        {guarantor.officialDocument && (
          <span className="badge text-bg-success mt-1">
            Attached: {guarantor.officialDocument.fileName}
          </span>
        )}
      </div>

      <hr className="my-3" />
      <h4 className="h6 fw-bold mb-2">
        Registered Local Mosque Imam / Nikah Khawan Guarantor
      </h4>

      <div className="row g-3">
        <div className="col-sm-6">
          <label className="form-label mb-1">
            Imam / Nikah Khawan Full Name <span className="text-danger">*</span>
          </label>
          <input
            className="form-control"
            type="text"
            name="imamName"
            placeholder="e.g. Maulana / Qari Muhammad Tariq"
            required
            value={guarantor.imamName}
            onChange={onChange}
          />
        </div>

        <div className="col-sm-6">
          <label className="form-label mb-1">
            Imam&apos;s 13-Digit CNIC <span className="text-danger">*</span>
          </label>
          <input
            className={`form-control ${imamMatchesSelf ? 'is-invalid' : ''}`}
            type="text"
            name="imamCnic"
            placeholder="12345-1234567-1"
            pattern={CNIC_PATTERN}
            title="Enter Imam's CNIC in XXXXX-XXXXXXX-X format"
            maxLength={15}
            required
            value={guarantor.imamCnic}
            onChange={(e) =>
              onChange({ target: { name: 'imamCnic', value: formatCnic(e.target.value) } })
            }
          />
          {imamMatchesSelf && (
            <div className="invalid-feedback">
              Imam&apos;s CNIC cannot match your own CNIC.
            </div>
          )}
        </div>

        <div className="col-sm-6">
          <label className="form-label mb-1">
            Mosque / Nikah Khawan Reg. No. <span className="text-danger">*</span>
          </label>
          <input
            className="form-control"
            type="text"
            name="mosqueRegNumber"
            placeholder="e.g. NK-LHR-4092"
            required
            value={guarantor.mosqueRegNumber}
            onChange={onChange}
          />
        </div>

        <div className="col-sm-6">
          <label className="form-label mb-1">
            Imam&apos;s Active Phone <span className="text-danger">*</span>
          </label>
          <input
            className="form-control"
            type="tel"
            name="imamPhone"
            placeholder="03XX-XXXXXXX"
            pattern="^03\d{2}-\d{7}$"
            title="Enter active phone in 03XX-XXXXXXX format"
            maxLength={12}
            required
            value={guarantor.imamPhone}
            onChange={(e) =>
              onChange({ target: { name: 'imamPhone', value: formatPhone(e.target.value) } })
            }
          />
        </div>

        <div className="col-12">
          <label className="form-label mb-1">
            Mosque Name &amp; Full Address <span className="text-danger">*</span>
          </label>
          <input
            className="form-control"
            type="text"
            name="mosqueAddress"
            placeholder="e.g. Jamia Masjid Al-Noor, Block C, Model Town, Lahore"
            required
            value={guarantor.mosqueAddress}
            onChange={onChange}
          />
        </div>

        <div className="col-12">
          <label className="form-label mb-1">
            Signed &amp; Stamped Verification Letter <span className="text-danger">*</span>
          </label>
          <input
            className="form-control"
            type="file"
            accept=".jpg,.jpeg,.png,.pdf"
            required={!guarantor.signedLetter}
            onChange={(e) => handleFile('signedLetter', e)}
          />
          <small className="text-secondary d-block mt-1">
            Upload written verification note with the Imam&apos;s signature &amp; mosque stamp confirming parent&apos;s death and Zakat eligibility (.jpg, .png, .pdf).
          </small>
          {guarantor.signedLetter && (
            <span className="badge text-bg-success mt-1">
              Attached: {guarantor.signedLetter.fileName}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

