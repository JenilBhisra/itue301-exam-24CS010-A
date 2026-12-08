import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed'
};

export default function DoctorPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    async function loadDoctorData() {
      setLoading(true);
      try {
        const [docRes, apptRes] = await Promise.all([
          apiRequest('/doctors'),
          apiRequest('/appointments/doctor', { token })
        ]);
        if (!ignore) {
          setDoctors(docRes.data || []);
          setAppointments(apptRes.data || []);
        }
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/');
          return;
        }
        if (!ignore) {
          setError(err.message || 'Unable to load doctor panel data.');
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

  async function handleToggleAvailability(docId) {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest(`/doctors/${docId}`, {
        method: 'PATCH',
        token
      });
      const updated = res.data;
      setDoctors((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
      setMessage(`Updated availability for ${updated.name}.`);
    } catch (err) {
      setError(err.message || 'Failed to update availability.');
    }
  }

  async function handleAdvanceStatus(appt) {
    const nextStatus = NEXT_STATUS[appt.status];
    if (!nextStatus) return;
    setMessage('');
    setError('');
    try {
      const res = await apiRequest(`/appointments/${appt._id}/status`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus }
      });
      const updated = res.data;
      setAppointments((prev) => prev.map((a) => (a._id === updated._id ? updated : a)));
      setMessage(`Appointment ${updated.appointmentNo} moved to ${updated.status}.`);
    } catch (err) {
      setError(err.message || 'Failed to update appointment status.');
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Doctor Panel — Consultation & Availability Management</h1>
        <p>Manage clinic doctor availability and advance patient consultation statuses</p>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading doctor tools…</div>
      ) : (
        <div className="grid-2">
          <div className="card">
            <h2 style={{ fontSize: '1.15rem', marginBottom: '14px', color: 'var(--navy)' }}>
              Doctor Availability Controls
            </h2>
            <div className="doctor-option-list">
              {doctors.map((doc) => (
                <div key={doc._id} className="doctor-option">
                  <div>
                    <div style={{ fontWeight: 700 }}>{doc.name}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                      {doc.specialization} &bull; ₹{doc.consultationFee}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${doc.isAvailable ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={() => handleToggleAvailability(doc._id)}
                  >
                    {doc.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.15rem', marginBottom: '14px', color: 'var(--navy)' }}>
              Patient Status Queue
            </h2>
            {appointments.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>No appointments scheduled yet.</p>
            ) : (
              <div className="doctor-option-list">
                {appointments.map((appt) => {
                  const next = NEXT_STATUS[appt.status];
                  return (
                    <div key={appt._id} className="doctor-option">
                      <div>
                        <div style={{ fontWeight: 700 }}>
                          {appt.appointmentNo} &bull; {appt.patientId?.name || 'Patient'}
                        </div>
                        <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                          {appt.doctorId?.name || 'Doctor'} &bull; {appt.timeSlot} &bull; Status:{' '}
                          <strong>{appt.status}</strong>
                        </div>
                      </div>
                      {next && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleAdvanceStatus(appt)}
                        >
                          Move to {next}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
