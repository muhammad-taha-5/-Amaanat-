import { useState } from 'react';
import { CLOTHES_KITS, formatPhone, readProofFile } from '../utils/storage.js';

/**
 * Modal 1: Donor Sponsoring an Active Clothes Request (Tab 1)
 * Modal 2: Recipient Claiming Packs from a Donor Wardrobe Drive (Tab 2)
 */
export function SponsorClothesModal({ entry, user, activeOffers = [], onClose, onSubmit }) {
  const kit = entry.clothesKit || {};
  const requestRemaining = Number(kit.remainingKits ?? kit.remainingPacks ?? entry.remainingKits ?? entry.quantity ?? 1);

  const defaultOffer =
    activeOffers.find(
      (o) =>
        o.clothesKit?.kitId === kit.kitId &&
        (o.clothesKit?.cityArea || o.city || '').toLowerCase() === (kit.cityArea || entry.city || '').toLowerCase()
    ) ||
    activeOffers.find((o) => o.clothesKit?.kitId === kit.kitId) ||
    activeOffers[0] ||
    null;

  const [selectedOfferKey, setSelectedOfferKey] = useState(() =>
    defaultOffer ? String(defaultOffer.key) : ''
  );
  const selectedOffer = activeOffers.find((o) => String(o.key) === String(selectedOfferKey)) || null;
  const maxKits = selectedOffer
    ? Math.min(
        requestRemaining,
        Number(selectedOffer.clothesKit?.remainingKits ?? selectedOffer.clothesKit?.remainingPacks ?? selectedOffer.remainingKits ?? 1)
      )
    : requestRemaining;

  const [packsSponsored, setPacksSponsored] = useState('1');
  const [pickupAddress, setPickupAddress] = useState(
    () => selectedOffer?.clothesKit?.privateAddress || ''
  );
  const [pickupPhone, setPickupPhone] = useState(
    () => selectedOffer?.clothesKit?.privatePhone || user.phone || ''
  );
  const [itemPhoto, setItemPhoto] = useState(() => selectedOffer?.clothesKit?.itemPreview || null);
  const [error, setError] = useState('');

  const kitDef = CLOTHES_KITS.find((k) => k.id === kit.kitId) || CLOTHES_KITS[0];
  const estWeightKg = Number((Number(packsSponsored || 1) * (kitDef.defaultWeightKg || 2)).toFixed(1));

  const handlePhotoUpload = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setItemPhoto(parsed);
    } catch (err) {
      setError(err.message);
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const count = Number(packsSponsored);
    if (!count || count < 1 || count > maxKits) {
      setError(`Please enter between 1 and ${maxKits} pack(s).`);
      return;
    }
    if (!pickupAddress.trim() || !pickupPhone.trim()) {
      setError('Private Pickup Street Address and Phone are required for the Volunteer.');
      return;
    }
    if (!itemPhoto?.dataUrl) {
      setError('Item Photo Upload (.jpg/.png) is mandatory.');
      return;
    }
    onSubmit({
      packsSponsored: count,
      estimatedWeightKg: estWeightKg,
      pickupAddress: pickupAddress.trim(),
      pickupPhone: pickupPhone.trim(),
      itemPhoto,
      linkedOfferKey: selectedOffer ? selectedOffer.key : null,
    });
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      role="dialog"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
      onClick={onClose}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header" style={{ background: '#0F5132', color: '#fff' }}>
            <h3 className="modal-title h6 mb-0">
              Fulfill / Donate Clothes Pack &bull; {entry.name}
            </h3>
            <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={onClose} />
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {error && <div className="alert alert-danger small">{error}</div>}

              <div className="border rounded p-3 bg-light small mb-3">
                <div>
                  <strong>Kit:</strong> {kit.kitLabel} &bull; <strong>Season:</strong> {kit.season || 'All-Season'} &bull;{' '}
                  <strong>Size:</strong> {kit.sizeRange || 'Standard'}
                </div>
                <div className="text-secondary mt-1">
                  <strong>City / Sector:</strong> {kit.cityArea || entry.city} &bull;{' '}
                  <strong>Remaining Needed:</strong> {requestRemaining} Pack(s)
                </div>
              </div>

              <div className="row g-3">
                {activeOffers.length > 0 && (
                  <div className="col-12">
                    <label className="form-label small fw-semibold">
                      Deduct from My Active Wardrobe Drive
                    </label>
                    <select
                      className="form-select form-select-sm"
                      value={selectedOfferKey}
                      onChange={(e) => {
                        const nextKey = e.target.value;
                        setSelectedOfferKey(nextKey);
                        setPacksSponsored('1');
                        const nextOffer = activeOffers.find((o) => String(o.key) === String(nextKey));
                        if (nextOffer?.clothesKit?.privateAddress) {
                          setPickupAddress(nextOffer.clothesKit.privateAddress);
                        }
                        if (nextOffer?.clothesKit?.itemPreview) {
                          setItemPhoto(nextOffer.clothesKit.itemPreview);
                        }
                      }}
                    >
                      {activeOffers.map((offer) => (
                        <option key={offer.key} value={String(offer.key)}>
                          {offer.clothesKit?.kitLabel} &bull; {offer.clothesKit?.cityArea || offer.city} (
                          {offer.clothesKit?.remainingKits ?? offer.clothesKit?.remainingPacks ?? offer.remainingKits ?? 0} /{' '}
                          {offer.clothesKit?.packsCount} Packs Left)
                        </option>
                      ))}
                      <option value="">
                        Separate Fulfillment (Do not deduct from existing offer)
                      </option>
                    </select>
                  </div>
                )}

                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">
                    Quantity (1–{maxKits}) *
                  </label>
                  <input
                    className="form-control"
                    type="number"
                    min="1"
                    max={maxKits}
                    required
                    value={packsSponsored}
                    onChange={(e) => setPacksSponsored(e.target.value)}
                  />
                  <small className="text-muted">Est. Weight: ~{estWeightKg} kg</small>
                </div>

                <div className="col-sm-8">
                  <label className="form-label small fw-semibold">
                    Private Pickup Contact Phone (Volunteer-Only) *
                  </label>
                  <input
                    className="form-control"
                    type="tel"
                    required
                    placeholder="03XX-XXXXXXX"
                    value={pickupPhone}
                    onChange={(e) => setPickupPhone(formatPhone(e.target.value))}
                  />
                </div>

                <div className="col-12">
                  <label className="form-label small fw-semibold">
                    Private Pickup Street Address (Unlocked ONLY for assigned Volunteer) *
                  </label>
                  <input
                    className="form-control"
                    type="text"
                    required
                    placeholder="House #, Street #, Block / Sector"
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                  />
                </div>

                <div className="col-12">
                  <label className="form-label small fw-semibold">
                    Item Photo Upload (.jpg/.png) *
                  </label>
                  <input
                    className="form-control form-control-sm"
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    required={!itemPhoto}
                    onChange={handlePhotoUpload}
                  />
                  {itemPhoto?.dataUrl && (
                    <div className="mt-2">
                      <img
                        src={itemPhoto.dataUrl}
                        alt="Clothes Item Preview"
                        className="img-thumbnail"
                        style={{ maxHeight: '120px' }}
                      />
                      <div className="small text-success mt-1">✓ {itemPhoto.fileName}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-light" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-brand">
                Confirm Shipment &amp; Await Volunteer ({user.name})
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export function ClaimClothesDriveModal({ offer, user, onClose, onSubmit }) {
  const kit = offer.clothesKit || {};
  const maxKits = Number(kit.remainingKits ?? kit.remainingPacks ?? offer.remainingKits ?? kit.packsCount ?? offer.quantity ?? 1);
  const [form, setForm] = useState({
    packsNeeded: '1',
    cityArea: user.city || '',
    dropoffAddress: '',
    dropoffPhone: user.phone || '',
  });
  const [error, setError] = useState('');

  const kitDef = CLOTHES_KITS.find((k) => k.id === kit.kitId) || CLOTHES_KITS[0];
  const estWeightKg = Number((Number(form.packsNeeded || 1) * (kitDef.defaultWeightKg || 2)).toFixed(1));

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const count = Number(form.packsNeeded);
    if (!count || count < 1 || count > maxKits) {
      setError(`Please enter between 1 and ${maxKits} pack(s).`);
      return;
    }
    if (!form.cityArea.trim() || !form.dropoffAddress.trim() || !form.dropoffPhone.trim()) {
      setError('Public City/Sector, Private Drop-off Address, and Phone are required.');
      return;
    }
    onSubmit({
      packsNeeded: count,
      estimatedWeightKg: estWeightKg,
      cityArea: form.cityArea.trim(),
      dropoffAddress: form.dropoffAddress.trim(),
      dropoffPhone: form.dropoffPhone.trim(),
    });
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      role="dialog"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
      onClick={onClose}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header" style={{ background: '#0F5132', color: '#fff' }}>
            <h3 className="modal-title h6 mb-0">
              Request Clothes Pack from {offer.name}
            </h3>
            <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={onClose} />
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {error && <div className="alert alert-danger small">{error}</div>}

              <div className="alert alert-light border small mb-3">
                <strong>Donor Offer:</strong> {kit.kitLabel} ({kit.condition}) &bull;{' '}
                <strong>Available:</strong> {maxKits} Pack(s) in {kit.cityArea || offer.city}
              </div>

              <div className="row g-3">
                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">
                    Packs Needed (1–{maxKits}) *
                  </label>
                  <input
                    className="form-control"
                    type="number"
                    min="1"
                    max={maxKits}
                    required
                    value={form.packsNeeded}
                    onChange={(e) => setForm({ ...form, packsNeeded: e.target.value })}
                  />
                  <small className="text-muted">Est. Weight: ~{estWeightKg} kg</small>
                </div>

                <div className="col-sm-8">
                  <label className="form-label small fw-semibold">Public City / Sector *</label>
                  <input
                    className="form-control"
                    type="text"
                    required
                    placeholder="e.g. Johar Town, Lahore"
                    value={form.cityArea}
                    onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
                  />
                </div>

                <div className="col-sm-8">
                  <label className="form-label small fw-semibold">
                    Private Drop-off Street Address (Volunteer-Only) *
                  </label>
                  <input
                    className="form-control"
                    type="text"
                    required
                    placeholder="House #, Street #, Block / Mohalla"
                    value={form.dropoffAddress}
                    onChange={(e) => setForm({ ...form, dropoffAddress: e.target.value })}
                  />
                </div>

                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">Private Contact Phone *</label>
                  <input
                    className="form-control"
                    type="tel"
                    required
                    placeholder="03XX-XXXXXXX"
                    value={form.dropoffPhone}
                    onChange={(e) => setForm({ ...form, dropoffPhone: formatPhone(e.target.value) })}
                  />
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-light" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-brand">
                Claim Pack &amp; Generate Delivery OTP
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
