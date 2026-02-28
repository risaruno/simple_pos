# Ware Platform

Separated frontend and backend implementation using Next.js and Supabase.

## Structure

- `web`: frontend app (product management + POS UI)
- `api`: backend partner API service
- `supabase/migrations`: database schema, views, and RPC functions
- `sample.csv`: source CSV sample used for import mapping

## Run locally

1. Copy environment files:
   - Root `.env` should contain Supabase project values.
   - Create `api/.env` from `api/.env.example`.
   - Create `web/.env.local` from `web/.env.example`.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Apply SQL migrations in order on Supabase SQL editor:
   - `supabase/migrations/001_core.sql`
   - `supabase/migrations/002_inventory_pos.sql`
   - `supabase/migrations/003_product_pricing.sql`
   - `supabase/migrations/004_margin_driven_sell_price.sql`

4. Start backend API:

   ```bash
   npm run dev:api
   ```

5. Start frontend:

   ```bash
   npm run dev:web
   ```

## API endpoints

All endpoints are prefixed with `/api/v1` and require header:

- `x-partner-api-key: <PARTNER_API_KEY>`

Implemented endpoints:

- `GET /products`
- `POST /products`
- `POST /import/csv`
- `GET /inventory/balances`
- `POST /inventory/adjust`
- `GET /orders/:orderNumber`
- `POST /orders`