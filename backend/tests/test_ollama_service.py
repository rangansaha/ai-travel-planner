"""The error taxonomy, retry policy, and Gemini client integration of app/services/ollama_service.py.

Nothing here reaches the real Gemini API: every test installs a StubClient as
`ollama_service._client`, which is the same global `get_client()` populates.
The autouse `_reset_singletons` fixture in conftest.py drops it afterwards.
"""

import importlib.util
import json
from types import SimpleNamespace

import pytest
from pydantic import BaseModel, ValidationError

from app.services import ollama_service
from app.services.ollama_service import (
    RETRIES,
    OllamaBadOutput,
    OllamaError,
    OllamaTimeout,
    OllamaUnavailable,
    ask_ollama,
    ask_ollama_json,
    get_client,
    stream_ollama_json,
)


ATTEMPTS = RETRIES + 1


class Postcard(BaseModel):
    """The smallest possible stand-in for TripPlan: something to validate."""

    place: str
    nights: int


VALID_JSON = '{"place": "Barcelona", "nights": 4}'


# ============================================================
# STUBS AND FIXTURES
# ============================================================

class _StubModels:
    def __init__(self, outcomes, stream_outcomes=None):
        self.outcomes = outcomes
        self.stream_outcomes = stream_outcomes or ()
        self.calls = []
        self.stream_calls = []

    def generate_content(self, **kwargs):
        self.calls.append(kwargs)
        outcome = self.outcomes[min(len(self.calls), len(self.outcomes)) - 1]
        if isinstance(outcome, BaseException):
            raise outcome
        return outcome

    def generate_content_stream(self, **kwargs):
        self.stream_calls.append(kwargs)
        outcome = self.stream_outcomes[
            min(len(self.stream_calls), len(self.stream_outcomes)) - 1
        ]
        if isinstance(outcome, BaseException):
            raise outcome
        return iter(outcome)


class StubClient:
    """Stands in for genai.Client, replaying scripted outcomes."""

    def __init__(self, *outcomes, stream_outcomes=None):
        self.models = _StubModels(outcomes, stream_outcomes=stream_outcomes)

    @property
    def calls(self):
        return self.models.calls


@pytest.fixture
def sleeps(monkeypatch):
    """Record the retry backoff instead of serving it."""
    recorded = []
    monkeypatch.setattr(
        ollama_service, "time", SimpleNamespace(sleep=recorded.append)
    )
    return recorded


@pytest.fixture
def make_client(sleeps):
    """Install a scripted StubClient and hand it back for inspection."""
    def build(*outcomes, stream_outcomes=None):
        client = StubClient(*outcomes, stream_outcomes=stream_outcomes)
        ollama_service._client = client
        return client

    return build


def _gemini_response(text):
    return SimpleNamespace(text=text)


def _load_module_afresh(name):
    spec = importlib.util.spec_from_file_location(name, ollama_service.__file__)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# ============================================================
# TAXONOMY
# ============================================================

def test_every_module_exception_is_an_ollama_error():
    """Callers catch OllamaError alone, so nothing may escape that base."""
    defined = {
        name: obj
        for name, obj in vars(ollama_service).items()
        if isinstance(obj, type)
        and issubclass(obj, BaseException)
        and obj.__module__ == ollama_service.__name__
    }

    assert {
        "OllamaError",
        "OllamaUnavailable",
        "OllamaTimeout",
        "OllamaBadOutput",
    } <= set(defined)

    for name, exception in defined.items():
        assert issubclass(exception, OllamaError), name


# ============================================================
# RETRY & ERROR HANDLING
# ============================================================

def test_rate_limit_429_is_retried_with_backoff(make_client, sleeps, monkeypatch):
    monkeypatch.setattr(ollama_service, "FALLBACK_MODELS", ())
    client = make_client(RuntimeError("429 RESOURCE_EXHAUSTED quota exceeded"))

    with pytest.raises(OllamaUnavailable) as excinfo:
        ask_ollama("Plan me a trip.")

    assert "429" in str(excinfo.value)
    assert len(client.calls) == ATTEMPTS
    assert sleeps == [2 ** attempt * 5 for attempt in range(RETRIES)]


def test_5xx_error_is_retried_with_backoff(make_client, sleeps, monkeypatch):
    monkeypatch.setattr(ollama_service, "FALLBACK_MODELS", ())
    client = make_client(RuntimeError("503 Service Unavailable"))

    with pytest.raises(OllamaUnavailable):
        ask_ollama("Plan me a trip.")

    assert len(client.calls) == ATTEMPTS
    assert sleeps == [2 ** attempt for attempt in range(RETRIES)]


def test_fallback_model_used_on_503(make_client, sleeps, monkeypatch):
    monkeypatch.setattr(ollama_service, "MODEL", "model-a")
    monkeypatch.setattr(ollama_service, "FALLBACK_MODELS", ("model-b",))
    client = make_client(
        RuntimeError("503 Service Unavailable"),
        RuntimeError("503 Service Unavailable"),
        RuntimeError("503 Service Unavailable"),
        _gemini_response("Fallback worked"),
    )

    assert ask_ollama("Plan me a trip.") == "Fallback worked"
    assert client.calls[-1]["model"] == "model-b"


def test_non_transient_error_is_not_retried(make_client, sleeps):
    client = make_client(RuntimeError("400 INVALID_ARGUMENT: bad API key"))

    with pytest.raises(OllamaUnavailable) as excinfo:
        ask_ollama("Plan me a trip.")

    assert "INVALID_ARGUMENT" in str(excinfo.value)
    assert len(client.calls) == 1
    assert sleeps == []


