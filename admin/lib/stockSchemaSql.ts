export const STOCK_MANAGEMENT_SQL = `-- ==============================================================================
-- AUTOBAHN MAHINDRA - STOCK & ASSET MANAGEMENT POSTGRESQL TABLES
-- Run this in your Supabase Dashboard -> SQL Editor -> Click 'Run'
-- ==============================================================================

-- 1. ASSETS TABLE
CREATE TABLE IF NOT EXISTS public.assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  segment TEXT DEFAULT 'Passenger',
  description TEXT,
  location_id TEXT,
  quantity INTEGER NOT NULL DEFAULT 0,
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  gst_percent NUMERIC(5,2) DEFAULT 18,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. LOCATIONS TABLE
CREATE TABLE IF NOT EXISTS public.locations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. TRANSACTIONS TABLE (Stock audit trail)
CREATE TABLE IF NOT EXISTS public.transactions (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('IN','OUT','ADJUST')),
  quantity INTEGER NOT NULL,
  reference TEXT,
  notes TEXT,
  performed_by TEXT NOT NULL,
  performed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. ROW LEVEL SECURITY (Permissive for beta)
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public on assets') THEN
    CREATE POLICY "Allow public on assets" ON public.assets FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public on locations') THEN
    CREATE POLICY "Allow public on locations" ON public.locations FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public on transactions') THEN
    CREATE POLICY "Allow public on transactions" ON public.transactions FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- 5. ENABLE REALTIME SYNC
ALTER PUBLICATION supabase_realtime ADD TABLE public.assets;
ALTER PUBLICATION supabase_realtime ADD TABLE public.locations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;

-- 6. SEED INITIAL LOCATIONS & ASSETS
INSERT INTO public.locations (id, name, branch_id, address) VALUES
  ('loc1', 'Main Dealership Hub (Kochi)', 'b1', 'Nippon Toyota Q1 Mall, Kochi'),
  ('loc2', 'Regional Showroom Warehouse (Kottayam)', 'b2', 'MC Road, Kottayam'),
  ('loc3', 'Commercial Vehicle Spares Depot', 'b3', 'Kalamassery Highway, Kochi')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.assets (id, name, code, category, segment, location_id, quantity, unit_price, description) VALUES
  ('asset1', '7D All-Weather Floor Mats', 'MAT-7D-01', 'Interior', 'Passenger', 'loc1', 18, 5500, 'Precision-molded deep dish waterproof floor protection'),
  ('asset2', 'Commercial Heavy-Duty Seat Covers', 'SC-COM-02', 'Interior', 'Commercial', 'loc2', 12, 4200, 'Water-repellent heavy canvas seat protection for Bolero Maxi Truck'),
  ('asset3', 'EV Smart Home Wallbox Charger 7.4kW', 'EV-CHG-03', 'Electronics', 'EV', 'loc1', 8, 38000, 'Fast AC home charging station with RFID and WiFi app controls'),
  ('asset4', 'X-MART Certified Refurbishment Kit', 'XM-RFB-04', 'Car Care', 'X-MART', 'loc2', 24, 2900, 'Full exterior detailing polish and cabin sanitizer pack')
ON CONFLICT (id) DO NOTHING;
`
