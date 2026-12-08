# MediSlot — Viva Preparation Guide (ITUE301 Set B)

**Student:** Jenil Bhisra | **Roll No:** 24CS010 | **Batch:** A | **Set:** B

---

## 1. Core Concepts Explained Simply

- **What MediSlot Does:** MediSlot is a multi-speciality clinic appointment booking system. Patients can register, log in, view available doctors, book in-person or video consultations with live fee calculation, filter and cancel their appointments, while doctors can manage doctor availability and move appointments through consultation statuses.
- **React & Vite:** React builds the user interface out of reusable components. Vite is our fast development server and production bundler (`npm run dev`, `npm run build`) that transforms JSX and splits lazy-loaded code into separate chunks.
- **Components & Props:** Components are reusable UI functions. For example, `AppointmentCard` is a *presentational* component that receives `appointmentNo`, `doctorName`, `date`, `timeSlot`, `visitType`, `status`, `fee`, and `onCancel` as props and never calls the API directly.
- **`useState` & `useEffect`:** `useState` stores component state (form inputs, `appointments`, `loading`, `error`, filters). `useEffect` runs side effects after render, such as fetching `/api/v1/doctors` on `BookAppointmentPage` or `/api/v1/appointments/my` on `MyAppointmentsPage`.
- **Controlled Inputs & Derived State:** In `BookAppointmentPage`, `doctorId`, `date`, `timeSlot`, and `visitType` are controlled by React state. `payableFee` is **derived during render** (`visitType === 'video' ? Math.round(fee * 0.8) : fee`) rather than stored in a separate `useState`, preventing out-of-sync state.
- **Context API (`AuthContext`):** Holds `user`, `token`, `role`, `login()`, and `logout()`, backed by `localStorage` so refreshing the page keeps the user signed in and logging out or receiving `401` clears it.
- **React Router & `ProtectedRoute`:** `BrowserRouter`, `Routes`, and `Link` handle client-side navigation without full page reloads. `ProtectedRoute` redirects unauthenticated users to `/` and non-doctor users trying to open `/doctor` to `/my-appointments`.
- **`React.lazy` & `Suspense`:** `DoctorPanel` is imported with `React.lazy(() => import('./pages/DoctorPanel'))` and wrapped in `<Suspense fallback={...}>`. Vite builds it into a separate `.js` chunk (`DoctorPanel-*.js`) that is only downloaded when a doctor opens `/doctor`.
- **Node.js & Express REST API:** Node.js runs our backend JavaScript; Express routes HTTP requests (`GET`, `POST`, `PATCH`) to controllers through middleware.
- **Middleware:** Functions that run in order before or after controllers: `requestLogger` (logs method, path, status, duration using `res.on('finish')`), `authGuard` (verifies Bearer JWT), `authorize(...roles)` (checks `req.user.role`), `validateAppointment` (validates request body before any DB query), `notFound` (returns 404 JSON), and `errorHandler` (maps Mongoose `ValidationError`, `CastError`, and `11000` duplicate key errors to clean HTTP status codes).
- **JWT & `bcrypt`:** `bcrypt` hashes passwords with a salt before storing them in MongoDB (`select: false` hides the hash by default). `jsonwebtoken` signs a 1-hour token containing `{ id, role }` on login.
- **MongoDB, Mongoose & `populate()`:** Mongoose defines schemas (`User`, `Doctor`, `Appointment`) with validation, `timestamps: true`, and indexes. `populate('doctorId', 'name specialization')` replaces the `doctorId` ObjectId with the doctor's name and specialization.
- **Duplicate Booking Prevention & Indexes:** `Appointment` has a **unique partial compound index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` for active statuses (`booked`, `checked-in`, `in-consultation`, `completed`). Even if two users click Book at the exact same millisecond, MongoDB rejects the second insert with error `11000`, which our controller/error handler turns into HTTP `409 Conflict`. Cancelled appointments are excluded from the partial index so cancelled slots can be booked again.
- **`node-cache`, TTL, HIT/MISS & Invalidation:** `GET /api/v1/doctors` caches the doctor list under key `doctors:all` with a 60-second TTL. First request is `X-Cache: MISS` (reads MongoDB); subsequent requests within 60s are `X-Cache: HIT` (reads memory). `PATCH /api/v1/doctors/:id` deletes `doctors:all` so the next `GET` is `MISS` with fresh availability.
- **`EventEmitter` & Async Reminders:** `appointmentEvents` extends Node's `EventEmitter`. When an appointment is saved, `appointmentEvents.emit('appointment-booked', ...)` triggers `reminderListener`, which logs `[REMINDER] start`, waits 2 seconds via `setTimeout` (simulated SMS), and logs `[REMINDER] done`. The API responds `201` immediately without awaiting the 2-second delay.
- **Richardson Maturity Model:** MediSlot is **Level 2** because it uses distinct resource URIs (`/doctors`, `/appointments`), proper HTTP methods (`GET`, `POST`, `PATCH`), and meaningful HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`), without HATEOAS hypermedia links.
- **Stateless Architecture & Scaling:** JWTs keep authentication stateless. To scale to multiple backend instances behind a load balancer, replace local `node-cache` with shared **Redis**, replace in-process `EventEmitter` with a durable message queue (**RabbitMQ** or **BullMQ**), and keep the MongoDB unique partial compound index as the atomic source of truth for slot conflicts.

