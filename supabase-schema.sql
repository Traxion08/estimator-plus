-- ==============================================================================
-- AUTOBAHN MAHINDRA - SUPABASE DATABASE SCHEMA & REALTIME SETUP
-- ==============================================================================

-- 1. VEHICLES TABLE
CREATE TABLE IF NOT EXISTS public.vehicles (
  id TEXT PRIMARY KEY,
  model TEXT NOT NULL,
  variant TEXT NOT NULL,
  year INTEGER NOT NULL DEFAULT 2026,
  fuel TEXT NOT NULL DEFAULT 'Petrol',
  transmission TEXT NOT NULL DEFAULT 'Automatic',
  category TEXT NOT NULL DEFAULT 'SUV',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. ACCESSORIES TABLE
CREATE TABLE IF NOT EXISTS public.accessories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  segment TEXT DEFAULT 'passenger',
  price NUMERIC(12, 2) NOT NULL,
  install_cost NUMERIC(12, 2) DEFAULT 0,
  gst_percent NUMERIC(5, 2) DEFAULT 18,
  in_stock BOOLEAN DEFAULT true,
  description TEXT,
  compatible_vehicles TEXT[] DEFAULT '{}',
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Idempotent segment column addition for existing deployments
ALTER TABLE public.accessories ADD COLUMN IF NOT EXISTS segment TEXT DEFAULT 'passenger';
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS segment TEXT DEFAULT 'passenger';
ALTER TABLE public.branches ADD COLUMN IF NOT EXISTS branch_type TEXT DEFAULT 'passenger';

-- 3. BRANCHES TABLE
CREATE TABLE IF NOT EXISTS public.branches (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. APP USERS TABLE
CREATE TABLE IF NOT EXISTS public.app_users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  password TEXT NOT NULL,
  branch_id TEXT,
  active BOOLEAN DEFAULT true,
  can_view_enquiries BOOLEAN DEFAULT true,
  can_view_reports BOOLEAN DEFAULT false,
  can_view_users BOOLEAN DEFAULT false,
  can_manage_accessory_prices BOOLEAN DEFAULT false,
  can_manage_stock BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. STOCK RECORDS TABLE
CREATE TABLE IF NOT EXISTS public.stock_records (
  id TEXT PRIMARY KEY,
  accessory_id TEXT NOT NULL,
  accessory_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  supplier TEXT NOT NULL,
  reference TEXT,
  notes TEXT,
  inward_date TIMESTAMPTZ DEFAULT NOW()
);

-- 6. CUSTOMER ENQUIRIES TABLE
CREATE TABLE IF NOT EXISTS public.enquiries (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  vehicle_id TEXT NOT NULL,
  vehicle_name TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  gst NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT,
  follow_up_at TIMESTAMPTZ,
  follow_up_notes TEXT,
  branch_id TEXT NOT NULL,
  branch_name TEXT NOT NULL,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. USER PRESENCE TABLE (online session heartbeat tracker)
CREATE TABLE IF NOT EXISTS public.user_presence (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  user_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  branch_name TEXT,
  platform TEXT DEFAULT 'Web Browser',
  current_screen TEXT DEFAULT '/',
  last_seen_at TIMESTAMPTZ DEFAULT NOW(),
  is_online BOOLEAN DEFAULT true
);

-- ------------------------------------------------------------------------------
-- ENABLE SUPABASE REALTIME REPLICATION (Instant push notifications on any change)
-- ------------------------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE public.enquiries;
ALTER PUBLICATION supabase_realtime ADD TABLE public.accessories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.vehicles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.stock_records;
ALTER PUBLICATION supabase_realtime ADD TABLE public.app_users;
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_presence;

-- ------------------------------------------------------------------------------
-- ROW LEVEL SECURITY (Permissive for beta - anyone with anon key can read/write)
-- ------------------------------------------------------------------------------
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accessories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public on vehicles" ON public.vehicles FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public on accessories" ON public.accessories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public on branches" ON public.branches FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public on app_users" ON public.app_users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public on stock_records" ON public.stock_records FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public on enquiries" ON public.enquiries FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public on user_presence" ON public.user_presence FOR ALL USING (true) WITH CHECK (true);

-- ------------------------------------------------------------------------------
-- SEED INITIAL MAHINDRA DATA
-- ------------------------------------------------------------------------------
INSERT INTO public.branches (id, name, city, phone, address) VALUES
  ('b1', 'Autobahn Central Flagship', 'Mumbai', '+91 98200 11223', 'Andheri Link Road, Andheri West'),
  ('b2', 'Autobahn West Premium Hub', 'Pune', '+91 98200 44556', 'Baner Road, Near Highway, Pune'),
  ('b3', 'Autobahn City Express', 'Thane', '+91 98200 77889', 'Ghodbunder Road, Thane')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.vehicles (id, model, variant, year, fuel, transmission, category, active) VALUES
  ('1', 'XUV 3XO', 'AX5 Luxury AT', 2026, 'Petrol', 'Automatic', 'Compact SUV', true),
  ('2', 'XUV 3XO', 'MX2 Pro MT', 2026, 'Diesel', 'Manual', 'Compact SUV', true),
  ('3', 'Scorpio N', 'Z8L 4x4 Diesel AT', 2026, 'Diesel', 'Automatic', 'Mid-size SUV', true),
  ('4', 'Scorpio N', 'Z6 Diesel MT', 2026, 'Diesel', 'Manual', 'Mid-size SUV', true),
  ('5', 'Thar Roxx', 'AX7L Diesel 4x4 AT', 2026, 'Diesel', 'Automatic', 'Off-Road', true),
  ('6', 'Thar', 'LX Hard Top Petrol AT', 2026, 'Petrol', 'Automatic', 'Off-Road', true),
  ('7', 'XUV 700', 'AX7 Luxury Diesel AT AWD', 2026, 'Diesel', 'Automatic', 'SUV', true),
  ('8', 'Bolero Neo', 'N10 Diesel MT', 2026, 'Diesel', 'Manual', 'MUV', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.accessories (id, name, code, category, price, install_cost, gst_percent, in_stock, description, compatible_vehicles, active) VALUES
  ('1', '7D All-Weather Floor Mats', 'MAT-7D-01', 'Interior', 5500, 0, 18, true, 'Precision-molded deep dish waterproof floor protection', ARRAY['1','2','3','4','5','6','7','8'], true),
  ('2', 'Premium Nappa Leather Seat Covers', 'SC-NAP-02', 'Interior', 14500, 600, 18, true, 'OEM spec tailored comfort seats with perforation', ARRAY['1','2','3','4','5','6','7','8'], true),
  ('3', 'Dual-Channel 4K Dash Camera', 'CAM-4K-03', 'Electronics', 9800, 400, 18, true, 'Front & rear recording with Sony Starvis sensor & WiFi', ARRAY['1','2','3','4','5','6','7','8'], true),
  ('4', 'Chrome Finish Door Visor Set (4 Pcs)', 'DV-CHR-04', 'Exterior', 2800, 200, 18, true, 'Aerodynamic wind deflectors with chrome embellishment', ARRAY['1','2','3','4','5','6','7','8'], true),
  ('5', 'All-Weather Heavy Duty Body Cover', 'BC-TYV-05', 'Exterior', 3600, 0, 18, true, 'Waterproof UV resistant fabric with mirror pockets', ARRAY['1','2','3','4','5','6','7','8'], true),
  ('6', 'Heavy Duty Contoured Mud Flaps', 'MF-HD-06', 'Protection', 1500, 200, 18, true, 'Durable elastomer splash protection set', ARRAY['1','2','3','4','5','6','7','8'], true),
  ('7', 'Illuminated LED Scuff Plates', 'SCP-LED-07', 'Styling', 4200, 350, 18, true, 'Stainless steel sill plates with glowing Mahindra logo', ARRAY['1','3','4','5','7'], true),
  ('8', 'Rear Bumper Guard & Diffuser', 'BG-RR-08', 'Protection', 5400, 400, 18, true, 'Reinforced ABS anti-scratch rear guard', ARRAY['3','4','5','7','8'], true),
  ('9', 'Qi Fast Wireless Phone Charging Pad', 'WCP-QI-09', 'Electronics', 4900, 250, 18, true, '15W fast inductive charger with ambient LED', ARRAY['1','2','3','4','7'], true),
  ('10', 'Side Foot Steps (Aluminium Running Boards)', 'FS-AL-10', 'Exterior', 13500, 800, 18, true, 'Heavy load-bearing aircraft aluminium foot step pair', ARRAY['3','4','5','6','7','8'], true),
  ('11', 'Magnetic Sunshade Window Curtains', 'SUN-MAG-11', 'Interior', 2400, 0, 18, true, 'Snap-on heat blocking magnetic mesh kit', ARRAY['1','2','3','4','5','6','7','8'], true),
  ('12', '9H Ceramic Paint Protection Coat', 'CP-9H-12', 'Car Care', 8900, 1500, 18, true, 'Hydrophobic multi-layer glass shield with 3-year warranty', ARRAY['1','2','3','4','5','6','7','8'], true),
  ('13', 'Underbody Anti-Rust Rubberized Coating', 'UB-RUST-13', 'Protection', 4500, 900, 18, true, 'Sound-deadening corrosion proof bitumen layer', ARRAY['1','2','3','4','5','6','7','8'], true),
  ('14', 'High-Bass Compact Under-Seat Subwoofer', 'SUB-ACT-14', 'Electronics', 11500, 600, 18, true, 'Active 300W amplified subwoofer with wired bass knob', ARRAY['1','2','3','4','5','6','7'], true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.app_users (id, email, name, role, password, branch_id, active, can_view_enquiries, can_view_reports, can_view_users, can_manage_accessory_prices, can_manage_stock) VALUES
  ('super-admin', 'admin@autobahn.local', 'Super Admin', 'super_admin', 'admin@123', 'b1', true, true, true, true, true, true),
  ('admin-rohit', 'manager@accessory.local', 'Rohit Deshmukh', 'admin', 'manager123', 'b1', true, true, true, false, true, true),
  ('user-priya', 'priya@accessory.local', 'Priya Kulkarni', 'user', 'user123', 'b2', true, true, false, false, false, false)
ON CONFLICT (id) DO UPDATE SET password = EXCLUDED.password, email = EXCLUDED.email;

INSERT INTO public.stock_records (id, accessory_id, accessory_name, quantity, supplier, reference, notes) VALUES
  ('s1', '1', '7D All-Weather Floor Mats', 18, 'Mahindra OEM Pune', 'PO-2026-081', 'Fresh stock received for XUV 3XO batch'),
  ('s2', '2', 'Premium Nappa Leather Seat Covers', 6, 'AutoStyle Mumbai', 'PO-2026-084', '2 black sets, 4 beige sets'),
  ('s3', '3', 'Dual-Channel 4K Dash Camera', 12, 'TechDrive India', 'PO-2026-089', 'Includes 64GB high-endurance memory card'),
  ('s4', '4', 'Chrome Finish Door Visor Set (4 Pcs)', 24, 'Mahindra OEM Pune', 'PO-2026-092', 'Universal batch'),
  ('s5', '10', 'Side Foot Steps (Aluminium Running Boards)', 3, 'OffRoad Spares', 'PO-2026-095', 'Low stock warning - Scorpio N / Thar'),
  ('s6', '7', 'Illuminated LED Scuff Plates', 10, 'Mahindra OEM Pune', 'PO-2026-099', 'High demand on XUV700 deliveries'),
  ('s7', '14', 'High-Bass Compact Under-Seat Subwoofer', 5, 'SoundWave Audio', 'PO-2026-103', 'Subwoofer units with wiring harness')
ON CONFLICT (id) DO NOTHING;

-- =============================
-- NEW STOCK/ASSET MANAGEMENT TABLES
-- =============================

-- 8. ASSETS TABLE: represents any stockable item (accessories, vehicles, other assets)
CREATE TABLE IF NOT EXISTS public.assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  segment TEXT, -- optional: passenger, commercial, ev, x-mart etc.
  description TEXT,
  location_id TEXT, -- FK to locations
  quantity INTEGER NOT NULL DEFAULT 0,
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  gst_percent NUMERIC(5,2) DEFAULT 18,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. LOCATIONS TABLE: physical storage locations (warehouses, showrooms, branches)
CREATE TABLE IF NOT EXISTS public.locations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. TRANSACTIONS TABLE: stock movements (inbound, outbound, adjustments)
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

-- Enable Row Level Security for new tables
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Simple permissive policies (adjust later for RBAC)
CREATE POLICY "Allow public on assets" ON public.assets FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public on locations" ON public.locations FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public on transactions" ON public.transactions FOR ALL USING (true) WITH CHECK (true);

-- Seed example locations (optional)
INSERT INTO public.locations (id, name, branch_id, address) VALUES
  ('loc1', 'Main Warehouse', 'b1', 'Andheri Link Road, Mumbai'),
  ('loc2', 'Pune Showroom', 'b2', 'Baner Road, Pune')
ON CONFLICT (id) DO NOTHING;

-- Seed example assets (optional)
INSERT INTO public.assets (id, name, code, category, segment, location_id, quantity, unit_price) VALUES
  ('asset1', '7D All-Weather Floor Mats', 'MAT-7D-01', 'Interior', 'Passenger', 'loc1', 18, 5500),
  ('asset2', 'Premium Nappa Leather Seat Covers', 'SC-NAP-02', 'Interior', 'Commercial', 'loc2', 6, 14500)
ON CONFLICT (id) DO NOTHING;
