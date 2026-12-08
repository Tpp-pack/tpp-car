# GEMINI.md — TPP Car Booking System (`tpp-car`)

## Strict Rules for All Sessions
1. **Database Safety (Shared `tppmsg` Supabase Project):**
   - **NEVER** modify, alter, truncate, or drop existing tables from `tpp-messenger` (e.g., `stops`, `routes`, `messengers`, `departments`, `app_settings`).
   - Only create, read, and write to `public.car_vehicles` and `public.car_bookings` (read-only access is allowed on `public.departments` and `public.app_settings`).
2. **Local Port Configuration:**
   - Always keep the Vite dev and preview server on **port 5175** (`strictPort: true`, `base: '/tpp-car/'`) so it never conflicts with `tpp-messenger` or `tpp-meet`.
3. **Build Verification:**
   - Always run `npm run build` after making any code changes to verify zero TypeScript and Vite build errors before finishing.
