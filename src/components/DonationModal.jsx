import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import BloodSosForm from './BloodSosForm.jsx';
import FoodRationRequestForm from './FoodRationRequestForm.jsx';
import FoodRationDonorForm from './FoodRationDonorForm.jsx';
import ClothesRequestForm from './ClothesRequestForm.jsx';
import ClothesDonorForm from './ClothesDonorForm.jsx';
import MedicalRequestForm from './MedicalRequestForm.jsx';
import MedicalDonorForm from './MedicalDonorForm.jsx';
import {
  CLOTHES_KITS,
  isPhysicalCategory,
  load,
  MEDICAL_CARE_TYPES,
  RATION_KITS,
  readProofFile,
  save,
} from '../utils/storage.js';
import { checkBidirectionalZakatBlock, checkHiddenFamilyWealth } from '../utils/zakatRules.js';

/**
 * Modal for posting a donation offer (Donor) or aid request (Recipient)
 * directly from a category card on the Home page.
 */
export default function DonationModal({ category, onClose }) {
  const { user, updateUser } = useAuth();
  const [quantity, setQuantity] = useState('');
  const [details, setDetails] = useState('');
  const [syedChecked, setSyedChecked] = useState(() => Boolean(user?.shariahDeclared));
  const [medicalFundType, setMedicalFundType] = useState('sadaqah'); // 'sadaqah' | 'zakat'
  const [medicalProof, setMedicalProof] = useState(null);
  const [zakatOnlyFilter, setZakatOnlyFilter] = useState(false);
  const [rationForm, setRationForm] = useState({
    kitId: 'standard_family',
    kitsCount: '1',
    includeInfantPack: false,
    cityArea: user?.city || '',
  });
  const [clothesForm, setClothesForm] = useState({
    kitId: 'adult_seasonal',
    packsCount: '1',
    sizeRange: 'M–L / Ages 5–12',
    season: 'Winter',
    cityArea: user?.city || '',
  });
  const [medicalForm, setMedicalForm] = useState({
    careTypeId: 'prescription_medicines',
    amountPkr: '',
    hospitalName: '',
    cityArea: user?.city || '',
  });
  const [entriesState, setEntriesState] = useState(() => load('entries'));
  const [feedback, setFeedback] = useState(null);

  if (!category || !user) return null;

  const isDonor = user.role === 'donor';
  const isVolunteer = user.role === 'volunteer';
  const isZakat = category.id === 'zakat';
  const isMedical = category.id === 'medical';
  const isBlood = category.id === 'blood';
  const isFood = category.id === 'food';
  const isClothes = category.id === 'clothes';
  const isPhysical = isPhysicalCategory(category.id);
  const isPendingNgo = user.accountStatus === 'PENDING_NGO_VERIFICATION';
  const isRejectedNgo = user.accountStatus === 'REJECTED_NGO_VERIFICATION';
  const users = load('users');
  const entries = entriesState;
  const liveWealth =
    (isZakat || (isMedical && medicalFundType === 'zakat')) && !isDonor
      ? checkHiddenFamilyWealth(user, users, entries)
      : { flagged: false, reason: '' };
  const isFlagged = Boolean(user.reviewFlag?.flagged || liveWealth.flagged);
  const requiresZakatRules = isZakat || (isMedical && medicalFundType === 'zakat');
  const isZakatBlocked =
    requiresZakatRules && (isPendingNgo || isRejectedNgo || (!isDonor && isFlagged));

  const handleMedicalProofUpload = async (e) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file);
      setMedicalProof(parsed);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback(null);

    if (requiresZakatRules && (isPendingNgo || isRejectedNgo)) {
      setFeedback({
        type: 'danger',
        text: 'Account is PENDING_NGO_VERIFICATION. Zakat actions are locked until NGO Admin approval.',
      });
      return;
    }

    if (requiresZakatRules && !isDonor) {
      if (isFlagged) {
        setFeedback({ type: 'danger', text: user.reviewFlag?.reason || liveWealth.reason });
        return;
      }
      if (!user.zakatEligibility?.eligible) {
        setFeedback({
          type: 'warning',
          text: 'Please complete the Zakat Eligibility check first to verify you are below Nisab.',
        });
        return;
      }
      if (!syedChecked) {
        setFeedback({
          type: 'danger',
          text: 'Please confirm the non-Syed / Hashmi Shariah declaration before applying for Zakat.',
        });
        return;
      }
      if (isMedical && !medicalProof?.dataUrl) {
        setFeedback({
          type: 'danger',
          text: 'Verified doctor prescription or hospital bill upload is mandatory to request Zakat funds for Medical Aid.',
        });
        return;
      }
      if (!user.shariahDeclared) {
        updateUser({ shariahDeclared: true });
      }
    }

    const medicalZakatQualified =
      isMedical &&
      !isDonor &&
      medicalFundType === 'zakat' &&
      Boolean(user.zakatEligibility?.eligible) &&
      syedChecked &&
      Boolean(medicalProof?.dataUrl);

    const selectedKit = RATION_KITS.find((k) => k.id === rationForm.kitId) || RATION_KITS[0];
    const selectedClothesKit = CLOTHES_KITS.find((k) => k.id === clothesForm.kitId) || CLOTHES_KITS[0];
    const selectedMedicalType =
      MEDICAL_CARE_TYPES.find((m) => m.id === medicalForm.careTypeId) || MEDICAL_CARE_TYPES[0];
    const kitsCount = isFood
      ? Number(rationForm.kitsCount)
      : isClothes
      ? Number(clothesForm.packsCount)
      : isMedical
      ? Number(medicalForm.amountPkr)
      : Number(quantity);
    const cityValue = isFood
      ? rationForm.cityArea.trim()
      : isClothes
      ? clothesForm.cityArea.trim()
      : isMedical
      ? medicalForm.cityArea.trim()
      : user.city || '';
    const titleValue = isFood
      ? `${kitsCount}x ${selectedKit.label}${rationForm.includeInfantPack ? ' + Infant Pack' : ''}`
      : isClothes
      ? `${kitsCount}x ${selectedClothesKit.label}`
      : isMedical
      ? `${selectedMedicalType.label} — ${medicalForm.hospitalName.trim()}`
      : undefined;
    const detailsValue = isFood
      ? `${kitsCount} ${selectedKit.label}${rationForm.includeInfantPack ? ' + Infant & Child Nutrition Pack' : ''} • ${cityValue}`
      : isClothes
      ? `${kitsCount} ${selectedClothesKit.label} (${clothesForm.sizeRange}, ${clothesForm.season}) • ${cityValue}`
      : isMedical
      ? `${selectedMedicalType.label} • ${medicalForm.hospitalName.trim()} • ${cityValue}${details.trim() ? ` — ${details.trim()}` : ''}`
      : details.trim();

    const nextEntries = [
      ...entries,
      {
        key: Date.now(),
        category: category.id,
        type: user.role,
        by: user.cnic,
        name: user.name,
        city: cityValue,
        title: titleValue,
        quantity: kitsCount,
        goalAmount: isMedical ? kitsCount : undefined,
        confirmedAmount: isMedical ? 0 : undefined,
        pendingAmount: isMedical ? 0 : undefined,
        remainingPacks: isClothes ? kitsCount : undefined,
        details: detailsValue,
        rationKit: isFood
          ? {
              kitId: selectedKit.id,
              kitLabel: selectedKit.label,
              contents: selectedKit.contents,
              kitsCount,
              remainingKits: kitsCount,
              includeInfantPack: Boolean(rationForm.includeInfantPack),
              cityArea: cityValue,
            }
          : undefined,
        clothesKit: isClothes
          ? {
              kitId: selectedClothesKit.id,
              kitLabel: selectedClothesKit.label,
              contents: selectedClothesKit.contents,
              packsCount: kitsCount,
              remainingPacks: kitsCount,
              sizeRange: clothesForm.sizeRange.trim(),
              season: clothesForm.season,
              cityArea: cityValue,
              condition: isDonor ? 'Brand New' : 'Brand New / Gently Used',
            }
          : undefined,
        medicalAid: isMedical
          ? {
              careTypeId: selectedMedicalType.id,
              careTypeLabel: selectedMedicalType.label,
              contents: selectedMedicalType.contents,
              hospitalName: medicalForm.hospitalName.trim(),
              cityArea: cityValue,
              fulfillmentMode: selectedMedicalType.defaultWeightKg > 0 ? 'both' : 'funds',
              estimatedWeightKg: selectedMedicalType.defaultWeightKg,
              zakatEligible: !isDonor ? medicalZakatQualified : false,
              prescriptionProof: medicalProof || null,
            }
          : undefined,
        fundType: isMedical ? medicalFundType : undefined,
        zakatEligible: isMedical && !isDonor ? medicalZakatQualified : undefined,
        medicalProof: isMedical ? medicalProof : undefined,
        shariahDeclared: requiresZakatRules && !isDonor ? syedChecked : undefined,
        status: 'open',
      },
    ];

    save('entries', nextEntries);
    setEntriesState(nextEntries);
    setQuantity('');
    setDetails('');
    setMedicalProof(null);
    setRationForm((prev) => ({ ...prev, kitsCount: '1', includeInfantPack: false }));
    setClothesForm((prev) => ({ ...prev, packsCount: '1' }));
    setMedicalForm({
      careTypeId: 'prescription_medicines',
      amountPkr: '',
      hospitalName: '',
      cityArea: user?.city || '',
    });
    setFeedback({
      type: 'success',
      text: isDonor
        ? `Your ${category.title} donation offer has been posted!`
        : `Your ${category.title} request has been submitted!`,
    });
  };

  // Medical cases visible to Donors inside modal (filterable by Zakat Eligible)
  const medicalCases = isMedical
    ? entries.filter((x) => {
        if (x.category !== 'medical' || x.type !== 'receiver' || x.status !== 'open') return false;
        if (zakatOnlyFilter && !x.zakatEligible) return false;
        return true;
      })
    : [];

  const handleDonateToMedicalCase = (entry) => {
    setFeedback(null);
    if (entry.zakatEligible && medicalFundType === 'zakat') {
      const recipientUser = users.find((u) => u.cnic === entry.by);
      const block = checkBidirectionalZakatBlock(user, recipientUser);
      if (block.blocked) {
        setFeedback({ type: 'danger', text: block.reason });
        return;
      }
    }
    const next = entries.map((x) =>
      x.key === entry.key
        ? { ...x, status: `matched with ${user.name}`, matchedBy: user.cnic, matchedName: user.name }
        : x
    );
    save('entries', next);
    setEntriesState(next);
    setFeedback({ type: 'success', text: `Matched your medical donation with ${entry.name}!` });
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
            <h2 className="modal-title h5 mb-0">
              {category.icon} {category.title}
            </h2>
            <button
              type="button"
              className="btn-close btn-close-white"
              aria-label="Close"
              onClick={onClose}
            />
          </div>

          {isBlood && !isVolunteer ? (
            <div className="modal-body">
              <p className="text-secondary small mb-3">
                {category.tag} &bull; Logged in as <strong>{user.name}</strong> ({user.role})
              </p>
              <BloodSosForm
                user={user}
                onSaveEntry={(entryPayload) => {
                  const next = [{ key: Date.now(), ...entryPayload }, ...entries];
                  save('entries', next);
                  setEntriesState(next);
                }}
              />
              <div className="d-flex justify-content-between align-items-center border-top pt-3 mt-3">
                <Link
                  to="/category/blood"
                  className="btn btn-sm btn-outline-success"
                  onClick={onClose}
                >
                  Open Full Urgent Blood SOS Page
                </Link>
                <button type="button" className="btn btn-sm btn-light" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>
          ) : isFood && !isVolunteer ? (
            <div className="modal-body">
              <p className="text-secondary small mb-3">
                {category.tag} &bull; Logged in as <strong>{user.name}</strong> ({user.role})
              </p>
              {isDonor ? (
                <FoodRationDonorForm
                  user={user}
                  submitLabel="Publish Ration Drive"
                  onSaveEntry={(entryPayload) => {
                    const next = [{ key: Date.now(), ...entryPayload }, ...entries];
                    save('entries', next);
                    setEntriesState(next);
                  }}
                />
              ) : (
                <FoodRationRequestForm
                  user={user}
                  submitLabel="Post Ration Request"
                  onSaveEntry={(entryPayload) => {
                    const next = [{ key: Date.now(), ...entryPayload }, ...entries];
                    save('entries', next);
                    setEntriesState(next);
                  }}
                />
              )}
              <div className="d-flex justify-content-between align-items-center border-top pt-3 mt-3">
                <Link
                  to="/category/food"
                  className="btn btn-sm btn-outline-success"
                  onClick={onClose}
                >
                  Open Full Food &amp; Ration Page
                </Link>
                <button type="button" className="btn btn-sm btn-light" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>
          ) : isClothes && !isVolunteer ? (
            <div className="modal-body">
              <p className="text-secondary small mb-3">
                {category.tag} &bull; Logged in as <strong>{user.name}</strong> ({user.role})
              </p>
              {isDonor ? (
                <ClothesDonorForm
                  user={user}
                  submitLabel="Publish Wardrobe Offer"
                  onSaveEntry={(entryPayload) => {
                    const next = [{ key: Date.now(), ...entryPayload }, ...entries];
                    save('entries', next);
                    setEntriesState(next);
                  }}
                />
              ) : (
                <ClothesRequestForm
                  user={user}
                  submitLabel="Post Clothes Request"
                  onSaveEntry={(entryPayload) => {
                    const next = [{ key: Date.now(), ...entryPayload }, ...entries];
                    save('entries', next);
                    setEntriesState(next);
                  }}
                />
              )}
              <div className="d-flex justify-content-between align-items-center border-top pt-3 mt-3">
                <Link
                  to="/category/clothes"
                  className="btn btn-sm btn-outline-success"
                  onClick={onClose}
                >
                  Open Full Clothes &amp; Essentials Page
                </Link>
                <button type="button" className="btn btn-sm btn-light" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>
          ) : isMedical && !isVolunteer ? (
            <div className="modal-body">
              <p className="text-secondary small mb-3">
                {category.tag} &bull; Logged in as <strong>{user.name}</strong> ({user.role})
              </p>
              {isDonor ? (
                <MedicalDonorForm
                  user={user}
                  submitLabel="Publish Medicine / Equipment Drive"
                  onSaveEntry={(entryPayload) => {
                    const next = [{ key: Date.now(), ...entryPayload }, ...entries];
                    save('entries', next);
                    setEntriesState(next);
                  }}
                />
              ) : (
                <MedicalRequestForm
                  user={user}
                  submitLabel="Post Verified Medical Request"
                  onSaveEntry={(entryPayload) => {
                    const next = [{ key: Date.now(), ...entryPayload }, ...entries];
                    save('entries', next);
                    setEntriesState(next);
                  }}
                />
              )}
              <div className="d-flex justify-content-between align-items-center border-top pt-3 mt-3">
                <Link
                  to="/category/medical"
                  className="btn btn-sm btn-outline-success"
                  onClick={onClose}
                >
                  Open Full Medical &amp; Medicine Aid Page
                </Link>
                <button type="button" className="btn btn-sm btn-light" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
            <div className="modal-body">
              <p className="text-secondary small mb-3">
                {category.tag} &bull; Logged in as <strong>{user.name}</strong> ({user.role})
              </p>

              {isVolunteer ? (
                <div className="alert alert-info small mb-0">
                  {isPhysical ? (
                    <>
                      <strong>Volunteer Delivery Mode:</strong> Volunteers do not post offers/requests here. Open the full{' '}
                      <strong>{category.title}</strong> page to pick up matched physical donations and verify Chain of Custody.
                    </>
                  ) : isMedical ? (
                    <>
                      <div className="mb-3">
                        <label className="form-label fw-semibold small">Medical Care Type *</label>
                        <select
                          className="form-select"
                          value={medicalForm.careTypeId}
                          onChange={(e) => setMedicalForm({ ...medicalForm, careTypeId: e.target.value })}
                        >
                          {MEDICAL_CARE_TYPES.map((care) => (
                            <option key={care.id} value={care.id}>
                              {care.label}
                            </option>
                          ))}
                        </select>
                        <small className="text-secondary d-block mt-1">
                          {(MEDICAL_CARE_TYPES.find((m) => m.id === medicalForm.careTypeId) || MEDICAL_CARE_TYPES[0]).contents}
                        </small>
                      </div>

                      <div className="row g-2 mb-3">
                        <div className="col-sm-5">
                          <label className="form-label fw-semibold small">Required Amount (PKR) *</label>
                          <input
                            className="form-control"
                            type="number"
                            min="500"
                            required
                            placeholder="e.g. 8500"
                            value={medicalForm.amountPkr}
                            onChange={(e) => setMedicalForm({ ...medicalForm, amountPkr: e.target.value })}
                          />
                        </div>
                        <div className="col-sm-7">
                          <label className="form-label fw-semibold small">Hospital / Clinic Name *</label>
                          <input
                            className="form-control"
                            type="text"
                            required
                            placeholder="e.g. Jinnah Hospital Lahore"
                            value={medicalForm.hospitalName}
                            onChange={(e) => setMedicalForm({ ...medicalForm, hospitalName: e.target.value })}
                          />
                        </div>
                      </div>

                      <div className="mb-3">
                        <label className="form-label fw-semibold small">City / Sector *</label>
                        <input
                          className="form-control"
                          type="text"
                          required
                          placeholder="e.g. Johar Town, Lahore"
                          value={medicalForm.cityArea}
                          onChange={(e) => setMedicalForm({ ...medicalForm, cityArea: e.target.value })}
                        />
                        <small className="text-muted">City/Sector only — no home street address.</small>
                      </div>

                      <div className="mb-3">
                        <label className="form-label fw-semibold small">Medical Details (Optional)</label>
                        <textarea
                          className="form-control"
                          rows="2"
                          placeholder="Patient condition, medicine pack or procedure notes"
                          value={details}
                          onChange={(e) => setDetails(e.target.value)}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <strong>Restricted for Volunteers:</strong> Volunteers can only handle physical donations (Food &amp; Ration, Clothes &amp; Essentials). Cash/Zakat transfers are direct digital only.
                    </>
                  )}
                </div>
              ) : (
                <>
                  {requiresZakatRules && (isPendingNgo || isRejectedNgo) && (
                    <div className="alert alert-danger small">
                      <strong>Account Hold ({user.accountStatus}):</strong> Zakat offers/requests are blocked until an NGO Admin approves your verification.
                    </div>
                  )}

                  {requiresZakatRules && !isDonor && isFlagged && (
                    <div className="alert alert-danger small">
                      <strong>NGO Review Required:</strong> {user.reviewFlag?.reason || liveWealth.reason}
                    </div>
                  )}

                  {feedback && <div className={`alert alert-${feedback.type} small`}>{feedback.text}</div>}

                  {isMedical && (
                    <div className="border rounded p-2 px-3 mb-3 bg-light">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <label className="form-label small fw-bold mb-0">Medical Fund Type</label>
                        <span className={`badge ${medicalFundType === 'zakat' ? 'text-bg-success' : 'text-bg-secondary'}`}>
                          {medicalFundType === 'zakat' ? 'Zakat Eligible Rules Active' : 'Sadaqah / General Open'}
                        </span>
                      </div>
                      <select
                        className="form-select form-select-sm"
                        value={medicalFundType}
                        onChange={(e) => setMedicalFundType(e.target.value)}
                      >
                        <option value="sadaqah">Sadaqah / General Aid (Open for any verified medical case)</option>
                        <option value="zakat">Zakat Funds (Requires Nisab, Non-Syed &amp; Verified Prescription/Bill)</option>
                      </select>
                    </div>
                  )}

                  {isFood ? (
                    <>
                      <div className="mb-3">
                        <label className="form-label fw-semibold small">Standardized Ration Kit *</label>
                        <select
                          className="form-select"
                          value={rationForm.kitId}
                          onChange={(e) => setRationForm({ ...rationForm, kitId: e.target.value })}
                        >
                          {RATION_KITS.map((kit) => (
                            <option key={kit.id} value={kit.id}>
                              {kit.label}
                            </option>
                          ))}
                        </select>
                        <small className="text-secondary d-block mt-1">
                          {(RATION_KITS.find((k) => k.id === rationForm.kitId) || RATION_KITS[0]).contents}
                        </small>
                      </div>

                      <div className="row g-2 mb-3">
                        <div className="col-sm-5">
                          <label className="form-label fw-semibold small">Number of Kits (1–10) *</label>
                          <input
                            className="form-control"
                            type="number"
                            min="1"
                            max="10"
                            required
                            value={rationForm.kitsCount}
                            onChange={(e) => setRationForm({ ...rationForm, kitsCount: e.target.value })}
                          />
                        </div>
                        <div className="col-sm-7">
                          <label className="form-label fw-semibold small">City / Area *</label>
                          <input
                            className="form-control"
                            type="text"
                            required
                            placeholder="e.g. Township, Lahore"
                            value={rationForm.cityArea}
                            onChange={(e) => setRationForm({ ...rationForm, cityArea: e.target.value })}
                          />
                        </div>
                      </div>

                      <div className="form-check border rounded p-2 px-3 bg-light">
                        <input
                          className="form-check-input ms-0 me-2"
                          type="checkbox"
                          id="modal-infant-pack"
                          checked={rationForm.includeInfantPack}
                          onChange={(e) =>
                            setRationForm({ ...rationForm, includeInfantPack: e.target.checked })
                          }
                        />
                        <label className="form-check-label small fw-semibold" htmlFor="modal-infant-pack">
                          + Include Infant &amp; Child Nutrition Pack
                        </label>
                      </div>
                    </>
                  ) : isClothes ? (
                    <>
                      <div className="mb-3">
                        <label className="form-label fw-semibold small">Standardized Clothes &amp; Essentials Kit *</label>
                        <select
                          className="form-select"
                          value={clothesForm.kitId}
                          onChange={(e) => setClothesForm({ ...clothesForm, kitId: e.target.value })}
                        >
                          {CLOTHES_KITS.map((kit) => (
                            <option key={kit.id} value={kit.id}>
                              {kit.label}
                            </option>
                          ))}
                        </select>
                        <small className="text-secondary d-block mt-1">
                          {(CLOTHES_KITS.find((k) => k.id === clothesForm.kitId) || CLOTHES_KITS[0]).contents}
                        </small>
                      </div>

                      <div className="row g-2 mb-3">
                        <div className="col-sm-4">
                          <label className="form-label fw-semibold small">Quantity (1–10) *</label>
                          <input
                            className="form-control"
                            type="number"
                            min="1"
                            max="10"
                            required
                            value={clothesForm.packsCount}
                            onChange={(e) => setClothesForm({ ...clothesForm, packsCount: e.target.value })}
                          />
                        </div>
                        <div className="col-sm-4">
                          <label className="form-label fw-semibold small">Season *</label>
                          <select
                            className="form-select"
                            value={clothesForm.season}
                            onChange={(e) => setClothesForm({ ...clothesForm, season: e.target.value })}
                          >
                            <option value="Winter">Winter</option>
                            <option value="Summer">Summer</option>
                            <option value="All-Season">All-Season</option>
                          </select>
                        </div>
                        <div className="col-sm-4">
                          <label className="form-label fw-semibold small">Size / Age Group *</label>
                          <input
                            className="form-control"
                            type="text"
                            required
                            placeholder="e.g. M–L / Ages 6–10"
                            value={clothesForm.sizeRange}
                            onChange={(e) => setClothesForm({ ...clothesForm, sizeRange: e.target.value })}
                          />
                        </div>
                      </div>

                      <div className="mb-2">
                        <label className="form-label fw-semibold small">City / Sector *</label>
                        <input
                          className="form-control"
                          type="text"
                          required
                          placeholder="e.g. Johar Town, Lahore"
                          value={clothesForm.cityArea}
                          onChange={(e) => setClothesForm({ ...clothesForm, cityArea: e.target.value })}
                        />
                        <small className="text-muted">City/Sector only — no home street address.</small>
                      </div>
                    </>
                  ) : isMedical ? (
                    <>
                      <div className="mb-3">
                        <label className="form-label fw-semibold small">Medical Care Type *</label>
                        <select
                          className="form-select"
                          value={medicalForm.careTypeId}
                          onChange={(e) => setMedicalForm({ ...medicalForm, careTypeId: e.target.value })}
                        >
                          {MEDICAL_CARE_TYPES.map((care) => (
                            <option key={care.id} value={care.id}>
                              {care.label}
                            </option>
                          ))}
                        </select>
                        <small className="text-secondary d-block mt-1">
                          {(MEDICAL_CARE_TYPES.find((m) => m.id === medicalForm.careTypeId) || MEDICAL_CARE_TYPES[0]).contents}
                        </small>
                      </div>

                      <div className="row g-2 mb-3">
                        <div className="col-sm-5">
                          <label className="form-label fw-semibold small">Required Amount (PKR) *</label>
                          <input
                            className="form-control"
                            type="number"
                            min="500"
                            required
                            placeholder="e.g. 8500"
                            value={medicalForm.amountPkr}
                            onChange={(e) => setMedicalForm({ ...medicalForm, amountPkr: e.target.value })}
                          />
                        </div>
                        <div className="col-sm-7">
                          <label className="form-label fw-semibold small">Hospital / Clinic Name *</label>
                          <input
                            className="form-control"
                            type="text"
                            required
                            placeholder="e.g. Jinnah Hospital Lahore"
                            value={medicalForm.hospitalName}
                            onChange={(e) => setMedicalForm({ ...medicalForm, hospitalName: e.target.value })}
                          />
                        </div>
                      </div>

                      <div className="mb-3">
                        <label className="form-label fw-semibold small">City / Sector *</label>
                        <input
                          className="form-control"
                          type="text"
                          required
                          placeholder="e.g. Johar Town, Lahore"
                          value={medicalForm.cityArea}
                          onChange={(e) => setMedicalForm({ ...medicalForm, cityArea: e.target.value })}
                        />
                        <small className="text-muted">City/Sector only — no home street address.</small>
                      </div>

                      <div className="mb-3">
                        <label className="form-label fw-semibold small">Medical Details (Optional)</label>
                        <textarea
                          className="form-control"
                          rows="2"
                          placeholder="Patient condition, medicine pack or procedure notes"
                          value={details}
                          onChange={(e) => setDetails(e.target.value)}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="mb-3">
                        <label className="form-label fw-semibold">{category.unit}</label>
                        <input
                          className="form-control"
                          type="number"
                          min="1"
                          required
                          placeholder={`Enter ${category.unit.toLowerCase()}`}
                          value={quantity}
                          onChange={(e) => setQuantity(e.target.value)}
                        />
                      </div>

                      <div className="mb-3">
                        <label className="form-label fw-semibold">Details &amp; Location</label>
                        <textarea
                          className="form-control"
                          rows="3"
                          required
                          placeholder={
                            category.id === 'blood'
                              ? 'Blood group (e.g. O+), hospital name, city, contact note'
                              : isMedical
                              ? 'Patient condition, medicine/surgery needed, hospital name, city'
                              : 'City, pickup/delivery details, or purpose'
                          }
                          value={details}
                          onChange={(e) => setDetails(e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {isMedical && !isDonor && (
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">
                        Doctor Prescription or Hospital Bill{' '}
                        {medicalFundType === 'zakat' ? (
                          <span className="text-danger">* (Mandatory for Zakat)</span>
                        ) : (
                          <span className="text-secondary">(Recommended)</span>
                        )}
                      </label>
                      <input
                        className="form-control form-control-sm"
                        type="file"
                        accept=".jpg,.jpeg,.png,.pdf"
                        required={medicalFundType === 'zakat' && !medicalProof}
                        onChange={handleMedicalProofUpload}
                      />
                      {medicalProof && (
                        <span className="badge text-bg-success mt-1">{medicalProof.fileName}</span>
                      )}
                    </div>
                  )}

                  {requiresZakatRules && !isDonor && (
                    <div className="form-check border rounded p-2 px-3 bg-light">
                      <input
                        className="form-check-input ms-0 me-2"
                        type="checkbox"
                        id="modal-syed-check"
                        checked={syedChecked}
                        onChange={(e) => setSyedChecked(e.target.checked)}
                      />
                      <label className="form-check-label small" htmlFor="modal-syed-check">
                        I confirm I do not belong to the Syed / Hashmi family and meet Nisab eligibility criteria.
                      </label>
                    </div>
                  )}

                  {/* Donor view of Medical Cases with Zakat Eligible Filter/Badge */}
                  {isMedical && isDonor && (
                    <div className="mt-3 pt-3 border-top">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <strong className="small text-success">Open Medical Cases ({medicalCases.length})</strong>
                        <label className="form-check form-switch small mb-0">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            checked={zakatOnlyFilter}
                            onChange={(e) => setZakatOnlyFilter(e.target.checked)}
                          />
                          <span className="ms-1 fw-semibold">Zakat Eligible Only</span>
                        </label>
                      </div>
                      {medicalCases.length === 0 ? (
                        <p className="text-secondary small mb-0">No matching open medical cases right now.</p>
                      ) : (
                        <ul className="list-group list-group-flush border rounded">
                          {medicalCases.map((c) => (
                            <li key={c.key} className="list-group-item d-flex justify-content-between align-items-center gap-2 small">
                              <div>
                                <strong>{c.name}</strong> &bull; PKR {c.quantity.toLocaleString()}{' '}
                                <span className={`badge ${c.zakatEligible ? 'text-bg-success' : 'text-bg-secondary'}`}>
                                  {c.zakatEligible ? 'Zakat Eligible' : 'Sadaqah / General'}
                                </span>
                                <div className="text-secondary">{c.details}</div>
                              </div>
                              <button
                                type="button"
                                className="btn btn-sm btn-success"
                                onClick={() => handleDonateToMedicalCase(c)}
                              >
                                Donate
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="modal-footer justify-content-between">
              <Link
                to={`/category/${category.id}`}
                className="btn btn-sm btn-outline-success"
                onClick={onClose}
              >
                Open Full {category.title} Page
              </Link>
              <div className="d-flex gap-2">
                <button type="button" className="btn btn-light" onClick={onClose}>
                  Close
                </button>
                {!isVolunteer && (
                  <button type="submit" className="btn btn-brand" disabled={isZakatBlocked}>
                    {isDonor ? 'Post Donation' : 'Submit Request'}
                  </button>
                )}
              </div>
            </div>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
