import { useEffect, useState } from 'react';
import FoodRationRequestForm from './FoodRationRequestForm.jsx';
import FoodRationDonorForm from './FoodRationDonorForm.jsx';
import { ClaimDonorDriveModal, SponsorRationModal } from './FoodRationModals.jsx';
import {
  generateStoreVoucherPin,
  isDonorBlockedByRecipient,
  load,
  save,
  seedRationDemoData,
} from '../utils/storage.js';

/**
 * Food & Ration Portal (/category/food):
 * Reuses the header, trust-strip, card-grid, progress-bar, and tab-switcher
 * patterns from FinancialZakatSection.jsx and BloodSosPortal.jsx.
 */
export default function FoodRationPortal({ user }) {
  const [activeTab, setActiveTab] = useState('requests'); // 'requests' | 'donors' | 'post'
  const [entries, setEntries] = useState(() => {
    seedRationDemoData();
    return load('entries');
  });
  const [actionNotice, setActionNotice] = useState(null);
  const [previewSlipEntry, setPreviewSlipEntry] = useState(null);
  const [sponsorTarget, setSponsorTarget] = useState(null);
  const [claimTarget, setClaimTarget] = useState(null);

  useEffect(() => {
    seedRationDemoData();
    setEntries(load('entries'));
  }, []);

  const isDonor = user.role === 'donor';
  const isReceiver = user.role === 'receiver';
  const isVolunteer = user.role === 'volunteer';

  const latestUser = load('users').find((u) => u.cnic === user.cnic) || user;
  const isDonorSuspended = Boolean(
    latestUser.isSuspended || latestUser.suspended || (latestUser.fraudStrikes || 0) >= 3
  );

  const handleOpenSponsorModal = (entry) => {
    setActionNotice(null);
    if (!isDonor) {
      setActionNotice('Only logged-in Donor accounts can sponsor family ration requests.');
      return;
    }
    if (isDonorSuspended) {
      setActionNotice('Your Donor account is suspended due to fraud strikes and cannot sponsor requests.');
      return;
    }
    if (isDonorBlockedByRecipient(entry.by, user.cnic)) {
      setActionNotice('You have been blocked by this Recipient from responding to their requests.');
      return;
    }
    setSponsorTarget(entry);
  };

  const handleSponsorSubmit = ({ kitsSponsored, paymentReceipt, donorMessage, linkedOfferKey }) => {
    if (!sponsorTarget) return;
    const allEntries = load('entries');
    const contribution = {
      id: Date.now(),
      voucherPin: generateStoreVoucherPin(),
      donorCnic: user.cnic,
      donorName: user.name,
      donorPhone: user.phone || '',
      kitsSponsored,
      linkedOfferKey: linkedOfferKey || null,
      paymentReceipt,
      donorMessage,
      status: 'arranged_pending',
      createdAt: new Date().toISOString(),
    };

    const next = allEntries.map((item) => {
      if (item.key === sponsorTarget.key) {
        const prevRemaining = Number(item.rationKit?.remainingKits ?? item.remainingKits ?? item.rationKit?.kitsCount ?? item.quantity ?? 1);
        const nextRemaining = Math.max(0, prevRemaining - kitsSponsored);
        return {
          ...item,
          status: nextRemaining === 0 ? '⏳ Arranged • Pending' : 'Partially Arranged',
          remainingKits: nextRemaining,
          donorCnics: Array.from(new Set([...(item.donorCnics || []), user.cnic])),
          contributions: [...(item.contributions || []), contribution],
          rationKit: {
            ...item.rationKit,
            remainingKits: nextRemaining,
          },
        };
      }
      if (linkedOfferKey && String(item.key) === String(linkedOfferKey)) {
        const prevOfferRem = Number(item.rationKit?.remainingKits ?? item.remainingKits ?? item.rationKit?.kitsCount ?? item.quantity ?? 1);
        const nextOfferRem = Math.max(0, prevOfferRem - kitsSponsored);
        return {
          ...item,
          status: nextOfferRem === 0 ? 'FULFILLED' : 'Partially Claimed',
          remainingKits: nextOfferRem,
          rationKit: {
            ...item.rationKit,
            remainingKits: nextOfferRem,
          },
        };
      }
      return item;
    });

    save('entries', next);
    setEntries(next);
    setSponsorTarget(null);
    setActionNotice(
      linkedOfferKey
        ? `Sponsored ${kitsSponsored} kit(s) for ${sponsorTarget.name} and deducted from your active Ration Drive!`
        : `Sponsored ${kitsSponsored} kit(s) for ${sponsorTarget.name} with Store Payment Receipt! Tracked in My Donations & Tracking.`
    );
  };

  const handleOpenClaimModal = (offer) => {
    setActionNotice(null);
    if (!isReceiver) {
      setActionNotice('Only logged-in Recipient accounts can request kits from a Donor Sponsored Drive.');
      return;
    }
    setClaimTarget(offer);
  };

  const handleClaimSubmit = ({ kitsNeeded, storeName, storePhone, cityArea, quotationSlip }) => {
    if (!claimTarget) return;
    const allEntries = load('entries');
    const claimId = Date.now();
    const offerKit = claimTarget.rationKit || {};

    const updated = allEntries.map((item) => {
      if (item.key !== claimTarget.key) return item;
      const prevRemaining = Number(item.rationKit?.remainingKits ?? item.remainingKits ?? item.rationKit?.kitsCount ?? item.quantity ?? 1);
      const nextRemaining = Math.max(0, prevRemaining - kitsNeeded);
      return {
        ...item,
        status: nextRemaining === 0 ? 'FULFILLED' : 'open',
        remainingKits: nextRemaining,
        claims: [
          ...(item.claims || []),
          {
            id: claimId,
            recipientCnic: user.cnic,
            recipientName: user.name,
            kitsNeeded,
            storeName,
            storePhone,
            cityArea,
            createdAt: new Date().toISOString(),
          },
        ],
        rationKit: {
          ...item.rationKit,
          remainingKits: nextRemaining,
        },
      };
    });

    const linkedEntry = {
      key: claimId + 1,
      category: 'food',
      type: 'receiver',
      by: user.cnic,
      name: user.name,
      city: cityArea,
      matchedBy: claimTarget.by,
      donorCnics: [claimTarget.by],
      linkedOfferKey: claimTarget.key,
      title: `${kitsNeeded}x ${offerKit.kitLabel || 'Ration Kit'}${offerKit.includeInfantPack ? ' + Infant Pack' : ''}`,
      quantity: kitsNeeded,
      details: `${kitsNeeded} ${offerKit.kitLabel || 'Ration Kit'} • ${storeName}, ${cityArea}`,
      status: '⏳ Awaiting Store Receipt',
      contributions: [
        {
          id: claimId,
          voucherPin: generateStoreVoucherPin(),
          donorCnic: claimTarget.by,
          donorName: claimTarget.name,
          donorPhone: offerKit.donorPhone || '',
          kitsSponsored: kitsNeeded,
          paymentReceipt: null,
          donorMessage: 'Claimed from Donor Sponsored Ration Drive — awaiting Store Payment Receipt.',
          status: 'awaiting_receipt',
          createdAt: new Date().toISOString(),
        },
      ],
      rationKit: {
        kitId: offerKit.kitId,
        kitLabel: offerKit.kitLabel,
        contents: offerKit.contents,
        kitsCount: kitsNeeded,
        remainingKits: 0,
        includeInfantPack: Boolean(offerKit.includeInfantPack),
        cityArea,
        storeName,
        storePhone,
        quotationSlip,
      },
    };

    const next = [linkedEntry, ...updated];
    save('entries', next);
    setEntries(next);
    setClaimTarget(null);
    setActionNotice(`Requested ${kitsNeeded} kit(s) from ${claimTarget.name}! Linked entry added to both Donor & Recipient dashboards.`);
  };

  const foodEntries = entries.filter((x) => x.category === 'food' && x.rationKit);
  const rationRequests = foodEntries.filter((x) => {
    if (x.type !== 'receiver') return false;
    if (
      x.status === 'COMPLETED' ||
      x.status === '✅ Donation Completed' ||
      x.status === '⚠ Under Admin Audit (Repeated Denials)'
    ) return false;
    const rem = Number(x.rationKit?.remainingKits ?? 0);
    const contribs = x.contributions || [];
    const allContribsCompleted = contribs.length > 0 && contribs.every((c) => c.status === 'COMPLETED');
    return !(rem === 0 && allContribsCompleted);
  });
  const donorActiveDrives = foodEntries.filter(
    (x) =>
      x.type === 'donor' &&
      x.by === user.cnic &&
      x.status !== 'COMPLETED' &&
      x.status !== '✅ Donation Completed' &&
      Number(x.rationKit?.remainingKits ?? x.remainingKits ?? 0) > 0
  );
  const donorDrives = foodEntries.filter((x) => {
    if (x.type !== 'donor') return false;
    if (
      x.status === 'COMPLETED' ||
      x.status === '✅ Donation Completed' ||
      x.status === '⚠ Under Admin Audit (Repeated Denials)'
    ) return false;
    const rem = Number(x.rationKit?.remainingKits ?? x.remainingKits ?? 0);
    if (rem > 0) return true;
    const linkedEntries = foodEntries.filter((r) => r.linkedOfferKey === x.key);
    const linkedContribs = foodEntries.flatMap((r) =>
      (r.contributions || []).filter((c) => c.linkedOfferKey === x.key)
    );
    const hasLinks = linkedEntries.length > 0 || linkedContribs.length > 0;
    const allEntriesDone = linkedEntries.every(
      (r) => r.status === 'COMPLETED' || r.status === '✅ Donation Completed'
    );
    const allContribsDone = linkedContribs.every((c) => c.status === 'COMPLETED');
    return !(hasLinks && allEntriesDone && allContribsDone);
  });

  return (
    <div className="container py-4">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <div>
          <h1 className="h2 fw-bold mb-1">🍲 Food &amp; Ration</h1>
          <p className="text-secondary mb-0">
            Standardized dry ration kits coordinated through verified Government Utility Stores.
          </p>
        </div>

        {!isVolunteer && (
          <button
            type="button"
            className="btn btn-brand"
            onClick={() => setActiveTab('post')}
          >
            {isDonor ? '+ Sponsor Ration Kits' : '+ Post Ration Request'}
          </button>
        )}
      </div>

      {/* Trust Strip */}
      <div className="bg-success-subtle border border-success-subtle rounded-3 px-3 py-2 mb-3 small fw-semibold text-success-emphasis">
        100% Address Privacy &bull; Standardized Dry Ration Kits &bull; Government Utility Store Verified
      </div>

      {isVolunteer && (
        <div className="alert alert-info small mb-3">
          <strong>Volunteer Physical Delivery:</strong> Food &amp; Ration kits are eligible for Volunteer Chain-of-Custody delivery once matched.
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
            Urgent Family Ration Requests ({rationRequests.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'donors' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('donors')}
          >
            Donor Sponsored Ration Drives ({donorDrives.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'post' ? 'active fw-bold text-success' : ''}`}
            onClick={() => setActiveTab('post')}
          >
            Post Request / Sponsor Kits
          </button>
        </li>
      </ul>

      {/* Tab 1: Urgent Family Ration Requests */}
      {activeTab === 'requests' && (
        rationRequests.length === 0 ? (
          <div className="alert alert-light border">
            No active family ration requests right now.
          </div>
        ) : (
          <div className="row g-3">
            {rationRequests.map((entry) => {
              const kit = entry.rationKit;
              const totalKits = Number(kit.kitsCount || entry.quantity || 1);
              const remainingKits = Number(kit.remainingKits ?? totalKits);
              const fulfilledKits = Math.max(0, totalKits - remainingKits);
              const fulfilledPct = totalKits > 0 ? Math.round((fulfilledKits / totalKits) * 100) : 0;

              return (
                <div className="col-md-6 col-lg-4" key={entry.key}>
                  <div className="card h-100 shadow-sm">
                    <div className="card-body d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          <span className="badge text-bg-success">{kit.kitLabel}</span>
                          {kit.includeInfantPack && (
                            <span className="badge text-bg-info">👶 + Infant &amp; Child Nutrition Pack</span>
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
                            title={`Fulfilled: ${fulfilledKits} of ${totalKits} Kits`}
                          />
                        </div>
                        <div className="d-flex justify-content-between small fw-semibold mb-2">
                          <span>Remaining Kits:</span>
                          <span>{remainingKits} / {totalKits} Kits</span>
                        </div>

                        <div className="border rounded p-2 bg-light small mb-3">
                          <div className="fw-semibold text-success-emphasis">
                            🏪 {kit.storeName || 'Government Utility Store'}
                          </div>
                          {kit.storePhone && (
                            <div className="text-secondary">
                              Store Contact: <code>{kit.storePhone}</code>
                            </div>
                          )}
                          {kit.quotationSlip?.dataUrl && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-success mt-2 w-100"
                              onClick={() => setPreviewSlipEntry(entry)}
                            >
                              📄 View Store Quotation Slip
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-brand w-100"
                        disabled={remainingKits === 0}
                        onClick={() => handleOpenSponsorModal(entry)}
                      >
                        {remainingKits === 0
                          ? 'All Kits Sponsored (Pending Confirmation)'
                          : isDonor
                          ? 'Sponsor / Fulfill Ration Kits'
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

      {/* Tab 2: Donor Sponsored Ration Drives */}
      {activeTab === 'donors' && (
        donorDrives.length === 0 ? (
          <div className="alert alert-light border">
            No donor sponsored ration drives are active right now.
          </div>
        ) : (
          <div className="row g-3">
            {donorDrives.map((entry) => {
              const kit = entry.rationKit;
              const totalKits = Number(kit.kitsCount || entry.quantity || 1);
              const remainingKits = Number(kit.remainingKits ?? entry.remainingKits ?? 0);

              return (
                <div className="col-md-6 col-lg-4" key={entry.key}>
                  <div className="card h-100 shadow-sm">
                    <div className="card-body d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          <span className="badge text-bg-success">Utility Store Verified</span>
                          {kit.includeInfantPack && (
                            <span className="badge text-bg-info">👶 + Infant Pack</span>
                          )}
                        </div>

                        <h3 className="h6 fw-bold mb-1">
                          {entry.name} &bull; {kit.cityArea || entry.city || 'Pakistan'}
                        </h3>

                        <p className="small fw-semibold mb-1">{kit.kitLabel}</p>
                        <p className="small text-secondary mb-2">{kit.contents}</p>

                        <div className="border rounded p-2 bg-light small mb-3">
                          <div className="d-flex justify-content-between">
                            <span>Available Kits:</span>
                            <strong>
                              {remainingKits === 0
                                ? `0 / ${totalKits} Kits (All Reserved • Pending Confirmation)`
                                : `${remainingKits} / ${totalKits} Kits`}
                            </strong>
                          </div>
                          <div className="d-flex justify-content-between text-secondary mt-1">
                            <span>City / Area:</span>
                            <span>{kit.cityArea || entry.city || 'Pakistan'}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline-success w-100 fw-semibold"
                        disabled={remainingKits === 0}
                        onClick={() => handleOpenClaimModal(entry)}
                      >
                        {remainingKits === 0
                          ? 'All Kits Reserved • Pending Confirmation'
                          : isReceiver
                          ? 'Request Kits from This Donor'
                          : 'Contact / Request Details'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Store Quotation Slip Preview Modal */}
      {previewSlipEntry?.rationKit?.quotationSlip?.dataUrl && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
          onClick={() => setPreviewSlipEntry(null)}
        >
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg">
              <div className="modal-header" style={{ background: '#0F5132', color: '#fff' }}>
                <h3 className="modal-title h6 mb-0">
                  Store Quotation Slip &bull; {previewSlipEntry.name}
                </h3>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  aria-label="Close"
                  onClick={() => setPreviewSlipEntry(null)}
                />
              </div>
              <div className="modal-body text-center">
                <p className="small text-secondary mb-2">
                  <strong>{previewSlipEntry.rationKit.storeName}</strong>
                  {previewSlipEntry.rationKit.storePhone && (
                    <> &bull; Contact: <code>{previewSlipEntry.rationKit.storePhone}</code></>
                  )}
                </p>
                <img
                  src={previewSlipEntry.rationKit.quotationSlip.dataUrl}
                  alt="Utility Store Quotation Slip"
                  className="img-fluid rounded border mb-3"
                  style={{ maxHeight: '360px' }}
                />
                <div className="d-flex justify-content-between align-items-center">
                  <a
                    href={previewSlipEntry.rationKit.quotationSlip.dataUrl}
                    download={previewSlipEntry.rationKit.quotationSlip.fileName || 'quotation-slip.png'}
                    className="btn btn-sm btn-outline-success"
                  >
                    ⬇ Download Slip
                  </a>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setPreviewSlipEntry(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {sponsorTarget && (
        <SponsorRationModal
          entry={sponsorTarget}
          user={user}
          activeOffers={donorActiveDrives}
          onClose={() => setSponsorTarget(null)}
          onSubmit={handleSponsorSubmit}
        />
      )}

      {claimTarget && (
        <ClaimDonorDriveModal
          offer={claimTarget}
          user={user}
          onClose={() => setClaimTarget(null)}
          onSubmit={handleClaimSubmit}
        />
      )}

      {/* Tab 3: Post Request / Sponsor Kits */}
      {activeTab === 'post' && (
        <div className="card p-4 shadow-sm">
          {isVolunteer ? (
            <>
              <h2 className="h5 fw-bold mb-2">Volunteer Delivery Queue</h2>
              <p className="text-secondary small mb-0">
                Volunteers coordinate physical pickups and deliveries from the Volunteer Dashboard once ration kits are matched.
              </p>
            </>
          ) : isReceiver ? (
            <>
              <h2 className="h5 fw-bold text-success-emphasis mb-3">
                Post Verified Family Ration Request
              </h2>
              <FoodRationRequestForm
                user={user}
                onSaveEntry={(payload) => {
                  const next = [{ key: Date.now(), ...payload }, ...load('entries')];
                  save('entries', next);
                  setEntries(next);
                  setActiveTab('requests');
                  setActionNotice('Your verified family ration request has been published under Urgent Family Ration Requests.');
                }}
              />
            </>
          ) : isDonor ? (
            <>
              <h2 className="h5 fw-bold text-success-emphasis mb-3">
                Sponsor Monthly Ration Kits (Donor Offer)
              </h2>
              <FoodRationDonorForm
                user={user}
                onSaveEntry={(payload) => {
                  const next = [{ key: Date.now(), ...payload }, ...load('entries')];
                  save('entries', next);
                  setEntries(next);
                  setActiveTab('donors');
                  setActionNotice('Your Ration Sponsorship Drive has been published under Donor Sponsored Ration Drives.');
                }}
              />
            </>
          ) : (
            <div className="alert alert-light border small mb-0">
              Please log in as a Donor to sponsor ration kits or as a Recipient to post a family ration request.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
