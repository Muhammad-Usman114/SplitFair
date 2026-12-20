# SplitFair

SplitFair is a group expense splitter. Make a group for a trip, a flat or office
lunch, add who paid for what, and SplitFair works out who owes whom so settling
up stays simple and fair.

Any currency can be used when adding an expense. Each group has a base currency
(PKR by default) and every expense also shows its converted amount in the group
currency, with the original currency noted.

## Features

- Groups with members, a base currency per group (PKR by default) and
  per-member balances.
- Add expenses in any supported currency (PKR, USD, EUR, GBP, AED, SAR)
  with a fixed demo exchange-rate table; the converted amount in the group
  base currency is stored and shown next to the original.
- Equal splits between all members or a chosen subset, with a live
  per-person share preview.
- Balances and settle up: who owes whom, a short who-pays-whom list, and
  recording settlements (also in any supported currency).
- Activity feed across all groups with group, type and category filters.
- Friends page: everyone across groups, their balance in each group and
  their overall net position per base currency.
- Register and login with JWT; the header shows the signed-in username
  with a Logout button.
- Clearly labelled demo fallback on read pages when the backend is not
  running; write forms (expense, group, settlement, auth) never pretend
  something saved when it did not.

## Stack

- Frontend: React (Vite) + TypeScript
- Backend: Django + Django REST Framework
- Database: PostgreSQL via `DATABASE_URL`, SQLite fallback for local dev
- Auth: JWT (djangorestframework-simplejwt)

## Project status

Built day by day as a portfolio project.

- Day 1: project setup, Django models (groups, members, expenses with currency
  conversion, splits, settlements), demo seed data, Home and Dashboard pages.
- Day 2: Groups page with a create-group form (name, description, base
  currency dropdown, member names) posting to the API, and a Group Detail page
  at `/groups/:id` showing members, per-member balances, expenses (original
  currency noted when it differs from the base currency) and settlements.
  Group cards link to their detail page.
- Day 3: Add Expense page at `/groups/:id/add-expense` (and `/add-expense`
  with a group selector from the Dashboard): title, amount, currency
  dropdown defaulting to the group base currency, paid-by member,
  category, date, optional note, and split checkboxes (all members by
  default, at least one required) with a live equal-share preview in the
  base currency, including the converted total when the expense currency
  differs. Saving posts to `/api/expenses/` with `split_member_ids` and
  returns to the group page; if the backend is down the form says the
  expense was not saved instead of pretending.
- Day 4: Balances & Settle Up page at `/balances`: per group, every
  member's net balance (amber for "you owe", green for "you are owed")
  and a short who-pays-whom list made by matching the biggest debtor
  with the biggest creditor, so few payments settle everyone. The
  record-a-settlement form (group, from member, to member, amount,
  currency dropdown defaulting to the group base currency with a
  converted note at the fixed demo rate, optional note) posts to
  `/api/settlements/`; the backend rejects same-member settlements and
  members from another group, and the page refreshes the balances
  after saving. If the backend is down the form says the settlement
  was not saved instead of pretending.
- Day 5: Activity page at `/activity`: one feed of expenses and
  settlements across all groups, newest first (expenses by expense date,
  settlements by when they were recorded), each item showing its type,
  group (linked to the group page), who paid or who paid whom, category
  for expenses, date, and the amount in the group base currency with the
  original currency noted when it differs. Filters for group, type
  (all / expenses / settlements) and expense category, with an empty
  state and a clear-filters button when nothing matches. It reads the
  existing `/api/expenses/` and `/api/settlements/` endpoints, with the
  usual clearly labelled demo fallback when the backend is down.
- Day 6: Friends page at `/friends`: everyone across all groups in one
  place (the same display name in several groups counts as the same
  friend), each card showing which groups they are in (linked), their
  balance in each group (amber for owes, green for is owed, settled
  otherwise) and an overall net position summed only within the same
  base currency, with a separate total per currency when a friend is in
  groups with different base currencies. Sorted with Usman first, then
  by biggest absolute net position. It derives everything from the
  existing `/api/groups/` response, which already carries per-member
  balances, with the usual clearly labelled demo fallback.
- Day 7: Login and Register pages at `/login` and `/register`, wired to
  the existing `POST /api/auth/register/` and `POST /api/auth/token/`
  (JWT) endpoints. Registering signs you in straight away; the access
  and refresh tokens plus the username are kept in `localStorage` for
  this demo (a production app should prefer httpOnly cookies), the
  header shows the signed-in username with a Logout button that clears
  the tokens, and errors are plain: wrong password, username already
  taken, or backend not running never pretend success. That completes
  the 7-day build: Home, Dashboard, Groups, Group Detail, Add Expense,
  Balances & Settle Up, Activity, Friends and Login/Register.

## Run it locally

Backend (terminal 1):

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

The API runs at http://127.0.0.1:8000/api/ and the health check at
http://127.0.0.1:8000/api/health/

Frontend (terminal 2):

```bash
cd frontend
npm install
npm run dev
```

The app runs at http://localhost:5173. If the backend is not running, the
frontend shows the same demo data locally so the pages still work.

Create an account from the Login / Register link in the header once both
servers are running; registering signs you in and the header shows your
username with a Logout button.

Demo groups after seeding: Murree Trip, Flat 5B and Office Lunch, with amounts
in Rs and one expense paid in USD to show the currency feature.

## Environment

Copy `backend/.env.example` values into your shell or a local `.env` loader of
your choice. Nothing secret is needed for local dev: without `DATABASE_URL`
the backend uses SQLite, and `DJANGO_SECRET_KEY` has a dev-only fallback.
Set a real secret key and `DJANGO_DEBUG=false` before deploying anywhere.
