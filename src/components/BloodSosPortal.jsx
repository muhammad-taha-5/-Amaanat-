import { useState } from 'react';
import BloodSosForm from './BloodSosForm.jsx';
import DonationAccordionItem from './DonationAccordionItem.jsx';
import {
  isDonorBlockedByRecipient,
  isLegacyUnformattedBloodEntry,
  load,
  save,
  seedBloodDemoData,
} from '../utils/storage.js';

const BLOOD_FILTERS = ['All', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

/**
 * Two-way Urgent Blood SOS Portal (/category/blood):
 * - Blood Group filter bar (All, A+..AB-)
 * - Tab 1: Urgent Patient Blood Requests (default primary tab)
 * - Tab 2: Available Blood Donors
 * - Reuses DonationAccordionItem for clean horizontal expandable cards.
 */
export default function BloodSosPortal({ user }) {
  const [activeTab, setActiveTab] = useState('requests'); // Default primary tab: Urgent Patient Blood Requests
  const [bloodFilter, setBloodFilter] = useState('All');
  const [showPostForm, setShowPostForm] = useState(false);
  const [entries, setEntries] = useState(() => {
    seedBloodDemoData();
    return load('entries');
  });

  const isDonor = user.role === 'donor';
  const isVolunteer = user.role === 'volunteer';

  const updateEntries = (next) => {
    save('entries', next);
    setEntries(next);
  };

  const handleUpdateEntry = (entryKey, patch) => {
    const next = load('entries').map((x) => (x.key === entryKey ? { ...x, ...patch } : x));
    save('entries', next);
    setEntries(next);
  };

  // Filter out legacy unformatted blood entries
  const bloodEntries = entries.filter(
    (x) => x.category === 'blood' && !isLegacyUnformattedBloodEntry(x)
  );

  const matchesGroup = (entry) =>
    bloodFilter === 'All' || entry.bloodSos?.bloodGroup === bloodFilter;

  const donorOffers = bloodEntries.filter((x) => x.type === 'donor' && matchesGroup(x));
  const patientRequests = bloodEntries.filter((x) => {
    if (x.type !== 'receiver' || !matchesGroup(x)) return false;
    // Per-recipient block: hide requests from recipients who blocked this Donor
    if (isDonor && isDonorBlockedByRecipient(x.by, user.cnic)) return false;
    return true;
  });
  const activeList = activeTab === 'donors' ? donorOffers : patientRequests;

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <div>
          <h1 className="h2 fw-bold mb-1">🩸 Urgent Blood SOS</h1>
          <p className="text-secondary mb-0">
            Hospital &amp; Blood-Bank-verified blood matching with direct contact and prescription checks.
          </p>
        </div>

        {!isVolunteer && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setShowPostForm((v) => !v)}
          >
            {showPostForm
              ? 'Close Form'
              : isDonor
              ? '+ Post Blood Offer'
              : '+ Post Verified Blood Request'}
          </button>
        )}
      </div>

      {isVolunteer && (
        <div className="alert alert-warning small">
          <strong>Physical Categories Only for Volunteers:</strong> Urgent Blood SOS is coordinated directly between Donors, Recipients, and Blood Banks.
        </div>
      )}

      {!isVolunteer && showPostForm && (
        <div className="card p-3 mb-4 border-danger">
          <h2 className="h5 fw-bold text-danger mb-3">
            {isDonor ? 'Post Blood Offer' : 'Post Hospital & Blood-Bank-Verified Request'}
          </h2>
          <BloodSosForm
            user={user}
            onSaveEntry={(payload) => {
              updateEntries([{ key: Date.now(), ...payload }, ...entries]);
              setShowPostForm(false);
              setActiveTab(payload.type === 'donor' ? 'donors' : 'requests');
            }}
          />
        </div>
      )}

      {/* Quick Blood Group Filter Bar */}
      <div className="d-flex flex-wrap align-items-center gap-1 mb-3">
        <span className="small fw-semibold text-secondary me-2">Blood Group:</span>
        {BLOOD_FILTERS.map((bg) => (
          <button
            key={bg}
            type="button"
            className={`btn btn-sm ${
              bloodFilter === bg ? 'btn-danger' : 'btn-outline-secondary'
            }`}
            onClick={() => setBloodFilter(bg)}
          >
            {bg}
          </button>
        ))}
      </div>

      {/* Two Clean Tabs (Patient Requests Primary, Donors Secondary) */}
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'requests' ? 'active fw-bold text-danger' : ''}`}
            onClick={() => setActiveTab('requests')}
          >
            Urgent Patient Blood Requests ({patientRequests.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'donors' ? 'active fw-bold text-danger' : ''}`}
            onClick={() => setActiveTab('donors')}
          >
            Available Blood Donors ({donorOffers.length})
          </button>
        </li>
      </ul>

      {isDonor && activeTab === 'requests' && (
        <div className="alert alert-light border small py-2 mb-3">
          Check urgent patient requests below first. If no matching blood group or bag count is listed, switch to{' '}
          <button
            type="button"
            className="btn btn-link btn-sm p-0 align-baseline text-danger fw-semibold"
            onClick={() => {
              setActiveTab('donors');
              setShowPostForm(true);
            }}
          >
            Available Blood Donors (+ Post Blood Offer)
          </button>
          .
        </div>
      )}

      {activeList.length === 0 ? (
        <div className="alert alert-light border">
          {activeTab === 'donors'
            ? 'No structured donor blood offers match this filter yet.'
            : 'No verified patient blood requests match this filter yet.'}
        </div>
      ) : (
        <div className="d-flex flex-column gap-2">
          {activeList.map((entry) => (
            <DonationAccordionItem
              key={entry.key}
              entry={entry}
              user={user}
              onUpdateEntry={handleUpdateEntry}
            />
          ))}
        </div>
      )}
    </div>
  );
}
