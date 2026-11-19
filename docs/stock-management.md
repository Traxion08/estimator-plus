# Autobahn Mahindra — Stock & Asset Management System

## 1. Overview
The **Autobahn Mahindra Platform** has expanded from a vehicle accessory estimator into a full-scale **Dealership Stock & Asset Management System**. 

Dealership managers, parts supervisors, and inventory controllers can now track physical assets across multiple branches, monitor stock levels by dealership segment, execute bulk Excel imports, and maintain an immutable audit trail of stock movements.

---

## 2. Dealership Segments

To align with modern multi-category dealership operations, stock and accessories are segmented into four dedicated streams:

| Segment | Target Category | Example Stock Items |
|---|---|---|
| **Passenger** | Personal SUVs & Compacts (XUV 3XO, Scorpio N, XUV 700, Thar) | 7D Mats, Nappa Seat Covers, Dashcams, LED Scuff Plates |
| **Commercial** | Fleet & Cargo (Bolero Maxi Truck, Bolero Camper, Pik-Up) | Heavy-duty canvas seat covers, rubber floor trays, cargo net guards |
| **EV** | Electric Vehicles (XUV400, BE.05, Born EV series) | Smart home wallbox chargers, RFID charge cards, aerodynamic aero wheel covers |
| **X-MART** | Certified Pre-Owned & Exchange Vehicle Refurbishment | Full detailing packs, sanitization kits, universal touch-up paints |

---

## 3. Database Architecture (Supabase PostgreSQL)

### `public.assets`
Stores all stockable physical units:
* `id` (TEXT PRIMARY KEY): Unique identifier (e.g. `ast_...`)
* `name` (TEXT NOT NULL): Asset description / title
* `code` (TEXT UNIQUE NOT NULL): SKU or manufacturer part number
* `category` (TEXT NOT NULL): `Interior`, `Exterior`, `Electronics`, `Protection`, `Styling`, `Car Care`, `Spare Parts`
* `segment` (TEXT): `Passenger`, `Commercial`, `EV`, `X-MART`
* `location_id` (TEXT FK): Assigned warehouse or showroom storage bin
* `quantity` (INTEGER NOT NULL DEFAULT 0): Current units on hand
* `unit_price` (NUMERIC(12,2) NOT NULL): Base selling/MRP price in INR
* `gst_percent` (NUMERIC(5,2) DEFAULT 18): Applicable GST percentage
* `active` (BOOLEAN DEFAULT true): Catalog availability status

### `public.locations`
Stores physical storage locations across Autobahn branches:
* `id` (TEXT PRIMARY KEY)
* `name` (TEXT NOT NULL): e.g. *Main Dealership Hub (Kochi)*
* `branch_id` (TEXT NOT NULL): Mapped to Dealership Branch (`b1`, `b2`, `b3`)
* `address` (TEXT): Physical road address

### `public.transactions`
Immutable stock movement audit trail:
* `id` (TEXT PRIMARY KEY)
* `asset_id` (TEXT NOT NULL): Reference to target asset
* `type` (TEXT CHECK IN ('IN', 'OUT', 'ADJUST')):
  * `IN`: Stock inward receipt from factory/supplier (+units)
  * `OUT`: Dispatched/fitted on customer vehicle (-units)
  * `ADJUST`: Physical stock recount reconciliation (=exact count)
* `quantity` (INTEGER NOT NULL): Volume of movement
* `reference` (TEXT): PO invoice, Job Card number, or Audit ID
* `notes` (TEXT): Explanatory notes
* `performed_by` (TEXT NOT NULL): Name or email of authenticated manager
* `performed_at` (TIMESTAMPTZ DEFAULT NOW()): Timestamp

---

## 4. Role-Based Access Control (RBAC)

| Role / Flag | View Assets | Add/Edit Assets | Inward Receipts | Outward Issues | Stock Audit Recount | Excel Import |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Super Admin** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Branch Manager** (`admin`) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Stock Admin** (`can_manage_stock: true`) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Sales Executive** (`user`) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

---

## 5. Excel & CSV Import Engine

### Template Columns:
1. `Name` (Required): Descriptive name of the asset
2. `Code` (Required): SKU / Part Number (e.g. `MAT-7D-01`)
3. `Category`: `Interior`, `Exterior`, `Electronics`, etc.
4. `Segment`: `Passenger`, `Commercial`, `EV`, `X-MART` (normalized automatically)
5. `Quantity`: Initial stock count
6. `UnitPrice`: Unit price in INR
7. `GSTPercent`: Tax percentage (default: 18)
8. `Description`: Specifications or warranty notes

### Workflow:
1. Click **Template** on the Web Admin Assets page to download `autobahn_assets_import_template.csv`.
2. Fill or export from dealer ERP (Tally, SAP, Mahindra Dealer Portal).
3. Click **Import Excel** → file preview modal inspects rows and alerts on format errors.
4. Confirm import → rows are upserted into `assets` and an audit entry is logged in `transactions`.

---

## 6. Access Endpoints

* **Web Management Portal**: `https://autobahnestimator.vercel.app/assets`
* **Stock Transactions**: `https://autobahnestimator.vercel.app/transactions`
* **Locations**: `https://autobahnestimator.vercel.app/locations`
* **Mobile / APK Console**: Accessible from the Drawer or Admin Console → **Stock & Asset Master** (`/admin-assets`)
