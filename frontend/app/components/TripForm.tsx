"use client";

import { useEffect, useRef, useState } from "react";

import { COUNTRIES, getRegionsForCountry } from "@/lib/destinations";

// The budget range lives here and nowhere else. It is read by the number
// input, the slider, the two end labels and the fill indicator -- when those
// were five copies of the same literal, raising the cap meant the "₹2,00,000"
// label kept claiming a limit that no longer existed.
const BUDGET_MIN = 1_000;
const BUDGET_MAX = 1_000_000;
const BUDGET_STEP = 500;

type TripFormProps = {
    destination: string;
    country: string;
    days: number;
    travelers: number;
    budget: number;
    travelStyle: string;
    interests: string;

    setDestination: (value: string) => void;
    setCountry: (value: string) => void;
    setDays: (value: number) => void;
    setTravelers: (value: number) => void;
    setBudget: (value: number) => void;
    setTravelStyle: (value: string) => void;
    setInterests: (value: string) => void;

    loading: boolean;
    onGenerate: () => void;
};

export default function TripForm({
    destination,
    country,
    days,
    travelers,
    budget,
    travelStyle,
    interests,

    setDestination,
    setCountry,
    setDays,
    setTravelers,
    setBudget,
    setTravelStyle,
    setInterests,

    loading,
    onGenerate,
}: TripFormProps) {
    const budgetPercentage = Math.min(
        100,
        Math.max(0, ((budget - BUDGET_MIN) / (BUDGET_MAX - BUDGET_MIN)) * 100)
    );

    const [countryOpen, setCountryOpen] = useState(false);
    const [placesOpen, setPlacesOpen] = useState(false);
    const [placeQuery, setPlaceQuery] = useState("");

    const countryRef = useRef<HTMLDivElement>(null);
    const placesRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                countryRef.current &&
                !countryRef.current.contains(event.target as Node)
            ) {
                setCountryOpen(false);
            }
            if (
                placesRef.current &&
                !placesRef.current.contains(event.target as Node)
            ) {
                setPlacesOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const selectedPlaces = destination
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    function updatePlaces(next: string[]) {
        setDestination(next.join(", "));
    }

    function togglePlace(place: string) {
        const exists = selectedPlaces.some(
            (p) => p.toLowerCase() === place.toLowerCase()
        );
        if (exists) {
            updatePlaces(
                selectedPlaces.filter(
                    (p) => p.toLowerCase() !== place.toLowerCase()
                )
            );
        } else {
            updatePlaces([...selectedPlaces, place]);
        }
    }

    function addCustomPlace(raw: string) {
        const trimmed = raw.trim();
        if (!trimmed) return;
        const exists = selectedPlaces.some(
            (p) => p.toLowerCase() === trimmed.toLowerCase()
        );
        if (!exists) {
            updatePlaces([...selectedPlaces, trimmed]);
        }
        setPlaceQuery("");
    }

    const filteredCountries = COUNTRIES.filter((c) =>
        c.toLowerCase().includes(country.trim().toLowerCase())
    );

    const countryRegions = getRegionsForCountry(country);
    const filteredRegions = countryRegions.filter((r) =>
        r.toLowerCase().includes(placeQuery.trim().toLowerCase())
    );

    return (
        <section className="mx-auto max-w-5xl rounded-2xl border border-amber-900/40 bg-stone-900/80 shadow-2xl shadow-black/20">

            {/* =========================
          HEADER
      ========================== */}
            <div className="border-b border-amber-900/40 px-8 py-7">
                <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-2xl">
                        ✈️
                    </div>

                    <div>
                        <h2 className="text-2xl font-bold text-white">
                            Create your trip
                        </h2>

                        <p className="mt-1 text-sm text-amber-200/50">
                            Tell us a few details and let AI build your itinerary.
                        </p>
                    </div>
                </div>
            </div>

            {/* =========================
          FORM
      ========================== */}
            <div className="space-y-7 px-8 py-8">

                {/* COUNTRY (FIRST) */}
                <div ref={countryRef} className="relative">
                    <label className="mb-2 block text-sm font-semibold text-amber-100">
                        🌍 Select Country
                    </label>

                    <input
                        type="text"
                        value={country}
                        onFocus={() => setCountryOpen(true)}
                        onChange={(e) => {
                            const nextCountry = e.target.value;
                            if (
                                nextCountry.trim().toLowerCase() !==
                                country.trim().toLowerCase()
                            ) {
                                setDestination("");
                                setPlaceQuery("");
                            }
                            setCountry(nextCountry);
                            setCountryOpen(true);
                        }}
                        placeholder="e.g. India, Japan, France, Italy"
                        className="w-full rounded-xl border border-amber-900/40 bg-stone-950 px-4 py-4 text-white placeholder:text-amber-200/20 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />

                    {countryOpen && filteredCountries.length > 0 && (
                        <ul className="absolute z-20 mt-2 max-h-60 w-full overflow-y-auto rounded-xl border border-amber-900/50 bg-stone-950 p-1.5 shadow-2xl">
                            {filteredCountries.map((c) => {
                                const isSelected =
                                    c.toLowerCase() === country.trim().toLowerCase();
                                return (
                                    <li key={c}>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (!isSelected) {
                                                    setDestination("");
                                                    setPlaceQuery("");
                                                }
                                                setCountry(c);
                                                setCountryOpen(false);
                                                setPlacesOpen(true);
                                            }}
                                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                                                isSelected
                                                    ? "bg-amber-500/20 font-semibold text-amber-300"
                                                    : "text-amber-100 hover:bg-stone-900"
                                            }`}
                                        >
                                            <span>{c}</span>
                                            {isSelected && <span>✓</span>}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    <p className="mt-2 text-xs text-amber-200/40">
                        Choose a country from the list or type any country name.
                    </p>
                </div>

                {/* PLACES / REGIONS (MULTI-SELECT ACCORDING TO COUNTRY) */}
                <div ref={placesRef} className="relative">
                    <label className="mb-2 block text-sm font-semibold text-amber-100">
                        📍 Select Places / Regions
                        {country.trim() ? ` in ${country.trim()}` : ""}
                    </label>

                    {selectedPlaces.length > 0 && (
                        <div className="mb-3 flex flex-wrap gap-2">
                            {selectedPlaces.map((place) => (
                                <span
                                    key={place}
                                    className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-sm font-medium text-amber-200"
                                >
                                    {place}
                                    <button
                                        type="button"
                                        onClick={() => togglePlace(place)}
                                        aria-label={`Remove ${place}`}
                                        className="text-amber-300/80 transition hover:text-white"
                                    >
                                        ×
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={placeQuery}
                            onFocus={() => setPlacesOpen(true)}
                            onChange={(e) => {
                                setPlaceQuery(e.target.value);
                                setPlacesOpen(true);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    addCustomPlace(placeQuery);
                                }
                            }}
                            placeholder={
                                country.trim()
                                    ? `Click to pick regions in ${country.trim()} or type a place...`
                                    : "Select a country first, or type a place..."
                            }
                            className="w-full rounded-xl border border-amber-900/40 bg-stone-950 px-4 py-4 text-white placeholder:text-amber-200/20 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                        />

                        {placeQuery.trim() && (
                            <button
                                type="button"
                                onClick={() => addCustomPlace(placeQuery)}
                                className="shrink-0 rounded-xl border border-amber-500/50 bg-amber-500/15 px-4 font-semibold text-amber-300 transition hover:bg-amber-500/25"
                            >
                                + Add
                            </button>
                        )}
                    </div>

                    {placesOpen &&
                        (filteredRegions.length > 0 || placeQuery.trim()) && (
                            <ul className="absolute z-20 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-amber-900/50 bg-stone-950 p-1.5 shadow-2xl">
                                {filteredRegions.map((region) => {
                                    const isSelected = selectedPlaces.some(
                                        (p) =>
                                            p.toLowerCase() ===
                                            region.toLowerCase()
                                    );
                                    return (
                                        <li key={region}>
                                            <button
                                                type="button"
                                                onClick={() => togglePlace(region)}
                                                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                                                    isSelected
                                                        ? "bg-amber-500/20 font-semibold text-amber-300"
                                                        : "text-amber-100 hover:bg-stone-900"
                                                }`}
                                            >
                                                <span>{region}</span>
                                                <span
                                                    className={`flex h-5 w-5 items-center justify-center rounded border text-xs ${
                                                        isSelected
                                                            ? "border-amber-500 bg-amber-500 text-stone-950"
                                                            : "border-amber-900/60"
                                                    }`}
                                                >
                                                    {isSelected ? "✓" : ""}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}

                                {placeQuery.trim() &&
                                    !filteredRegions.some(
                                        (r) =>
                                            r.toLowerCase() ===
                                            placeQuery.trim().toLowerCase()
                                    ) && (
                                        <li>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    addCustomPlace(placeQuery)
                                                }
                                                className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm text-amber-300 transition hover:bg-stone-900"
                                            >
                                                <span>
                                                    + Add &ldquo;{placeQuery.trim()}&rdquo;
                                                </span>
                                            </button>
                                        </li>
                                    )}
                            </ul>
                        )}

                    <p className="mt-2 text-xs text-amber-200/40">
                        🌎 Select one or multiple regions from the dropdown, or type your own and press Enter.
                    </p>
                </div>

                {/* DAYS + TRAVELERS */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

                    {/* DAYS */}
                    <div>
                        <label className="mb-2 block text-sm font-semibold text-amber-100">
                            📅 Number of days
                        </label>

                        <div className="relative">
                            <input
                                type="number"
                                min={1}
                                max={30}
                                value={days === 0 ? "" : days}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === "") {
                                        setDays(0);
                                        return;
                                    }
                                    setDays(Math.min(30, Math.max(0, Number(raw) || 0)));
                                }}
                                onBlur={(e) =>
                                    setDays(
                                        Math.min(30, Math.max(1, Number(e.target.value) || 1))
                                    )
                                }
                                className="w-full rounded-xl border border-amber-900/40 bg-stone-950 px-4 py-4 pr-20 text-white outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                            />

                            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-amber-200/40">
                                days
                            </span>
                        </div>

                        <div className="mt-4">
                            <input
                                type="range"
                                min={1}
                                max={30}
                                step={1}
                                value={Math.max(1, days)}
                                onChange={(e) => setDays(Number(e.target.value))}
                                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-stone-700 accent-amber-500"
                            />

                            <div className="mt-2 flex justify-between text-xs text-amber-200/40">
                                <span>1 day</span>
                                <span>30 days</span>
                            </div>
                        </div>
                    </div>

                    {/* TRAVELERS */}
                    <div>
                        <label className="mb-2 block text-sm font-semibold text-amber-100">
                            👥 Number of travelers
                        </label>

                        <div className="relative">
                            <input
                                type="number"
                                min={1}
                                max={50}
                                value={travelers === 0 ? "" : travelers}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === "") {
                                        setTravelers(0);
                                        return;
                                    }
                                    setTravelers(Math.min(50, Math.max(0, Number(raw) || 0)));
                                }}
                                onBlur={(e) =>
                                    setTravelers(
                                        Math.min(50, Math.max(1, Number(e.target.value) || 1))
                                    )
                                }
                                className="w-full rounded-xl border border-amber-900/40 bg-stone-950 px-4 py-4 pr-24 text-white outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                            />

                            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-amber-200/40">
                                people
                            </span>
                        </div>

                        <div className="mt-4">
                            <input
                                type="range"
                                min={1}
                                max={50}
                                step={1}
                                value={Math.max(1, travelers)}
                                onChange={(e) => setTravelers(Number(e.target.value))}
                                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-stone-700 accent-amber-500"
                            />

                            <div className="mt-2 flex justify-between text-xs text-amber-200/40">
                                <span>1 person</span>
                                <span>50 people</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* =========================
            BUDGET
        ========================== */}
                <div>
                    <div className="mb-3 flex items-center justify-between">
                        <label className="text-sm font-semibold text-amber-100">
                            💰 Total budget
                        </label>

                        <span className="text-lg font-bold text-amber-400">
                            ₹{budget.toLocaleString("en-IN")}
                        </span>
                    </div>

                    <input
                        type="number"
                        min={BUDGET_MIN}
                        max={BUDGET_MAX}
                        step={BUDGET_STEP}
                        value={budget}
                        onChange={(e) =>
                            // Only the ceiling is enforced per keystroke. Clamping
                            // up to BUDGET_MIN here too would rewrite the first
                            // digit of every number you type -- typing "250000"
                            // became 1000 the moment you pressed "2".
                            setBudget(
                                Math.min(BUDGET_MAX, Number(e.target.value) || 0)
                            )
                        }
                        onBlur={(e) =>
                            // Reads the field rather than the `budget` closure:
                            // the change and blur handlers can fire before a
                            // re-render, and a stale closure would clamp
                            // against the previous value.
                            setBudget(
                                Math.min(
                                    BUDGET_MAX,
                                    Math.max(BUDGET_MIN, Number(e.target.value) || BUDGET_MIN)
                                )
                            )
                        }
                        className="w-full rounded-xl border border-amber-900/40 bg-stone-950 px-4 py-4 text-white outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />

                    {/* BUDGET SLIDER */}
                    <div className="mt-5">
                        <input
                            type="range"
                            min={BUDGET_MIN}
                            max={BUDGET_MAX}
                            step={BUDGET_STEP}
                            value={budget}
                            onChange={(e) => setBudget(Number(e.target.value))}
                            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-stone-700 accent-amber-500"
                        />

                        <div className="mt-2 flex justify-between text-xs text-amber-200/40">
                            <span>₹{BUDGET_MIN.toLocaleString("en-IN")}</span>
                            <span>₹{BUDGET_MAX.toLocaleString("en-IN")}</span>
                        </div>
                    </div>

                    {/* BUDGET INDICATOR */}
                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-stone-800">
                        <div
                            className="h-full rounded-full bg-amber-500 transition-all duration-300"
                            style={{
                                width: `${budgetPercentage}%`,
                            }}
                        />
                    </div>
                </div>

                {/* =========================
            TRAVEL STYLE
        ========================== */}
                <div>
                    <label className="mb-3 block text-sm font-semibold text-amber-100">
                        🧳 Travel style
                    </label>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

                        {/* BUDGET */}
                        <button
                            type="button"
                            onClick={() => setTravelStyle("budget")}
                            className={`rounded-xl border p-5 text-left transition ${travelStyle === "budget"
                                    ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/20"
                                    : "border-amber-900/40 bg-stone-950 hover:border-amber-800/60"
                                }`}
                        >
                            <div className="mb-3 text-2xl">🎒</div>

                            <h3 className="font-bold text-white">
                                Budget
                            </h3>

                            <p className="mt-1 text-sm text-amber-200/40">
                                Save money and explore more.
                            </p>
                        </button>

                        {/* BALANCED */}
                        <button
                            type="button"
                            onClick={() => setTravelStyle("balanced")}
                            className={`rounded-xl border p-5 text-left transition ${travelStyle === "balanced"
                                    ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/20"
                                    : "border-amber-900/40 bg-stone-950 hover:border-amber-800/60"
                                }`}
                        >
                            <div className="mb-3 text-2xl">⚖️</div>

                            <h3 className="font-bold text-white">
                                Balanced
                            </h3>

                            <p className="mt-1 text-sm text-amber-200/40">
                                Comfort without overspending.
                            </p>
                        </button>

                        {/* LUXURY */}
                        <button
                            type="button"
                            onClick={() => setTravelStyle("luxury")}
                            className={`rounded-xl border p-5 text-left transition ${travelStyle === "luxury"
                                    ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/20"
                                    : "border-amber-900/40 bg-stone-950 hover:border-amber-800/60"
                                }`}
                        >
                            <div className="mb-3 text-2xl">✨</div>

                            <h3 className="font-bold text-white">
                                Luxury
                            </h3>

                            <p className="mt-1 text-sm text-amber-200/40">
                                Premium stays and experiences.
                            </p>
                        </button>
                    </div>
                </div>

                {/* =========================
            INTERESTS
        ========================== */}
                <div>
                    <label className="mb-2 block text-sm font-semibold text-amber-100">
                        ❤️ What are you interested in?
                    </label>

                    <input
                        type="text"
                        value={interests}
                        onChange={(e) => setInterests(e.target.value)}
                        placeholder="e.g. beaches, food, photography, nightlife"
                        className="w-full rounded-xl border border-amber-900/40 bg-stone-950 px-4 py-4 text-white placeholder:text-amber-200/20 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />

                    <p className="mt-2 text-xs text-amber-200/40">
                        Separate interests with commas.
                    </p>
                </div>

                {/* =========================
            GENERATE BUTTON
        ========================== */}
                <div className="pt-2">
                    <button
                        type="button"
                        onClick={onGenerate}
                        disabled={
                            loading ||
                            !destination.trim() ||
                            !country?.trim() ||
                            days < 1 ||
                            travelers < 1
                        }
                        className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-6 py-4 text-base font-bold text-white shadow-lg shadow-amber-500/20 transition hover:from-amber-400 hover:to-orange-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {loading ? (
                            <span className="flex items-center justify-center gap-3">
                                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                                Creating your trip...
                            </span>
                        ) : (
                            "✨ Generate Trip Plan"
                        )}
                    </button>
                </div>

            </div>
        </section>
    );
}

