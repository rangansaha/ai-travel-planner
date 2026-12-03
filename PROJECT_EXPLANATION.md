# AI Travel Planner — Project Explanation

## 1. Short Overview

**AI Travel Planner** is a full-stack application where users enter travel preferences (destination, country, duration, travelers, budget, travel style, interests) and receive a personalized day-by-day itinerary with budget breakdown, weather forecast, and travel tips. Users can also save trips to a PostgreSQL database and revisit them later. The stack is **Next.js 16 (React 19) + FastAPI + PostgreSQL + Google Gemini AI**.

---

## 2. Example Walkthrough: 3-Day Trip to Darjeeling

Here's what happens from form submit to itinerary display, with actual files and functions:

### **Frontend (Next.js)**

| Step | File & Function | What Happens |
|------|-----------------|--------------|
| 1 | `frontend/app/components/TripForm.tsx:625-646` | User fills form: destination="Darjeeling", country="India", days=3, travelers=2, budget=20000, style="balanced", interests="nature, photography" → clicks **Generate Trip Plan** |
| 2 | `frontend/hooks/useTripPlanner.ts:298-429` (`generatePlan`) | `setLoading(true)`, `setIsStreaming(true)`, concurrently calls `fetchWeather("Darjeeling", "India")` → `frontend/lib/api.ts:11` builds URL `http://127.0.0.1:8000/weather/Darjeeling?country=India` |
| 3 | `frontend/hooks/useTripPlanner.ts:313-335` | POSTs to `/trip/plan/stream` with JSON payload (see `TripRequest` in `backend/app/trip.py:5-14`) |
| 4 | `frontend/hooks/useTripPlanner.ts:351-409` | Reads SSE stream via `ReadableStream` → parses `event: token` chunks → `tryParsePartialJson` incrementally builds `PartialTripPlan` → updates UI in real-time ("Drafting trip summary...", "Structuring budget breakdown...", "Crafting Day 1 itinerary...") |
| 5 | `frontend/hooks/useTripPlanner.ts:394-398` | On `event: done` → receives complete `plan` object → `setPlan(data.plan)` → `loadSavedTrips()` refreshes history |
| 6 | `frontend/app/page.tsx:133-199` | Renders results: `TripSummary` (summary + total), `BudgetBreakdown` (5 categories vs budget), `WeatherCard` (from parallel fetch), `Itinerary` (3 days × morning/afternoon/evening), `TravelTips` (≥3 tips) |

### **Backend (FastAPI)**

| Step | File & Function | What Happens |
|------|-----------------|--------------|
| 1 | `backend/app/main.py:290-386` (`stream_create_trip_plan`) | Validates `TripRequest` → calls `stream_trip_plan(trip)` |
| 2 | `backend/app/services/trip_service.py:245-282` (`stream_trip_plan`) | Builds schema with `minItems=maxItems=3` (`_build_schema`) → builds prompt (`_build_prompt`) → calls `stream_ollama_json` |
| 3 | `backend/app/services/ollama_service.py:217-270` (`stream_ollama_json`) | Sends prompt + JSON schema to **Google Gemini** (`gemini-3-flash-preview` with fallback chain) via `generate_content_stream` → yields raw text chunks |
| 4 | `backend/app/services/trip_service.py:265-282` | Collects tokens → `json.loads(full_text)` → `TripPlan.model_validate(data)` → `_fit_budget()` scales categories to fit budget → `_validate()` checks day count & non-zero budget → normalizes day numbers → yields `("done", plan.model_dump())` |
| 5 | `backend/app/main.py:305-360` | On `done` event: inserts trip into PostgreSQL (`trips` table) → returns full response with `trip_id` |

### **Weather (Parallel)**

| Step | File & Function | What Happens |
|------|-----------------|--------------|
| 1 | `backend/app/main.py:393-404` | `GET /weather/Darjeeling?country=India` → `get_weather()` |
| 2 | `backend/app/services/weather_service.py:130-435` | Normalizes "India" → geocodes via Open-Meteo → filters results to match country → fetches 7-day forecast (current + daily) → returns structured JSON |

---

## 3. Where AI Is Used

| Location | What's Sent to Model | How Response Is Used |
|----------|---------------------|----------------------|
| **Primary**: `ollama_service.py:181-210` (`ask_ollama_json`) | Full prompt (see `_build_prompt` in `trip_service.py:85-123`) + **JSON Schema** (`TripPlan` with `minItems/maxItems` pinned to `trip.days`) | Parsed into `TripPlan` Pydantic model → `_fit_budget()` scales to budget cap → `_validate()` ensures day count & non-zero budget → returned as dict for storage & frontend |
| **Streaming**: `ollama_service.py:217-270` (`stream_ollama_json`) | Same prompt + schema, but uses `generate_content_stream` | Tokens yielded to frontend for real-time UI; after stream ends, same validation pipeline runs |
| **Test endpoint**: `main.py:155-168` (`/ai/test`) | Raw prompt string (no schema) | Returns free-text answer for debugging |

**Prompt sent to Gemini** (from `_build_prompt`):
```
You are an AI travel planner.
Create a practical travel itinerary using these details:
Destination: Darjeeling
Country: India
Number of days: 3
Number of travelers: 2
Total budget: 20000 INR
Travel style: balanced
Interests: nature, photography
[Budget rules + Itinerary rules + "Provide at least 3 practical tips."]
```

**Schema sent** (from `_build_schema`): `TripPlan` JSON Schema with `days.minItems = days.maxItems = 3`.

**What I cannot verify from code**:
- The exact Gemini model version at runtime (controlled by `GEMINI_MODEL` env var, defaults to `gemini-3-flash-preview` with fallbacks)
- Whether the model actually "knows" Darjeeling locations or hallucinates (the prompt says "Use real places that actually exist" but there's no verification)
- Token counts / costs (no logging of input/output tokens)
- Latency distribution (only timeout handling visible)

---

## 4. 60-Second Interview Explanation

> "AI Travel Planner is a full-stack app where users fill in a form—destination, dates, budget, travel style, interests—and get a complete day-by-day itinerary with budget breakdown, weather, and tips.
>
> On the frontend, a React hook calls the FastAPI backend via Server-Sent Events for real-time streaming. The backend builds a detailed prompt and a strict JSON schema, sends both to Google Gemini, and validates the response against Pydantic models. If the AI's budget exceeds the user's limit, we proportionally scale it down in code rather than re-prompting. Validated plans are saved to PostgreSQL so users can revisit them.
>
> Key technical choices: SSE streaming for perceived speed, JSON Schema + Pydantic for guaranteed structure, budget post-processing because the model can't do arithmetic reliably, and graceful fallbacks across three Gemini models. The stack is Next.js 16, FastAPI, PostgreSQL, and Gemini—all deployed on Vercel and Render."