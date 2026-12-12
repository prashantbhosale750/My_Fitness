# LetMeFit — Personal Gym & Fitness Tracker

A lightweight, responsive Personal Gym Record Keeper for tracking daily steps, 15-day body measurements, daily diet & nutrition, gym workouts (with multi-set tracking and exercise library), and interactive progress analytics.

## Tech Stack

- **Frontend:** React (Vite) + Tailwind CSS + Recharts + Lucide Icons
- **Backend:** Python + FastAPI + SQLAlchemy + Alembic + PyJWT + bcrypt
- **Database:** Neon Free PostgreSQL (with SQLite supported for local unit tests)

## Project Structure

```
d:\My_Fitness\
├── backend/
│   ├── alembic/                  # Alembic migrations
│   ├── app/
│   │   ├── routers/              # auth, steps, measurements, diet, workouts, analytics
│   │   ├── auth.py               # bcrypt hashing & JWT Bearer auth
│   │   ├── config.py             # Pydantic environment settings
│   │   ├── database.py           # SQLAlchemy engine & session dependency
│   │   ├── main.py               # FastAPI app, CORS, lifespan seeding
│   │   ├── models.py             # 9 relational tables
│   │   ├── schemas.py            # Pydantic request/response schemas
│   │   └── seed.py               # Pre-populated exercises & starter food items
│   ├── tests/                    # Pytest API integration tests
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/           # Layout (sidebar + mobile bottom nav), UIStates
    │   ├── context/              # AuthContext & theme management
    │   ├── lib/api.js            # Fetch client & date helpers
    │   └── pages/                # Auth, Dashboard, Steps, Measurements, Diet, Workouts, Analytics, Settings
    ├── .env.example
    └── package.json
```

## Database Setup (Neon Free PostgreSQL)

1. Create a free project at [Neon](https://neon.tech) and copy your connection string:
   ```
   postgresql://neondb_owner:<password>@<host>/<db>?sslmode=require
   ```
2. Create `backend/.env` from `backend/.env.example`:
   ```env
   DATABASE_URL=postgresql://neondb_owner:<password>@<host>/<db>?sslmode=require
   SECRET_KEY=<generate-a-long-random-hex-string>
   CORS_ORIGINS=http://localhost:5173
   ENVIRONMENT=development
   ```
3. Run Alembic migrations:
   ```bash
   cd backend
   alembic upgrade head
   ```

## Local Development

### Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
The Vite dev server runs at `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:8000`.

### Running Backend Tests
```bash
cd backend
pytest -v
```

## Low-Cost Deployment

- **Backend (Render / Railway / Koyeb free/starter tier):**
  - Root directory: `backend`
  - Build command: `pip install -r requirements.txt && alembic upgrade head`
  - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  - Environment variables: `DATABASE_URL` (Neon URL), `SECRET_KEY`, `CORS_ORIGINS` (your deployed frontend URL), `ENVIRONMENT=production`.
- **Frontend (Vercel / Netlify / Cloudflare Pages free tier):**
  - Root directory: `frontend`
  - Build command: `npm run build`
  - Output directory: `dist`
  - Environment variable: `VITE_API_URL=https://your-backend-url.onrender.com`
