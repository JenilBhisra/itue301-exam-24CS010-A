# MediSlot — Clinic Appointment Booking System

**Subject:** ITUE301 — Advanced Web Development Frameworks (Practical Examination, Set B)  
**Student:** Jenil Bhisra | **Roll Number:** 24CS010 | **Batch:** A | **Semester:** 5  
**University:** CHARUSAT | **Institute:** CSPIT | **Academic Year:** 2026–27

---

## Problem Statement

Clinic appointments managed via phone calls and paper registers suffer from duplicate slot bookings, lack of patient appointment tracking, and slow doctor-listing responses during peak hours. MediSlot solves this with a full-stack React + Express + MongoDB Atlas platform featuring JWT authentication, atomic slot-conflict prevention, in-memory caching, lazy-loaded doctor tools, and asynchronous appointment reminder events.

## Features

- Patient registration (always assigned `patient` role) and JWT login (1-hour expiry).
- Live doctor listing with availability indicators and `node-cache` (60s TTL + invalidation).
- Appointment booking with server-side fee calculation (in-person 100%, video 80% rounded), UTC date normalization, and duplicate-slot prevention.
- Client-side combined filtering by Status and Visit Type on `MyAppointmentsPage`.
- Ownership-verified appointment cancellation updating React state without full re-fetch.
- Lazy-loaded, role-protected `DoctorPanel` for availability toggling and sequential status transitions (`booked` → `checked-in` → `in-consultation` → `completed`).
- Asynchronous `EventEmitter` appointment reminders that do not delay the `201` API response.

## Technology Stack

- **Frontend:** React 18, Vite 6, React Router v6, React Context API, CSS
- **Backend:** Node.js v22, Express.js, Mongoose, MongoDB Atlas, `jsonwebtoken`, `bcrypt`, `node-cache`, Node `events`

## Folder Structure

```text
itue301-exam-24CS010-A/
├── backend/
│   ├── config/          # db.js, cache.js
│   ├── controllers/     # authController.js, doctorController.js, appointmentController.js
│   ├── events/          # appointmentEvents.js
│   ├── listeners/       # reminderListener.js
│   ├── middleware/      # requestLogger, authGuard, authorize, validateAppointment, notFound, errorHandler
│   ├── models/          # User.js, Doctor.js, Appointment.js
│   ├── routes/          # authRoutes.js, doctorRoutes.js, appointmentRoutes.js
│   ├── scripts/         # seed.js, verifyAll.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/  # AppointmentCard.jsx, NavBar.jsx, ProtectedRoute.jsx
│   │   ├── context/     # AuthContext.jsx
│   │   ├── pages/       # LoginPage.jsx, BookAppointmentPage.jsx, MyAppointmentsPage.jsx, DoctorPanel.jsx
│   │   ├── services/    # api.js
│   │   ├── styles/      # app.css
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── docs/
│   ├── evidence/
│   ├── MediSlot.postman_collection.json
│   └── VIVA_GUIDE.md
├── .gitignore
├── 24CS010_SetB_Report.pdf
└── README.md
```

## Setup & Installation

### Prerequisites
- Node.js v18+ (tested on v22.16.0) & npm
- MongoDB Atlas cluster (database name: `medislot`)

### 1. Environment Variables
Copy the `.env.example` files and fill in your values (never commit `.env` files):

```bash
# backend/.env
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-host>/medislot?retryWrites=true&w=majority
JWT_SECRET=<secure-random-hex-secret>
PORT=5000

# frontend/.env
VITE_API_URL=http://localhost:5000/api/v1
```

### 2. Backend Installation & Seeding
```bash
cd backend
npm install
npm run seed
npm start
```

### 3. Frontend Installation & Run
```bash
cd frontend
npm install
npm run dev
```

- Frontend URL: `http://localhost:5173`
- Backend URL: `http://localhost:5000`

### Demo Login Credentials (Seeded)
- **Patient 1:** `patient1@medislot.local` / `Patient@123`
- **Patient 2:** `patient2@medislot.local` / `Patient@123`
- **Doctor:** `doctor@medislot.local` / `Doctor@123`

