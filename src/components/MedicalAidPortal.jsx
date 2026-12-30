import { useEffect, useState } from 'react';
import MedicalRequestForm from './MedicalRequestForm.jsx';
import MedicalDonorForm from './MedicalDonorForm.jsx';
import { ClaimMedicalDriveModal, SponsorMedicalModal } from './MedicalModals.jsx';
import {
  getFundingStats,
  isDonorBlockedByRecipient,
  load,
  PAYMENT_METHOD_LABELS,
  save,
  seedMedicalDemoData,
} from '../utils/storage.js';

/**
 * Medical & Medicine Aid Portal (/category/medical):
 * 3-Tab Portal Skeleton reusing header, trust-strip, card-grid, progress-bar,
 * badge styles, and tab-switcher patterns from FoodRationPortal.jsx and ClothesEssentialsPortal.jsx.
 */
export default function MedicalAidPortal({ user }) {
  const [activeTab, setActiveTab] = useState('requests'); // 'requests' | 'donors' | 'post'
  const [entries, setEntries] = useState(() => {
    seedMedicalDemoData();
    return load('entries');
  });
  const [actionNotice, setActionNotice] = useState(null);
  const [previewSlipEntry, setPreviewSlipEntry] = useState(null);
  const [sponsorTarget, setSponsorTarget] = useState(null);
  const [claimTarget, setClaimTarget] = useState(null);

  useEffect(() => {
    seedMedicalDemoData();
    setEntries(load('entries'));
  }, []);

  const isDonor = user.role === 'donor';
  const isReceiver = user.role === 'receiver';
  const isVolunteer = user.role === 'volunteer';
  const users = load('users');
  const latestUser = users.find((u) => u.cnic === user.cnic) || user;
  const isDonorSuspended = Boolean(
    latestUser.isSuspended || latestUser.suspended || (latestUser.fraudStrikes || 0) >= 3
  );

  const generateDeliveryOtp = () => String(Math.floor(100000 + Math.random() * 900000));

  const handleOpenSponsorModal = (entry) => {
    setActionNotice(null);
    if (!isDonor) {
      setActionNotice('Only logged-in Donor accounts can sponsor patient medical aid.');
      return;
    }
    if (isDonorSuspended) {
      setActionNotice('Your Donor account is suspended due to fraud strikes and cannot sponsor cases.');
      return;
    }
    if (isDonorBlockedByRecipient(entry.by, user.cnic)) {
      setActionNotice('You have been blocked by this Recipient from responding to their requests.');
      return;
    }
    setSponsorTarget(entry);
  };

  const handleSponsorFinancial = ({ amountPkr, tid, screenshot }) => {
    if (!sponsorTarget) return;
    const submittedAt = new Date().toISOString();
    const contribId = Date.now();
    const fundType = sponsorTarget.zakatEligible ? 'Zakat' : 'General Medical Aid';

    const financialContribution = {
      id: contribId,
      kind: 'financial',
      fundType,
      amountPkr,
      amountSent: amountPkr,
      tid,
      screenshot,
      donorCnic: user.cnic,
      donorName: user.name,
      submittedAt,
      status: 'pending_verification',
    };

    const next = load('entries').map((item) => {
      if (item.key !== sponsorTarget.key) return item;
      const prevPending = Number(item.pendingAmount || 0);
      const nextPending = prevPending + amountPkr;
      const goal = Number(item.goalAmount ?? item.quantity ?? 0);
      const confirmed = Number(item.confirmedAmount || 0);
      const nextRemaining = Math.max(0, goal - (confirmed + nextPending));
      return {
        ...item,
        pendingAmount: nextPending,
        remainingAmount: nextRemaining,
        status: nextRemaining === 0 ? '⏳ Pending Verification' : 'Partially Funded',
        donorCnics: Array.from(new Set([...(item.donorCnics || []), user.cnic])),
        medicalContributions: [...(item.medicalContributions || []), financialContribution],
        paymentProofs: [
          ...(item.paymentProofs || []),
          { ...financialContribution, status: 'PROOF_SUBMITTED' },
        ],
      };
    });

    save('entries', next);
    setEntries(next);
    setSponsorTarget(null);
    setActionNotice(
      `Submitted PKR ${amountPkr.toLocaleString()} (TID: ${tid}) for ${sponsorTarget.name}! Tracked in My Donations & Tracking.`
    );
  };

  const handleSponsorPhysical = ({
    kitsSponsored,
    estimatedWeightKg,
    pickupAddress,
    pickupPhone,
    boxPhoto,
    linkedOfferKey,
  }) => {
    if (!sponsorTarget) return;
    const deliveryOtp = generateDeliveryOtp();
    const shipment = {
      id: Date.now(),
      donorCnic: user.cnic,
      donorName: user.name,
      recipientCnic: sponsorTarget.by,
      recipientName: sponsorTarget.name,
      kitsCount: kitsSponsored,
      estimatedWeightKg,
      cityArea: sponsorTarget.medicalAid?.cityArea || sponsorTarget.city || 'Pakistan',
      pickupAddress,
      pickupPhone,
      dropoffAddress: sponsorTarget.medicalAid?.privateAddress || '',
      dropoffPhone: sponsorTarget.medicalAid?.privatePhone || '',
      itemPhoto: boxPhoto,
      linkedOfferKey: linkedOfferKey || null,
      deliveryStatus: 'AWAITING_VOLUNTEER',
      deliveryOtp,
      createdAt: new Date().toISOString(),
    };

    const next = load('entries').map((item) => {
      if (item.key === sponsorTarget.key) {
        const prevRem = Number(
          item.medicalAid?.remainingPacks ??
            item.medicalAid?.packsCount ??
            item.remainingPacks ??
            item.quantity ??
            1
        );
        const nextRem = Math.max(0, prevRem - kitsSponsored);
        return {
          ...item,
          status: nextRem === 0 ? 'AWAITING_VOLUNTEER' : 'Partially Arranged',
          deliveryStatus: 'AWAITING_VOLUNTEER',
          remainingPacks: nextRem,
          donorCnics: Array.from(new Set([...(item.donorCnics || []), user.cnic])),
          shipments: [...(item.shipments || []), shipment],
          medicalAid: {
            ...item.medicalAid,
            remainingPacks: nextRem,
            estimatedWeightKg,
          },
        };
      }
      if (linkedOfferKey && String(item.key) === String(linkedOfferKey)) {
        const prevOfferRem = Number(
          item.medicalAid?.remainingPacks ??
            item.remainingPacks ??
            item.medicalAid?.packsCount ??
            item.quantity ??
            1
        );
        const nextOfferRem = Math.max(0, prevOfferRem - kitsSponsored);
        return {
          ...item,
          status: nextOfferRem === 0 ? 'FULFILLED' : 'Partially Claimed',
          remainingPacks: nextOfferRem,
          medicalAid: {
            ...item.medicalAid,
            remainingPacks: nextOfferRem,
          },
        };
      }
      return item;
    });

    save('entries', next);
    setEntries(next);
    setSponsorTarget(null);
    setActionNotice(
      `Dispatched ${kitsSponsored} medical kit(s) (~${estimatedWeightKg} kg) for ${sponsorTarget.name} (AWAITING_VOLUNTEER). Visible on Volunteer Pickup Board!`
    );
  };

  const handleOpenClaimModal = (offer) => {
    setActionNotice(null);
    if (!isReceiver) {
      setActionNotice(
        'Only logged-in Recipient accounts can request medicines from a Donor Medicine Drive.'
      );
      return;
    }
    setClaimTarget(offer);
  };

  const handleClaimSubmit = ({
    unitsNeeded,
    estimatedWeightKg,
    hospitalName,
    cityArea,
    dropoffAddress,
    dropoffPhone,
    prescriptionProof,
  }) => {
    if (!claimTarget) return;
    const allEntries = load('entries');
    const claimId = Date.now();
    const offerMed = claimTarget.medicalAid || {};
    const deliveryOtp = generateDeliveryOtp();

    const updated = allEntries.map((item) => {
      if (item.key !== claimTarget.key) return item;
      const prevRem = Number(
        item.medicalAid?.remainingPacks ??
          item.remainingPacks ??
          item.medicalAid?.packsCount ??
          item.quantity ??
          1
      );
      const nextRem = Math.max(0, prevRem - unitsNeeded);
      return {
        ...item,
        status: nextRem === 0 ? 'FULFILLED' : 'open',
        remainingPacks: nextRem,
        claims: [
          ...(item.claims || []),
          {
            id: claimId,
            recipientCnic: user.cnic,
            recipientName: user.name,
            unitsNeeded,
            hospitalName,
            cityArea,
            createdAt: new Date().toISOString(),
          },
        ],
        medicalAid: {
          ...item.medicalAid,
          remainingPacks: nextRem,
        },
      };
    });

    const linkedShipmentEntry = {
      key: claimId + 1,
      category: 'medical',
      type: 'receiver',
      by: user.cnic,
      name: user.name,
      city: cityArea,
      matchedBy: claimTarget.by,
      donorCnics: [claimTarget.by],
      linkedOfferKey: claimTarget.key,
      title: `${unitsNeeded}x ${claimTarget.title || offerMed.careTypeLabel || 'Medicine Kit'}`,
      quantity: unitsNeeded,
      remainingPacks: 0,
      details: `${unitsNeeded} ${offerMed.careTypeLabel || 'Medicine Kit'} (~${estimatedWeightKg} kg) • ${hospitalName}, ${cityArea}`,
      deliveryStatus: 'AWAITING_VOLUNTEER',
      status: 'AWAITING_VOLUNTEER',
      medicalProof: prescriptionProof,
      shipments: [
        {
          id: claimId,
          donorCnic: claimTarget.by,
          donorName: claimTarget.name,
          recipientCnic: user.cnic,
          recipientName: user.name,
          kitsCount: unitsNeeded,
          estimatedWeightKg,
          cityArea,
          pickupAddress: offerMed.privateAddress || '',
          pickupPhone: offerMed.privatePhone || '',
          dropoffAddress,
          dropoffPhone,
          itemPhoto: offerMed.itemPreview || null,
          linkedOfferKey: claimTarget.key,
          deliveryStatus: 'AWAITING_VOLUNTEER',
          deliveryOtp,
          createdAt: new Date().toISOString(),
        },
      ],
      medicalAid: {
        careTypeId: offerMed.careTypeId,
        careTypeLabel: offerMed.careTypeLabel,
        contents: offerMed.contents,
        fulfillmentMode: 'physical',
        hospitalName,
        packsCount: unitsNeeded,
        remainingPacks: 0,
        estimatedWeightKg,
        cityArea,
        privateAddress: dropoffAddress,
        privatePhone: dropoffPhone,
        prescriptionProof,
        itemPreview: offerMed.itemPreview || null,
      },
    };

    const next = [linkedShipmentEntry, ...updated];
    save('entries', next);
    setEntries(next);
    setClaimTarget(null);
    setActionNotice(
      `Claimed ${unitsNeeded} unit(s) from ${claimTarget.name}! Shipment created (AWAITING_VOLUNTEER) with your secret 6-digit Delivery OTP on your Recipient Dashboard.`
    );
  };

  const medicalEntries = entries.filter((x) => x.category === 'medical' && x.medicalAid);
  const patientRequests = medicalEntries.filter((x) => {
    if (x.type !== 'receiver') return false;
    if (
      x.status === 'COMPLETED' ||
      x.status === 'FULFILLED' ||
      x.status === '✅ Donation Completed'
    ) {
      return false;
    }
    const stats = getFundingStats(x);
    const remPacks = Number(x.medicalAid?.remainingPacks ?? x.remainingPacks ?? 0);
    const ships = x.shipments || [];
    const allShipsDelivered =
      ships.length === 0 || ships.every((s) => s.deliveryStatus === 'DELIVERED');
    const contribs = x.medicalContributions || [];
    const allContribsDone =
      contribs.length === 0 || contribs.every((c) => c.status === 'COMPLETED');
    const hasActivity = ships.length > 0 || contribs.length > 0 || stats.confirmedAmount > 0;
    return !(
      hasActivity &&
      stats.availableRemaining <= 0 &&
      stats.pendingAmount === 0 &&
      remPacks <= 0 &&
      allShipsDelivered &&
      allContribsDone
    );
  });
  const donorActiveDrives = medicalEntries.filter(
    (x) =>
      x.type === 'donor' &&
      x.by === user.cnic &&
      x.status !== 'COMPLETED' &&
      x.status !== 'FULFILLED' &&
      x.status !== '✅ Donation Completed' &&
      Number(x.medicalAid?.remainingPacks ?? x.remainingPacks ?? x.quantity ?? 0) > 0
  );
  const donorDrives = medicalEntries.filter((x) => {
    if (x.type !== 'donor') return false;
    if (x.status === 'COMPLETED' || x.status === '✅ Donation Completed') return false;
    const rem = Number(x.medicalAid?.remainingPacks ?? x.remainingPacks ?? x.quantity ?? 0);
    if (rem > 0) return true;
    const linkedEntries = medicalEntries.filter((r) => r.linkedOfferKey === x.key);
    const linkedShips = medicalEntries.flatMap((r) =>
      (r.shipments || []).filter((s) => s.linkedOfferKey === x.key)
    );
    const hasLinks = linkedEntries.length > 0 || linkedShips.length > 0;
    const allEntriesDone = linkedEntries.every(
      (r) =>
        r.status === 'COMPLETED' ||
        r.status === '✅ Donation Completed' ||
        r.deliveryStatus === 'DELIVERED'
    );
    const allShipsDone = linkedShips.every((s) => s.deliveryStatus === 'DELIVERED');
    return !(hasLinks && allEntriesDone && allShipsDone);
  });

  return (
    <div className="container py-4">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <div>
          <h1 className="h2 fw-bold mb-1">🏥 Medical &amp; Medicine Aid</h1>
          <p className="text-secondary mb-0">
            Verified hospital bills, prescription medicines, diagnostics, and medical devices via direct funds or Volunteer delivery.
          </p>
        </div>

        {!isVolunteer && (
          <button
            type="button"
            className="btn btn-brand"
            onClick={() => setActiveTab('post')}
          >
            {isDonor ? '+ Offer Medicine / Equipment' : '+ Post Medical Request'}
          </button>
        )}
      </div>

      {/* Trust Strip */}
      <div className="bg-success-subtle border border-success-subtle rounded-3 px-3 py-2 mb-3 small fw-semibold text-success-emphasis">
        Prescription &amp; Hospital Bill Verified &bull; Shariah Zakat Checked &bull; Financial or Volunteer OTP Medicine Delivery
      </div>

      {isVolunteer && (
        <div className="alert alert-info small mb-3">
          <strong>Volunteer Physical Delivery:</strong> Unopened prescription medicine packs and medical devices (wheelchairs, glucometers, nebulizers) are eligible for Volunteer Chain-of-Custody pickup &amp; 6-digit OTP delivery from your Volunteer Dashboard.
        </div>
      )}

      {actionNotice && (
        <div className="alert alert-info alert-dismissible fade show small" role="alert">
          {actionNotice}
          <button
            type="button"
            className="btn-close"
            aria-label="Close"
            onClick={() => setActionNotice(null)}
          />
        </div>
      )}

      {/* 3-Tab Switcher */}
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'requests' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('requests')}
          >
            Active Patient &amp; Medicine Cases ({patientRequests.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'donors' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('donors')}
          >
            Donor Medicine &amp; Supply Drives ({donorDrives.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'post' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('post')}
          >
            Request Medical Aid / Offer Medicines
          </button>
        </li>
      </ul>

      {/* Tab 1: Urgent Patient Requests */}
      {activeTab === 'requests' && (
        patientRequests.length === 0 ? (
          <div className="alert alert-light border">
            No active patient medical requests right now.
          </div>
        ) : (
          <div className="row g-3">
            {patientRequests.map((entry) => {
              const med = entry.medicalAid;
              const stats = getFundingStats(entry);
              const proofUrl = med.prescriptionProof?.dataUrl || entry.medicalProof?.dataUrl;
              const payLabel = entry.paymentDetails?.paymentMethod
                ? PAYMENT_METHOD_LABELS[entry.paymentDetails.paymentMethod] || entry.paymentDetails.paymentMethod
                : null;

              return (
                <div className="col-md-6 col-lg-4" key={entry.key}>
                  <div className="card h-100 shadow-sm">
                    <div className="card-body d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          <span className="badge text-bg-success">{med.careTypeLabel}</span>
                          <span className={`badge ${entry.zakatEligible ? 'text-bg-primary' : 'text-bg-secondary'}`}>
                            {entry.zakatEligible ? 'Zakat Eligible' : 'General Medical Aid'}
                          </span>
                          {med.fulfillmentMode === 'both' ? (
                            <span className="badge text-bg-info">
                              Funds OR Physical Delivery ({med.estimatedWeightKg} kg)
                            </span>
                          ) : (
                            <span className="badge text-bg-light border text-dark">
                              Direct PKR Funds
                            </span>
                          )}
                        </div>

                        <h3 className="h6 fw-bold mb-1">
                          {entry.name} &bull; {med.cityArea || entry.city || 'Pakistan'}
                        </h3>
                        <p className="small fw-semibold text-success-emphasis mb-1">
                          🏥 {med.hospitalName}
                        </p>
                        <p className="small text-secondary mb-2">{med.contents}</p>

                        {/* Funding Progress Bar */}
                        <div className="progress mb-2" style={{ height: '8px' }}>
                          <div
                            className="progress-bar bg-success"
                            style={{ width: `${stats.confirmedPct}%` }}
                            title={`Confirmed: PKR ${stats.confirmedAmount.toLocaleString()}`}
                          />
                          {stats.pendingPct > 0 && (
                            <div
                              className="progress-bar bg-warning"
                              style={{ width: `${stats.pendingPct}%` }}
                              title={`Pending: PKR ${stats.pendingAmount.toLocaleString()}`}
                            />
                          )}
                        </div>
                        <div className="d-flex justify-content-between small fw-semibold mb-2">
                          <span>Remaining Needed:</span>
                          <span>PKR {stats.availableRemaining.toLocaleString()}</span>
                        </div>

                        <div className="border rounded p-2 bg-light small mb-3">
                          {payLabel && entry.paymentDetails?.accountNumber && (
                            <div className="text-secondary">
                              <strong>Verified Account:</strong> {payLabel} ({entry.paymentDetails.accountNumber})
                            </div>
                          )}
                          <div className="text-success-emphasis fw-semibold mt-1">
                            🔒 City/Sector Privacy: {med.cityArea || entry.city || 'Pakistan'}
                          </div>
                          {proofUrl && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary mt-2 w-100"
                              onClick={() =>
                                setPreviewSlipEntry(
                                  previewSlipEntry?.key === entry.key ? null : entry
                                )
                              }
                            >
                              {previewSlipEntry?.key === entry.key
                                ? 'Hide Prescription / Bill'
                                : 'View Prescription / Bill'}
                            </button>
                          )}
                          {previewSlipEntry?.key === entry.key && proofUrl && (
                            <div className="mt-2 text-center">
                              <img
                                src={proofUrl}
                                alt={`${entry.name} medical proof`}
                                className="img-fluid rounded border"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-brand w-100"
                        onClick={() => handleOpenSponsorModal(entry)}
                      >
                        {isDonor ? 'Sponsor / Fulfill Medical Aid' : 'Ready for Donor Support'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Tab 2: Donor Medicine & Equipment Drives */}
      {activeTab === 'donors' && (
        donorDrives.length === 0 ? (
          <div className="alert alert-light border">
            No donor medicine &amp; equipment drives are active right now.
          </div>
        ) : (
          <div className="row g-3">
            {donorDrives.map((entry) => {
              const med = entry.medicalAid;
              const totalPacks = Number(med.packsCount || entry.quantity || 1);
              const remainingPacks = Number(med.remainingPacks ?? entry.remainingPacks ?? totalPacks);
              const proofUrl = med.itemPreview?.dataUrl;

              return (
                <div className="col-md-6 col-lg-4" key={entry.key}>
                  <div className="card h-100 shadow-sm">
                    <div className="card-body d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          <span className="badge text-bg-success">
                            Verified Unopened &amp; Valid Expiry
                          </span>
                          {med.expiryDate && (
                            <span className="badge text-bg-light border text-dark">
                              Expiry: {med.expiryDate}
                            </span>
                          )}
                          {med.estimatedWeightKg > 0 && (
                            <span className="badge text-bg-light border text-dark">
                              ~{med.estimatedWeightKg} kg
                            </span>
                          )}
                        </div>

                        <h3 className="h6 fw-bold mb-1">
                          {entry.name} &bull; {med.cityArea || entry.city || 'Pakistan'}
                        </h3>

                        <p className="small fw-semibold mb-1">{entry.title || med.careTypeLabel}</p>
                        <p className="small text-secondary mb-2">{med.contents}</p>

                        <div className="border rounded p-2 bg-light small mb-3">
                          <div className="d-flex justify-content-between">
                            <span>Available Kits:</span>
                            <strong>{remainingPacks} / {totalPacks} Kits</strong>
                          </div>
                          <div className="d-flex justify-content-between text-secondary mt-1">
                            <span>City / Sector:</span>
                            <span>{med.cityArea || entry.city || 'Pakistan'}</span>
                          </div>
                          {proofUrl && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary mt-2 w-100"
                              onClick={() =>
                                setPreviewSlipEntry(
                                  previewSlipEntry?.key === entry.key ? null : entry
                                )
                              }
                            >
                              {previewSlipEntry?.key === entry.key
                                ? 'Hide Item Proof'
                                : 'View Item Proof'}
                            </button>
                          )}
                          {previewSlipEntry?.key === entry.key && proofUrl && (
                            <div className="mt-2 text-center">
                              <img
                                src={proofUrl}
                                alt={`${entry.name} medicine kit proof`}
                                className="img-fluid rounded border"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline-success w-100 fw-semibold"
                        disabled={remainingPacks === 0}
                        onClick={() => handleOpenClaimModal(entry)}
                      >
                        {remainingPacks === 0
                          ? 'All Kits Claimed'
                          : isReceiver
                          ? 'Request Medicine / Supply'
                          : 'View Drive Details'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {sponsorTarget && (
        <SponsorMedicalModal
          entry={sponsorTarget}
          user={user}
          activeOffers={donorActiveDrives}
          onClose={() => setSponsorTarget(null)}
          onSubmitFinancial={handleSponsorFinancial}
          onSubmitPhysical={handleSponsorPhysical}
        />
      )}

      {claimTarget && (
        <ClaimMedicalDriveModal
          offer={claimTarget}
          user={user}
          onClose={() => setClaimTarget(null)}
          onSubmit={handleClaimSubmit}
        />
      )}

      {/* Tab 3: Request Medical Aid / Offer Medicines */}
      {activeTab === 'post' && (
        <div className="card p-4 shadow-sm">
          {isVolunteer ? (
            <>
              <h2 className="h5 fw-bold mb-2">Volunteer Physical Delivery Queue</h2>
              <p className="text-secondary small mb-0">
                Volunteers coordinate pickup photos and 6-digit OTP deliveries from the Volunteer Dashboard once physical medicine packs or medical devices are matched.
              </p>
            </>
          ) : isDonor ? (
            <>
              <h2 className="h5 fw-bold text-success-emphasis mb-3">
                Offer Unopened Medicines or Medical Equipment
              </h2>
              <MedicalDonorForm
                user={user}
                onSaveEntry={(payload) => {
                  const next = [{ key: Date.now(), ...payload }, ...load('entries')];
                  save('entries', next);
                  setEntries(next);
                  setActiveTab('donors');
                  setActionNotice('Your Medicine & Equipment Drive has been published under Donor Medicine & Supply Drives.');
                }}
              />
            </>
          ) : isReceiver ? (
            <>
              <h2 className="h5 fw-bold text-success-emphasis mb-3">
                Post Verified Medical Aid Request
              </h2>
              <MedicalRequestForm
                user={user}
                onSaveEntry={(payload) => {
                  const next = [{ key: Date.now(), ...payload }, ...load('entries')];
                  save('entries', next);
                  setEntries(next);
                  setActiveTab('requests');
                  setActionNotice('Your Verified Medical Aid Request has been published under Active Patient & Medicine Cases.');
                }}
              />
            </>
          ) : (
            <div className="alert alert-light border small mb-0">
              Please log in as a Donor or Recipient to post in Medical &amp; Medicine Aid.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
