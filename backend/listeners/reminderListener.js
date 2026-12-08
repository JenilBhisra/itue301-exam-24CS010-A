const appointmentEvents = require('../events/appointmentEvents');

let isRegistered = false;

function registerReminderListener() {
  if (isRegistered) return;
  isRegistered = true;

  appointmentEvents.on('appointment-booked', (payload) => {
    try {
      const { appointmentNo, doctorName, date, timeSlot } = payload || {};
      const startTime = new Date().toISOString();
      console.log(
        `[REMINDER] start | ${startTime} | appointmentNo=${appointmentNo} | doctor=${doctorName} | date=${date} | slot=${timeSlot}`
      );

      setTimeout(() => {
        try {
          const doneTime = new Date().toISOString();
          console.log(
            `[REMINDER] done | ${doneTime} | appointmentNo=${appointmentNo} | simulated SMS reminder queued`
          );
        } catch (innerErr) {
          console.error('[REMINDER] async error:', innerErr.message);
        }
      }, 2000);
    } catch (err) {
      console.error('[REMINDER] listener error:', err.message);
    }
  });
}

module.exports = registerReminderListener;
