import json
import logging
import os
import re
import threading
import time
from typing import Generator, Type, TypeVar

from dotenv import load_dotenv
from google import genai
from google.genai import types as genai_types
from pydantic import BaseModel, ValidationError


load_dotenv()

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)


# ============================================================
# ERRORS  (names kept identical — trip_service imports them)
# ============================================================

class OllamaError(RuntimeError):
    """Base for every LLM failure surfaced to callers."""


class OllamaUnavailable(OllamaError):
    """Could not reach the LLM API."""


class OllamaTimeout(OllamaError):
    """LLM did not respond within the configured timeout."""


class OllamaBadOutput(OllamaError):
    """LLM responded but the payload was empty, truncated or off-schema."""


# ============================================================
# CONFIG
# ============================================================

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

RETRIES = 2


_client: genai.Client | None = None
_client_lock = threading.Lock()


# ============================================================
# CLIENT
# ============================================================

def get_client() -> genai.Client:
    """Return the shared Gemini client, built on first use."""
    global _client

    if _client is None:
        with _client_lock:
            if _client is None:
                if not GEMINI_API_KEY:
                    raise OllamaUnavailable(
                        "GEMINI_API_KEY is not set. "
                        "Get a free key at https://aistudio.google.com/app/apikey"
                    )
                _client = genai.Client(api_key=GEMINI_API_KEY)

    return _client


def close_client():
    """No-op — the Gemini SDK manages its own connection pool."""
    global _client
    with _client_lock:
        _client = None


# ============================================================
# HELPERS
# ============================================================

def _extract_json(text: str) -> str:
    """Strip markdown code fences that Gemini sometimes adds."""
    # ```json ... ``` or ``` ... ```
    match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if match:
        return match.group(1).strip()
    return text.strip()


def _gemini_call(prompt: str, *, json_mode: bool = False) -> str:
    """Single synchronous Gemini call with retry on transient errors."""
    client = get_client()
    last: Exception | None = None

    config = genai_types.GenerateContentConfig(
        temperature=0.0,
        response_mime_type="application/json" if json_mode else "text/plain",
    )

    for attempt in range(RETRIES + 1):
        try:
            response = client.models.generate_content(
                model=MODEL,
                contents=prompt,
                config=config,
            )
            return response.text or ""

        except Exception as exc:  # noqa: BLE001
            last = exc
            err = str(exc).lower()

            # Quota / rate-limit — always transient.
            if any(k in err for k in ("429", "quota", "rate")):
                if attempt < RETRIES:
                    wait = 2 ** attempt * 5  # 5s, 10s
                    logger.warning(
                        "Gemini rate-limited (attempt %d); waiting %ds", attempt + 1, wait
                    )
                    time.sleep(wait)
                    continue

            # 5xx server errors — transient.
            if any(k in err for k in ("500", "502", "503", "504", "internal")):
                if attempt < RETRIES:
                    time.sleep(2 ** attempt)
                    continue

            # Auth or bad request — not transient.
            raise OllamaUnavailable(f"Gemini API error: {exc}") from exc

    raise OllamaUnavailable(f"Gemini failed after {RETRIES + 1} attempts: {last}")


# ============================================================
# PUBLIC API  (signatures identical to the old ollama_service)
# ============================================================

def ask_ollama(prompt: str) -> str:
    """Free-text call. Used by POST /ai/test."""
    content = _gemini_call(prompt, json_mode=False).strip()

    if not content:
        raise OllamaBadOutput("Gemini returned an empty response.")

    return content


def ask_ollama_json(
    prompt: str,
    schema_model: Type[T],
    *,
    schema: dict | None = None,
    num_predict: int = 4096,
    seed: int = 42,
    temperature: float = 0.0,
) -> T:
    """Return a validated Pydantic model parsed from Gemini's JSON output."""
    schema_hint = json.dumps(
        schema if schema is not None else schema_model.model_json_schema(),
        indent=2,
    )
    full_prompt = (
        f"{prompt}\n\n"
        f"Respond with ONLY valid JSON that matches this schema:\n{schema_hint}"
    )

    raw = _gemini_call(full_prompt, json_mode=True)
    content = _extract_json(raw)

    if not content:
        raise OllamaBadOutput("Gemini returned an empty response.")

    try:
        return schema_model.model_validate(json.loads(content))
    except (json.JSONDecodeError, ValidationError) as exc:
        logger.warning("Gemini returned unusable JSON: %.300s", content)
        raise OllamaBadOutput("Gemini returned a malformed trip plan.") from exc


# ============================================================
# STREAMING
# ============================================================

def stream_ollama_json(
    prompt: str,
    schema: dict,
    *,
    num_predict: int = 4096,
    seed: int = 42,
    temperature: float = 0.0,
) -> Generator[str, None, None]:
    """Stream JSON tokens from Gemini using the streaming API.

    Yields raw text chunks as they arrive, exactly like the old Ollama version,
    so trip_service.stream_trip_plan needs no changes.
    """
    client = get_client()

    schema_hint = json.dumps(schema, indent=2)
    full_prompt = (
        f"{prompt}\n\n"
        f"Respond with ONLY valid JSON that matches this schema:\n{schema_hint}"
    )

    config = genai_types.GenerateContentConfig(
        temperature=0.0,
        response_mime_type="application/json",
    )

    try:
        for chunk in client.models.generate_content_stream(
            model=MODEL,
            contents=full_prompt,
            config=config,
        ):
            text = chunk.text or ""
            if text:
                yield text

    except Exception as exc:  # noqa: BLE001
        err = str(exc).lower()
        if any(k in err for k in ("timeout", "deadline")):
            raise OllamaTimeout(f"Gemini stream timed out: {exc}") from exc
        raise OllamaUnavailable(f"Gemini stream error: {exc}") from exc

