# SplitFair

SplitFair is a group expense splitter. Make a group for a trip, a flat or office
lunch, add who paid for what, and SplitFair works out who owes whom so settling
up stays simple and fair.

Any currency can be used when adding an expense. Each group has a base currency
(PKR by default) and every expense also shows its converted amount in the group
currency, with the original currency noted.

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
- Coming next: add expense with currency dropdown and split selection,
  balances and settle up, activity, friends, login and register.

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

Demo groups after seeding: Murree Trip, Flat 5B and Office Lunch, with amounts
in Rs and one expense paid in USD to show the currency feature.

## Environment

Copy `backend/.env.example` values into your shell or a local `.env` loader of
your choice. Nothing secret is needed for local dev: without `DATABASE_URL`
the backend uses SQLite, and `DJANGO_SECRET_KEY` has a dev-only fallback.
Set a real secret key and `DJANGO_DEBUG=false` before deploying anywhere.
