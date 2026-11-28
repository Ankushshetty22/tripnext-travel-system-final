# TripNext REST API Specification & Data Model Reference

## Base URL
`http://localhost:3000/api`

## Authentication & Authorization
All secured endpoints require the `Authorization: Bearer <JWT>` header. Tokens are signed using HMAC-SHA256 with user ID, email, role, and a 7-day expiration timestamp.

---

### 1. Authentication (`/api/auth`)
* `POST /api/auth/register`
  * Registers a new traveler account.
  * Body: `{ name, email, password, phone, travelStyle, preferredCurrency }`
  * Response: `201 Created` with JWT token and sanitized user profile.
* `POST /api/auth/login`
  * Validates credentials (`<<include>> Validate Credentials`).
  * Body: `{ email, password }`
  * Response: `200 OK` with JWT token and user profile; or `401 Unauthorized`.
* `GET /api/auth/me`
  * Validates active session and retrieves user object.

---

### 2. Profile Management (`/api/profile`)
* `GET /api/profile`
  * Retrieves traveler profile with aggregate travel statistics (total trips, bookings, total expenses).
* `PUT /api/profile`
  * Updates profile details (`<<include>> Update profile details`).
  * Body: `{ name, phone, travel_style, preferred_currency, bio }`
* `PUT /api/profile/password`
  * Updates password with old password verification.
  * Body: `{ currentPassword, newPassword }`

---

### 3. Itineraries (`/api/itineraries`)
* `POST /api/itineraries/generate`
  * Algorithmic itinerary engine (`<<include>> Generate Itinerary`).
  * Body: `{ destination, startDate, endDate, budget, preferences, groupType }`
  * Response: Structured day-wise schedule with morning, afternoon, and evening activities.
* `GET /api/itineraries`
  * Lists all saved itineraries for the authenticated user.
* `POST /api/itineraries`
  * Stores generated itinerary in SQLite database (`<<include>> Store Itinerary in Database`).
* `GET /api/itineraries/:id`
  * Retrieves specific day-wise itinerary (`<<include>> View Itinerary (day-wise)`).
* `PUT /api/itineraries/:id`
  * Updates title, budget, notes, or day schedule.
* `DELETE /api/itineraries/:id`
  * Removes itinerary and cascades deletion to linked expenses and budget limits.

---

### 4. Recommendations & Map Routes (`/api/recommendations` & `/api/destinations`)
* `GET /api/destinations`
  * Retrieves list of all curated travel destinations with coordinates, seasons, and average daily budgets.
* `GET /api/destinations/:id`
  * Retrieves destination details with linked recommendations.
* `GET /api/recommendations?destination=<name>`
  * Retrieves recommendations (`<<exclude>> Get Travel Recommendations`) filtered by category (Attraction, Culture, Dining, Activity, Tip).
* `GET /api/recommendations/routes/:destination`
  * Retrieves geocoded waypoints and polyline route coordinates (`<<include>> View Map and Routes`) for Leaflet map rendering.

---

### 5. Service Bookings (`/api/bookings` & `/api/services`)
* `GET /api/services?destination=<dest>&type=<type>`
  * Searches available accommodations, transport, and tours.
* `POST /api/bookings`
  * Reserves travel service (`<<exclude>> Book Services (transport, stay, etc)`).
  * Automatically creates an associated expense entry linked to the trip.
  * Body: `{ serviceTitle, serviceType, providerName, checkInDate, guestCount, totalPrice, itineraryId, notes }`
  * Response: `201 Created` with unique reference code (`BK-XXX-XXXX`).
* `GET /api/bookings`
  * Lists confirmed bookings for the logged-in traveler.
* `GET /api/bookings/:ref`
  * Generates printable booking voucher receipt details.

---

### 6. Expense Tracking & Budget Limits (`/api/expenses`)
* `GET /api/expenses/report/:itineraryId`
  * Generates comprehensive expense audit (`<<include>> View Expense Report`).
  * Returns category-wise totals, remaining allowance, percentage used, and budget health state in INR (₹).
* `POST /api/expenses`
  * Records new manual transaction.
  * Body: `{ itineraryId, title, category, amount, currency, expenseDate, paymentMethod, notes }`
* `DELETE /api/expenses/:id`
  * Deletes specific expense record.
* `PUT /api/expenses/budget/:itineraryId`
  * Sets budget limit and alert threshold percentage (`<<exclude>> Set Budget limit`).
  * Body: `{ totalLimit, alertThreshold, stayLimit, transportLimit, foodLimit, activitiesLimit }`

---

### 7. Email Dispatch & Mailbox Delivery (`/api/emails`)
* `GET /api/emails`
  * Retrieves all delivered emails for the authenticated user, sorted by date with unread count.
* `GET /api/emails/:id`
  * Reads specific email details with full HTML body and marks status as read (`is_read: 1`).
* `POST /api/emails/send`
  * Dispatches an email message, guaranteeing immediate in-app delivery to the recipient's mailbox.
  * Body: `{ recipient, subject, bodyHtml, emailType }`
  * Response: `201 Created` with delivery confirmation and email ID.
* `PUT /api/emails/:id/read`
  * Updates email status to read.
* `DELETE /api/emails/:id`
  * Removes email from the user's mailbox.
* `POST /api/emails/share-itinerary`
  * Dispatches a formatted, day-by-day travel plan and budget in INR directly to the recipient's mailbox.
  * Body: `{ itineraryId, recipientEmail, personalNote }`

---

### 8. Administrative Operations (`/api/admin`)
* `GET /api/admin/users`
  * Retrieves all system users with trip counts, booking totals, and spent amounts (`Manage Users`).
* `PUT /api/admin/users/:id`
  * Updates role (`user`/`admin`) or toggles status (`active`/`suspended`).
* `DELETE /api/admin/users/:id`
  * Deletes user account and cascades dependent records.
* `POST /api/admin/destinations`
  * Adds new destination with latitude, longitude, and budget parameters (`Manage Destinations and Recommendations`).
* `DELETE /api/admin/destinations/:id`
  * Removes destination.
* `GET /api/admin/stats`
  * System-wide financial analytics, booking values, popular destinations, and recent audit logs (`Track Expenses and Reports`).

---

### 8. Automated System Test Suite (`/api/test`)
* `POST /api/test/run`
  * Executes live automated integration tests across all system modules and returns assertions, execution latency, and pass/fail states.
