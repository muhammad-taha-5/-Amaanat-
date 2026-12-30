import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import VolunteerDeliveryCard from '../components/VolunteerDeliveryCard.jsx';
import PaymentProofCard from '../components/PaymentProofCard.jsx';
import FinancialZakatSection from '../components/FinancialZakatSection.jsx';
import BloodSosPortal from '../components/BloodSosPortal.jsx';
import FoodRationPortal from '../components/FoodRationPortal.jsx';
import ClothesEssentialsPortal from '../components/ClothesEssentialsPortal.jsx';
import MedicalAidPortal from '../components/MedicalAidPortal.jsx';
import { load, save, fetchCategories, isPhysicalCategory, isDigitalCategory } from '../utils/storage';
import { checkBidirectionalZakatBlock, checkHiddenFamilyWealth } from '../utils/zakatRules.js';

export default function Category() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, updateUser } = useAuth();
  const [category, setCategory] = useState(null);
  const [entries, setEntries] = useState(() => load('entries'));
  const [quantity, setQuantity] = useState('');
  const [details, setDetails] = useState('');
  const [syedDeclared, setSyedDeclared] = useState(() => Boolean(user?.shariahDeclared));
  const [onlyVerifiedZakat, setOnlyVerifiedZakat] = useState(
    () => searchParams.get('verified') === '1'
  );
  const [alert, setAlert] = useState(null);

  const isDonor = user.role === 'donor';
  const isVolunteer = user.role === 'volunteer';
  const isZakat = id === 'zakat';
  const isPhysical = isPhysicalCategory(id);
  const isPendingNgo = user.accountStatus === 'PENDING_NGO_VERIFICATION';
  const isRejectedNgo = user.accountStatus === 'REJECTED_NGO_VERIFICATION';
  const isZakatHold = isZakat && (isPendingNgo || isRejectedNgo);

  const users = load('users');
  const liveWealthCheck = isZakat && !isDonor ? checkHiddenFamilyWealth(user, users, entries) : { flagged: false, reason: '' };
  const isFlagged = Boolean(user.reviewFlag?.flagged || liveWealthCheck.flagged);
  const flagReason = user.reviewFlag?.reason || liveWealthCheck.reason;
  const isNisabVerified = Boolean(user.zakatEligibility?.eligible);

  useEffect(() => {
    setAlert(null);
    fetchCategories()
      .then((list) => setCategory(list.find((c) => c.id === id)))
      .catch(() => setAlert({ type: 'danger', text: 'This category did not load. Refresh the page.' }));
  }, [id]);

  // Keep user's reviewFlag synced if a family member registered as a donor after signup
  useEffect(() => {
    if (isZakat && !isDonor && liveWealthCheck.flagged && !user.reviewFlag?.flagged) {
      updateUser({
        reviewFlag: {
          flagged: true,
          reason: liveWealthCheck.reason,
          flaggedAt: new Date().toISOString(),
        },
      });
    }
  }, [isZakat, isDonor, liveWealthCheck.flagged, liveWealthCheck.reason, user.reviewFlag?.flagged, updateUser]);

  const updateEntries = (next) => {
    save('entries', next);
    setEntries(next);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setAlert(null);

    if (isZakatHold) {
      setAlert({
        type: 'danger',
        text: 'Hard Security Block: Your account is PENDING_NGO_VERIFICATION. Zakat campaigns and requests are locked until an NGO Admin approves your submitted documents.',
      });
      return;
    }

    if (isZakat && !isDonor) {
      if (isFlagged) {
        setAlert({ type: 'danger', text: flagReason });
        return;
      }
      if (!isNisabVerified) {
        setAlert({ type: 'warning', text: 'Please complete your Nisab eligibility check before requesting Zakat.' });
        return;
      }
      if (!syedDeclared) {
        setAlert({ type: 'danger', text: 'You must confirm the Shariah & Syed/Hashmi exclusion declaration before submitting a Zakat request.' });
        return;
      }
      if (!user.shariahDeclared) {
        updateUser({ shariahDeclared: true });
      }
    }

    updateEntries([
      ...entries,
      {
        key: Date.now(),
        category: id,
        type: user.role,
        by: user.cnic,
        name: user.name,
        city: user.city || '',
        quantity: Number(quantity),
        details,
        shariahDeclared: isZakat && !isDonor ? syedDeclared : undefined,
        status: 'open',
      },
    ]);
    setQuantity('');
    setDetails('');
    setAlert({ type: 'success', text: isDonor ? 'Donation offer posted.' : 'Request posted.' });
  };

  // Donor accepts a request, or receiver claims an offer
  const accept = (entry) => {
    setAlert(null);

    if (isZakat) {
      if (isZakatHold) {
        setAlert({
          type: 'danger',
          text: 'Hard Security Block: Account status is PENDING_NGO_VERIFICATION. You cannot receive or transact Zakat until approved by an NGO Admin.',
        });
        return;
      }

      if (!isDonor) {
        if (isFlagged) {
          setAlert({ type: 'danger', text: flagReason });
          return;
        }
        if (!isNisabVerified) {
          setAlert({ type: 'warning', text: 'Complete your Zakat Nisab eligibility check before claiming Zakat.' });
          return;
        }
        if (!syedDeclared) {
          setAlert({ type: 'danger', text: 'Please check the Shariah & Syed/Hashmi exclusion declaration above before claiming Zakat.' });
          return;
        }
      }

      const otherUser = load('users').find((u) => u.cnic === entry.by);
      if (otherUser && otherUser.accountStatus === 'PENDING_NGO_VERIFICATION') {
        setAlert({
          type: 'danger',
          text: 'This user is still PENDING_NGO_VERIFICATION and cannot participate in Zakat transfers until approved.',
        });
        return;
      }

      const donorUser = isDonor ? user : otherUser;
      const recipientUser = isDonor ? otherUser : user;
      const shariahCheck = checkBidirectionalZakatBlock(donorUser, recipientUser);

      if (shariahCheck.blocked) {
        setAlert({ type: 'danger', text: shariahCheck.reason });
        return;
      }
    }

    updateEntries(
      entries.map((x) =>
        x.key === entry.key
          ? { ...x, status: `matched with ${user.name}`, matchedBy: user.cnic, matchedName: user.name }
          : x
      )
    );
    setAlert({ type: 'success', text: isDonor ? 'Matched with recipient request.' : 'Donation claimed.' });
  };

  // Assign a matched physical donation to the logged-in Volunteer and generate a 6-digit Delivery OTP
  const assignToVolunteer = (entry) => {
    setAlert(null);
    if (!isVolunteer || !isPhysical) return;

    const deliveryOtp = String(Math.floor(100000 + Math.random() * 900000));
    updateEntries(
      entries.map((x) =>
        x.key === entry.key
          ? {
            ...x,
            delivery: {
              volunteerCnic: user.cnic,
              volunteerName: user.name,
              deliveryOtp,
              stage: 'ASSIGNED',
              assignedAt: new Date().toISOString(),
              pickupPhoto: null,
              deliveryPhoto: null,
              issueReported: { reported: false, reason: '', reportedAt: null },
            },
          }
          : x
      )
    );
    setAlert({
      type: 'success',
      text: 'Assigned to you! A 6-digit Delivery OTP was generated for the Recipient & Donor.',
    });
  };

  const handleUpdateDeliveryEntry = (entryKey, patch) => {
    updateEntries(entries.map((x) => (x.key === entryKey ? { ...x, ...patch } : x)));
  };

  if (!category) return <p className="container py-5">{alert?.text || 'Loading...'}</p>;

  if (isZakat) {
    return <FinancialZakatSection user={user} updateUser={updateUser} />;
  }

  if (id === 'blood') {
    return <BloodSosPortal user={user} />;
  }

  if (id === 'food') {
    return <FoodRationPortal user={user} />;
  }

  if (id === 'clothes') {
    return <ClothesEssentialsPortal user={user} />;
  }

  if (id === 'medical') {
    return <MedicalAidPortal user={user} />;
  }

  const isEntryVerifiedZakat = (entry) => {
    if (entry.type !== 'receiver') return true;
    const owner = users.find((u) => u.cnic === entry.by);
    if (!owner) return false;
    return (
      owner.accountStatus === 'VERIFIED' &&
      !owner.reviewFlag?.flagged &&
      Boolean(owner.zakatEligibility?.eligible) &&
      Boolean(owner.shariahDeclared)
    );
  };

  const visible = entries.filter((x) => {
    if (x.category !== id) return false;
    if (isVolunteer) {
      if (!isPhysical) return false;
      // Volunteers see matched physical donations ready for assignment or already assigned to them
      return x.status !== 'open' && (!x.delivery || x.delivery.volunteerCnic === user.cnic);
    }
    if (x.type === user.role && x.by !== user.cnic) return false;
    if (isZakat && onlyVerifiedZakat && x.type === 'receiver' && !isEntryVerifiedZakat(x)) {
      return false;
    }
    return true;
  });

  const toggleVerifiedFilter = (checked) => {
    setOnlyVerifiedZakat(checked);
    setSearchParams(checked ? { verified: '1' } : {});
  };

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h1>{category.icon} {category.title}</h1>
        {isZakat && (
          <label className="form-check form-switch border rounded-pill px-3 py-2 bg-white small fw-semibold">
            <input
              className="form-check-input ms-0 me-2"
              type="checkbox"
              checked={onlyVerifiedZakat}
              onChange={(e) => toggleVerifiedFilter(e.target.checked)}
            />
            100% Zakat-Eligible Verified Recipients Only
          </label>
        )}
      </div>

      {isZakatHold && (
        <div className="alert alert-danger mt-3">
          <strong>Account Status: {user.accountStatus}.</strong> Zakat publishing and receiving are blocked until an NGO Admin verifies your Death Certificate and Imam Guarantor letter.{' '}
          <Link to="/ngo-verification" className="alert-link">View NGO Verification Queue</Link>
        </div>
      )}

      {isZakat && !isDonor && isFlagged && (
        <div className="alert alert-danger mt-3">
          <strong>Account Flagged for Manual NGO Admin Review:</strong> {flagReason}
        </div>
      )}

      {isZakat && !isDonor && !isFlagged && !isNisabVerified && (
        <div className="alert alert-warning mt-3">
          <strong>Nisab Check Required:</strong> Before requesting or claiming Zakat, verify your eligibility.{' '}
          <Link to="/zakat-eligibility" className="alert-link">Check Zakat Eligibility</Link>
        </div>
      )}

      {alert && <div className={`alert alert-${alert.type} mt-3`}>{alert.text}</div>}

      {isVolunteer ? (
        <div className={`alert ${isPhysical ? 'alert-info' : 'alert-warning'} mt-3`}>
          {isPhysical ? (
            <>
              <strong>Volunteer Physical Delivery Queue:</strong> Pick up matched {category.title} donations below and complete the 4-step Chain of Custody (Pickup Photo &rarr; In Transit &rarr; Delivery Photo + Recipient OTP).
            </>
          ) : (
            <>
              <strong>Cash / Zakat &amp; Non-Physical Categories Restricted:</strong> Volunteers can only handle physical donations (<strong>Food &amp; Ration</strong> and <strong>Clothes &amp; Essentials</strong>). Cash/Zakat transfers are direct digital only.
            </>
          )}
        </div>
      ) : id === 'blood' ? (
        <div className="form-box" style={{ maxWidth: '680px' }}>
          <h2 className="h5 mb-3">
            {isDonor ? 'Post Urgent Blood Offer' : 'Post Hospital & Blood-Bank-Verified Request'}
          </h2>
          <BloodSosForm
            user={user}
            onSaveEntry={(entryPayload) => {
              updateEntries([{ key: Date.now(), ...entryPayload }, ...entries]);
              setAlert({
                type: 'success',
                text: isDonor ? 'Blood offer posted.' : 'Verified Blood SOS request posted.',
              });
            }}
          />
        </div>
      ) : (
        <form className="form-box" onSubmit={handleSubmit}>
          <h2 className="h5 mb-3">{isDonor ? 'Offer a donation' : 'Request help'}</h2>
          <input
            className="form-control mb-3"
            type="number"
            min="1"
            required
            placeholder={category.unit}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
          <textarea
            className="form-control mb-3"
            required
            placeholder="City and details"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />

          <button className="btn btn-brand w-100" disabled={isZakatHold}>
            {isDonor ? 'Post offer' : 'Post request'}
          </button>
        </form>
      )}

      {(!isVolunteer || isPhysical) && visible.length === 0 && (
        <p className="mt-3">
          {isVolunteer
            ? 'No matched physical donations waiting for delivery yet.'
            : 'Nothing here yet. Post the first one.'}
        </p>
      )}

      <ul className="list-group">
        {visible.map((x) => (
          <li className="list-group-item" key={x.key}>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span>
                <b>{x.name}</b> ({x.type}): {x.quantity} {category.unit}. {x.details}. Status: {x.status}
              </span>
              {!isVolunteer && x.by !== user.cnic && x.status === 'open' && (
                <button className="btn btn-sm btn-success" onClick={() => accept(x)}>
                  {isDonor ? 'Donate to this' : 'Claim'}
                </button>
              )}
              {isVolunteer && isPhysical && !x.delivery && (
                <button className="btn btn-sm btn-brand" onClick={() => assignToVolunteer(x)}>
                  Assign Delivery to Me
                </button>
              )}
            </div>
            {id === 'blood' && x.bloodSos && (
              <div className="border rounded p-2 px-3 mt-2 bg-light small">
                {x.bloodSos.role === 'receiver' ? (
                  <>
                    <div className="d-flex flex-wrap gap-2 mb-1">
                      <span className="badge text-bg-danger">{x.bloodSos.bloodGroup}</span>
                      <span className="badge text-bg-success">✓ Blood Bank Stock Confirmed</span>
                    </div>
                    <div><strong>Blood Bank / Hospital:</strong> {x.bloodSos.bloodBankNameAddress}</div>
                    <div>
                      <strong>Blood Bank Phone:</strong> {x.bloodSos.bloodBankContact} &bull;{' '}
                      <strong>Doctor Phone:</strong> {x.bloodSos.doctorContact} &bull;{' '}
                      <strong>Attendant:</strong> {x.bloodSos.attendantContact}
                    </div>
                    {x.bloodSos.urgencyNote && (
                      <div><strong>Urgency:</strong> {x.bloodSos.urgencyNote}</div>
                    )}
                    <div className="d-flex flex-wrap gap-2 mt-2">
                      {x.bloodSos.prescriptionSlip?.dataUrl && (
                        <a
                          href={x.bloodSos.prescriptionSlip.dataUrl}
                          download={x.bloodSos.prescriptionSlip.fileName}
                          className="btn btn-sm btn-outline-primary"
                        >
                          Doctor Prescription ({x.bloodSos.prescriptionSlip.fileName})
                        </a>
                      )}
                      {x.bloodSos.requisitionReceipt?.dataUrl && (
                        <a
                          href={x.bloodSos.requisitionReceipt.dataUrl}
                          download={x.bloodSos.requisitionReceipt.fileName}
                          className="btn btn-sm btn-outline-primary"
                        >
                          Blood Bank Requisition ({x.bloodSos.requisitionReceipt.fileName})
                        </a>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <span className="badge text-bg-danger me-2">{x.bloodSos.bloodGroup}</span>
                    <strong>Hospital:</strong> {x.bloodSos.preferredHospital} &bull;{' '}
                    <strong>Contact:</strong> {x.bloodSos.contactNumber}
                    <div className="text-secondary mt-1">
                      <strong>Arrangement:</strong> {(x.bloodSos.arrangementModes || []).join(', ')}
                    </div>
                  </>
                )}
              </div>
            )}
            {isPhysical && x.delivery && (
              <VolunteerDeliveryCard
                entry={x}
                user={user}
                onUpdateEntry={handleUpdateDeliveryEntry}
              />
            )}
            {isDigitalCategory(x.category) && x.status !== 'open' && (
              <PaymentProofCard
                entry={x}
                user={user}
                onUpdateEntry={handleUpdateDeliveryEntry}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
