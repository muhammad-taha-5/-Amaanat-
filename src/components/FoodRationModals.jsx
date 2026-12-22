import { useState } from 'react';
import { readProofFile } from '../utils/storage.js';

/**
 * Modal 1: Donor Sponsoring an Active Family Ration Request (Tab 1).
 * Modal 2: Recipient Claiming Kits from a Donor Sponsored Drive (Tab 2).
 */
export function SponsorRationModal({ entry, user, activeOffers = [], onClose, onSubmit }) {
  const kit = entry.rationKit || {};
  const requestRemaining = Number(kit.remainingKits ?? kit.kitsCount ?? entry.quantity ?? 1);

  const defaultOffer =
    activeOffers.find(
      (o) =>
        o.rationKit?.kitId === kit.kitId &&
        (o.rationKit?.cityArea || o.city || '').toLowerCase() === (kit.cityArea || entry.city || '').toLowerCase()
    ) ||
    activeOffers.find((o) => o.rationKit?.kitId === kit.kitId) ||
    activeOffers[0] ||
    null;

  const [selectedOfferKey, setSelectedOfferKey] = useState(() =>
    defaultOffer ? String(defaultOffer.key) : ''
  );
  const selectedOffer = activeOffers.find((o) => String(o.key) === String(selectedOfferKey)) || null;
  const maxKits = selectedOffer
    ? Math.min(requestRemaining, Number(selectedOffer.rationKit?.remainingKits ?? selectedOffer.remainingKits ?? 1))
    : requestRemaining;

  const [kitsSponsored, setKitsSponsored] = useState('1');
  const [donorMessage, setDonorMessage] = useState('');
  const [paymentReceipt, setPaymentReceipt] = useState(null);
  const [showSlip, setShowSlip] = useState(false);
  const [error, setError] = useState('');

  const handleReceiptUpload = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setPaymentReceipt(parsed);
    } catch (err) {
      setError(err.message);
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const count = Number(kitsSponsored);
    if (!count || count < 1 || count > maxKits) {
      setError(`Please enter between 1 and ${maxKits} kit(s).`);
      return;
    }
    if (!paymentReceipt?.dataUrl) {
      setError('Utility Store Payment / Reservation Receipt (.jpg/.png) is mandatory.');
      return;
    }
    onSubmit({
      kitsSponsored: count,
      paymentReceipt,
      donorMessage: donorMessage.trim(),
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
              Sponsor / Fulfill Ration Kits &bull; {entry.name}
            </h3>
            <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={onClose} />
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {error && <div className="alert alert-danger small">{error}</div>}

              <div className="border rounded p-3 bg-light small mb-3">
                <div className="fw-bold text-success-emphasis mb-1">
                  🏪 {kit.storeName || 'Government Utility Store'}
                </div>
                {kit.storePhone && (
                  <div className="mb-1">
                    <strong>Store Manager Direct Contact:</strong> <code>{kit.storePhone}</code>{' '}
                    <span className="text-muted">(Call Store Manager first to verify the quotation slip)</span>
                  </div>
                )}
                <div className="text-secondary mb-2">
                  <strong>Kit:</strong> {kit.kitLabel}
                  {kit.includeInfantPack && ' + Infant & Child Nutrition Pack'} &bull;{' '}
                  <strong>Remaining:</strong> {maxKits} Kit(s)
                </div>

                {kit.quotationSlip?.dataUrl && (
                  <div>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-success"
                      onClick={() => setShowSlip((v) => !v)}
                    >
                      {showSlip ? 'Hide Store Quotation Slip' : '📄 View Store Quotation Slip'}
                    </button>
                    {showSlip && (
                      <div className="mt-2">
                        <img
                          src={kit.quotationSlip.dataUrl}
                          alt="Store Quotation Slip"
                          className="img-fluid rounded border"
                          style={{ maxHeight: '240px' }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="row g-3">
                {activeOffers.length > 0 && (
                  <div className="col-12">
                    <label className="form-label small fw-semibold">
                      Deduct from My Active Ration Drive
                    </label>
                    <select
                      className="form-select form-select-sm"
                      value={selectedOfferKey}
                      onChange={(e) => {
                        setSelectedOfferKey(e.target.value);
                        setKitsSponsored('1');
                      }}
                    >
                      {activeOffers.map((offer) => (
                        <option key={offer.key} value={String(offer.key)}>
                          {offer.rationKit?.kitLabel} &bull; {offer.rationKit?.cityArea || offer.city} (
                          {offer.rationKit?.remainingKits ?? offer.remainingKits ?? 0} / {offer.rationKit?.kitsCount} Kits Left)
                        </option>
                      ))}
                      <option value="">
                        Separate Emergency Fulfillment (Do not deduct from existing offer)
                      </option>
                    </select>
                  </div>
                )}

                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">
                    Kits Sponsoring Now (1–{maxKits}) *
                  </label>
                  <input
                    className="form-control"
                    type="number"
                    min="1"
                    max={maxKits}
                    required
                    value={kitsSponsored}
                    onChange={(e) => setKitsSponsored(e.target.value)}
                  />
                </div>

                <div className="col-sm-8">
                  <label className="form-label small fw-semibold">
                    Utility Store Payment / Reservation Receipt (.jpg/.png) *
                  </label>
                  <input
                    className="form-control"
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    required={!paymentReceipt}
                    onChange={handleReceiptUpload}
                  />
                  {paymentReceipt?.dataUrl && (
                    <div className="mt-2">
                      <img
                        src={paymentReceipt.dataUrl}
                        alt="Payment Receipt Preview"
                        className="img-thumbnail"
                        style={{ maxHeight: '120px' }}
                      />
                      <div className="small text-success mt-1">✓ {paymentReceipt.fileName}</div>
                    </div>
                  )}
                </div>

                <div className="col-12">
                  <label className="form-label small fw-semibold">Optional Message for Family</label>
                  <input
                    className="form-control"
                    type="text"
                    placeholder="e.g. Paid at Utility Store counter; please collect using this receipt."
                    value={donorMessage}
                    onChange={(e) => setDonorMessage(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-light" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-brand">
                Confirm &amp; Submit Store Receipt ({user.name})
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export function ClaimDonorDriveModal({ offer, user, onClose, onSubmit }) {
  const kit = offer.rationKit || {};
  const maxKits = Number(kit.remainingKits ?? offer.remainingKits ?? kit.kitsCount ?? offer.quantity ?? 1);
  const [form, setForm] = useState({
    kitsNeeded: '1',
    storeName: '',
    storePhone: '',
    cityArea: user.city || '',
  });
  const [quotationSlip, setQuotationSlip] = useState(null);
  const [error, setError] = useState('');

  const handleSlipUpload = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await readProofFile(file, true);
      setQuotationSlip(parsed);
    } catch (err) {
      setError(err.message);
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const count = Number(form.kitsNeeded);
    if (!count || count < 1 || count > maxKits) {
      setError(`Please enter between 1 and ${maxKits} kit(s).`);
      return;
    }
    if (!form.storeName.trim() || !form.storePhone.trim() || !form.cityArea.trim()) {
      setError('Utility Store Name, Store Manager Contact, and City / Sector are required.');
      return;
    }
    if (!quotationSlip?.dataUrl) {
      setError('Store Estimated Bill / Quotation Slip (.jpg/.png) is mandatory.');
      return;
    }
    onSubmit({
      kitsNeeded: count,
      storeName: form.storeName.trim(),
      storePhone: form.storePhone.trim(),
      cityArea: form.cityArea.trim(),
      quotationSlip,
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
              Request Kits from {offer.name}
            </h3>
            <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={onClose} />
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {error && <div className="alert alert-danger small">{error}</div>}

              <div className="alert alert-light border small mb-3">
                <strong>Donor Drive:</strong> {kit.kitLabel}
                {kit.includeInfantPack && ' + Infant Pack'} &bull;{' '}
                <strong>Available:</strong> {maxKits} Kit(s) in {kit.cityArea || offer.city}
              </div>

              <div className="row g-3">
                {activeOffers.length > 0 && (
                  <div className="col-12">
                    <label className="form-label small fw-semibold">
                      Deduct from My Active Ration Drive
                    </label>
                    <select
                      className="form-select form-select-sm"
                      value={selectedOfferKey}
                      onChange={(e) => {
                        setSelectedOfferKey(e.target.value);
                        setKitsSponsored('1');
                      }}
                    >
                      {activeOffers.map((offer) => (
                        <option key={offer.key} value={String(offer.key)}>
                          {offer.rationKit?.kitLabel} &bull; {offer.rationKit?.cityArea || offer.city} (
                          {offer.rationKit?.remainingKits ?? offer.remainingKits ?? 0} / {offer.rationKit?.kitsCount} Kits Left)
                        </option>
                      ))}
                      <option value="">
                        Separate Emergency Fulfillment (Do not deduct from existing offer)
                      </option>
                    </select>
                  </div>
                )}

                <div className="col-sm-4">
                  <label className="form-label small fw-semibold">
                    Kits Needed (1–{maxKits}) *
                  </label>
                  <input
                    className="form-control"
                    type="number"
                    min="1"
                    max={maxKits}
                    required
                    value={form.kitsNeeded}
                    onChange={(e) => setForm({ ...form, kitsNeeded: e.target.value })}
                  />
                </div>

                <div className="col-sm-8">
                  <label className="form-label small fw-semibold">
                    Utility Store Name &amp; Branch Code *
                  </label>
                  <input
                    className="form-control"
                    type="text"
                    required
                    placeholder="e.g. USC Utility Store Branch #0412, Township"
                    value={form.storeName}
                    onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                  />
                </div>

                <div className="col-sm-6">
                  <label className="form-label small fw-semibold">Store Manager Contact *</label>
                  <input
                    className="form-control"
                    type="tel"
                    required
                    placeholder="e.g. 042-35112233"
                    value={form.storePhone}
                    onChange={(e) => setForm({ ...form, storePhone: e.target.value })}
                  />
                </div>

                <div className="col-sm-6">
                  <label className="form-label small fw-semibold">City / Sector Only *</label>
                  <input
                    className="form-control"
                    type="text"
                    required
                    placeholder="e.g. Johar Town, Lahore"
                    value={form.cityArea}
                    onChange={(e) => setForm({ ...form, cityArea: e.target.value })}
                  />
                  <small className="text-muted d-block mt-1">No full home street address.</small>
                </div>

                <div className="col-12">
                  <label className="form-label small fw-semibold">
                    Store Estimated Bill / Quotation Slip (.jpg/.png) *
                  </label>
                  <input
                    className="form-control"
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    required={!quotationSlip}
                    onChange={handleSlipUpload}
                  />
                  {quotationSlip?.dataUrl && (
                    <div className="mt-2">
                      <img
                        src={quotationSlip.dataUrl}
                        alt="Quotation Slip Preview"
                        className="img-thumbnail"
                        style={{ maxHeight: '120px' }}
                      />
                      <div className="small text-success mt-1">✓ {quotationSlip.fileName}</div>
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
                Submit Ration Kit Claim
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
