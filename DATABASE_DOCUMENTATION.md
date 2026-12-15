# Autoestimator — Database Documentation (`DATABASE_DOCUMENTATION.md`)

## Core Tables (`supabase-schema.sql` & `supabase/migrations/20261215_additive_schema_alignment.sql`)

| Table | Purpose | Key Columns |
| :--- | :--- | :--- |
| `vehicles` | Mahindra vehicle catalog | `id`, `model`, `variant`, `year`, `category`, `segment`, `active` |
| `accessories` | Genuine accessories & pricing | `id`, `name`, `code`, `category`, `price`, `install_cost`, `gst_percent`, `compatible_vehicles`, `image_url`, `segment`, `in_stock` |
| `branches` | Dealership showroom locations | `id`, `name`, `city`, `phone`, `address`, `active` |
| `app_users` | Staff accounts & RBAC flags | `id`, `name`, `email`, `password`, `role`, `branch_id`, `can_view_enquiries`, `can_view_reports`, `can_view_users`, `can_manage_accessory_prices`, `can_manage_stock` |
| `stock_records` | Inventory ledger (inward/outward/transfers) | `id`, `accessory_id`, `accessory_name`, `quantity`, `supplier`, `reference`, `notes`, `inward_date` |
| `stock_transfers` | *(Additive)* Structured branch/dealer transfers | `id`, `accessory_id`, `quantity`, `transfer_mode`, `destination`, `reference`, `remarks`, `proof_image_url`, `authorized_by`, `transfer_date` |
| `enquiries` | Customer quotes, follow-ups & billing | `id`, `customer_name`, `phone`, `vehicle_id`, `items`, `subtotal`, `discount`, `gst`, `total`, `status`, `follow_up_at`, `created_by` |
| `user_presence` | Active staff route heartbeat | `user_id`, `name`, `role`, `branch_id`, `current_route`, `last_seen` |

## Security Policies
- **Current Live:** Permissive beta RLS (`USING (true)`) in `supabase-schema.sql`.
- **Staged Production RLS (`supabase/security_hardening.sql`):** Drops permissive policies, adds `pgcrypto` `authenticate_staff` RPC, and enforces authenticated/role-scoped RLS.
