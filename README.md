# Hassan CRM

A professional CRM application for **Hassan Construction** — a residential construction and design business in Assam, India.

Built with React, TypeScript, Vite, and Tailwind CSS. Designed for Supabase backend integration.

---

## Prerequisites

| Tool    | Minimum Version | Check with         |
|---------|-----------------|---------------------|
| Node.js | 18+             | `node --version`   |
| npm     | 9+              | `npm --version`    |
| Git     | 2.x             | `git --version`    |

## Quick Start

```bash
# 1. Navigate to the project folder
cd c:\HassanCRM

# 2. Install dependencies (already done if you cloned fresh)
npm install

# 3. Copy the environment template
copy .env.example .env

# 4. Start the development server
npm run dev
```

The app will open at **http://localhost:5173** in your browser.

## Available Scripts

| Command           | What it does                                |
|-------------------|---------------------------------------------|
| `npm run dev`     | Start the development server (hot reload)   |
| `npm run build`   | Type-check and build for production         |
| `npm run preview` | Preview the production build locally        |
| `npm run lint`    | Run the linter (oxlint)                     |

## Project Structure

```
HassanCRM/
├── public/                  # Static assets (favicon)
├── src/
│   ├── components/          # Reusable UI components
│   │   ├── AppLayout.tsx    # Main layout with sidebar
│   │   ├── Sidebar.tsx      # Desktop/mobile sidebar navigation
│   │   ├── MobileHeader.tsx # Mobile top bar with hamburger menu
│   │   ├── PageHeader.tsx   # Page title/description component
│   │   └── EmptyState.tsx   # Placeholder for empty modules
│   ├── pages/               # Route page components
│   │   ├── DashboardPage.tsx
│   │   ├── LeadsPage.tsx
│   │   ├── CustomersPage.tsx
│   │   ├── FollowUpsPage.tsx
│   │   ├── ProjectsPage.tsx
│   │   ├── QuotationsPage.tsx
│   │   ├── PaymentsPage.tsx
│   │   ├── ReportsPage.tsx
│   │   └── SettingsPage.tsx
│   ├── App.tsx              # Root component with routing
│   ├── main.tsx             # Entry point
│   └── index.css            # Tailwind CSS + custom theme
├── .env.example             # Environment variable template
├── index.html               # HTML shell
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Technology Stack

- **React 19** — UI library
- **TypeScript 6** — Type safety
- **Vite 8** — Build tool with hot module replacement
- **Tailwind CSS v4** — Utility-first CSS framework
- **React Router v7** — Client-side routing
- **Lucide React** — Icon library
- **Supabase** — Backend (database + auth) — *not yet connected*

## Current Status

✅ Application shell with responsive sidebar  
✅ 9 navigation pages (placeholder)  
✅ Professional forest-green construction theme  
✅ Mobile-friendly layout  
✅ TypeScript strict mode — zero errors  
✅ Linter — zero warnings  

🔲 Supabase integration (auth + database)  
🔲 CRUD operations for leads, customers, projects  
🔲 Employee accounts and role-based access  

## License

Private — Hassan Construction internal use.
