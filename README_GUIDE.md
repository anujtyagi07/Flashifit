# Flash Fit — Architecture, API & Interview Guide

> Companion deep-dive to [`README.md`](./README.md) for resume walkthroughs and technical interviews.

---

## 1. System Architecture

```mermaid
flowchart LR
  C["React + Redux Client (Vite)"] -->|"httpOnly JWT Cookie + REST"| API["Express API (Node.js)"]
  C <-->|"Socket.io (Rooms: store, order, riders:ncr)"| API
  API -->|"Mongoose + Atomic $elemMatch / findOneAndUpdate"| DB[("MongoDB")]
  API -->|"Orders + HMAC-SHA256 Verify"| RZP["Razorpay Test Mode"]
  API -->|"Memory Stream Upload"| CLD["Cloudinary CDN"]
  API -->|"Grounded In-Stock Catalog JSON"| GEM["Google Gemini API"]
```

---

## 2. Data Models (MongoDB / Mongoose)

| Model | Key Fields | Purpose |
| --- | --- | --- |
| **User** | `name`, `email` (unique), `password` (`select: false`, bcrypt), `role` (`CUSTOMER` / `STORE` / `RIDER` / `ADMIN`), `isBlocked` | Authentication & RBAC |
| **Store** | `owner` (unique ref `User`), `type` (`DARK_STORE` 5km / `REGULAR_SHOP` 10km), `pincode`, `city`, `location { lat, lng }`, `status` (`PENDING` / `APPROVED` / `BLOCKED`) | NCR hyperlocal store profiles |
| **Rider** | `user` (unique ref `User`), `vehicleType`, `vehicleNumber`, `pincode`, `status`, `isOnline` | Delivery partner profiles |
| **Category** | `name`, `slug` (unique) | Fashion categories |
| **Product** | `store`, `category`, `title`, `price`, `images`, `variants [{ size, color, stock >= 0 }]` | Store catalog & variant stock |
| **Order** | `customer`, `store`, `rider`, `items`, `deliveryAddress`, `subtotal`, `deliveryFee`, `totalAmount`, `paymentMethod` (`COD` / `RAZORPAY`), `paymentStatus`, `status`, `statusHistory` | End-to-end order lifecycle |

---

## 3. REST API & Socket.io Reference

### Auth (`/api/auth`)
- `POST /register` — Public signup (`CUSTOMER`, `STORE`, `RIDER`; rejects `ADMIN`)
- `POST /login` — Verifies bcrypt password, sets `httpOnly` cookie
- `POST /logout` — Clears auth cookie
- `GET /me` — Returns current user (`protect`)

### Stores & Discovery (`/api/stores`)
- `GET /pincode/:pincode` — Validates Delhi NCR serviceability
- `GET /nearby?pincode=...` — Returns `APPROVED` stores within `deliveryRadiusKm`, sorted by Haversine distance
- `POST /register` & `GET /me` — Store onboarding & status (`STORE`)

### Products & Categories (`/api/products`, `/api/categories`)
- `GET /api/categories` — Public category list (`POST`/`DELETE` `ADMIN` only)
- `GET /api/products/browse` — Nearby approved inventory with `category`, `size`, `color`, `minPrice`, `maxPrice`, `search`, `storeId`
- `GET /api/products/:id` — Product detail (only if `APPROVED` store)
- `GET /mine`, `POST /`, `PUT /:id`, `PATCH /:id/stock`, `DELETE /:id`, `POST /upload` — Store inventory CRUD (`APPROVED` `STORE` + ownership check)

### Orders & Payments (`/api/orders`, `/api/payments`)
- `POST /api/orders` — COD checkout (server-side pricing + atomic stock reservation)
- `GET /api/orders/mine` — Customer order history
- `GET /api/orders/:id` — Order detail (customer, store owner, assigned rider, or admin)
- `PATCH /api/orders/:id/cancel` — Customer cancel while `PLACED` or `ACCEPTED` (restores stock)
- `GET /api/orders/store/mine`, `PATCH /api/orders/:id/store-status` — Store queue (`PLACED → ACCEPTED → PACKED`, or `CANCELLED`)
- `POST /api/payments/razorpay/create-order`, `/verify`, `/fail` — Server-side Razorpay order, HMAC-SHA256 verification, and idempotent stock release

### Riders, Admin & AI (`/api/riders`, `/api/admin`, `/api/ai`)
- `PATCH /api/riders/availability` — Online/Offline (`APPROVED` `RIDER`)
- `GET /api/riders/orders/available`, `GET /orders/mine`, `POST /orders/:id/accept` (atomic lock), `PATCH /orders/:id/status` (`PICKED_UP → DELIVERED`)
- `GET /api/admin/stats`, `/users`, `PATCH /users/:id/block`, `GET /orders`, `PATCH /orders/:id/cancel`, `GET/PATCH /stores`, `GET/PATCH /riders`
- `POST /api/ai/assist` — Grounded AI stylist over live in-stock nearby products

### Socket.io Events
- `join:store` → receives `order:new`
- `join:order` → receives `order:updated`
- `join:riders` (`riders:ncr`) → receives `order:ready`, `order:claimed`

---

## 4. Top Interview Talking Points

1. **Preventing Overselling:** `Product.findOneAndUpdate` with `$elemMatch: { size, color, stock: { $gte: qty } }` and `$inc: { 'variants.$.stock': -qty }`, plus automatic rollback if a multi-item order fails mid-loop.
2. **Preventing Double Rider Assignment:** `Order.findOneAndUpdate({ _id, status: 'PACKED', rider: null }, { $set: { rider: rider._id } })` guarantees only one rider wins (`200`) and concurrent clickers get `409 Conflict`.
3. **Payment Security:** Amounts are always computed on the server from MongoDB `Product` prices, and Razorpay signatures are verified via `crypto.createHmac('sha256', secret)` + `crypto.timingSafeEqual`. Failed/dismissed payments release stock idempotently.
4. **JWT in `httpOnly` Cookie vs `localStorage`:** Protects tokens from XSS; paired with `credentials: true` CORS and `protect` middleware checking `user.isBlocked` on every request.
5. **Grounded AI Stylist:** Never lets Gemini invent products—filters MongoDB for in-stock items in `APPROVED` nearby stores first, then maps Gemini's `recommendedIds` back to verified DB records.
