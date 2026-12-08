import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const STATUS_COLORS = {
  booked: '#2563eb',
  'checked-in': '#0d9488',
  'in-consultation': '#ea580c',
  completed: '#16a34a',
  cancelled: '#6b7280'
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

export default function PatientDashboard() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const [apptRes, docRes] = await Promise.all([
          apiRequest('/appointments/my', { token }),
          apiRequest('/doctors')
        ]);
        if (!ignore) {
          setAppointments(apptRes.data || []);
          setDoctors(docRes.data || []);
        }
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/');
          return;
        }
        if (!ignore) {
          setError('Unable to load dashboard data. Please try again.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }
    loadDashboard();
    return () => {
      ignore = true;
    };
  }, [token, logout, navigate]);

  const upcomingStatuses = ['booked', 'checked-in', 'in-consultation'];
  const upcomingList = appointments
    .filter((a) => upcomingStatuses.includes(a.status))
    .sort((a, b) => {
      const dateDiff = new Date(a.date) - new Date(b.date);
      return dateDiff !== 0 ? dateDiff : a.timeSlot.localeCompare(b.timeSlot);
    });

  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const cancelledCount = appointments.filter((a) => a.status === 'cancelled').length;
  const nextAppointment = upcomingList[0] || null;
  const availableDoctors = doctors.filter((d) => d.isAvailable);

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <span className="eyebrow">Patient Overview</span>
          <h1>Welcome back, {user?.name || 'Patient'}</h1>
          <p>Review your upcoming consultations and clinic specialist availability.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/book" className="btn btn-primary">
            Book Appointment
          </Link>
          <Link to="/my-appointments" className="btn btn-outline">
            View My Appointments
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading your dashboard...</div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <span className="eyebrow">Total Appointments</span>
              <div className="stat-value">{appointments.length}</div>
            </div>
            <div className="stat-card">
              <span className="eyebrow">Upcoming</span>
              <div className="stat-value" style={{ color: '#2563eb' }}>{upcomingList.length}</div>
            </div>
            <div className="stat-card">
              <span className="eyebrow">Completed</span>
              <div className="stat-value" style={{ color: '#16a34a' }}>{completedCount}</div>
            </div>
            <div className="stat-card">
              <span className="eyebrow">Cancelled</span>
              <div className="stat-value" style={{ color: '#6b7280' }}>{cancelledCount}</div>
            </div>
          </div>

          <div className="dashboard-grid">
            <section className="panel">
              <span className="eyebrow">Next Scheduled Visit</span>
              <h2 style={{ fontSize: '1.15rem', marginBottom: '16px' }}>
                Next Upcoming Appointment
              </h2>

              {nextAppointment ? (
                <div className="next-appt-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <span className="appointment-no">{nextAppointment.appointmentNo}</span>
                    <span
                      className="status-pill"
                      style={{ backgroundColor: STATUS_COLORS[nextAppointment.status] || '#2563eb' }}
                    >
                      {nextAppointment.status}
                    </span>
                  </div>
                  <div className="appointment-date-hero">
                    {formatDateDDMMYYYY(nextAppointment.date)} &middot; {nextAppointment.timeSlot}
                  </div>
                  <div className="appointment-doctor" style={{ marginTop: '4px' }}>
                    {nextAppointment.doctorId?.name || 'Doctor'}
                    {nextAppointment.doctorId?.specialization
                      ? ` (${nextAppointment.doctorId.specialization})`
                      : ''}
                  </div>
                  <div style={{ marginTop: '12px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    Visit Type: <strong style={{ textTransform: 'capitalize' }}>{nextAppointment.visitType}</strong> &middot; Fee: <strong>₹{nextAppointment.fee}</strong>
                  </div>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: '28px 16px' }}>
                  No upcoming appointments scheduled. Book a consultation to get started.
                </div>
              )}
            </section>

            <section className="panel">
              <span className="eyebrow">Clinic Specialists</span>
              <h2 style={{ fontSize: '1.15rem', marginBottom: '16px' }}>
                Available Doctors ({availableDoctors.length})
              </h2>

              {availableDoctors.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  No doctors are currently available.
                </p>
              ) : (
                <div className="doctor-grid">
                  {availableDoctors.map((doc) => (
                    <div key={doc._id} className="queue-item">
                      <div>
                        <div style={{ fontWeight: 700 }}>{doc.name}</div>
                        <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                          {doc.specialization} &middot; ₹{doc.consultationFee}
                        </div>
                      </div>
                      <span className="avail-tag avail-tag--yes">Available</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
