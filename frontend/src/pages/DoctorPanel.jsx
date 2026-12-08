import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const STATUS_COLORS = {
  booked: '#2563eb',
  'checked-in': '#0d9488',
  'in-consultation': '#ea580c',
  completed: '#16a34a',
  cancelled: '#6b7280'
};

const ACTION_CONFIG = {
  booked: { nextStatus: 'checked-in', label: 'Check In' },
  'checked-in': { nextStatus: 'in-consultation', label: 'Start Consultation' },
  'in-consultation': { nextStatus: 'completed', label: 'Complete Consultation' }
};

function formatDateDDMMYYYY(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const year = parsed.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

function getTodayUTCString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function DoctorPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    async function loadDoctorData() {
      setLoading(true);
      setError('');
      try {
        const res = await apiRequest('/appointments/doctor', { token });
        if (!ignore) {
          setDoctor(res.doctor || null);
          setAppointments(res.data || []);
        }
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/');
          return;
        }
        if (!ignore) {
          setError(err.message || 'Unable to load doctor dashboard.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }
    loadDoctorData();
    return () => {
      ignore = true;
    };
  }, [token, logout, navigate]);

  async function handleToggleAvailability() {
    if (!doctor) return;
    setMessage('');
    setError('');
    try {
      const res = await apiRequest(`/doctors/${doctor._id}`, {
        method: 'PATCH',
        token
      });
      setDoctor(res.data);
      setMessage(
        `${res.data.name} is now marked as ${res.data.isAvailable ? 'Available' : 'Unavailable'}.`
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.message || 'Failed to update availability.');
    }
  }

  async function handleAdvanceStatus(appt) {
    const action = ACTION_CONFIG[appt.status];
    if (!action) return;
    setMessage('');
    setError('');
    try {
      const res = await apiRequest(`/appointments/${appt._id}/status`, {
        method: 'PATCH',
        token,
        body: { status: action.nextStatus }
      });
      const updated = res.data;
      setAppointments((prev) => prev.map((a) => (a._id === updated._id ? updated : a)));
      setMessage(`Appointment ${updated.appointmentNo} updated to ${updated.status}.`);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.message || 'Failed to update appointment status.');
    }
  }

  const todayStr = getTodayUTCString();
  const todaysCount = appointments.filter(
    (a) => a.date && String(a.date).slice(0, 10) === todayStr
  ).length;
  const bookedCount = appointments.filter((a) => a.status === 'booked').length;
  const checkedInCount = appointments.filter((a) => a.status === 'checked-in').length;
  const inConsultationCount = appointments.filter((a) => a.status === 'in-consultation').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <span className="eyebrow">Clinical Workspace</span>
          <h1>{doctor ? doctor.name : 'Doctor Dashboard'}</h1>
          <p>
            {doctor
              ? `${doctor.specialization} · Consultation Fee: ₹${doctor.consultationFee}`
              : 'Manage your availability and patient consultation queue.'}
          </p>
        </div>

        {doctor && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span className={`avail-tag ${doctor.isAvailable ? 'avail-tag--yes' : 'avail-tag--no'}`}>
              {doctor.isAvailable ? 'Available' : 'Unavailable'}
            </span>
            <button
              type="button"
              className={`btn btn-sm ${doctor.isAvailable ? 'btn-outline' : 'btn-primary'}`}
              onClick={handleToggleAvailability}
            >
              {doctor.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
            </button>
          </div>
        )}
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading doctor tools…</div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <span className="eyebrow">Today&apos;s Appointments</span>
              <div className="stat-value">{todaysCount}</div>
            </div>
            <div className="stat-card">
              <span className="eyebrow">Booked</span>
              <div className="stat-value" style={{ color: '#2563eb' }}>{bookedCount}</div>
            </div>
            <div className="stat-card">
              <span className="eyebrow">Checked In</span>
              <div className="stat-value" style={{ color: '#0d9488' }}>{checkedInCount}</div>
            </div>
            <div className="stat-card">
              <span className="eyebrow">In Consultation</span>
              <div className="stat-value" style={{ color: '#ea580c' }}>{inConsultationCount}</div>
            </div>
            <div className="stat-card">
              <span className="eyebrow">Completed</span>
              <div className="stat-value" style={{ color: '#16a34a' }}>{completedCount}</div>
            </div>
          </div>

          <section className="panel">
            <span className="eyebrow">Appointment Queue</span>
            <h2 style={{ fontSize: '1.15rem', marginBottom: '16px' }}>
              Scheduled Patient Consultations ({appointments.length})
            </h2>

            {appointments.length === 0 ? (
              <div className="empty-state">
                No appointments assigned to you yet.
              </div>
            ) : (
              <div className="appt-table-wrap">
                <table className="appt-table">
                  <thead>
                    <tr>
                      <th>Appointment No</th>
                      <th>Patient</th>
                      <th>Date</th>
                      <th>Time Slot</th>
                      <th>Visit Type</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appointments.map((appt) => {
                      const action = ACTION_CONFIG[appt.status];
                      return (
                        <tr key={appt._id}>
                          <td className="appointment-no">{appt.appointmentNo}</td>
                          <td style={{ fontWeight: 600 }}>{appt.patientId?.name || 'Patient'}</td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatDateDDMMYYYY(appt.date)}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>{appt.timeSlot}</td>
                          <td>
                            {appt.visitType === 'video' ? (
                              <span className="video-tag">VIDEO</span>
                            ) : (
                              <span>in-person</span>
                            )}
                          </td>
                          <td>
                            <span
                              className="status-pill"
                              style={{ backgroundColor: STATUS_COLORS[appt.status] || '#6b7280' }}
                            >
                              {appt.status}
                            </span>
                          </td>
                          <td>
                            {action ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => handleAdvanceStatus(appt)}
                              >
                                {action.label}
                              </button>
                            ) : (
                              <span style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
