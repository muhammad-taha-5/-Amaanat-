import { useState } from 'react';
import { formatPhone, readProofFile } from '../utils/storage.js';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

/**
 * Role-aware Urgent Blood SOS form shared by DonationModal and /category/blood:
 * - Donor: posts personal blood offer (blood group, 1-5 bags, city/area, phone, email).
 * - Recipient: posts hospital & blood-bank-verified request with stock confirmation, prescription slip,
 *   doctor contact, blood bank requisition receipt, and attendant contact.
 */
export default function BloodSosForm({ user, onSaveEntry }) {
  const isDonor = user.role === 'donor';

  const [donorForm, setDonorForm] = useState({
    bloodGroup: 'O+',
    bags: '1',
    cityArea: user.city || '',
    contactNumber: user.phone || '',
    email: user.email || '',
  });

  const [recipientForm, setRecipientForm] = useState({
    bloodGroup: 'O+',
    bags: '1',
    bloodBankNameAddress: '',
    bloodBankContact: '',
    stockConfirmed: false,
    doctorContact: '',
    attendantContact: user.phone || '',
    urgencyNote: '',
  });
  const [prescriptionSlip, setPrescriptionSlip] = useState(null);
  const [requisitionReceipt, setRequisitionReceipt] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const handlePhotoUpload = async (setter, e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setter(parsed);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback(null);

    try {
      if (isDonor) {
        const bags = Number(donorForm.bags);
        const title = `${donorForm.bloodGroup} Blood Offer (${bags} ${bags === 1 ? 'bag' : 'bags'})`;
        const details = `${donorForm.bloodGroup} • ${donorForm.cityArea.trim()} • ${donorForm.contactNumber.trim()}`;

        onSaveEntry({
          category: 'blood',
          type: 'donor',
          by: user.cnic,
          name: user.name,
          city: donorForm.cityArea.trim(),
          title,
          quantity: bags,
          details,
          bloodSos: {
            role: 'donor',
            bloodGroup: donorForm.bloodGroup,
            bags,
            remainingBags: bags,
            cityArea: donorForm.cityArea.trim(),
            contactNumber: donorForm.contactNumber.trim(),
            email: donorForm.email.trim(),
          },
          status: 'open',
        });

        setDonorForm((prev) => ({ ...prev, bags: '1' }));
        setFeedback({ type: 'success', text: 'Urgent Blood SOS offer posted!' });
      } else {
        if (!recipientForm.stockConfirmed) {
          setFeedback({ type: 'danger', text: 'Please confirm Blood Bank stock availability first.' });
          return;
        }
        if (!prescriptionSlip?.dataUrl) {
          setFeedback({ type: 'danger', text: "Doctor's Prescription Slip (.jpg/.png) is required." });
          return;
        }
        if (!requisitionReceipt?.dataUrl) {
          setFeedback({
            type: 'danger',
            text: 'Blood Bank Requisition / Stock Confirmation Receipt (.jpg/.png) is required.',
          });
          return;
        }

        const bags = Number(recipientForm.bags);
        const title = `Urgent ${recipientForm.bloodGroup} Needed (${bags} ${bags === 1 ? 'bag' : 'bags'})`;
        const details = `${recipientForm.bloodGroup} • ${recipientForm.bloodBankNameAddress.trim()} • ${recipientForm.urgencyNote.trim()}`;

        onSaveEntry({
          category: 'blood',
          type: 'receiver',
          by: user.cnic,
          name: user.name,
          city: user.city || '',
          title,
          quantity: bags,
          details,
          bloodSos: {
            role: 'receiver',
            bloodGroup: recipientForm.bloodGroup,
            bags,
            remainingBags: bags,
            bloodBankNameAddress: recipientForm.bloodBankNameAddress.trim(),
            bloodBankContact: recipientForm.bloodBankContact.trim(),
            stockConfirmed: true,
            doctorContact: recipientForm.doctorContact.trim(),
            attendantContact: recipientForm.attendantContact.trim(),
            urgencyNote: recipientForm.urgencyNote.trim(),
            prescriptionSlip,
            requisitionReceipt,
          },
          status: 'open',
        });

        setRecipientForm((prev) => ({
          ...prev,
          bags: '1',
          bloodBankNameAddress: '',
          bloodBankContact: '',
          stockConfirmed: false,
          doctorContact: '',
          urgencyNote: '',
        }));
        setPrescriptionSlip(null);
        setRequisitionReceipt(null);
        setFeedback({ type: 'success', text: 'Verified Urgent Blood SOS request posted!' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {feedback && <div className={`alert alert-${feedback.type} py-2 small`}>{feedback.text}</div>}

      {isDonor ? (
        <div className="row g-3">
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Blood Group *</label>
            <select
              className="form-select"
              value={donorForm.bloodGroup}
              onChange={(e) => setDonorForm({ ...donorForm, bloodGroup: e.target.value })}
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Available Bags / Units (1–5) *</label>
            <input
              className="form-control"
              type="number"
              min="1"
              max="5"
              required
              value={donorForm.bags}
              onChange={(e) => setDonorForm({ ...donorForm, bags: e.target.value })}
            />
          </div>
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">City &amp; Area *</label>
            <input
              className="form-control"
              type="text"
              required
              placeholder="e.g. Lahore, Model Town"
              value={donorForm.cityArea}
              onChange={(e) => setDonorForm({ ...donorForm, cityArea: e.target.value })}
            />
          </div>
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Donor Contact Number *</label>
            <input
              className="form-control"
              type="tel"
              required
              placeholder="03XX-XXXXXXX"
              value={donorForm.contactNumber}
              onChange={(e) => setDonorForm({ ...donorForm, contactNumber: formatPhone(e.target.value) })}
            />
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold">Donor Email *</label>
            <input
              className="form-control"
              type="email"
              required
              placeholder="name@example.com"
              value={donorForm.email}
              onChange={(e) => setDonorForm({ ...donorForm, email: e.target.value })}
            />
          </div>
          <div className="col-12">
            <button type="submit" className="btn btn-brand w-100">
              Post Blood Offer
            </button>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Required Blood Group *</label>
            <select
              className="form-select"
              value={recipientForm.bloodGroup}
              onChange={(e) => setRecipientForm({ ...recipientForm, bloodGroup: e.target.value })}
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Bags Needed (1–5) *</label>
            <input
              className="form-control"
              type="number"
              min="1"
              max="5"
              required
              value={recipientForm.bags}
              onChange={(e) => setRecipientForm({ ...recipientForm, bags: e.target.value })}
            />
          </div>

          <div className="col-12">
            <div className="border rounded p-3 bg-light">
              <strong className="small d-block text-danger mb-2">
                Blood Bank Verification Details (Mandatory)
              </strong>
              <div className="row g-2">
                <div className="col-12">
                  <label className="form-label small fw-semibold mb-1">
                    Blood Bank / Hospital Name &amp; Full Address *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="text"
                    required
                    placeholder="e.g. Jinnah Hospital Blood Bank, Maulana Shaukat Ali Rd, Lahore"
                    value={recipientForm.bloodBankNameAddress}
                    onChange={(e) =>
                      setRecipientForm({ ...recipientForm, bloodBankNameAddress: e.target.value })
                    }
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold mb-1">
                    Blood Bank Direct Contact Number *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="tel"
                    required
                    placeholder="e.g. 042-99231400 or 03XX-XXXXXXX"
                    value={recipientForm.bloodBankContact}
                    onChange={(e) =>
                      setRecipientForm({ ...recipientForm, bloodBankContact: e.target.value })
                    }
                  />
                </div>
                <div className="col-12 mt-2">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="blood-stock-confirm"
                      required
                      checked={recipientForm.stockConfirmed}
                      onChange={(e) =>
                        setRecipientForm({ ...recipientForm, stockConfirmed: e.target.checked })
                      }
                    />
                    <label className="form-check-label small" htmlFor="blood-stock-confirm">
                      I have contacted this Blood Bank and confirmed the required blood group is available / can be reserved
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-sm-6">
            <label className="form-label small fw-semibold">
              Doctor&apos;s Prescription Slip (.jpg/.png) *
            </label>
            <input
              className="form-control form-control-sm"
              type="file"
              accept=".jpg,.jpeg,.png"
              required={!prescriptionSlip}
              onChange={(e) => handlePhotoUpload(setPrescriptionSlip, e)}
            />
            {prescriptionSlip && (
              <span className="badge text-bg-success mt-1">{prescriptionSlip.fileName}</span>
            )}
          </div>

          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Doctor&apos;s Contact Number *</label>
            <input
              className="form-control form-control-sm"
              type="tel"
              required
              placeholder="03XX-XXXXXXX"
              value={recipientForm.doctorContact}
              onChange={(e) =>
                setRecipientForm({ ...recipientForm, doctorContact: formatPhone(e.target.value) })
              }
            />
          </div>

          <div className="col-12">
            <label className="form-label small fw-semibold">
              Blood Bank Requisition / Stock Confirmation Receipt (.jpg/.png) *
            </label>
            <input
              className="form-control form-control-sm"
              type="file"
              accept=".jpg,.jpeg,.png"
              required={!requisitionReceipt}
              onChange={(e) => handlePhotoUpload(setRequisitionReceipt, e)}
            />
            {requisitionReceipt && (
              <span className="badge text-bg-success mt-1">{requisitionReceipt.fileName}</span>
            )}
          </div>

          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Patient / Attendant Contact *</label>
            <input
              className="form-control"
              type="tel"
              required
              placeholder="03XX-XXXXXXX"
              value={recipientForm.attendantContact}
              onChange={(e) =>
                setRecipientForm({
                  ...recipientForm,
                  attendantContact: formatPhone(e.target.value),
                })
              }
            />
          </div>

          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Urgency / Note *</label>
            <input
              className="form-control"
              type="text"
              required
              placeholder="e.g. Surgery today 4 PM, ICU Ward 3"
              value={recipientForm.urgencyNote}
              onChange={(e) => setRecipientForm({ ...recipientForm, urgencyNote: e.target.value })}
            />
          </div>

          <div className="col-12">
            <button type="submit" className="btn btn-danger w-100 fw-semibold">
              Submit Verified Blood SOS Request
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
