# Deploy (all free tiers, no card)

About 10 minutes, once. After that every push to `main` deploys itself.

## 1. Supabase (database + sign-in)
1. Create a free project at supabase.com. Save the database password.
2. **Project Settings → API Keys**: copy the Project URL, the `anon` key and the `service_role` key.
3. **Authentication → Sign In / Providers**: turn on **Allow anonymous sign-ins** (the demo uses them).
   Turn off **Confirm email**: staff accounts are created by the admin, so no email is sent.
4. **Account → Access Tokens**: create a token.

## 2. GitHub (this repo → Settings → Secrets and variables → Actions)
| Kind | Name | Value |
|---|---|---|
| Secret | `SUPABASE_ACCESS_TOKEN` | from 1.4 |
| Secret | `SUPABASE_DB_PASSWORD` | from 1.1 |
| Variable | `SUPABASE_PROJECT_REF` | the id in your Project URL (`https://<ref>.supabase.co`) |

Then **Actions → Deploy database → Run workflow**.

## 3. Vercel (website)
1. Point a project at this repo and set **Root Directory** to `web`.
2. Environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY` (step 1.2), `QR_SECRET` and `CRON_SECRET` (two long random strings,
   e.g. from `openssl rand -hex 32`).
3. Deploy, then open the site and press **Start the demo**.

## Free-tier notes
- A daily Vercel Cron job (`/api/cron`) deletes expired demo colleges. It also keeps the
  Supabase project awake, since free projects pause after 7 days without traffic.
- Supabase limits anonymous sign-ins to 30 an hour per IP address, and the app caps live demo
  colleges at 500, so the 500 MB free database stays small.
