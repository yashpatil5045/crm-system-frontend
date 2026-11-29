# Lead Hub — Frontend (`crm-system-frontend`)

Customer dashboard for **Lead Hub**, a multi-tenant lead aggregation platform. Built with **Next.js (App Router)**, **React**, **TypeScript**, and plain CSS styled in the **SAP Fiori ("Quartz light")** enterprise design language.

This frontend connects to the Laravel Sanctum backend (`CRM-Backend`) using bearer token authentication (`lh_token` in `localStorage`) and gives customers a single workspace to connect lead sources, configure field mappings, inspect incoming leads, manage outbound CRM/ERP webhook destinations, and replay or retry events.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Sources["Inbound Lead Sources"]
    FB["Facebook / Instagram Lead Ads"]
    GADS["Google Ads (Connector / Webhook)"]
    IM["IndiaMART Push API"]
    INT["Interakt WhatsApp"]
    WEB["Website / Landing Page Form"]
  end

  subgraph Backend["Laravel API (CRM-Backend :8000)"]
    AUTH["Sanctum Auth (/api/auth/*)"]
    HOOK["Webhook Receiver (/api/hook/{token})"]
    CONN["OAuth Connectors (Meta & Google Ads)"]
    PIPE["Lead::shape() & Lead::ingest()"]
    JOB["DeliverLeadJob (HMAC-SHA256)"]
    DB[("MySQL 8 + Redis Queue")]
  end

  subgraph Frontend["Next.js Dashboard (CRM-Frontend :3000)"]
    SHELL["Shell & Navigation"]
    PAGES["Overview / Leads / Connections / Destinations / Logs"]
    API["src/lib/api.ts (Bearer lh_token)"]
    GUIDES["src/lib/guides.ts (In-App Setup Guides)"]
  end

  subgraph Customer["Customer Downstream Systems"]
    ERP["Customer CRM / ERP Webhook"]
  end

  FB -->|"OAuth + leadgen webhook"| CONN
  GADS -->|"OAuth poll (10m) or webhook"| CONN
  GADS -->|"Webhook key"| HOOK
  IM -->|"Push API JSON"| HOOK
  INT -->|"WhatsApp webhook"| HOOK
  WEB -->|"JSON / Form POST"| HOOK

  CONN --> PIPE
  HOOK --> PIPE
  PIPE --> DB
  PIPE --> JOB
  JOB -->|"POST + X-LeadHub-Signature"| ERP

  SHELL --> PAGES
  PAGES --> API
  GUIDES --> PAGES
  API -->|"HTTPS/JSON + Bearer Token"| AUTH
  API -->|"REST API (/api/*)"| DB
```

---

## Core Flowcharts

### 1. Authentication & Session Lifecycle

```mermaid
sequenceDiagram
  actor User
  participant Login as "/login (Client)"
  participant Shell as "Shell.tsx"
  participant Storage as "localStorage (lh_token)"
  participant API as "Laravel API (/api)"

  User->>Login: Submit Sign in or Register
  Login->>API: POST /auth/login or /auth/register
  API-->>Login: 200 { token, user: { customer } }
  Login->>Storage: Save lh_token
  Login->>Shell: Navigate to /

  Shell->>Storage: Read lh_token
  alt No token
    Shell-->>Login: Redirect to /login
  else Token exists
    Shell->>API: GET /auth/me (Bearer token)
    alt 200 OK
      API-->>Shell: User & Customer info
      Shell-->>User: Render Shell bar + Page content
    else 401 Unauthorized
      API-->>Shell: 401 Error
      Shell->>Storage: Clear lh_token
      Shell-->>Login: Redirect to /login
    end
  end
