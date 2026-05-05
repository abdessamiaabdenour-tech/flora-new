# App Duplication Guide & Configuration Checklist

To successfully duplicate this web application to a new GitHub repository and a fresh Supabase project, you need to update specific environment variables, replace hardcoded configurations, and configure Edge Functions. 

## 1. Environment Variables (`.env.local` or hosting provider)
You will need to recreate your `.env` file with the keys for your new services.

```env
# New Supabase Project
VITE_SUPABASE_URL="https://[YOUR_NEW_PROJECT_ID].supabase.co"
VITE_SUPABASE_ANON_KEY="[YOUR_NEW_ANON_KEY]"

# ZR Express API (If using a different account for the new store)
VITE_ZR_EXPRESS_API_KEY="[YOUR_ZR_KEY]"
VITE_ZR_EXPRESS_TENANT_ID="[YOUR_ZR_TENANT]"

# Telegram Notifications
VITE_TELEGRAM_BOT_TOKEN="[YOUR_NEW_BOT_TOKEN]"
VITE_TELEGRAM_CHAT_ID="[YOUR_NEW_CHAT_ID]"

# Master Stock Shared DB (Optional: only if syncing stock from a "Master" store)
VITE_MASTER_SUPABASE_URL="https://[MASTER_PROJECT_ID].supabase.co"
VITE_MASTER_SUPABASE_ANON_KEY="[MASTER_ANON_KEY]"
```

## 2. Hardcoded Data to Change
These files contain branding and IDs that should be updated for the new store:

*   **`constants.ts`**:
    *   `export const APP_NAME = "Flora Perfum";`
    *   `export const GOOGLE_SHEETS_WEBAPP_URL = "...";` (Update if migrating Sheets tracking)
    *   Update dummy data inside `SEED_PRODUCTS`, `SEED_CATEGORIES`, and `SEED_DISCOUNT_RULES` if necessary.
*   **`index.html`**:
    *   Replace the Google Analytics tag: `gtag('config', 'G-3PC4FR59P5');` with your new tag ID.
    *   `<title>Flora Perfum</title>`
    *   `<meta name="apple-mobile-web-app-title" content="Flora Perfum" />`
*   **`public/` Folder**:
    *   Replace `logo.jpg` and `favicon.png`.
    *   Update `manifest.json` with the new store's names and colors.
*   **`lib/supabaseClient.ts`**:
    *   The fallback credentials at lines 4-5 should be updated just in case the app drops env variables in preview. 

## 3. Supabase Edge Functions Secrets
You must configure the secrets for the Edge Functions in the new Supabase project using the Supabase CLI (`npx supabase secrets set KEY=value`):

*   **`zr-webhook`**:
    *   `TELEGRAM_BOT_TOKEN`
    *   `TELEGRAM_CHAT_ID`
    *   `SUPABASE_URL` (The new Supabase URL)
    *   `SUPABASE_SERVICE_ROLE_KEY` (The new service key to bypass Row Level Security)
*   **`facebook-capi`**:
    *   `FACEBOOK_ACCESS_TOKEN` (From Facebook Business Manager)
    *   `FACEBOOK_PIXEL_ID` (Your specific Facebook Pixel ID)

## 4. Supabase Database Initialization
To duplicate the Supabase architecture to the new project:
1. Run `npx supabase db dump -f schema.sql` in the old project (or check your `supabase/migrations` folder).
2. Run `npx supabase db push` or copy the SQL schema into the new Supabase project's SQL editor to recreate tables like `orders`, `products`, `settings`, `shipping_rates`, `store_settings`, and `stock_movements`.

---

# Prompt for the New AI Agent
Copy and paste this prompt to your new AI agent to quickly bring them up to speed on the duplicated repository. 

> **Prompt Context for Agent:**
> "I have just orchestrated a big duplicate and reskin of an existing React/Vite/TypeScript application to this new project, and linked it to a new Supabase database. 
> 
> **CRITICAL ARCHITECTURE REQUIREMENT:**
> This repository relies heavily on Supabase Edge Functions. You *must* ensure that all Edge Functions (specifically `zr-webhook` and `facebook-capi`) are fully copied over from the original `supabase/functions` directory and successfully deployed to the *new* Supabase project with their corresponding environment secrets.
> 
> **Architecture Summary:** 
> - The app is an e-commerce fast-checkout storefront with a custom built Admin Panel securely hidden at `/loginflora`.
> - It uses **Supabase** for Backend-as-a-Service (PostgreSQL, Auth, Edge Functions). 
> - **ZR Express** is integrated for shipping automation via `services/zrExpressService.ts` and automated through a Supabase Edge Function webhook (`zr-webhook`).
> - Facebook Conversions API is active via an edge function (`facebook-capi`). 
> - A dynamic, multi-file `.html` and `vite.config.ts` setup handles MPA (Multi-Page App) routing.
> - A **Shared Master Stock System** is located in `lib/supabaseClient.ts` & `services/stockService.ts` where the app references a central master database for stock counting via `VITE_MASTER_SUPABASE_URL`, whilst using the local database for order histories. 
> 
> **Current Goal:**
> Our immediate objective is to configure this new repository and perform a complete reskin. Verify that all integrations (including Edge Functions) are deploying correctly to the *new* infrastructure. Please run a sweep over `vite.config.ts`, `constants.ts`, `index.html` and the `.env` configuration to ensure we scrub out the old `Flora Perfum` assets, branding, and Google Analytics tags, and replace them entirely with the current project's context.
> 
> **Here are the new API Keys & Environment Variables:**
> ```env
> VITE_SUPABASE_URL="[PASTE_NEW_SUPABASE_URL_HERE]"
> VITE_SUPABASE_ANON_KEY="[PASTE_NEW_SUPABASE_ANON_KEY_HERE]"
> 
> VITE_ZR_EXPRESS_API_KEY="[PASTE_NEW_ZR_API_KEY_HERE]"
> VITE_ZR_EXPRESS_TENANT_ID="[PASTE_NEW_ZR_TENANT_ID_HERE]"
> 
> VITE_TELEGRAM_BOT_TOKEN="[PASTE_NEW_TELEGRAM_BOT_TOKEN_HERE]"
> VITE_TELEGRAM_CHAT_ID="[PASTE_NEW_TELEGRAM_CHAT_ID_HERE]"
> 
> VITE_MASTER_SUPABASE_URL="https://efabfejpontdsyoatuam.supabase.co"
> VITE_MASTER_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVmYWJmZWpwb250ZHN5b2F0dWFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkwMjk1NDYsImV4cCI6MjA4NDYwNTU0Nn0.RXr9u88E_YiM7BPrueZgHrhqOjCcZPYtCFV4RH5zBOc"
> 
> # Edge Function Only Secrets (Use Supabase CLI to deploy these securely, don't put in .env)
> SUPABASE_SERVICE_ROLE_KEY="[PASTE_NEW_SUPABASE_SERVICE_ROLE_KEY_HERE]"
> FACEBOOK_ACCESS_TOKEN="[PASTE_NEW_FACEBOOK_CAPI_TOKEN_HERE]"
> FACEBOOK_PIXEL_ID="[PASTE_NEW_FACEBOOK_PIXEL_ID_HERE]"
> ```"
