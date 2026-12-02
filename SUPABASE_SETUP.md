# TripNext — Supabase PostgreSQL Setup Guide

Your frontend (`public/`) stays **100% identical**. All 12 database tables and API routes are wired to **Supabase PostgreSQL** (`@supabase/supabase-js`).

## Quick Setup (5 Steps)

1. **Create Supabase Project:**
   - Go to [https://supabase.com](https://supabase.com) and create a new project.
   - Open **Project Settings -> API** and copy:
     - **Project URL** (`SUPABASE_URL`)
     - **`service_role` secret key** (`SUPABASE_SERVICE_ROLE_KEY`)

2. **Create Tables in Supabase SQL Editor:**
   - Open **SQL Editor -> New Query** in Supabase.
   - Paste the entire contents of `supabase_schema.sql` and click **Run**.

3. **Configure Environment Variables:**
   - Copy `.env.example` to `.env`:
     ```env
     PORT=3000
     SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
     SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
     JWT_SECRET=tripnext-production-secure-key-2026
     ```

4. **Install Dependencies & Seed Data:**
   ```bash
   npm install
   npm run seed
   ```
   *(Seeds demo users `user@tripnext.com` / `User@123` and `admin@tripnext.com` / `Admin@123`, 12 destinations, hotels, resorts, and all 288 flights).*

5. **Run the Server & Tests:**
   ```bash
   npm start
   ```
   Open `http://localhost:3000` in your browser! To test with mocked Supabase offline:
   ```bash
   npm test
   ```
