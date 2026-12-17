# Student Records Management System (`crudbase-application`)

Session-protected **Admin Student Records Management System** built with **HTML5**, **Bootstrap 5**, **jQuery**, **DataTables 2.x**, **Vercel Serverless Functions (Node.js)**, and **Neon Postgres** (plus a local XAMPP **PHP PDO + MySQL** version inside `student-crud/`).

## Live Deployment
- **URL:** https://crudbase-application.vercel.app/

## Admin Login Credentials
- **Username / Email:** `24l-0043@qu.edu.pk` (or `24l-0043`)
- **Password:** `websitemaker`

## Features
- Cookie-based signed admin session authentication with CSRF protection
- Dynamic KPI summary cards (**Total Students**, **Average CGPA**, **Active Departments**)
- Searchable, sortable, paginated **jQuery DataTable** with 50 auto-seeded sample student records
- Full **Create, Read, Update, and Delete (CRUD)** via Bootstrap 5 modals and Toast notifications
- PostgreSQL schema & sample seed file available in `neon_schema.sql`

## Vercel + Neon Setup
1. Connect a **Neon Postgres** database in Vercel **Storage** (providing `DATABASE_URL`).
2. Deploy from `main` — `api/_lib/db.js` automatically creates `admins`, `students`, and `app_meta`, seeds your admin account, and populates 50 sample students on first request.
3. Optional: Run `neon_schema.sql` directly in the **Neon SQL Editor** if you want to inspect or re-seed the tables manually.
