# Flash Fit — 30-Minute Quick-Commerce Fashion (Delhi NCR)

**Flash Fit** is a full-stack MERN quick-commerce fashion platform (like Blinkit for clothing) serving **Delhi NCR** (`New Delhi`, `Gurugram`, `Noida`, `Faridabad`, and `Ghaziabad`). Built with four distinct role workflows (**Customer**, **Store**, **Delivery Rider**, and **Admin**), real-time Socket.io updates, atomic inventory/rider locking, Razorpay Test Mode payments, and a grounded Gemini AI Stylist.

---

## Core Features & Business Rules

- **Delhi NCR Geo-Fencing:** Validates 6-digit NCR pincodes (`110xxx`, `121xxx`, `122xxx`, `2010xx`, `2013xx`) and filters `APPROVED` stores using Haversine distance against each store's `deliveryRadiusKm` (5 km for `DARK_STORE`, 10 km for `REGULAR_SHOP`).
- **Four Role Workflows:**
  - **Customer:** Pincode check, nearby store discovery, search & multi-facet filters (category, size, color, price), single-store Cart Drawer, COD & Razorpay Checkout, live 5-step order tracking, and order cancellation (until `ACCEPTED`).
  - **Store (`DARK_STORE` / `REGULAR_SHOP`):** Onboarding + Admin approval, product CRUD with per-size/color stock (`stock >= 0`), Cloudinary image upload, and live incoming order queue (`PLACED → ACCEPTED → PACKED`).
  - **Delivery Rider:** Onboarding + Admin approval, Online/Offline toggle, atomic order claim (`findOneAndUpdate` lock so two riders can never grab the same order), and `PICKED_UP → DELIVERED` updates.
  - **Admin:** KPI stats, Store/Rider approval & blocking, User block/unblock, Category CRUD, and global order cancellation.
- **Security & Data Integrity:**
  - `httpOnly` JWT cookies, `bcryptjs` password hashing, `helmet` headers, `express-rate-limit`, and strict ownership checks on every endpoint.
  - Server-side price calculation and HMAC-SHA256 Razorpay signature verification (`crypto.timingSafeEqual`).
  - Atomic stock reservation (`$elemMatch` + `$gte`) and automatic stock release on cancellation or failed/abandoned payments.
- **AI Shopping Assistant:** Grounded in live, in-stock inventory from nearby approved stores using Google Gemini (`@google/genai`).

---

## Tech Stack

- **Frontend:** React (Vite, JavaScript), Redux Toolkit, React Router, Tailwind CSS v4, Framer Motion, Socket.io Client, Axios
- **Backend:** Node.js, Express, MongoDB + Mongoose, Socket.io, Razorpay, Cloudinary + Multer, Helmet, Express Rate Limit, `@google/genai`
- **Testing:** Node built-in test runner (`node --test`) with 36 automated tests across 13 suites

---

## Local Setup

### 1. Configure Environment Variables
Copy `.env.example` to `.env` in both `/server` and `/client`:

```bash
# /server/.env
PORT=5001
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/flashfit
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d

# Optional for live integrations (fallbacks work locally without these)
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
GEMINI_API_KEY=...
```

```bash
# /client/.env
VITE_API_URL=http://localhost:5001/api
```

### 2. Install, Seed & Run

```bash
# Backend
cd server
npm install
npm run seed
npm run dev

# Frontend (in a second terminal)
cd client
npm install
npm run dev
```

### 3. Run Automated Tests

```bash
cd server
npm test
```

---

## Demo Logins (Seeded)

Password for all demo accounts: `password123` (or click the **Quick Demo Logins** on `/login`):

| Role | Email | Notes |
| --- | --- | --- |
| **Customer** | `customer@flashfit.in` | Try pincodes `110016`, `122009`, `201301` |
| **Store (Hauz Khas)** | `hkv.store@flashfit.in` | Approved Dark Store (`110016`) |
| **Store (Gurugram)** | `ggn.store@flashfit.in` | Approved Regular Shop (`122009`) |
| **Store (Noida)** | `noida.store@flashfit.in` | Approved Dark Store (`201301`) |
| **Delivery Rider** | `rider@flashfit.in` | Approved & Online (`110016`) |
| **Admin** | `admin@flashfit.in` | Full platform dashboard |

---

## Deployment Guide (Vercel + Render + MongoDB Atlas)

1. **Database (MongoDB Atlas):** Create a free M0 cluster, allow network access, and copy your `MONGO_URI`. Run `MONGO_URI=<atlas_uri> npm run seed` once from `/server`.
2. **Backend (Render Web Service):**
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Set env vars: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL=https://your-app.vercel.app`, plus Razorpay / Cloudinary / Gemini keys.
3. **Frontend (Vercel):**
   - Root Directory: `client`
   - Framework Preset: `Vite` (includes `client/vercel.json` for SPA routing)
   - Set env var: `VITE_API_URL=https://your-api.onrender.com/api`

---

## Screenshots

> Add your screenshots to `docs/screenshots/` after capturing them locally or from your deployed URL:
> - `01-home-pincode-stores.png` — Delhi NCR Pincode Check & Nearby Stores
> - `02-browse-filters.png` — Product Catalog & Filters
> - `03-checkout-razorpay.png` — Cart Drawer & Checkout
> - `04-live-tracking.png` — Real-time 5-Step Order Tracking & Rider Console
> - `05-admin-dashboard.png` — Admin Overview & Approvals
