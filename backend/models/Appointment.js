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

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: [true, 'Appointment number is required'],
      unique: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient ID is required']
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor ID is required']
    },
    date: {
      type: Date,
      required: [true, 'Appointment date is required']
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
      enum: {
        values: ALLOWED_SLOTS,
        message: 'Invalid time slot'
      }
    },
    visitType: {
      type: String,
      enum: {
        values: ['in-person', 'video'],
        message: 'Visit type must be in-person or video'
      },
      default: 'in-person'
    },
    fee: {
      type: Number,
      min: [0, 'Fee cannot be negative']
    },
    status: {
      type: String,
      enum: ['booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'],
      default: 'booked'
    }
  },
  {
    timestamps: true,
    collection: 'Appointment'
  }
);

// Prevent duplicate active bookings for the same doctor, date, and timeSlot
appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['booked', 'checked-in', 'in-consultation', 'completed'] }
    }
  }
);

appointmentSchema.index({ patientId: 1, date: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
