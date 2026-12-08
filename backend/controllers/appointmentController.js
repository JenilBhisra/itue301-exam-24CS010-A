const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const appointmentEvents = require('../events/appointmentEvents');

const ALLOWED_NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed'
};

function generateAppointmentNo() {
  const timestampPart = Date.now().toString().slice(-6);
  const randomPart = Math.floor(100 + Math.random() * 900);
  return `MS${timestampPart}${randomPart}`;
}

async function bookAppointment(req, res, next) {
  try {
    const { doctorId, timeSlot } = req.body;
    const normalizedDate = req.normalizedDate;
    const visitType = req.effectiveVisitType;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor does not exist or is currently unavailable.'
      });
    }

    const existing = await Appointment.findOne({
      doctorId,
      date: normalizedDate,
      timeSlot,
      status: { $ne: 'cancelled' }
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected doctor.'
      });
    }

    // Compute fee strictly on server; ignore any client-supplied fee
    const fee =
      visitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    const appointment = await Appointment.create({
      appointmentNo: generateAppointmentNo(),
      patientId: req.user.id,
      doctorId,
      date: normalizedDate,
      timeSlot,
      visitType,
      fee,
      status: 'booked'
    });

    // Emit asynchronous reminder event without awaiting completion
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: normalizedDate.toISOString().slice(0, 10),
      timeSlot: appointment.timeSlot
    });

    return res.status(201).json({
      success: true,
      data: appointment
    });
  } catch (err) {
    if (err.code === 11000 && err.keyPattern && err.keyPattern.doctorId) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected doctor.'
      });
    }
    return next(err);
  }
}

async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .populate('doctorId', 'name specialization')
      .sort({ date: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: appointments
    });
  } catch (err) {
    return next(err);
  }
}

async function resolveDoctorForUser(userId) {
  const user = await User.findById(userId).lean();
  if (!user) return null;
  if (user.doctorId) {
    return Doctor.findById(user.doctorId).lean();
  }
  return Doctor.findOne({ name: user.name }).lean();
}

async function getDoctorAppointments(req, res, next) {
  try {
    const doctor = await resolveDoctorForUser(req.user.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found for this account.'
      });
    }

    const appointments = await Appointment.find({ doctorId: doctor._id })
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email')
      .sort({ date: -1, timeSlot: 1 });

    return res.status(200).json({
      success: true,
      doctor,
      data: appointments
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.'
      });
    }

    const doctor = await resolveDoctorForUser(req.user.id);
    if (!doctor || appointment.doctorId.toString() !== doctor._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update another doctor\'s appointment.'
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to cancel this appointment.'
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only booked appointments can be cancelled.'
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      data: appointment
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAppointmentStatus(req, res, next) {
  try {
    const { status: nextStatus } = req.body;
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.'
      });
    }

    const doctor = await resolveDoctorForUser(req.user.id);
    if (!doctor || appointment.doctorId.toString() !== doctor._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update another doctor\'s appointment.'
      });
    }

    const expectedNext = ALLOWED_NEXT_STATUS[appointment.status];
    if (!expectedNext || expectedNext !== nextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from ${appointment.status} to ${nextStatus || 'unknown'}.`
      });
    }

    const updated = await Appointment.findOneAndUpdate(
      { _id: req.params.id, status: appointment.status },
      { $set: { status: nextStatus } },
      { new: true }
    )
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email');

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: 'Appointment status changed concurrently. Please retry.'
      });
    }

    return res.status(200).json({
      success: true,
      data: updated
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  bookAppointment,
  getMyAppointments,
  getDoctorAppointments,
  cancelAppointment,
  updateAppointmentStatus
};
