# SaaS Chrome Extension Platform (Secure Vercel Backend)

A production-grade Chrome extension architecture with Supabase authentication and a secure Vercel (Next.js) backend acting as an intermediary.

## 🚀 Architecture Overview

This project follows the **Secure SaaS Pattern**:
- **Chrome Extension (Client)**: Handles UI and Supabase authentication (Anon Key).
- **Vercel Backend (Next.js)**: Verifies user JWTs using the **Service Role Key** and enforces authorization logic.
- **Supabase Database**: Stores user profiles, device logs, and usage data.

## 🛠️ Security Architecture

1. **Extension** signs in user via Supabase Auth and gets a JWT.
2. **Extension** sends JWT to **Vercel Backend** in the `Authorization` header.
3. **Vercel Backend** verifies the JWT with Supabase and checks `status` and `is_paid` flags.
4. **Service Role Key** never leaves the server-side environment.

## 📊 Database Migrations (Supabase)

The following migrations must be run in your Supabase SQL Editor to set up the environment:

1. [Base SaaS Foundation](file:///e:/codinnnn/Develeopment_Extensions/supabase_login/supabase/migrations/20260221181529_create_saas_foundation.sql) - Initial tables and triggers.
2. [Update Plan Levels](file:///e:/codinnnn/Develeopment_Extensions/supabase_login/supabase/migrations/20260221220000_add_admin_plans.sql) - Adds `free`, `paid`, `pro`, `exclusive`.
3. [Add is_paid Column](file:///e:/codinnnn/Develeopment_Extensions/supabase_login/supabase/migrations/20260221221000_add_is_paid_column.sql) - Explicit payment status management.

## 🔗 Dashboard & API Paths

### Web Dashboards (Local)
- **[API Test Dashboard](http://localhost:3000/)**: interactive page to test login and API endpoints. 
- **[Admin Control Panel](http://localhost:3000/admin)**: Manage users, change plans, and toggle payment status.

### Backend Endpoints
- `POST /api/verify`: Main access validation (verifies JWT, returns plan and `is_paid` status).
- `GET /api/profile`: Returns full user profile, device counts, and limits.
- `GET/PATCH /api/admin/users`: Admin-only user management API.

## ⚙️ Setup & Installation

Follow these steps in order to get the platform running locally.

### 1. Database Setup (Supabase)
Run the following migrations in your **Supabase SQL Editor** in this specific order:

1.  **[Foundation](file:///e:/codinnnn/Develeopment_Extensions/supabase_login/supabase/migrations/20260221181529_create_saas_foundation.sql)**: Creates core tables (`users`, `devices`, `usage_logs`) and auth triggers.
2.  **[Plan Levels](file:///e:/codinnnn/Develeopment_Extensions/supabase_login/supabase/migrations/20260221220000_add_admin_plans.sql)**: Adds `free`, `paid`, `pro`, and `exclusive` tiers.
3.  **[Payment Column](file:///e:/codinnnn/Develeopment_Extensions/supabase_login/supabase/migrations/20260221221000_add_is_paid_column.sql)**: Adds the explicit `is_paid` boolean for manual access control.

### 2. Backend Setup (Vercel/Next.js)
1.  Navigate to the backend directory:
    ```bash
    cd backend
    ```
2.  Create `.env.local` using the template below:
    ```env
    # Supabase Secrets
    SUPABASE_URL=https://your-project.supabase.co
    SUPABASE_SERVICE_ROLE_KEY=your-secret-service-role-key
    
    # Extension Config
    ALLOWED_ORIGIN=*
    
    # Public Dashboard Config
    NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
    NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
    ```
3.  Install and Run:
    ```bash
    npm install
    npm run dev
    ```
    The backend will be live at `http://localhost:3000`.

### 3. Extension Setup (Chrome)
1.  In the **root directory**, create a `.env` file:
    ```env
    VITE_SUPABASE_URL=https://your-project.supabase.co
    VITE_SUPABASE_ANON_KEY=your-public-anon-key
    VITE_BACKEND_URL=http://localhost:3000
    ```
2.  Install and Build:
    ```bash
    npm install
    npm run build
    ```

### 4. Load the Extension
1.  Open Chrome and go to `chrome://extensions/`.
2.  Enable **Developer mode**.
3.  Click **Load unpacked** and select the `dist` folder from the root of this project.

## 🌟 Key Features
- **Explicit Payment Control**: Manage access independently of the plan name via the `is_paid` column.
- **Auto-Onboarding**: New users are automatically given a `free` profile.
- **Device Enforcement**: Prevents account sharing (max 3 devices).
- **Premium UI**: Modern dark-themed dashboards built with Tailwind and Lucide.
