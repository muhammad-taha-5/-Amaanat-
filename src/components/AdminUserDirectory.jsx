import { useState } from 'react';
import { formatCnic, PAYMENT_METHOD_LABELS } from '../utils/storage.js';

/**
 * Searchable and role-filterable NGO Admin directory of all registered users.
 */
export default function AdminUserDirectory({ users = [], onToggleSuspend }) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const isUserFlagged = (u) =>
    Boolean(
      u.isSuspended ||
        u.suspended ||
        (u.fraudStrikes || 0) > 0 ||
        u.conductWarning ||
        (u.blockedByRecipients?.length || 0) > 0 ||
        u.reviewFlag?.flagged ||
        u.volunteerFlag?.flagged
    );

  const query = search.trim().toLowerCase();
  const filtered = users
    .filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!query) return true;
      const text = [
        u.name,
        u.cnic,
        formatCnic(u.cnic),
        u.email,
        u.phone,
        u.city,
        u.paymentDetails?.accountNumber,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return text.includes(query);
    })
    .sort((a, b) => Number(isUserFlagged(b)) - Number(isUserFlagged(a)));

  return (
    <div className="card">
      <div className="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h2 className="h6 fw-bold text-success mb-0">
          All Registered Users ({filtered.length} / {users.length})
        </h2>
        <div className="d-flex flex-wrap gap-2">
          <input
            type="search"
            className="form-control form-control-sm"
            style={{ width: '240px' }}
            placeholder="Search name, CNIC, email, phone, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-select form-select-sm"
            style={{ width: '150px' }}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All Roles</option>
            <option value="donor">Donors</option>
            <option value="receiver">Recipients</option>
            <option value="volunteer">Volunteers</option>
          </select>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-sm table-hover align-middle mb-0 small">
          <thead className="table-light">
            <tr>
              <th>User &amp; Role</th>
              <th>CNIC</th>
              <th>Contact</th>
              <th>City</th>
              <th>Payment Account</th>
              <th>Trust / Deliveries</th>
              <th>Status &amp; Flags</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="7" className="text-center text-secondary py-4">
                  No users match your search or filter.
                </td>
              </tr>
            ) : (
              filtered.map((u) => {
                const isFlagged = Boolean(u.reviewFlag?.flagged || u.volunteerFlag?.flagged);
                return (
                  <tr key={u.cnic}>
                    <td>
                      <div className="fw-semibold">{u.name}</div>
                      <span className="badge text-bg-light border text-dark text-capitalize">
                        {u.role}
                      </span>
                    </td>
                    <td><code>{formatCnic(u.cnic)}</code></td>
                    <td>
                      <div>{u.phone || '—'}</div>
                      <div className="text-secondary">{u.email}</div>
                    </td>
                    <td>{u.city || '—'}</td>
                    <td>
                      {u.paymentDetails ? (
                        <div>
                          <span className="fw-semibold">
                            {PAYMENT_METHOD_LABELS[u.paymentDetails.paymentMethod] || u.paymentDetails.paymentMethod}
                          </span>
                          <div className="text-secondary"><code>{u.paymentDetails.accountNumber}</code></div>
                        </div>
                      ) : (
                        <span className="text-secondary">—</span>
                      )}
                    </td>
                    <td>
                      <div>Trust: <strong>{u.trustScore ?? 100}%</strong></div>
                      {u.role === 'volunteer' && (
                        <div className="text-secondary">Deliveries: {u.completedDeliveries || 0}</div>
                      )}
                    </td>
                    <td>
                      {u.suspended || u.isSuspended ? (
                        <span className="badge text-bg-danger">SUSPENDED</span>
                      ) : (
                        <span
                          className={`badge ${
                            u.accountStatus === 'PENDING_NGO_VERIFICATION'
                              ? 'text-bg-warning'
                              : u.accountStatus === 'REJECTED_NGO_VERIFICATION'
                              ? 'text-bg-danger'
                              : 'text-bg-success'
                          }`}
                        >
                          {u.accountStatus || 'VERIFIED'}
                        </span>
                      )}
                      {((u.fraudStrikes || 0) > 0 || u.conductWarning) && (
                        <div className="mt-1">
                          <span className="badge text-bg-warning text-dark">
                            ⚠ Flagged ({u.fraudStrikes || 0}/3 Strikes)
                          </span>
                        </div>
                      )}
                      {isFlagged && !((u.fraudStrikes || 0) > 0 || u.conductWarning) && (
                        <div className="mt-1">
                          <span className="badge text-bg-warning text-dark">FLAGGED</span>
                        </div>
                      )}
                      {onToggleSuspend && u.role !== 'admin' && (
                        <div className="mt-1">
                          <button
                            type="button"
                            className={`btn btn-sm py-0 px-2 ${
                              u.suspended || u.isSuspended ? 'btn-outline-success' : 'btn-outline-danger'
                            }`}
                            style={{ fontSize: '0.72rem' }}
                            onClick={() => onToggleSuspend(u, !(u.suspended || u.isSuspended))}
                          >
                            {u.suspended || u.isSuspended ? 'Reinstate CNIC' : 'Suspend Donor CNIC'}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
