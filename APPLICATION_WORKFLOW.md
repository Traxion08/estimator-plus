# Autoestimator — Application Workflows (`APPLICATION_WORKFLOW.md`)

1. **Authentication & Navigation (`app/login.tsx`, `app/_layout.tsx`, `lib/BottomBar.tsx`, `lib/Navbar.tsx`):**
   - Users sign in via email/password (`authenticate()`). `loadSession()` hydrates permissions (`super_admin`, `admin`, `user` + `canViewEnquiries`, `canManageStock`, `canManageAccessoryPrices`, `canViewReports`, `canViewUsers`).
   - `BottomBar` and `Navbar` dynamically show **Home**, **Estimator**, **Enquiries**, **Stock**, and **Admin**.
2. **Quotation & Share + Photos (`app/estimate.tsx`, `services/pricing/estimateCalculator.ts`, `lib/QuotationPdf.ts`):**
   - Select vehicle → filter compatible accessories → view `60×60` photo thumbnails & zoom modal → select color variants & quantities → enter approved discount → calculate GST & grand total → Save as Customer Enquiry, WhatsApp (`wa.me`), Print PDF, or **Share + Photos**.
3. **Enquiries & Order Billing (`app/enquiries.tsx`, `app/enquiry-review.tsx`):**
   - Track leads, schedule follow-ups, call/WhatsApp/Print/Share+Photos, and mark orders **Billed** (deducting `stock_records`) or **Revert Stock**.
4. **Stock & Inter-Branch/Dealer Transfers (`app/admin-stock.tsx`, `lib/StockTransferVoucher.ts`):**
   - Log inward deliveries (`+qty`), bulk import/export Excel, adjust stock, or record **Stock Transfers** (`To Branch` / `To External Dealer`) with remarks, physical copy proof photo, and printable **Transfer Challan**.
5. **Master Catalogs & Admin (`app/admin-*.tsx`):**
   - Manage vehicles, accessories (with photo upload), branches, users/permissions, and analytics reports.
