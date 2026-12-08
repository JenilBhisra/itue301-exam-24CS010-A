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

function getDoctorInitials(name) {
  if (!name) return 'DR';
  const cleaned = name.replace(/^Dr\.\s*/i, '').trim();
  const parts = cleaned.split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : cleaned.slice(0, 2).toUpperCase();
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
        <span className="eyebrow">Consultation Reservation</span>
        <h1>Book an Appointment</h1>
        <p>Select a specialist, consultation format, date and morning time slot.</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {confirmation && (
        <div className="alert alert-success">
          Appointment confirmed. Reference Number:{' '}
          <strong>{confirmation.appointmentNo}</strong> (Fee: ₹{confirmation.fee})
        </div>
      )}

      <form onSubmit={handleSubmit} className="booking-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="panel">
            <span className="eyebrow">Step 1</span>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>Select Specialist</h2>

            {loadingDoctors ? (
              <p style={{ color: 'var(--text-secondary)' }}>Loading specialists...</p>
            ) : (
              <div className="doctor-grid">
                {doctors.map((doc) => (
                  <button
                    key={doc._id}
                    type="button"
                    disabled={!doc.isAvailable}
                    className={`doctor-card-select ${doc._id === doctorId ? 'selected' : ''}`}
                    style={!doc.isAvailable ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                    onClick={() => doc.isAvailable && setDoctorId(doc._id)}
                  >
                    <div className="doctor-identity">
                      <span className="doctor-avatar">{getDoctorInitials(doc.name)}</span>
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--charcoal)' }}>{doc.name}</div>
                        <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                          {doc.specialization} &middot; ₹{doc.consultationFee}
                        </div>
                      </div>
                    </div>
                    <span className={`avail-tag ${doc.isAvailable ? 'avail-tag--yes' : 'avail-tag--no'}`}>
                      {doc.isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="panel">
            <span className="eyebrow">Step 2</span>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>Date &amp; Time Slot</h2>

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

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Morning Time Slot</label>
              <div className="slot-grid">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    className={`slot-btn ${timeSlot === slot ? 'selected' : ''}`}
                    onClick={() => setTimeSlot(slot)}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel">
            <span className="eyebrow">Step 3</span>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>Visit Type</h2>

            <div className="visit-grid">
              <button
                type="button"
                className={`visit-card ${visitType === 'in-person' ? 'selected' : ''}`}
                onClick={() => setVisitType('in-person')}
              >
                <span className="visit-card-title">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
                  </svg>
                  In-Person Clinic
                </span>
                <span className="visit-card-sub">Standard consultation fee (100%)</span>
              </button>

              <button
                type="button"
                className={`visit-card ${visitType === 'video' ? 'selected' : ''}`}
                onClick={() => setVisitType('video')}
              >
                <span className="visit-card-title">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="2" y="6" width="14" height="12" rx="2" />
                    <path d="M16 10l6-3v10l-6-3z" />
                  </svg>
                  Video Consultation
                </span>
                <span className="visit-card-sub">20% online discount (80% of fee)</span>
              </button>
            </div>
          </div>
        </div>

        <aside className="summary-panel">
          <span className="eyebrow">Reservation Summary</span>
          <h2 style={{ fontSize: '1.15rem' }}>Review &amp; Confirm</h2>

          <div className="summary-rows">
            <div className="summary-row">
              <span>Specialist</span>
              <strong>{selectedDoctor ? selectedDoctor.name : 'Not selected'}</strong>
            </div>
            <div className="summary-row">
              <span>Department</span>
              <strong>{selectedDoctor ? selectedDoctor.specialization : '—'}</strong>
            </div>
            <div className="summary-row">
              <span>Date</span>
              <strong>{date}</strong>
            </div>
            <div className="summary-row">
              <span>Time Slot</span>
              <strong>{timeSlot}</strong>
            </div>
            <div className="summary-row">
              <span>Visit Type</span>
              <strong style={{ textTransform: 'capitalize' }}>{visitType}</strong>
            </div>
          </div>

          <div className="payable-total">
            <span style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Payable fee:
            </span>
            <span className="payable-amount">₹{payableFee}</span>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={submitting || loadingDoctors || !selectedDoctor?.isAvailable}
          >
            {submitting ? 'Confirming Booking...' : 'Confirm Appointment'}
          </button>
        </aside>
      </form>
    </div>
  );
}
