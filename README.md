# Autobahn Mahindra — Genuine Accessory Estimator & CRM Portal

A modern, cross-platform enterprise web and mobile application designed for Mahindra & Mahindra authorised dealerships. It provides an intuitive estimate builder, real-time GST & fitment calculations, official PDF quotation generation, follow-up CRM scheduling, inventory stock management, and a Super Admin master data console.

---

## 🚀 Key Features

### 1. Modern Responsive UI/UX (Web & Android)
- **Universal Design**: Seamlessly adapts from mobile touchscreens (thumb-friendly bottom bar, touch targets ≥ 44px) to tablet and widescreen desktop displays (dual-column layout with sticky invoice sheet and top navigation bar).
- **Automotive Brand Aesthetic**: Autobahn Racing Red (`#DC2626`), obsidian dark slate canvas, refined typography, and high-contrast card styling.
- **Dynamic Dark / Light Mode**: Instant one-click theme toggle accessible anywhere in the app, with persistent theme storage.

### 2. Quotation & Estimate Builder
- **Step 1: Vehicle Selector**: Browse and search active Mahindra models (Scorpio N, Thar Roxx, XUV 3XO, XUV 700, Bolero Neo) with variant, fuel, transmission, and model year badges.
- **Step 2: Accessory Catalog**: Filter by category (Interior, Exterior, Electronics, Protection, Styling, Car Care) or search by name and SKU code.
- **1-Click Quick Packs**: Instant bundle selection (`Protection Pack`, `Tech Pack`, `Styling Pack`).
- **Interactive Stepper**: Add, remove, and adjust accessory quantities on the fly.
- **Sticky Live Quotation Sheet**: Itemized pricing breakdown with parts subtotal, fitment/labor charges, 18% GST calculation, customizable dealer discount, and Grand Total.
- **Official PDF Quotation & Print**: Professional dealership letterhead with quote number, customer details, vehicle specifications, itemized pricing table, warranty terms, and signature blocks.
- **WhatsApp Share**: Automatically formatted quotation text ready to send directly to customers.

### 3. Customer Enquiries & CRM Follow-up Management
- **Search & Status Filtering**: Filter by `All`, `New Leads`, `Follow-up Due`, `Contacted`, and `Closed / Won Deals`.
- **Follow-up Due Alerts**: Top banner highlights overdue or urgent calls due today.
- **Interactive Review & Scheduling**: Schedule follow-up dates with 1-click presets (`Today`, `Tomorrow`, `In 3 Days`, `Next Week`), log call notes, and trigger local reminder notifications.
- **Direct Calling & WhatsApp**: 1-click `tel:` calling and pre-filled WhatsApp customer follow-up messages.
- **CSV Data Export**: Export quotation and enquiry records to CSV files.

### 4. Master Data & Admin Console
- **Vehicle Master**: Add, update, and manage vehicle models, variants, fuel types (Diesel, Petrol, Electric), transmission, and active status.
- **Accessory Master**: Manage the genuine accessories catalog with in-place price editing (selling price, fitment charges, GST %), SKU codes, and category tagging.
- **Stock & Inventory**: Track warehouse stock units, receive new supplier deliveries, monitor low/out-of-stock items (≤ 3 units), quick quantity adjustments (+ / -), and CSV inventory export.
- **Users & Permissions Matrix**: Multi-role support (`Super Admin`, `Branch Manager`, `Sales Executive`) with granular toggle switches for module access permissions.
- **Dealership Branches**: Manage showroom and service centre locations across Mumbai, Pune, and Thane.
- **Analytics & Revenue Reports**: Real-time sales leaderboards, pipeline values by representative, and accessory demand charts by vehicle model.

### 5. Gemini 3.8 Flash AI Copilot & CRM Intelligence
- **AI Accessory Consultant**: One-click intelligent bundle curation tailored to specific Mahindra models (Thar Roxx, Scorpio N, XUV 700, 3XO) and lifestyle personas (*Monsoon & All-Weather Armor*, *Off-Road & Adventure Shield*, *Executive Luxury & Tech*, or custom customer prompts).
- **Executive Sales Pitch & Dealer Tips**: Auto-generates convincing dealership closing points and margin/fitment tips for sales representatives.
- **Real-Time Cross-Sell Engine**: Dynamically analyzes the quotation cart to recommend missing essential accessories with one-click "+ Add to Quote".
- **AI CRM Deal Intelligence**: Analyzes leads in enquiry review, scores deal conversion probability (Hot / Warm / Cooling), predicts customer objections with persuasive rebuttals, and generates 3 tailored WhatsApp messages (*Urgency*, *OEM Value & Safety*, *Consultative Check-in*) ready to send in one tap.
- **Google AI Studio Key Manager**: In-app modal with test connection feature and direct link to obtain free API keys.

---

## 👥 Default Demo Staff Accounts

| Role | Name | Email | Password | Permissions |
|---|---|---|---|---|
| **Super Admin** | Vikram Malhotra | `admin@accessory.local` | `admin123` | Full access to every module and master |
| **Branch Manager** | Rohit Deshmukh | `manager@accessory.local` | `manager123` | Quotations, Stock Inward, Price Management, Reports |
| **Sales Executive** | Priya Sharma | `sales@accessory.local` | `sales123` | Estimate Builder, Customer Enquiries & Quotes |

*Note: You can switch between demo accounts instantly from the login screen using the **Quick Demo Account Selector**.*

---

## 🛠️ Technology Stack
- **Framework**: React Native 0.86 with Expo SDK 57
- **Routing**: Expo Router v57 (file-based navigation)
- **Web Engine**: `react-native-web` v0.21
- **Icons**: `@expo/vector-icons` (Ionicons)
- **Document Generation**: `expo-print` & `expo-sharing`
- **State & Storage**: AsyncStorage (cross-platform storage for Web & Native)
- **Type Safety**: TypeScript 5.8 with strict mode

---

## 💻 How to Run

### 1. Web Application (Browser Access)
```bash
# Start the Expo web development server
npm run web

# Or build the static web export for deployment
npm run web:export
```
The application will launch on `http://localhost:8081` with desktop-optimized layout.

### 2. Android Mobile Application
```bash
# Start the Expo development server
npx expo start

# Or specifically for Android emulator
npm run android
```
- Install **Expo Go** on your Android phone.
- Scan the QR code displayed in your terminal or browser to run the native application.
