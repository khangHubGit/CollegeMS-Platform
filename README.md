# CollegeMS Platform

A multi-tenant college management system: course enrollment, grading, tuition, lecturer reviews
and incident reports for three roles (student, lecturer, admin). It is a web remake of my
database-programming course project (C# WinForms + SQL Server, team of 3, graded 8.5/10).

Try it without an account: **Start the demo** creates a private demo college with sample
people, courses, marks and payments. You can switch between the admin, lecturers and students
from the bar at the top. A demo college deletes itself after 48 hours.

A real college can sign up, add its people and give each of them a sign-in (college code,
member code and a temporary password that must be changed on first sign-in).

| Part | Where | Stack |
|---|---|---|
| `web/` | Vercel (Hobby) | Next.js 16, React 19, Tailwind v4, Supabase SSR |
| `supabase/` | Supabase (Free) | Postgres, Auth, row-level security, SQL functions |

Nothing here needs a paid tier.

## What changed from the original

| | Original (2025) | This version |
|---|---|---|
| Users | One app on one PC | Many colleges, each sees only its own data (row-level security) |
| Business rules | In C# forms | In SQL functions, so no client can skip them |
| Grades | Saved straight away | Draft, submitted, then published by an admin; a change after submission needs an approved request |
| Tuition | Not tracked | Fee per credit, payments, refunds, overdue balances |
| ID | Member code only | ID card with a signed QR code that the admin can scan |
| Tests | Manual | 47 database tests (pgTAP) and an end-to-end browser test |

The 24 business rules (enrollment window, capacity, credit cap, timetable clashes, grade
lifecycle, one review per enrollment, and so on) are listed with their codes in
[docs/business-rules.md](docs/business-rules.md). Each rule raises its code, and the web app
shows the matching message in Vietnamese or English.

## Run locally

```bash
# database (needs Docker)
npx supabase start
npx supabase test db          # 47 business-rule tests

# web
cd web && cp .env.example .env.local   # fill in the keys printed by `supabase start`
npm install && npm run dev

# end-to-end check of the three roles, with the dev server running
node e2e/flows.mjs
```

To put it online, follow [DEPLOY.md](DEPLOY.md).
