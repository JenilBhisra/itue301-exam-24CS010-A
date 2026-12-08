const Doctor = require('../models/Doctor');
const { cache, DOCTORS_CACHE_KEY } = require('../config/cache');

async function getDoctors(req, res, next) {
  try {
    const cachedDoctors = cache.get(DOCTORS_CACHE_KEY);
    if (cachedDoctors !== undefined) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        data: cachedDoctors
      });
    }

    const doctors = await Doctor.find().sort({ name: 1 }).lean();
    cache.set(DOCTORS_CACHE_KEY, doctors);

    res.set('X-Cache', 'MISS');
    return res.status(200).json({
      success: true,
      data: doctors
    });
  } catch (err) {
    return next(err);
  }
}

async function toggleDoctorAvailability(req, res, next) {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.'
      });
    }

    doctor.isAvailable = !doctor.isAvailable;
    await doctor.save();

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      data: doctor
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDoctors,
  toggleDoctorAvailability
};
