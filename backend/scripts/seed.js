require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');

const SEED_DOCTORS = [
  {
    name: 'Dr. Aarav Shah',
    specialization: 'General Physician',
    consultationFee: 500,
    isAvailable: true
  },
  {
    name: 'Dr. Meera Patel',
    specialization: 'Dermatologist',
    consultationFee: 800,
    isAvailable: true
  },
  {
    name: 'Dr. Rohan Desai',
    specialization: 'Cardiologist',
    consultationFee: 1200,
    isAvailable: false
  }
];

async function seed() {
  try {
    await connectDB();

    // Ensure indexes exist on Appointment collection
    await Appointment.syncIndexes();
    console.log('Appointment indexes synced');

    for (const doc of SEED_DOCTORS) {
      await Doctor.updateOne(
        { name: doc.name, specialization: doc.specialization },
        { $setOnInsert: doc },
        { upsert: true }
      );
    }
    console.log('Doctors seeded (idempotent)');

    const patientPassword = await bcrypt.hash('Patient@123', 10);
    const doctorPassword = await bcrypt.hash('Doctor@123', 10);

    const aaravDoc = await Doctor.findOne({ name: 'Dr. Aarav Shah' });

    const demoUsers = [
      {
        name: 'Aanya Mehta',
        email: 'patient1@medislot.local',
        password: patientPassword,
        phone: '9876543210',
        role: 'patient'
      },
      {
        name: 'Kabir Joshi',
        email: 'patient2@medislot.local',
        password: patientPassword,
        phone: '9876543211',
        role: 'patient'
      },
      {
        name: 'Dr. Aarav Shah',
        email: 'doctor@medislot.local',
        password: doctorPassword,
        phone: '9876543212',
        role: 'doctor',
        doctorId: aaravDoc ? aaravDoc._id : null
      }
    ];

    for (const user of demoUsers) {
      await User.updateOne(
        { email: user.email },
        { $setOnInsert: user },
        { upsert: true }
      );
    }
    console.log('Demo users seeded (idempotent)');

    await mongoose.disconnect();
    console.log('Seed completed successfully');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  }
}

seed();