```

### 2. Lead Ingestion, Mapping & Delivery Flow

```mermaid
flowchart TD
  A["Incoming Lead Event (Webhook POST or Connector Sync)"] --> B["Store raw payload in inbound_events"]
  B --> C{"Valid signature / token?"}
  C -- "No" --> D["Mark event failed & return 401/403"]
  C -- "Yes (or ignored event type)" --> E["Apply source field_mapping (source_key -> target_key)"]
  E --> F["Normalize phone (E.164) & extract name, email, phone"]
  F --> G["Preserve all dynamic fields in lead.data & campaign info in source_meta"]
  G --> H["Idempotent upsert on (customer_id, source_type, external_lead_id)"]
  H --> I{"New lead created?"}
  I -- "No (duplicate)" --> J["Update lead record, skip re-delivery"]
  I -- "Yes" --> K["Increment source leads_count"]
  K --> L["Find active Destinations matching filters.source_type"]
  L --> M["Queue DeliverLeadJob with X-LeadHub-Signature"]
  M --> N{"HTTP 2xx from Destination?"}
  N -- "Yes" --> O["Delivery status: success"]
  N -- "No" --> P["Retry with backoff -> failed / dead"]
  P --> Q["Manual Retry in /logs or Replay event in /logs"]
```

### 3. OAuth Connector Flow (Facebook & Google Ads)

```mermaid
sequenceDiagram
  actor User
  participant UI as "/connections"
  participant API as "Laravel API"
  participant Provider as "Meta / Google OAuth"

  User->>UI: Click "Connect Facebook" or "Connect Google Ads"
  UI->>API: GET /facebook/connect or /google-ads/connect
  API-->>UI: { url: OAuthConsentURL }
  UI->>Provider: Redirect browser to OAuth URL
  User->>Provider: Grant permissions
  Provider-->>API: Redirect to /facebook/callback or /google-ads/callback
  API-->>UI: Redirect to /connections?connected=... (or ?error=...)
  UI-->>User: Show MessageStrip & load Pages / Ads Accounts
  User->>UI: Click "Connect" (FB Page) or toggle "Enable sync" (Google Ads)
  UI->>API: Subscribe webhook / import forms / trigger sync
```

---

## Application Screens

| Route | File | Purpose |
|---|---|---|
| `/login` | [src/app/login/page.tsx](src/app/login/page.tsx) | Tabbed **Sign in** (`identifier` + `password`) and **Register** (`company`, `name`, `email`/`mobile`, `password`). |
| `/` | [src/app/page.tsx](src/app/page.tsx) | **Overview**: 4 KPI tiles (`Total leads`, `Today`, `Last 30 days`, `Failed deliveries`), CSS horizontal bar chart of leads by source, recent leads table, and an onboarding banner if no sources exist. |
| `/leads` | [src/app/leads/page.tsx](src/app/leads/page.tsx) | **Leads**: Filter bar (`q`, `source_type`, `stage`, `from`, `to`), Laravel pagination, and row-click detail dialog showing dynamic `data`, `source_meta`, stage selector (`PATCH /leads/{id}`), and per-lead delivery statuses. |
| `/connections` | [src/app/connections/page.tsx](src/app/connections/page.tsx) | **Connections**: Facebook Lead Ads & Google Ads OAuth connectors, Webhook source builder (auto-opens filled-in setup guide), webhook copy/enable/delete, and All Sources table with the **Field mapping** editor (`PATCH /sources/{id}`). |
| `/destinations` | [src/app/destinations/page.tsx](src/app/destinations/page.tsx) | **Destinations**: Outbound webhook table with masked signing secret + copy, Add dialog (custom auth header + source filters + `X-LeadHub-Signature` verification note), **Test** (`POST /destinations/{id}/test`), Enable/Disable, and Delete. |
| `/logs` | [src/app/logs/page.tsx](src/app/logs/page.tsx) | **Logs**: Two tabs — **Inbound events** (raw JSON payload modal + **Replay**) and **Deliveries** (status, attempts, HTTP status, error + **Retry**), with status/source filtering and pagination. |

---

## Project Structure

```text
CRM-Frontend/
├── .env.example                 # Template environment variables
├── next.config.ts               # Next.js 16 configuration
├── package.json                 # Dependencies and scripts
├── tsconfig.json                # TypeScript configuration (@/* -> ./src/*)
└── src/
    ├── app/
    │   ├── globals.css          # SAP Fiori "Quartz light" CSS tokens & styles
    │   ├── layout.tsx           # Root HTML layout & metadata
    │   ├── page.tsx             # / Overview
    │   ├── login/page.tsx       # /login Sign in & Register
    │   ├── leads/page.tsx       # /leads Lead explorer & detail dialog
    │   ├── connections/page.tsx # /connections Connectors, webhooks & field mapping
    │   ├── destinations/page.tsx# /destinations Outbound webhook destinations
    │   └── logs/page.tsx        # /logs Inbound events & delivery logs
    ├── components/
    │   ├── Shell.tsx            # Top shell bar, collapsible 240px side nav & auth guard
    │   ├── Guide.tsx            # Provider setup guide dialog with filled-in URLs/secrets
    │   └── ui.tsx               # Button, ObjectStatus, MessageStrip, Dialog, CopyButton, Pagination
    └── lib/
        ├── api.ts               # Fetch wrapper, token helpers, TypeScript types & formatters
        └── guides.ts            # Step-by-step setup guides for all supported providers
