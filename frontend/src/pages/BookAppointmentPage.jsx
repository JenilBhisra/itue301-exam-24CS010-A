import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30'
];

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    let ignore = false;
    async function loadDoctors() {
      try {
        const res = await apiRequest('/doctors');
        if (!ignore) {
          const list = res.data || [];
          setDoctors(list);
          const firstAvailable = list.find((d) => d.isAvailable) || list[0];
          if (firstAvailable) {
            setDoctorId(firstAvailable._id);
          }
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || 'Failed to load doctors.');
        }
      } finally {
        if (!ignore) {
          setLoadingDoctors(false);
        }
      }
    }
    loadDoctors();
    return () => {
      ignore = true;
    };
  }, []);

  // Derive payable fee directly during render from selected doctor and visitType
  const selectedDoctor = doctors.find((doc) => doc._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setConfirmation(null);

    if (!doctorId) {
      setError('Please select a doctor.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/appointments', {
        method: 'POST',
        token,
        body: {
          doctorId,
          date,
          timeSlot,
          visitType
        }
      });
      setConfirmation(res.data);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.message || 'Unable to book appointment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Book an Appointment</h1>
        <p>Select a specialist, consultation type, date and time slot</p>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '14px', color: 'var(--navy)' }}>
            Available Specialists
          </h2>
          {loadingDoctors ? (
            <p className="muted">Loading doctors...</p>
          ) : (
            <div className="doctor-option-list">
              {doctors.map((doc) => (
                <div
                  key={doc._id}
                  className={`doctor-option ${doc._id === doctorId ? 'selected' : ''}`}
                  onClick={() => setDoctorId(doc._id)}
                  style={{ cursor: 'pointer' }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{doc.name}</div>
                    <div style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
                      {doc.specialization} &bull; ₹{doc.consultationFee} (In-person)
                    </div>
                  </div>
                  <span className={`avail-badge ${doc.isAvailable ? 'avail-yes' : 'avail-no'}`}>
                    {doc.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '14px', color: 'var(--navy)' }}>
            Appointment Details
          </h2>

          {error && <div className="alert alert-error">{error}</div>}
          {confirmation && (
            <div className="alert alert-success">
              Appointment confirmed! Reference Number:{' '}
              <strong>{confirmation.appointmentNo}</strong> (Fee: ₹{confirmation.fee})
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="doctorSelect">Doctor</label>
              <select
                id="doctorSelect"
                className="form-control"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
              >
                <option value="">-- Select Doctor --</option>
                {doctors.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.name} ({doc.specialization}) - ₹{doc.consultationFee}
                    {doc.isAvailable ? '' : ' [Unavailable]'}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="dateInput">Appointment Date</label>
              <input
                id="dateInput"
                type="date"
                className="form-control"
                min={getTodayDateString()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="slotSelect">Time Slot</label>
              <select
                id="slotSelect"
                className="form-control"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="visitTypeSelect">Visit Type</label>
              <select
                id="visitTypeSelect"
                className="form-control"
                value={visitType}
                onChange={(e) => setVisitType(e.target.value)}
              >
                <option value="in-person">In-Person Consultation (100% fee)</option>
                <option value="video">Video Consultation (20% discount)</option>
              </select>
            </div>

            <div className="fee-summary-box">
              <span>Payable fee: ₹{payableFee}</span>
              <small style={{ color: 'var(--teal-dark)' }}>
                {visitType === 'video' ? '80% of standard fee' : 'Standard consultation fee'}
              </small>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting || loadingDoctors}
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
