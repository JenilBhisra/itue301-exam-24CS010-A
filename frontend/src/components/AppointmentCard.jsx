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

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel
}) {
  const badgeColor = STATUS_COLORS[status] || '#6b7280';

  return (
    <article className="appointment-card">
      <div className="appointment-top">
        <span className="appointment-no">{appointmentNo}</span>
        <div className="badge-group">
          {visitType === 'video' && <span className="video-tag">VIDEO</span>}
          <span
            className="status-pill"
            style={{ backgroundColor: badgeColor }}
          >
            {status}
          </span>
        </div>
      </div>

      <div className="appointment-doctor">{doctorName}</div>

      <div className="appointment-meta">
        <div>
          Date: <strong>{formatDateDDMMYYYY(date)}</strong>
        </div>
        <div>
          Slot: <strong>{timeSlot}</strong>
        </div>
        <div>
          Visit: <strong>{visitType}</strong>
        </div>
      </div>

      <div className="appointment-footer">
        <span className="fee-text">Fee: ₹{fee}</span>
        {status === 'booked' && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel
          </button>
        )}
      </div>
    </article>
  );
}
