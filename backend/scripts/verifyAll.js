const assert = require('assert');

const BASE_URL = 'http://localhost:5000/api/v1';

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const start = performance.now();
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const elapsedMs = Number((performance.now() - start).toFixed(2));
  const data = await res.json().catch(() => ({}));
  return {
    status: res.status,
    xCache: res.headers.get('x-cache'),
    elapsedMs,
    data
  };
}

async function runTests() {
  const results = [];
  const pass = (name) => results.push({ name, ok: true });

  console.log('--- Running MediSlot Full API & Cache Verification ---');

  // 1. Register with role: 'doctor' -> must still create 'patient'
  const uniqueEmail = `test_${Date.now()}@example.com`;
  const reg = await req('/auth/register', {
    method: 'POST',
    body: {
      name: 'Test Patient',
      email: uniqueEmail,
      password: 'Password@123',
      phone: '9876543210',
      role: 'doctor'
    }
  });
  assert.strictEqual(reg.status, 201);
  assert.strictEqual(reg.data.data.role, 'patient');
  assert.strictEqual(reg.data.data.password, undefined);
  pass('Patient registration succeeds, hashes password, forces role=patient');

  // 2. Duplicate email registration -> 409
  const dupReg = await req('/auth/register', {
    method: 'POST',
    body: {
      name: 'Test Patient',
      email: uniqueEmail,
      password: 'Password@123',
      phone: '9876543210'
    }
  });
  assert.strictEqual(dupReg.status, 409);
  pass('Duplicate email registration returns 409');

  // 3. Login Patient 1, Patient 2, Doctor, and wrong password
  const wrongLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'patient1@medislot.local', password: 'WrongPassword' }
  });
  assert.strictEqual(wrongLogin.status, 401);
  pass('Incorrect login fails with 401');

  const p1Login = await req('/auth/login', {
    method: 'POST',
    body: { email: 'patient1@medislot.local', password: 'Patient@123' }
  });
  assert.strictEqual(p1Login.status, 200);
  const p1Token = p1Login.data.token;

  const p2Login = await req('/auth/login', {
    method: 'POST',
    body: { email: 'patient2@medislot.local', password: 'Patient@123' }
  });
  assert.strictEqual(p2Login.status, 200);
  const p2Token = p2Login.data.token;

  const docLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'doctor@medislot.local', password: 'Doctor@123' }
  });
  assert.strictEqual(docLogin.status, 200);
  const docToken = docLogin.data.token;
  pass('Seeded patient1, patient2, and doctor logins succeed with JWT');

  // 4. Auth guards
  const noJwt = await req('/appointments/my');
  assert.strictEqual(noJwt.status, 401);
  const badJwt = await req('/appointments/my', { token: 'invalid.jwt.token' });
  assert.strictEqual(badJwt.status, 401);
  pass('Missing and invalid JWT return 401');

  // 5. Cache MISS/HIT measurements (3 independent cycles using doctor-update invalidation)
  const firstDocRes = await req('/doctors');
  assert.strictEqual(firstDocRes.status, 200);
  const doctors = firstDocRes.data.data;
  assert.ok(doctors.length >= 3);
  const aarav = doctors.find((d) => d.name.includes('Aarav'));
  const meera = doctors.find((d) => d.name.includes('Meera'));
  const rohan = doctors.find((d) => d.name.includes('Rohan'));
  assert.ok(aarav && meera && rohan);
  assert.strictEqual(rohan.isAvailable, false);
  pass('Seeded doctors verified (>=3 doctors, >=1 unavailable)');

  // Patient accessing doctor-only API -> 403
  const forbiddenDocPatch = await req(`/doctors/${meera._id}`, {
    method: 'PATCH',
    token: p1Token
  });
  assert.strictEqual(forbiddenDocPatch.status, 403);
  pass('Patient accessing doctor-only API returns 403');

  // Measure 3 genuine MISS and 3 genuine HIT pairs
  const cacheTimings = [];
  for (let i = 1; i <= 3; i++) {
    // Invalidate cache via doctor toggle (and toggle back so availability stays true)
    await req(`/doctors/${meera._id}`, { method: 'PATCH', token: docToken });
    await req(`/doctors/${meera._id}`, { method: 'PATCH', token: docToken });

    const miss = await req('/doctors');
    assert.strictEqual(miss.xCache, 'MISS');

    const hit = await req('/doctors');
    assert.strictEqual(hit.xCache, 'HIT');

    cacheTimings.push({ attempt: i, missMs: miss.elapsedMs, hitMs: hit.elapsedMs });
  }
  console.log('\n--- Cache Performance Measurements ---');
  console.table(cacheTimings);
  pass('3 genuine cache MISS and 3 genuine cache HIT measurements recorded');

  // 6. Booking validation rules
  const badDocId = await req('/appointments', {
    method: 'POST',
    token: p1Token,
    body: { doctorId: 'not-an-id', date: '2026-12-25', timeSlot: '09:00', visitType: 'in-person' }
  });
  assert.strictEqual(badDocId.status, 400);

  const pastDate = await req('/appointments', {
    method: 'POST',
    token: p1Token,
    body: { doctorId: aarav._id, date: '2020-01-01', timeSlot: '09:00', visitType: 'in-person' }
  });
  assert.strictEqual(pastDate.status, 400);

  const badSlot = await req('/appointments', {
    method: 'POST',
    token: p1Token,
    body: { doctorId: aarav._id, date: '2026-12-25', timeSlot: '15:00', visitType: 'in-person' }
  });
  assert.strictEqual(badSlot.status, 400);

  const badVisit = await req('/appointments', {
    method: 'POST',
    token: p1Token,
    body: { doctorId: aarav._id, date: '2026-12-25', timeSlot: '09:00', visitType: 'home' }
  });
  assert.strictEqual(badVisit.status, 400);

  const unavailDoc = await req('/appointments', {
    method: 'POST',
    token: p1Token,
    body: { doctorId: rohan._id, date: '2026-12-25', timeSlot: '09:00', visitType: 'in-person' }
  });
  assert.strictEqual(unavailDoc.status, 400);
  pass('All booking validation rules (bad ID, past date, bad slot, bad visitType, unavailable doctor) return 400');

  // 7. Valid bookings & fee rules (server computes fee, ignores client fee)
  const testDate = `2027-01-${String(10 + Math.floor(Math.random() * 15)).padStart(2, '0')}`;
  const videoBook = await req('/appointments', {
    method: 'POST',
    token: p1Token,
    body: {
      doctorId: aarav._id,
      date: testDate,
      timeSlot: '09:00',
      visitType: 'video',
      fee: 1
    }
  });
  assert.strictEqual(videoBook.status, 201);
  assert.strictEqual(videoBook.data.data.fee, 400); // 80% of 500
  assert.ok(videoBook.elapsedMs < 1500, `Expected <1500ms (async reminder), got ${videoBook.elapsedMs}ms`);
  pass('Video booking returns 201 immediately (<1500ms) with fee=400 (ignores client fee)');

  const inPersonBook = await req('/appointments', {
    method: 'POST',
    token: p1Token,
    body: {
      doctorId: aarav._id,
      date: testDate,
      timeSlot: '09:30',
      visitType: 'in-person'
    }
  });
  assert.strictEqual(inPersonBook.status, 201);
  assert.strictEqual(inPersonBook.data.data.fee, 500);
  pass('In-person booking returns 201 with fee=500');

  // 8. Duplicate booking -> 409
  const dupBook = await req('/appointments', {
    method: 'POST',
    token: p2Token,
    body: {
      doctorId: aarav._id,
      date: testDate,
      timeSlot: '09:00',
      visitType: 'in-person'
    }
  });
  assert.strictEqual(dupBook.status, 409);
  pass('Duplicate booking for same doctor/date/slot returns 409');

  // 9. Concurrent booking race test -> 1 succeeds (201), 1 fails (409)
  const [c1, c2] = await Promise.all([
    req('/appointments', {
      method: 'POST',
      token: p1Token,
      body: { doctorId: meera._id, date: testDate, timeSlot: '10:00', visitType: 'in-person' }
    }),
    req('/appointments', {
      method: 'POST',
      token: p2Token,
      body: { doctorId: meera._id, date: testDate, timeSlot: '10:00', visitType: 'in-person' }
    })
  ]);
  const statuses = [c1.status, c2.status].sort();
  assert.deepStrictEqual(statuses, [201, 409]);
  pass('Concurrent requests for same slot produce exactly one 201 and one 409');

  // 10. Ownership & cancellation
  const p2CancelP1 = await req(`/appointments/${videoBook.data.data._id}/cancel`, {
    method: 'PATCH',
    token: p2Token
  });
  assert.strictEqual(p2CancelP1.status, 403);
  pass('Different patient cannot cancel another patient appointment (403)');

  const p1Cancel = await req(`/appointments/${videoBook.data.data._id}/cancel`, {
    method: 'PATCH',
    token: p1Token
  });
  assert.strictEqual(p1Cancel.status, 200);
  assert.strictEqual(p1Cancel.data.data.status, 'cancelled');
  pass('Owner can cancel booked appointment');

  const reCancel = await req(`/appointments/${videoBook.data.data._id}/cancel`, {
    method: 'PATCH',
    token: p1Token
  });
  assert.strictEqual(reCancel.status, 400);
  pass('Non-booked appointment cannot be cancelled (400)');

  // Cancelled slot can be booked again
  const rebook = await req('/appointments', {
    method: 'POST',
    token: p2Token,
    body: { doctorId: aarav._id, date: testDate, timeSlot: '09:00', visitType: 'in-person' }
  });
  assert.strictEqual(rebook.status, 201);
  pass('Cancelled slot can be booked again by another patient (201)');

  // 11. Status transitions
  const apptId = inPersonBook.data.data._id;
  const skip = await req(`/appointments/${apptId}/status`, {
    method: 'PATCH',
    token: docToken,
    body: { status: 'completed' }
  });
  assert.strictEqual(skip.status, 400);

  const s1 = await req(`/appointments/${apptId}/status`, {
    method: 'PATCH',
    token: docToken,
    body: { status: 'checked-in' }
  });
  assert.strictEqual(s1.status, 200);

  const backward = await req(`/appointments/${apptId}/status`, {
    method: 'PATCH',
    token: docToken,
    body: { status: 'booked' }
  });
  assert.strictEqual(backward.status, 400);

  const s2 = await req(`/appointments/${apptId}/status`, {
    method: 'PATCH',
    token: docToken,
    body: { status: 'in-consultation' }
  });
  assert.strictEqual(s2.status, 200);

  const s3 = await req(`/appointments/${apptId}/status`, {
    method: 'PATCH',
    token: docToken,
    body: { status: 'completed' }
  });
  assert.strictEqual(s3.status, 200);
  pass('Status transitions (booked -> checked-in -> in-consultation -> completed) work; skipped & backward fail');

  // 12. 404 route handler
  const nf = await req('/nonexistent-endpoint');
  assert.strictEqual(nf.status, 404);
  assert.strictEqual(nf.data.message, 'Route not found');
  pass('Unknown route returns 404 Route not found');

  console.log(`\nALL ${results.length} CHECKS PASSED!`);
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