---

## 2. File-by-File Walkthrough

### Frontend (`frontend/src/`)
- `context/AuthContext.jsx`: Stores `user`, `token`, `role`, `login()`, `logout()` and syncs with `localStorage`.
- `services/api.js`: Fetch wrapper using `VITE_API_URL`, attaches `Authorization: Bearer <token>`, throws structured errors with HTTP `status`.
- `components/NavBar.jsx`: Role-aware navigation bar using React Router `Link`.
- `components/ProtectedRoute.jsx`: Guards routes for authentication and `requiredRole="doctor"`.
- `components/AppointmentCard.jsx`: Presentational card displaying all 7 appointment fields, `DD/MM/YYYY` UTC date, colour-mapped status pill, conditional `VIDEO` tag, and conditional `Cancel` button.
- `pages/LoginPage.jsx`: Patient/Doctor login and Patient registration toggle with validation and show/hide password.
- `pages/BookAppointmentPage.jsx`: Loads doctors, derives live `Payable fee: ₹___`, submits `POST /api/v1/appointments`.
- `pages/MyAppointmentsPage.jsx`: Fetches `GET /api/v1/appointments/my`, handles `401` logout/redirect, filters client-side by Status + Visit Type, and updates state in-place on cancel.
- `pages/DoctorPanel.jsx`: Lazy-loaded doctor dashboard for toggling doctor availability and advancing appointment statuses.
- `App.jsx`: Configures routes and wraps `DoctorPanel` in `React.lazy` + `Suspense`.

### Backend (`backend/`)
- `server.js`: Loads `.env`, configures CORS/JSON/requestLogger, mounts routes, registers `reminderListener`, connects to MongoDB Atlas, and starts listening on port `5000`.
- `config/db.js` & `config/cache.js`: MongoDB Atlas Mongoose connection and shared `NodeCache({ stdTTL: 60 })`.
- `models/User.js`, `models/Doctor.js`, `models/Appointment.js`: Mongoose schemas, validation rules, and compound indexes.
- `middleware/*`: `requestLogger.js`, `authGuard.js`, `authorize.js`, `validateAppointment.js`, `notFound.js`, `errorHandler.js`.
- `controllers/*`: `authController.js`, `doctorController.js`, `appointmentController.js`.
- `events/appointmentEvents.js` & `listeners/reminderListener.js`: Custom `EventEmitter` and 2-second async reminder listener.
- `scripts/seed.js`: Idempotent seed script for 3 doctors (1 unavailable) and 3 demo accounts (2 patients, 1 doctor).

---

## 3. Likely Viva Questions & Answers

1. **Why did you derive `payableFee` during render instead of storing it in `useState`?**
   Because `payableFee` depends completely on `selectedDoctor` and `visitType`. Computing it during render avoids extra state and guarantees it is never out of date.
2. **Why is `AppointmentCard` kept presentational?**
   Separating UI rendering (`AppointmentCard`) from API calls (`MyAppointmentsPage`) makes the card reusable, easier to test, and avoids duplicating fetch logic.
3. **Why did you use a partial unique index in MongoDB in addition to `findOne`?**
   `findOne` alone has a race condition if two requests arrive simultaneously. A unique partial compound index on `{ doctorId: 1, date: 1, timeSlot: 1 }` for active statuses guarantees atomicity at the database level while still allowing cancelled slots to be rebooked.
4. **Why does `POST /api/v1/appointments` return `201` before `[REMINDER] done`?**
   Because `appointmentEvents.emit(...)` triggers a non-blocking `setTimeout` inside `reminderListener` without `await`, keeping API latency low.
5. **What happens if `doctor@medislot.local` toggles a doctor's availability?**
   `PATCH /api/v1/doctors/:id` updates MongoDB and calls `cache.del('doctors:all')`, so the next `GET /api/v1/doctors` is a cache `MISS` and returns updated data.
