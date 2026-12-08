import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function MyAppointmentsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');

  useEffect(() => {
    let ignore = false;
    async function fetchMyAppointments() {
      setLoading(true);
      setError('');
      try {
        const res = await apiRequest('/appointments/my', { token });
        if (!ignore) {
          setAppointments(res.data || []);
        }
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/');
          return;
        }
        if (!ignore) {
          setError('Unable to load your appointments. Please try again.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }
    fetchMyAppointments();
    return () => {
      ignore = true;
    };
  }, [token, logout, navigate]);

  async function handleCancel(appointmentNo) {
    setActionMessage('');
    const target = appointments.find((item) => item.appointmentNo === appointmentNo);
    if (!target) return;

    try {
      const res = await apiRequest(`/appointments/${target._id}/cancel`, {
        method: 'PATCH',
        token
      });
      const updated = res.data;
      setAppointments((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setActionMessage(`Appointment ${appointmentNo} has been cancelled.`);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setActionMessage(err.message || 'Failed to cancel appointment.');
    }
  }

  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus = statusFilter === 'All' || appt.status === statusFilter;
    const matchesVisit = visitTypeFilter === 'All' || appt.visitType === visitTypeFilter;
    return matchesStatus && matchesVisit;
  });

  return (
    <div>
      <div className="page-header">
        <h1>My Appointments</h1>
        <p>Track, filter, and manage your scheduled clinic consultations</p>
      </div>

      <div className="filters-bar">
        <div className="filter-item">
          <label htmlFor="statusFilter" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
            Filter by Status
          </label>
          <select
            id="statusFilter"
            className="form-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All</option>
            <option value="booked">booked</option>
            <option value="checked-in">checked-in</option>
            <option value="in-consultation">in-consultation</option>
            <option value="completed">completed</option>
            <option value="cancelled">cancelled</option>
          </select>
        </div>

        <div className="filter-item">
          <label htmlFor="visitTypeFilter" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
            Filter by Visit Type
          </label>
          <select
            id="visitTypeFilter"
            className="form-control"
            value={visitTypeFilter}
            onChange={(e) => setVisitTypeFilter(e.target.value)}
          >
            <option value="All">All</option>
            <option value="in-person">in-person</option>
            <option value="video">video</option>
          </select>
        </div>
      </div>

      {actionMessage && <div className="alert alert-info">{actionMessage}</div>}

      {loading && <div className="loading-state">Loading your appointments...</div>}

      {!loading && error && <div className="alert alert-error">{error}</div>}

      {!loading && !error && filteredAppointments.length === 0 && (
        <div className="empty-state">
          No appointments match the selected filters.
        </div>
      )}

      {!loading && !error && filteredAppointments.length > 0 && (
        <div className="cards-grid">
          {filteredAppointments.map((appt) => (
            <AppointmentCard
              key={appt._id || appt.appointmentNo}
              appointmentNo={appt.appointmentNo}
              doctorName={appt.doctorId?.name || 'Doctor'}
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </div>
  );
}
