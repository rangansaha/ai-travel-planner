<div align="center">

<img src="frontend/app/icon.svg" alt="AI Travel Planner Logo" width="80" height="80" />

# AI Travel Planner

### Plan smarter. Travel better. ✨

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Visit%20App-f59e0b?style=for-the-badge&logo=vercel)](https://ai-travel-planner-eight-murex.vercel.app/)

An AI-powered travel planning application that creates personalized trip itineraries based on your destination, budget, travel style, interests, duration, and number of travelers.

<br>

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react)
![FastAPI](https://img.shields.io/badge/FastAPI-0.141-009688?style=for-the-badge&logo=fastapi)
![Python](https://img.shields.io/badge/Python-3.13-3776AB?style=for-the-badge&logo=python)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=for-the-badge&logo=postgresql)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-AI-4285F4?style=for-the-badge&logo=googlegemini)

<br>

**🌍 Discover destinations · 🤖 Generate itineraries · 💰 Manage budgets · 🌦️ Check weather · 💾 Save trips**

</div>

---

## 🌟 About The Project

**AI Travel Planner** is a full-stack travel planning application designed to make trip planning faster and more personalized.

Instead of manually searching through dozens of websites, users can provide their travel preferences and let the application generate a complete travel plan.

The application combines an interactive frontend, a FastAPI backend, PostgreSQL persistence, AI-powered itinerary generation, and weather information into one platform.

---

## ✨ Features

### 🤖 AI-Powered Trip Planning

Generate personalized travel plans based on:

- 📍 Destination
- 🌎 Country
- 📅 Trip duration
- 👥 Number of travelers
- 💰 Budget
- 🎒 Travel style
- ❤️ Personal interests

---

### 🗺️ Personalized Itineraries

Get a structured day-by-day travel plan with:

- 📅 Daily activities
- 📍 Places to visit
- 🍜 Food recommendations
- 🎯 Activities
- 📝 Travel tips
- ⏱️ Suggested schedules

---

### 💰 Budget Breakdown

The generated trip includes an estimated budget breakdown for:

| Category | Included |
|---|---|
| 🍜 Food | ✅ |
| 🚗 Transport | ✅ |
| 🎯 Activities | ✅ |
| 🏨 Accommodation | ✅ |
| 📦 Miscellaneous | ✅ |

The application also compares estimated spending against the user's budget.

---

### 🌦️ Weather Information

The application integrates weather information to help travelers understand the conditions at their destination.

---

### 💾 Saved Trips

Users can save generated travel plans and access them later.

Saved trips include:

- Destination
- Country
- Duration
- Travelers
- Budget
- Travel style
- Generated itinerary
- Creation date

Trips can also be viewed and deleted directly from the application.

---

### 🎨 Modern UI

The frontend features a dark, modern interface with:

- Responsive layouts
- Interactive cards
- Smooth UI elements
- Travel-focused visual design
- Expandable saved-trip section
- Clean dashboard experience

---

## 🧠 How It Works

```text
                 ┌──────────────────┐
                 │      User        │
                 │ Travel Preferences│
                 └────────┬─────────┘
                          │
                          ▼
                 ┌──────────────────┐
                 │   Next.js UI     │
                 │   React Frontend │
                 └────────┬─────────┘
                          │
                          ▼
                 ┌──────────────────┐
                 │     FastAPI      │
                 │     Backend      │
                 └───────┬───┬──────┘
                         │   │
             ┌───────────┘   └────────────┐
             ▼                            ▼
      ┌──────────────┐             ┌──────────────┐
      │ AI / Gemini  │             │   Weather    │
      │   Service    │             │   Service    │
      └──────┬───────┘             └──────────────┘
             │
             ▼
      ┌──────────────┐
      │  PostgreSQL  │
      │   Database   │
      └──────────────┘
```

---

## 🚀 Running Locally

### Prerequisites

| Requirement | Notes |
|---|---|
| **Python 3.13** | A virtual environment already exists at `backend/venv` |
| **Node.js 20+** | Required by Next.js 16 |
| **PostgreSQL** | Local PostgreSQL or a cloud Postgres (e.g. Supabase / Neon) |
| **[Google Gemini API Key](https://aistudio.google.com/app/apikey)** | Free tier available |

---

### 1. Configure the backend

`backend/.env` holds your API key and database connection (it is gitignored — create it from `backend/.env.example` if missing):

```env
GEMINI_API_KEY=your_gemini_api_key_here

# Option A: single connection string (recommended for Supabase / Neon)
DATABASE_URL=postgresql://user:password@host:5432/dbname?sslmode=require

# Option B: individual fields (local Postgres)
# DB_HOST=localhost
# DB_PORT=5432
# DB_NAME=ai_travel_planner
# DB_USER=postgres
# DB_PASSWORD=your_password
```

Everything else has a working default and only needs setting to override it:

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_MODEL` | `gemini-3-flash-preview` | Primary Gemini model (with automatic fallback on `503`/`429`) |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated allowed frontend origins |
| `DB_SSLMODE` | *(unset)* | Set to `require` when using individual `DB_*` fields with cloud Postgres |
| `DB_POOL_MIN` | `2` | Connections kept warm |
| `DB_POOL_MAX` | `40` | Matches the anyio worker-thread limit for sync endpoints |

Tables are created automatically on startup. If PostgreSQL is unreachable the app still boots — `/health` and the AI routes do not need it.

---

### 2. Start the backend

From the `backend/` directory:

```bash
./venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

Serves on **http://127.0.0.1:8000**, with interactive docs at **/docs**.

> On macOS or Linux the interpreter is `venv/bin/python` instead.

---

### 3. Start the frontend

From the `frontend/` directory, in a second terminal:

```bash
npm install
```

```bash
npm run dev
```

Opens on **http://localhost:3000**.

---

### 🔧 Frontend & Deployment Configuration

The frontend reads the backend URL from `NEXT_PUBLIC_API_URL` (defaulting to `http://127.0.0.1:8000` locally in `frontend/lib/api.ts`). For production:

| Service | Platform | Key Environment Variables |
|---|---|---|
| **Frontend** | Vercel (`frontend/`) | `NEXT_PUBLIC_API_URL=https://your-backend.onrender.com` |
| **Backend** | Render (`backend/`) | `GEMINI_API_KEY`, `DATABASE_URL`, `CORS_ORIGINS=https://your-app.vercel.app` |
| **Database** | Supabase | PostgreSQL (Session pooler URI with `?sslmode=require`) |

---

### 4. Run the tests

The suite passes with nothing else running: model calls are stubbed, and database tests are skipped when PostgreSQL is unavailable. From `backend/`:

```bash
./venv/Scripts/python.exe -m pip install -r requirements-dev.txt
```

```bash
./venv/Scripts/python.exe -m pytest
```

Two groups of tests need real services and are handled automatically:

| Marker | Behaviour |
|---|---|
| `db` | Runs when PostgreSQL is reachable, skipped when it is not |
| `live` | Calls the real model. Skipped unless you pass `--live`, and takes minutes |

```bash
./venv/Scripts/python.exe -m pytest --live
```
