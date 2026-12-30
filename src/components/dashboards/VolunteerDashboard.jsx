import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import AccountSecuritySettings from '../AccountSecuritySettings.jsx';
import VolunteerDeliveryCard from '../VolunteerDeliveryCard.jsx';
import {
  formatCnic,
  isPhysicalCategory,
  load,
  save,
  VOLUNTEER_TRANSPORT_MODES,
} from '../../utils/storage.js';

const getTaskWeightKg = (task) => {
  const explicit =
    task?.clothesKit?.estimatedWeightKg ??
    task?.medicalAid?.estimatedWeightKg ??
    task?.shipments?.[0]?.estimatedWeightKg ??
    task?.estimatedWeightKg;
  if (explicit !== undefined && explicit !== null && !Number.isNaN(Number(explicit))) {
    return Number(explicit);
  }
  return Number((Number(task?.quantity || 1) * 2).toFixed(1));
};

const isDeliverableTask = (e) =>
  isPhysicalCategory(e.category) ||
  (e.category === 'medical' &&
    (e.deliveryStatus === 'AWAITING_VOLUNTEER' || e.delivery || (e.shipments || []).length > 0));

export default function VolunteerDashboard() {
  const { user, updateVolunteerStats } = useAuth();
  const [entries, setEntries] = useState(() => load('entries'));
  const [notice, setNotice] = useState('');
  const users = load('users');
  const latestVolunteer = users.find((u) => u.cnic === user.cnic) || user;
  const currentTransportId = latestVolunteer.transportMode || 'motorbike';
  const currentMaxWeightKg =
    Number(latestVolunteer.maxWeightKg) ||
    VOLUNTEER_TRANSPORT_MODES.find((m) => m.id === currentTransportId)?.maxWeightKg ||
    15;

  const [transportDraft, setTransportDraft] = useState(currentTransportId);

  // Unmatched/ready physical donations & shipments awaiting Volunteer pickup
  const availableTasks = entries.filter(
    (e) =>
      isDeliverableTask(e) &&
      (e.status !== 'open' || e.deliveryStatus === 'AWAITING_VOLUNTEER') &&
      !e.delivery
  );

  // Deliveries already assigned to this Volunteer (VOLUNTEER_ASSIGNED, IN_TRANSIT, DELIVERED)
  const myDeliveries = entries.filter(
    (e) => isDeliverableTask(e) && e.delivery?.volunteerCnic === user.cnic
  );

  const handleSaveTransport = (nextModeId) => {
    const modeObj =
      VOLUNTEER_TRANSPORT_MODES.find((m) => m.id === nextModeId) || VOLUNTEER_TRANSPORT_MODES[1];
    setTransportDraft(modeObj.id);
    updateVolunteerStats(user.cnic, {
      transportMode: modeObj.id,
      maxWeightKg: modeObj.maxWeightKg,
    });
    setNotice(`Transport capacity saved: ${modeObj.label}.`);
  };

  const handleUpdateEntry = (entryKey, patch) => {
    const next = load('entries').map((x) => (x.key === entryKey ? { ...x, ...patch } : x));
    save('entries', next);
    setEntries(next);
  };

  const handleAcceptTask = (entry) => {
    const taskWeight = getTaskWeightKg(entry);
    if (taskWeight > currentMaxWeightKg) {
      setNotice(`Cannot accept: ${taskWeight} kg exceeds your ${currentMaxWeightKg} kg transport limit.`);
      return;
    }

    const existingOtp = entry.shipments?.[0]?.deliveryOtp;
    const deliveryOtp = existingOtp || String(Math.floor(100000 + Math.random() * 900000));
    const assignedAt = new Date().toISOString();
    const volunteerPhone = latestVolunteer.phone || user.phone || '';
    const volunteerRating = latestVolunteer.averageRating ?? latestVolunteer.rating ?? 4.9;
    const volunteerDeliveries = latestVolunteer.completedDeliveries || 0;

    handleUpdateEntry(entry.key, {
      deliveryStatus: 'VOLUNTEER_ASSIGNED',
      status: entry.category === 'clothes' ? 'VOLUNTEER_ASSIGNED' : entry.status,
      shipments: (entry.shipments || []).map((s) => ({
        ...s,
        deliveryStatus: 'VOLUNTEER_ASSIGNED',
        volunteerCnic: user.cnic,
        volunteerName: user.name,
        volunteerPhone,
        volunteerRating,
        volunteerDeliveries,
      })),
      delivery: {
        volunteerCnic: user.cnic,
        volunteerName: user.name,
        volunteerPhone,
        volunteerRating,
        volunteerDeliveries,
        deliveryOtp,
        stage: 'ASSIGNED',
        assignedAt,
        pickupPhoto: null,
        pickupProofImage: null,
        deliveryPhoto: null,
        issueReported: { reported: false, reason: '', reportedAt: null },
      },
    });
    setNotice(
      `Task #${entry.key} accepted! Private pickup/drop-off addresses & contact details are now unlocked below.`
    );
  };

  const getPartyContact = (cnic) => users.find((u) => u.cnic === cnic);

  return (
    <div className="container py-4" style={{ maxWidth: '920px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 mb-0">Volunteer Pickup &amp; Delivery Board</h1>
          <p className="text-secondary small mb-0">
            Physical donations only (Food &amp; Clothes). Cash/Zakat transfers are direct digital only.
          </p>
        </div>
      </div>

      {latestVolunteer.volunteerFlag?.flagged && (
        <div className="alert alert-danger small">
          <strong>Volunteer Account Flagged:</strong> {latestVolunteer.volunteerFlag.reason}
        </div>
      )}

      {/* Volunteer Performance Stats */}
      <div className="row g-3 mb-4">
        <div className="col-sm-4">
          <div className="card border-warning h-100">
            <div className="card-body py-2 px-3">
              <div className="small text-secondary">Average Star Rating</div>
              <div className="h4 fw-bold mb-0">
                ⭐ {latestVolunteer.averageRating ? latestVolunteer.averageRating.toFixed(1) : 'New'}
                <span className="small text-secondary fw-normal ms-1">
                  ({latestVolunteer.ratingCount || 0})
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="col-sm-4">
          <div className="card border-primary h-100">
            <div className="card-body py-2 px-3">
              <div className="small text-secondary">Trust Score</div>
              <div className="h4 fw-bold mb-0 text-primary">{latestVolunteer.trustScore ?? 100}%</div>
            </div>
          </div>
        </div>
        <div className="col-sm-4">
          <div className="card border-success h-100">
            <div className="card-body py-2 px-3">
              <div className="small text-secondary">Completed Deliveries</div>
              <div className="h4 fw-bold mb-0 text-success">{latestVolunteer.completedDeliveries || 0}</div>
            </div>
          </div>
        </div>
      </div>

      {notice && <div className="alert alert-success small">{notice}</div>}

      {/* Transport Mode & Max Weight Capacity Settings Bar */}
      <div className="card mb-4 border-success">
        <div className="card-body py-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="small">
            <strong className="text-success-emphasis">🚚 Transport &amp; Weight Capacity:</strong>{' '}
            <span className="text-secondary">
              Current limit: <strong>{currentMaxWeightKg} kg</strong>
            </span>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <select
              className="form-select form-select-sm"
              style={{ width: 'auto' }}
              value={transportDraft}
              onChange={(e) => handleSaveTransport(e.target.value)}
            >
              {VOLUNTEER_TRANSPORT_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Available & Active Pickup Tasks Board (Weight-Aware & Privacy-Protected) */}
      <div className="card mb-4">
        <div className="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
          <h2 className="h6 fw-bold text-success mb-0">
            Available &amp; Active Pickup Tasks ({availableTasks.length})
          </h2>
          <span className="badge text-bg-light border text-dark">
            Phone &amp; address hidden until accepted &bull; Max {currentMaxWeightKg} kg
          </span>
        </div>
        <div className="card-body">
          {availableTasks.length === 0 ? (
            <p className="text-secondary small mb-0">
              No unassigned physical pickup tasks available right now.
            </p>
          ) : (
            <ul className="list-group">
              {availableTasks.map((task) => {
                const owner = getPartyContact(task.by);
                const weightKg = getTaskWeightKg(task);
                const withinLimit = weightKg <= currentMaxWeightKg;
                const cityLabel = task.clothesKit?.cityArea || task.city || owner?.city || 'Pakistan';
                const kitSummary =
                  task.clothesKit?.kitLabel ||
                  task.medicalAid?.careTypeLabel ||
                  task.title ||
                  `${task.quantity} item(s)`;

                return (
                  <li
                    key={task.key}
                    className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2"
                  >
                    <div className="small">
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                        <strong className="text-capitalize">{task.category}</strong>
                        <span>&bull; {kitSummary}</span>
                        <span className="badge text-bg-light border text-dark">
                          Package Weight: {weightKg} kg
                        </span>
                        {withinLimit ? (
                          <span className="badge text-bg-success">
                            ✓ Within Your {currentMaxWeightKg} kg Limit
                          </span>
                        ) : (
                          <span className="badge text-bg-warning text-dark">
                            ⚠ Overweight ({weightKg} kg &gt; {currentMaxWeightKg} kg) &mdash; Car/Rickshaw Needed
                          </span>
                        )}
                      </div>
                      <div className="text-secondary">
                        <strong>Area:</strong> {cityLabel} &bull;{' '}
                        Contact &amp; exact address locked until you accept this pickup.
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-brand"
                      disabled={!withinLimit}
                      onClick={() => handleAcceptTask(task)}
                    >
                      Accept Pickup Task
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Active & Completed Assigned Deliveries */}
      <h2 className="h5 mb-3">My Assigned Deliveries ({myDeliveries.length})</h2>
      {myDeliveries.length === 0 ? (
        <p className="text-secondary mb-4">You have not accepted any pickup tasks yet.</p>
      ) : (
        <ul className="list-group mb-4">
          {myDeliveries.map((x) => {
            const poster = getPartyContact(x.by);
            const matcher = getPartyContact(x.matchedBy);
            return (
              <li className="list-group-item" key={x.key}>
                <div className="d-flex justify-content-between align-items-center">
                  <span>
                    <strong className="text-capitalize">{x.category}</strong>: {x.quantity} &mdash; {x.details}
                  </span>
                  <span className="badge text-bg-secondary">{x.status}</span>
                </div>

                {/* Contact details & private addresses revealed ONLY after assignment */}
                <div className="border rounded p-2 px-3 mt-2 bg-white small">
                  <div>
                    <strong>{x.type === 'donor' ? 'Donor' : 'Recipient'}:</strong> {poster?.name || x.name} &bull;{' '}
                    Phone: <strong>{poster?.phone || '—'}</strong> &bull; City: {poster?.city || '—'} (CNIC: {formatCnic(x.by)})
                  </div>
                  {matcher && (
                    <div>
                      <strong>{x.type === 'donor' ? 'Recipient' : 'Donor'}:</strong> {matcher.name} &bull;{' '}
                      Phone: <strong>{matcher.phone || '—'}</strong> &bull; City: {matcher.city || '—'} (CNIC: {formatCnic(matcher.cnic)})
                    </div>
                  )}
                  {(x.shipments?.[0] || x.clothesKit?.privateAddress) && (
                    <div className="border-top pt-1 mt-1 text-success-emphasis">
                      {x.shipments?.[0]?.pickupAddress && (
                        <div>
                          <strong>🔒 Private Pickup Address:</strong> {x.shipments[0].pickupAddress} ({x.shipments[0].pickupPhone})
                        </div>
                      )}
                      {(x.shipments?.[0]?.dropoffAddress || x.clothesKit?.privateAddress) && (
                        <div>
                          <strong>🔒 Private Drop-off Address:</strong>{' '}
                          {x.shipments?.[0]?.dropoffAddress || x.clothesKit?.privateAddress} (
                          {x.shipments?.[0]?.dropoffPhone || x.clothesKit?.privatePhone || poster?.phone || '—'})
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <VolunteerDeliveryCard entry={x} user={user} onUpdateEntry={handleUpdateEntry} />
              </li>
            );
          })}
        </ul>
      )}

      <AccountSecuritySettings />
    </div>
  );
}