```

---

## Design System (SAP Fiori "Quartz light")

Implemented in plain CSS in [src/app/globals.css](src/app/globals.css) with zero external UI libraries:

- **Shell bar**: `44px` height, `#354a5f` background, white text, product title on the left, customer/user identity and `Sign out` on the right.
- **Side navigation**: `240px` white panel (`#ffffff`), active route marked with a `3px` `#0a6ed1` left border and `#ebf5fe` background; collapses into a toggleable drawer under `900px`.
- **Surfaces & Controls**: `#f7f7f7` page background, `#ffffff` cards/tables/dialogs with `1px solid #d9d9d9` borders and `4px` radius, `32px` inputs/buttons, sticky `#f2f2f2` table headers, `#f5f5f5` row hover, bordered `ObjectStatus` badges, and left-accented `MessageStrip` banners.
- **Accessibility**: Semantic `<button>` controls, visible focus outlines, `Esc`-closable modals (`role="dialog"`, `aria-modal="true"`), keyboard-selectable table rows, and `en-IN` locale date/number formatting.

---

## API Endpoints Used

Base URL configured via `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:8000/api`):

- **Auth**: `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout`
- **Dashboard & Leads**: `GET /stats`, `GET /leads`, `GET /leads/{id}`, `PATCH /leads/{id}`
- **Sources**: `GET /sources`, `POST /sources`, `PATCH /sources/{id}`, `DELETE /sources/{id}`
- **Facebook Connector**: `GET /facebook/connect`, `GET /facebook/pages`, `POST /facebook/pages/{id}/connect`, `POST /facebook/pages/{id}/sync-forms`, `DELETE /facebook/pages/{id}`
- **Google Ads Connector**: `GET /google-ads/connect`, `GET /google-ads/accounts`, `POST /google-ads/accounts/{id}/toggle`, `POST /google-ads/accounts/{id}/sync`
- **Destinations**: `GET /destinations`, `POST /destinations`, `PATCH /destinations/{id}`, `DELETE /destinations/{id}`, `POST /destinations/{id}/test`
- **Logs**: `GET /logs/events`, `POST /logs/events/{id}/replay`, `GET /logs/deliveries`, `POST /logs/deliveries/{id}/retry`

---

## Getting Started

### 1. Environment Configuration

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
NEXT_PUBLIC_APP_NAME=Lead Hub
```

### 2. Install & Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Make sure the Laravel backend (`CRM-Backend`) is running on `http://localhost:8000`.

### 3. Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js Turbopack development server on port `3000` |
| `npm run lint` | Run ESLint across the project |
| `npm run build` | Type-check and create an optimized production build |
| `npm start` | Serve the production build |
