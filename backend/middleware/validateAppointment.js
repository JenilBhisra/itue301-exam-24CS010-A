const mongoose = require('mongoose');

const ALLOWED_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30'
];

function parseCalendarDateUTC(dateInput) {
  if (!dateInput || typeof dateInput !== 'string') return null;

  // Match YYYY-MM-DD (or ISO prefix)
  const match = dateInput.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const parsed = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return parsed;
}

function validateAppointment(req, res, next) {
  const { doctorId, date, timeSlot, visitType } = req.body;

  if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid doctorId.'
    });
  }

  const normalizedDate = parseCalendarDateUTC(date);
  if (!normalizedDate) {
    return res.status(400).json({
      success: false,
      message: 'Invalid appointment date.'
    });
  }

  const now = new Date();
  const todayUTC = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
  );
  if (normalizedDate < todayUTC) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past.'
    });
  }

  if (!timeSlot || !ALLOWED_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid time slot. Choose one of the allowed morning slots.'
    });
  }

  const effectiveVisitType = visitType === undefined ? 'in-person' : visitType;
  if (!['in-person', 'video'].includes(effectiveVisitType)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid visitType. Must be in-person or video.'
    });
  }

  req.normalizedDate = normalizedDate;
  req.effectiveVisitType = effectiveVisitType;
  return next();
}

module.exports = validateAppointment;
