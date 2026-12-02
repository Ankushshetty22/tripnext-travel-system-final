-- ============================================================================
-- TripNext Smart Travel & Expense Management System
-- Complete PostgreSQL Schema for Supabase (12 Relational Tables)
-- Run this script once in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  phone TEXT,
  travel_style TEXT DEFAULT 'Explorer',
  preferred_currency TEXT DEFAULT 'INR',
  bio TEXT,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS destinations (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  description TEXT,
  best_season TEXT,
  avg_daily_budget DOUBLE PRECISION DEFAULT 5000.0,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  image_url TEXT,
  tags TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS itineraries (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  destination TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  budget_limit DOUBLE PRECISION NOT NULL,
  preferences TEXT,
  group_type TEXT DEFAULT 'Solo',
  notes TEXT,
  status TEXT DEFAULT 'Upcoming',
  days_data TEXT NOT NULL,
  checklist_data TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recommendations (
  id BIGSERIAL PRIMARY KEY,
  destination_id BIGINT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  estimated_cost DOUBLE PRECISION DEFAULT 0,
  rating DOUBLE PRECISION DEFAULT 4.8,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  image_url TEXT,
  opening_hours TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
  id BIGSERIAL PRIMARY KEY,
  destination_id BIGINT REFERENCES destinations(id) ON DELETE SET NULL,
  service_type TEXT NOT NULL,
  title TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  description TEXT,
  price DOUBLE PRECISION NOT NULL,
  rating DOUBLE PRECISION DEFAULT 4.7,
  image_url TEXT,
  badge TEXT,
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS flights (
  id BIGSERIAL PRIMARY KEY,
  destination_id BIGINT REFERENCES destinations(id) ON DELETE SET NULL,
  flight_number TEXT NOT NULL,
  airline TEXT NOT NULL,
  airline_code TEXT NOT NULL,
  origin_code TEXT NOT NULL,
  origin_city TEXT NOT NULL,
  dest_code TEXT NOT NULL,
  dest_city TEXT NOT NULL,
  departure_time TEXT NOT NULL,
  arrival_time TEXT NOT NULL,
  duration TEXT NOT NULL,
  stops INTEGER DEFAULT 0,
  aircraft TEXT,
  cabin_class TEXT DEFAULT 'Economy',
  price DOUBLE PRECISION NOT NULL,
  baggage TEXT DEFAULT '15 kg check-in, 7 kg cabin',
  refundable INTEGER DEFAULT 1,
  rating DOUBLE PRECISION DEFAULT 4.8,
  badge TEXT,
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
  id BIGSERIAL PRIMARY KEY,
  booking_ref TEXT UNIQUE NOT NULL,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  itinerary_id BIGINT REFERENCES itineraries(id) ON DELETE SET NULL,
  service_type TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  service_title TEXT NOT NULL,
  check_in_date TEXT NOT NULL,
  check_out_date TEXT,
  guest_count INTEGER DEFAULT 1,
  total_price DOUBLE PRECISION NOT NULL,
  currency TEXT DEFAULT 'INR',
  status TEXT DEFAULT 'Confirmed',
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id BIGSERIAL PRIMARY KEY,
  transaction_id TEXT UNIQUE NOT NULL,
  booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount DOUBLE PRECISION NOT NULL,
  advance_amount DOUBLE PRECISION,
  balance_amount DOUBLE PRECISION,
  currency TEXT DEFAULT 'INR',
  payment_method TEXT NOT NULL,
  payment_status TEXT DEFAULT 'Completed',
  payment_provider TEXT,
  gateway_signature TEXT,
  payment_details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expenses (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  itinerary_id BIGINT NOT NULL REFERENCES itineraries(id) ON DELETE CASCADE,
  booking_id BIGINT REFERENCES bookings(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  amount DOUBLE PRECISION NOT NULL,
  currency TEXT DEFAULT 'INR',
  expense_date TEXT NOT NULL,
  payment_method TEXT DEFAULT 'UPI / NetBanking',
  notes TEXT,
  receipt_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS budget_limits (
  id BIGSERIAL PRIMARY KEY,
  itinerary_id BIGINT UNIQUE NOT NULL REFERENCES itineraries(id) ON DELETE CASCADE,
  total_limit DOUBLE PRECISION NOT NULL,
  stay_limit DOUBLE PRECISION DEFAULT 0,
  transport_limit DOUBLE PRECISION DEFAULT 0,
  food_limit DOUBLE PRECISION DEFAULT 0,
  activities_limit DOUBLE PRECISION DEFAULT 0,
  other_limit DOUBLE PRECISION DEFAULT 0,
  alert_threshold DOUBLE PRECISION DEFAULT 80.0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS emails (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender TEXT NOT NULL,
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_html TEXT NOT NULL,
  status TEXT DEFAULT 'Delivered',
  email_type TEXT DEFAULT 'General',
  is_read INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_itineraries_user ON itineraries(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_ref ON bookings(booking_ref);
CREATE INDEX IF NOT EXISTS idx_flights_route ON flights(origin_code, dest_code);
CREATE INDEX IF NOT EXISTS idx_expenses_itin ON expenses(itinerary_id);
CREATE INDEX IF NOT EXISTS idx_emails_recipient ON emails(recipient);