def test_transient_failure_then_success_returns_the_success(make_client, sleeps):
    client = make_client(
        RuntimeError("503 Service Unavailable"),
        _gemini_response("Barcelona in five days."),
    )

    assert ask_ollama("Plan me a trip.") == "Barcelona in five days."
    assert len(client.calls) == 2
    assert sleeps == [1]


def test_first_attempt_success_never_sleeps(make_client, sleeps):
    client = make_client(_gemini_response("Barcelona in five days."))

    ask_ollama("Plan me a trip.")

    assert len(client.calls) == 1
    assert sleeps == []


# ============================================================
# ask_ollama
# ============================================================

def test_ask_ollama_returns_stripped_content(make_client):
    client = make_client(_gemini_response("  Barcelona in five days.\n\n"))

    assert ask_ollama("Plan me a trip.") == "Barcelona in five days."
    assert client.calls[0]["config"].response_mime_type == "text/plain"


@pytest.mark.parametrize("content", ["", "   ", "\n\t ", None])
def test_ask_ollama_rejects_blank_content(make_client, content):
    make_client(_gemini_response(content))

    with pytest.raises(OllamaBadOutput):
        ask_ollama("Plan me a trip.")


# ============================================================
# ask_ollama_json
# ============================================================

def test_ask_ollama_json_parses_and_validates(make_client):
    client = make_client(_gemini_response(VALID_JSON))

    postcard = ask_ollama_json("Plan me a trip.", Postcard)

    assert postcard == Postcard(place="Barcelona", nights=4)
    assert client.calls[0]["config"].response_mime_type == "application/json"


def test_ask_ollama_json_strips_markdown_code_fences(make_client):
    fenced = f"```json\n{VALID_JSON}\n```"
    make_client(_gemini_response(fenced))

    postcard = ask_ollama_json("Plan me a trip.", Postcard)

    assert postcard == Postcard(place="Barcelona", nights=4)


def test_ask_ollama_json_rejects_malformed_json(make_client):
    make_client(_gemini_response('{"place": "Barcelona", "nights":'))

    with pytest.raises(OllamaBadOutput) as excinfo:
        ask_ollama_json("Plan me a trip.", Postcard)

    assert isinstance(excinfo.value.__cause__, json.JSONDecodeError)


def test_ask_ollama_json_rejects_off_schema_json(make_client):
    make_client(_gemini_response('{"place": "Barcelona", "nights": "a few"}'))

    with pytest.raises(OllamaBadOutput) as excinfo:
        ask_ollama_json("Plan me a trip.", Postcard)

    assert isinstance(excinfo.value.__cause__, ValidationError)


@pytest.mark.parametrize("content", ["", "   ", "\n\t ", None])
def test_ask_ollama_json_rejects_blank_content(make_client, content):
    make_client(_gemini_response(content))

    with pytest.raises(OllamaBadOutput):
        ask_ollama_json("Plan me a trip.", Postcard)


def test_ask_ollama_json_includes_caller_schema_in_prompt(make_client):
    schema = {"type": "object", "required": ["place"]}
    client = make_client(_gemini_response(VALID_JSON))

    ask_ollama_json("Plan me a trip.", Postcard, schema=schema)

    assert '"required"' in client.calls[0]["contents"]


# ============================================================
# stream_ollama_json
# ============================================================

def test_stream_ollama_json_yields_non_empty_chunks(make_client):
    chunks = [
        _gemini_response('{"place": '),
        _gemini_response(""),
        _gemini_response('"Barcelona", "nights": 4}'),
    ]
    make_client(stream_outcomes=[chunks])

    result = list(stream_ollama_json("Plan me a trip.", Postcard.model_json_schema()))

    assert result == ['{"place": ', '"Barcelona", "nights": 4}']


def test_stream_ollama_json_wraps_timeout_errors(make_client):
    make_client(stream_outcomes=[RuntimeError("Deadline exceeded timeout")])

    with pytest.raises(OllamaTimeout):
        list(stream_ollama_json("Plan me a trip.", Postcard.model_json_schema()))


def test_stream_ollama_json_wraps_other_errors_as_unavailable(make_client):
    make_client(stream_outcomes=[RuntimeError("connection reset")])

    with pytest.raises(OllamaUnavailable):
        list(stream_ollama_json("Plan me a trip.", Postcard.model_json_schema()))


# ============================================================
# get_client
# ============================================================

def test_get_client_requires_api_key(monkeypatch):
    monkeypatch.setattr(ollama_service, "GEMINI_API_KEY", "")

    with pytest.raises(OllamaUnavailable) as excinfo:
        get_client()

    assert "GEMINI_API_KEY" in str(excinfo.value)
    assert ollama_service._client is None


def test_get_client_memoises_the_client(monkeypatch):
    monkeypatch.setattr(ollama_service, "GEMINI_API_KEY", "test-key-123")
    monkeypatch.setattr(
        ollama_service.genai,
        "Client",
        lambda api_key: SimpleNamespace(api_key=api_key),
    )

    first = get_client()
    second = get_client()
    assert first is second
    assert first.api_key == "test-key-123"


def test_missing_api_key_does_not_break_import(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "")

    fresh = _load_module_afresh("ollama_service_no_key")

    assert fresh._client is None
    with pytest.raises(fresh.OllamaUnavailable):
        fresh.get_client()
