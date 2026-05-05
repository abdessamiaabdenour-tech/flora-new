# ZR Express Real-Time Notifications Setup

This guide explains how to enable "Always On" notifications for ZR Express deliveries using Supabase Edge Functions.

## 1. Prerequisites

You need the **Supabase CLI** installed on your computer.
- **Mac (via Brew):** `brew install supabase/tap/supabase`
- **Windows (via Scoop):** `scoop bucket add supabase https://github.com/supabase/scoop-bucket.git && scoop install supabase`

## 2. Login to Supabase

Open your terminal and run:
```bash
npx supabase login
```
Follow the browser instructions to log in.

## 3. Link Your Project

Link your local project to your remote Supabase project. You need your **Project Reference ID** (found in your Supabase Dashboard URL: `https://app.supabase.com/project/<PROJECT_ID>`).

```bash
npx supabase link --project-ref <YOUR_PROJECT_ID>
```
Enter your database password when prompted.

## 4. Deploy the Edge Function

We have created the function code in `supabase/functions/zr-webhook`. Now simply deploy it:

```bash
npx supabase functions deploy zr-webhook --no-verify-jwt
```
*Note: `--no-verify-jwt` is important because ZR Express calls this webhook without a Supabase user token.*

## 5. Set Secrets

The function needs to know your Telegram credentials. Run this command in your terminal (replace values with your real tokens):

```bash
npx supabase secrets set --env-file .env.local TELEGRAM_BOT_TOKEN=your_bot_token TELEGRAM_CHAT_ID=your_chat_id
```

Or ensure these variables are set in your **Supabase Dashboard** > **Edge Functions** > **Secrets**.

## 6. Register the Webhook

1.  Copy the **Function URL** from the output of step 4 (it looks like `https://<ref>.supabase.co/functions/v1/zr-webhook`).
2.  Open your **Flora Perfum Admin Panel**.
3.  Go to **Configuration** (Settings tab).
4.  Scroll down to **ZR Express Webhook**.
5.  Paste the URL and click **Register**.

## 7. Done!

ZR Express will now send updates directly to your Supabase backend, which will forward them to Telegram immediately, even if your computer is off or the admin panel is closed.