## Mandatory API Endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register a new patient (forces `patient` role) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and return 1h JWT |
| `GET` | `/api/v1/doctors` | Public | List doctors (cached 60s with `X-Cache`) |
| `PATCH` | `/api/v1/doctors/:id` | Doctor | Toggle doctor availability & invalidate cache |
| `POST` | `/api/v1/appointments` | Patient | Book appointment with server-side fee & conflict check |
| `GET` | `/api/v1/appointments/my` | Patient | Retrieve logged-in patient's appointments |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Owner | Cancel a `booked` appointment |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor | Advance status (`booked` → `checked-in` → `in-consultation` → `completed`) |

## Appointment Business Rules
- Allowed morning slots: `09:00`, `09:30`, `10:00`, `10:30`, `11:00`, `11:30`, `12:00`, `12:30`.
- Visit types: `in-person` (100% of `consultationFee`) and `video` (80% of `consultationFee`, rounded).
- Dates are normalized to midnight UTC; past dates and unavailable doctors are rejected with `400`.
- Duplicate active bookings for the same `{ doctorId, date, timeSlot }` return `409` (enforced by both query check and a MongoDB unique partial compound index). Cancelled slots remain rebookable.

## Richardson Maturity Model
**Level 2:** The API exposes distinct resource URIs (`/api/v1/doctors`, `/api/v1/appointments`), uses standard HTTP verbs (`GET`, `POST`, `PATCH`) with meaningful HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`), and does not implement HATEOAS hypermedia controls.

## Bundle Size Comparison (Before vs After `React.lazy`)

| Build Variant | Main JS Bundle | DoctorPanel Chunk |
|---|---|---|
| Before (Eager-loaded `DoctorPanel`) | `183.16 kB` (`183,163 bytes`) | Included in main bundle |
| After (`React.lazy` + `Suspense`) | `181.34 kB` (`181,340 bytes`) | `3.26 kB` (`3,256 bytes`) |

## Cache Performance Measurements (`GET /api/v1/doctors`)

| Attempt | MISS (ms) | HIT (ms) |
|---|---|---|
| 1 | 56.46 | 1.47 |
| 2 | 83.26 | 1.36 |
| 3 | 50.68 | 2.57 |
| **Average** | **63.47** | **1.80** |

Serving from `node-cache` in memory eliminates the MongoDB Atlas network round-trip, reducing average response time from `63.47 ms` (`X-Cache: MISS`) to `1.80 ms` (`X-Cache: HIT`).

## EventEmitter & Asynchronous Reminder Evidence
`appointmentEvents.emit('appointment-booked', ...)` triggers `reminderListener`, which logs `[REMINDER] start` and schedules a 2-second `setTimeout` before logging `[REMINDER] done`. Because the controller does not `await` the timer, `POST /api/v1/appointments` returns `201` in `171 ms` while `[REMINDER] done` completes ~2 seconds later (`docs/evidence/08-event-emitter-console.txt`).

## Scaling Analysis
Behind a load balancer with three backend instances, each instance has independent `node-cache` memory and local `EventEmitter` listeners, so scaling requires replacing `node-cache` with shared **Redis** caching/invalidation and replacing in-process `EventEmitter` with a durable message queue (**RabbitMQ** or **BullMQ**). A `findOne` slot-clash check alone has a cross-instance race condition, which MediSlot mitigates at the database layer using a unique partial compound index on `{ doctorId, date, timeSlot }` for non-cancelled statuses. Stateless JWT verification ensures any instance can authenticate requests without server-side session affinity.

## Test Results
Automated verification (`node scripts/verifyAll.js`) passed **19/19 checks**, covering registration, forced `patient` role, duplicate email `409`, JWT guards (`401`/`403`), all booking validations (`400`), fee rules, concurrent double-booking (`201` + `409`), ownership cancellation (`403`/`200`/`400`), sequential status transitions, cache `MISS`/`HIT` + invalidation, and non-blocking `EventEmitter` reminders.

## Evidence & Postman Collection
- Importable Postman collection: `docs/MediSlot.postman_collection.json`
- Evidence directory: `docs/evidence/` (build outputs, console logs, API responses, and browser screenshots).
- Note: Postman GUI is not installed on this machine; API evidence and importable Postman collection are provided, and manual Postman/Atlas/DevTools Slow-3G screenshots can be added if required by faculty.
