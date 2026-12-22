import { useEffect, useState } from 'react';
import ClothesRequestForm from './ClothesRequestForm.jsx';
import ClothesDonorForm from './ClothesDonorForm.jsx';
import { ClaimClothesDriveModal, SponsorClothesModal } from './ClothesModals.jsx';
import DeliveryStepperTracker from './DeliveryStepperTracker.jsx';
import {
  isDonorBlockedByRecipient,
  load,
  save,
  seedClothesDemoData,
} from '../utils/storage.js';

/**
 * Clothes & Essentials Portal (/category/clothes):
 * Reuses the header, trust-strip, card-grid, progress-bar, and 3-tab switcher
 * patterns from FoodRationPortal.jsx.
 */
export default function ClothesEssentialsPortal({ user }) {
  const [activeTab, setActiveTab] = useState('requests'); // 'requests' | 'donors' | 'post'
  const [entries, setEntries] = useState(() => {
    seedClothesDemoData();
    return load('entries');
  });
  const [actionNotice, setActionNotice] = useState(null);
  const [sponsorTarget, setSponsorTarget] = useState(null);
  const [claimTarget, setClaimTarget] = useState(null);

  useEffect(() => {
    seedClothesDemoData();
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
      setActionNotice('Only logged-in Donor accounts can fulfill clothes & essentials requests.');
      return;
    }
    if (isDonorSuspended) {
      setActionNotice('Your Donor account is suspended due to fraud strikes and cannot fulfill requests.');
      return;
    }
    if (isDonorBlockedByRecipient(entry.by, user.cnic)) {
      setActionNotice('You have been blocked by this Recipient from responding to their requests.');
      return;
    }
    setSponsorTarget(entry);
  };

  const handleSponsorSubmit = ({
    packsSponsored,
    estimatedWeightKg,
    pickupAddress,
    pickupPhone,
    itemPhoto,
    linkedOfferKey,
  }) => {
    if (!sponsorTarget) return;
    const allEntries = load('entries');
    const shipment = {
      id: Date.now(),
      donorCnic: user.cnic,
      donorName: user.name,
      recipientCnic: sponsorTarget.by,
      recipientName: sponsorTarget.name,
      packsCount: packsSponsored,
      estimatedWeightKg,
      cityArea: sponsorTarget.clothesKit?.cityArea || sponsorTarget.city || 'Pakistan',
      pickupAddress,
      pickupPhone,
      dropoffAddress: sponsorTarget.clothesKit?.privateAddress || '',
      dropoffPhone: sponsorTarget.clothesKit?.privatePhone || '',
      itemPhoto,
      linkedOfferKey: linkedOfferKey || null,
      deliveryStatus: 'AWAITING_VOLUNTEER',
      deliveryOtp: generateDeliveryOtp(),
      createdAt: new Date().toISOString(),
    };

    const next = allEntries.map((item) => {
      if (item.key === sponsorTarget.key) {
        const prevRem = Number(
          item.clothesKit?.remainingKits ?? item.clothesKit?.remainingPacks ?? item.remainingKits ?? item.quantity ?? 1
        );
        const nextRem = Math.max(0, prevRem - packsSponsored);
        return {
          ...item,
          status: nextRem === 0 ? 'AWAITING_VOLUNTEER' : 'Partially Arranged',
          deliveryStatus: 'AWAITING_VOLUNTEER',
          remainingKits: nextRem,
          remainingPacks: nextRem,
          donorCnics: Array.from(new Set([...(item.donorCnics || []), user.cnic])),
          shipments: [...(item.shipments || []), shipment],
          clothesKit: {
            ...item.clothesKit,
            remainingKits: nextRem,
            remainingPacks: nextRem,
          },
        };
      }
      if (linkedOfferKey && String(item.key) === String(linkedOfferKey)) {
        const prevOfferRem = Number(
          item.clothesKit?.remainingKits ?? item.clothesKit?.remainingPacks ?? item.remainingKits ?? item.quantity ?? 1
        );
        const nextOfferRem = Math.max(0, prevOfferRem - packsSponsored);
        return {
          ...item,
          status: nextOfferRem === 0 ? 'FULFILLED' : 'Partially Claimed',
          remainingKits: nextOfferRem,
          remainingPacks: nextOfferRem,
          clothesKit: {
            ...item.clothesKit,
            remainingKits: nextOfferRem,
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
      `Shipment created for ${sponsorTarget.name} (${packsSponsored} pack(s), ~${estimatedWeightKg} kg, Status: AWAITING_VOLUNTEER). Synced to Donor & Recipient dashboards.`
    );
  };

  const handleOpenClaimModal = (offer) => {
    setActionNotice(null);
    if (!isReceiver) {
      setActionNotice('Only logged-in Recipient accounts can request packs from a Donor Wardrobe Drive.');
      return;
    }
    setClaimTarget(offer);
  };

  const handleClaimSubmit = ({
    packsNeeded,
    estimatedWeightKg,
    cityArea,
    dropoffAddress,
    dropoffPhone,
  }) => {
    if (!claimTarget) return;
    const allEntries = load('entries');
    const claimId = Date.now();
    const offerKit = claimTarget.clothesKit || {};
    const deliveryOtp = generateDeliveryOtp();

    const updated = allEntries.map((item) => {
      if (item.key !== claimTarget.key) return item;
      const prevRem = Number(
        item.clothesKit?.remainingKits ?? item.clothesKit?.remainingPacks ?? item.remainingKits ?? item.quantity ?? 1
      );
      const nextRem = Math.max(0, prevRem - packsNeeded);
      return {
        ...item,
        status: nextRem === 0 ? 'FULFILLED' : 'open',
        remainingKits: nextRem,
        remainingPacks: nextRem,
        claims: [
          ...(item.claims || []),
          {
            id: claimId,
            recipientCnic: user.cnic,
            recipientName: user.name,
            packsNeeded,
            cityArea,
            createdAt: new Date().toISOString(),
          },
        ],
        clothesKit: {
          ...item.clothesKit,
          remainingKits: nextRem,
          remainingPacks: nextRem,
        },
      };
    });

    const linkedShipmentEntry = {
      key: claimId + 1,
      category: 'clothes',
      type: 'receiver',
      by: user.cnic,
      name: user.name,
      city: cityArea,
      matchedBy: claimTarget.by,
      donorCnics: [claimTarget.by],
      linkedOfferKey: claimTarget.key,
      title: `${packsNeeded}x ${offerKit.kitLabel || 'Clothes Pack'}`,
      quantity: packsNeeded,
      remainingKits: 0,
      remainingPacks: 0,
      details: `${packsNeeded} ${offerKit.kitLabel || 'Clothes Pack'} (~${estimatedWeightKg} kg) • ${cityArea}`,
      deliveryStatus: 'AWAITING_VOLUNTEER',
      status: 'AWAITING_VOLUNTEER',
      shipments: [
        {
          id: claimId,
          donorCnic: claimTarget.by,
          donorName: claimTarget.name,
          recipientCnic: user.cnic,
          recipientName: user.name,
          packsCount: packsNeeded,
          estimatedWeightKg,
          cityArea,
          pickupAddress: offerKit.privateAddress || '',
          pickupPhone: offerKit.privatePhone || '',
          dropoffAddress,
          dropoffPhone,
          itemPhoto: offerKit.itemPreview || null,
          linkedOfferKey: claimTarget.key,
          deliveryStatus: 'AWAITING_VOLUNTEER',
          deliveryOtp,
          createdAt: new Date().toISOString(),
        },
      ],
      clothesKit: {
        kitId: offerKit.kitId,
        kitLabel: offerKit.kitLabel,
        contents: offerKit.contents,
        packsCount: packsNeeded,
        remainingKits: 0,
        remainingPacks: 0,
        condition: offerKit.condition,
        season: offerKit.season,
        sizeRange: offerKit.sizeRange,
        estimatedWeightKg,
        cityArea,
        privateAddress: dropoffAddress,
        privatePhone: dropoffPhone,
        itemPreview: offerKit.itemPreview || null,
      },
    };

    const next = [linkedShipmentEntry, ...updated];
    save('entries', next);
    setEntries(next);
    setClaimTarget(null);
    setActionNotice(
      `Claimed ${packsNeeded} pack(s) from ${claimTarget.name}! Shipment created (AWAITING_VOLUNTEER) with your secret 6-digit Delivery OTP on your Recipient Dashboard.`
    );
  };

  const clothesEntries = entries.filter((x) => x.category === 'clothes' && x.clothesKit);
  const donorActiveDrives = clothesEntries.filter(
    (x) =>
      x.type === 'donor' &&
      x.by === user.cnic &&
      x.status !== 'COMPLETED' &&
      x.status !== '✅ Donation Completed' &&
      Number(x.clothesKit?.remainingKits ?? x.clothesKit?.remainingPacks ?? x.remainingKits ?? 0) > 0
  );
  const clothesRequests = clothesEntries.filter((x) => {
    if (x.type !== 'receiver') return false;
    if (x.status === 'COMPLETED' || x.status === '✅ Donation Completed') return false;
    const rem = Number(x.clothesKit?.remainingKits ?? x.clothesKit?.remainingPacks ?? x.remainingKits ?? 0);
    const ships = x.shipments || [];
    const allDelivered =
      (ships.length > 0 && ships.every((s) => s.deliveryStatus === 'DELIVERED')) ||
      x.delivery?.stage === 'DELIVERED';
    return !(rem === 0 && allDelivered);
  });
  const donorDrives = clothesEntries.filter((x) => {
    if (x.type !== 'donor') return false;
    if (x.status === 'COMPLETED' || x.status === '✅ Donation Completed') return false;
    const rem = Number(x.clothesKit?.remainingKits ?? x.clothesKit?.remainingPacks ?? x.remainingKits ?? 0);
    if (rem > 0) return true;
    const linkedEntries = clothesEntries.filter((r) => r.linkedOfferKey === x.key);
    const linkedShipments = clothesEntries.flatMap((r) =>
      (r.shipments || []).filter((s) => s.linkedOfferKey === x.key)
    );
    const hasLinks = linkedEntries.length > 0 || linkedShipments.length > 0;
    const allEntriesDone = linkedEntries.every(
      (r) =>
        r.status === 'COMPLETED' ||
        r.status === '✅ Donation Completed' ||
        r.deliveryStatus === 'DELIVERED'
    );
    const allShipsDone = linkedShipments.every((s) => s.deliveryStatus === 'DELIVERED');
    return !(hasLinks && allEntriesDone && allShipsDone);
  });

  return (
    <div className="container py-4">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <div>
          <h1 className="h2 fw-bold mb-1">👕 Clothes &amp; Essentials</h1>
          <p className="text-secondary mb-0">
            Dignity-checked seasonal clothing, kids wear, and winter bedding coordinated via verified Volunteers.
          </p>
        </div>

        {!isVolunteer && (
          <button
            type="button"
            className="btn btn-brand"
            onClick={() => setActiveTab('post')}
          >
            {isDonor ? '+ Offer Clothes & Essentials' : '+ Post Clothes Request'}
          </button>
        )}
      </div>

      {/* Trust Strip */}
      <div className="bg-success-subtle border border-success-subtle rounded-3 px-3 py-2 mb-3 small fw-semibold text-success-emphasis">
        100% Address Privacy &bull; Dignity &amp; Condition Checked &bull; Volunteer Pickup &amp; 6-Digit OTP Verified
      </div>

      {isVolunteer && (
        <div className="alert alert-info small mb-3">
          <strong>Volunteer Physical Delivery:</strong> Clothes &amp; Essentials packs are eligible for Volunteer Chain-of-Custody pickup &amp; 6-digit OTP delivery from your Volunteer Dashboard.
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
            Urgent Clothes &amp; Essentials Requests ({clothesRequests.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'donors' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('donors')}
          >
            Donor Wardrobe &amp; Essential Drives ({donorDrives.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'post' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('post')}
          >
            Post Request / Offer Clothes
          </button>
        </li>
      </ul>

      {/* Tab 1: Urgent Clothes & Essentials Requests */}
      {activeTab === 'requests' && (
        clothesRequests.length === 0 ? (
          <div className="alert alert-light border">
            No active clothes &amp; essentials requests right now.
          </div>
        ) : (
          <div className="row g-3">
            {clothesRequests.map((entry) => {
              const kit = entry.clothesKit;
              const totalPacks = Number(kit.packsCount || entry.quantity || 1);
              const remainingPacks = Number(kit.remainingPacks ?? entry.remainingPacks ?? totalPacks);
              const fulfilledPacks = Math.max(0, totalPacks - remainingPacks);
              const fulfilledPct = totalPacks > 0 ? Math.round((fulfilledPacks / totalPacks) * 100) : 0;

              const assignedVolunteer = entry.delivery?.volunteerCnic
                ? users.find((u) => u.cnic === entry.delivery.volunteerCnic)
                : null;

              return (
                <div className="col-md-6 col-lg-4" key={entry.key}>
                  <div className="card h-100 shadow-sm">
                    <div className="card-body d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          <span className="badge text-bg-success">{kit.kitLabel}</span>
                          {kit.sizeRange && (
                            <span className="badge text-bg-light border text-dark">Size: {kit.sizeRange}</span>
                          )}
                          {kit.season && (
                            <span className="badge text-bg-light border text-dark">{kit.season}</span>
                          )}
                          {kit.includeKidsBundle && (
                            <span className="badge text-bg-info">+ Kids Bundle</span>
                          )}
                        </div>

                        <h3 className="h6 fw-bold mb-1">
                          {entry.name} &bull; {kit.cityArea || entry.city || 'Pakistan'}
                        </h3>

                        <p className="small text-secondary mb-2">{kit.contents}</p>

                        {/* Remaining Kits Progress Bar */}
                        <div className="progress mb-2" style={{ height: '8px' }}>
                          <div
                            className="progress-bar bg-success"
                            style={{ width: `${fulfilledPct}%` }}
                            title={`Fulfilled: ${fulfilledPacks} of ${totalPacks} Packs`}
                          />
                        </div>
                        <div className="d-flex justify-content-between small fw-semibold mb-2">
                          <span>Remaining Packs:</span>
                          <span>{remainingPacks} / {totalPacks} Packs</span>
                        </div>

                        <div className="border rounded p-2 bg-light small mb-3">
                          <div className="text-success-emphasis fw-semibold">
                            🔒 City/Sector Privacy: {kit.cityArea || entry.city || 'Pakistan'}
                          </div>
                          {(entry.delivery?.volunteerCnic || entry.deliveryStatus) && (
                            <div className="mt-2">
                              <DeliveryStepperTracker entry={entry} compact={true} />
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-brand w-100"
                        disabled={remainingPacks === 0}
                        onClick={() => handleOpenSponsorModal(entry)}
                      >
                        {remainingPacks === 0
                          ? `Delivery ${entry.delivery?.stage || entry.deliveryStatus || 'In Progress'}`
                          : isDonor
                          ? 'Fulfill / Donate Clothes Pack'
                          : 'Ready for Donor Support'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Tab 2: Donor Wardrobe & Essential Drives */}
      {activeTab === 'donors' && (
        donorDrives.length === 0 ? (
          <div className="alert alert-light border">
            No donor wardrobe &amp; essential drives are active right now.
          </div>
        ) : (
          <div className="row g-3">
            {donorDrives.map((entry) => {
              const kit = entry.clothesKit;
              const totalPacks = Number(kit.packsCount || entry.quantity || 1);
              const remainingPacks = Number(kit.remainingPacks ?? entry.remainingPacks ?? totalPacks);
              const isBrandNew = (kit.condition || '').toLowerCase().includes('new');

              return (
                <div className="col-md-6 col-lg-4" key={entry.key}>
                  <div className="card h-100 shadow-sm">
                    <div className="card-body d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          <span className={`badge ${isBrandNew ? 'text-bg-success' : 'text-bg-info'}`}>
                            {kit.condition || 'Gently Used & Washed'}
                          </span>
                          <span className="badge text-bg-light border text-dark">
                            Volunteer &amp; OTP Verified
                          </span>
                        </div>

                        <h3 className="h6 fw-bold mb-1">
                          {entry.name} &bull; {kit.cityArea || entry.city || 'Pakistan'}
                        </h3>

                        <p className="small fw-semibold mb-1">{kit.kitLabel}</p>
                        <p className="small text-secondary mb-2">{kit.contents}</p>

                        <div className="border rounded p-2 bg-light small mb-3">
                          <div className="d-flex justify-content-between">
                            <span>Available Packs:</span>
                            <strong>{remainingPacks} / {totalPacks} Packs</strong>
                          </div>
                          <div className="d-flex justify-content-between text-secondary mt-1">
                            <span>City / Sector:</span>
                            <span>{kit.cityArea || entry.city || 'Pakistan'}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline-success w-100 fw-semibold"
                        disabled={remainingPacks === 0}
                        onClick={() => handleOpenClaimModal(entry)}
                      >
                        {remainingPacks === 0
                          ? 'All Packs Claimed'
                          : isReceiver
                          ? 'Request Clothes Pack'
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

      {/* Tab 3: Post Request / Offer Clothes (Ready for Part 2) */}
      {sponsorTarget && (
        <SponsorClothesModal
          entry={sponsorTarget}
          user={user}
          activeOffers={donorActiveDrives}
          onClose={() => setSponsorTarget(null)}
          onSubmit={handleSponsorSubmit}
        />
      )}

      {claimTarget && (
        <ClaimClothesDriveModal
          offer={claimTarget}
          user={user}
          onClose={() => setClaimTarget(null)}
          onSubmit={handleClaimSubmit}
        />
      )}

      {activeTab === 'post' && (
        <div className="card p-4 shadow-sm">
          {isVolunteer ? (
            <>
              <h2 className="h5 fw-bold mb-2">Volunteer Physical Delivery Queue</h2>
              <p className="text-secondary small mb-0">
                Volunteers coordinate pickup photos and 6-digit OTP deliveries from the Volunteer Dashboard once clothes packs are matched.
              </p>
            </>
          ) : isDonor ? (
            <>
              <h2 className="h5 fw-bold text-success-emphasis mb-3">
                Offer Clothes &amp; Essentials (Donor Wardrobe Drive)
              </h2>
              <ClothesDonorForm
                user={user}
                onSaveEntry={(payload) => {
                  const next = [{ key: Date.now(), ...payload }, ...load('entries')];
                  save('entries', next);
                  setEntries(next);
                  setActiveTab('donors');
                  setActionNotice('Your Wardrobe & Essentials Offer has been published under Donor Wardrobe & Essential Drives.');
                }}
              />
            </>
          ) : isReceiver ? (
            <>
              <h2 className="h5 fw-bold text-success-emphasis mb-3">
                Post Verified Clothes &amp; Essentials Request
              </h2>
              <ClothesRequestForm
                user={user}
                onSaveEntry={(payload) => {
                  const next = [{ key: Date.now(), ...payload }, ...load('entries')];
                  save('entries', next);
                  setEntries(next);
                  setActiveTab('requests');
                  setActionNotice('Your Clothes & Essentials request has been published under Urgent Clothes & Essentials Requests.');
                }}
              />
            </>
          ) : (
            <div className="alert alert-light border small mb-0">
              Please log in as a Donor or Recipient to post in Clothes &amp; Essentials.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
