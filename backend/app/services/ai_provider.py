from abc import ABC, abstractmethod
import json
import logging
from typing import Any, Optional

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


class AIProviderError(Exception):
    """Raised when an external AI provider call fails or is unavailable."""


class AIProvider(ABC):
    """Configurable AI provider interface so Gemini can be swapped cleanly."""

    provider_name: str = "none"
    model_name: str = "deterministic"

    @abstractmethod
    def generate_structured(self, system_prompt: str, payload: dict[str, Any]) -> dict[str, Any]:
        """Send anonymized JSON metrics and return parsed structured JSON."""

    @abstractmethod
    def chat(
        self,
        system_prompt: str,
        history: list[dict[str, str]],
        user_message: str,
        context_json: dict[str, Any],
    ) -> str:
        """Answer a natural-language question grounded strictly in context_json."""


class GeminiProvider(AIProvider):
    """Google Gemini Developer API provider using direct REST via httpx."""

    provider_name = "gemini"
    BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"

    def __init__(self, api_key: str, model_name: str = "gemini-3.5-flash-lite") -> None:
        self.api_key = api_key.strip()
        self.model_name = model_name.strip() or "gemini-3.5-flash-lite"

    def _post(self, body: dict[str, Any]) -> dict[str, Any]:
        if not self.api_key:
            raise AIProviderError("GEMINI_API_KEY is not configured.")
        candidates_to_try = [self.model_name]
        if self.model_name == "gemini-3.5-flash-lite":
            candidates_to_try.append("gemini-3.5-flash")
        elif self.model_name == "gemini-3.5-flash":
            candidates_to_try.append("gemini-3.5-flash-lite")

        last_err: Optional[Exception] = None
        resp = None
        for model in candidates_to_try:
            url = f"{self.BASE_URL}/{model}:generateContent"
            try:
                resp = httpx.post(
                    url,
                    params={"key": self.api_key},
                    json=body,
                    timeout=25.0,
                )
            except httpx.HTTPError as exc:
                last_err = AIProviderError(f"Gemini request failed: {exc}")
                continue

            if resp.status_code == 503 and model != candidates_to_try[-1]:
                logger.info("Gemini model %s returned 503; trying fallback model.", model)
                continue
            if resp.status_code >= 400:
                detail = resp.text[:300]
                raise AIProviderError(f"Gemini HTTP {resp.status_code}: {detail}")
            self.model_name = model
            break
        else:
            if last_err:
                raise last_err
            raise AIProviderError("Gemini request failed.")

        data = resp.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise AIProviderError("Gemini returned no candidates.")
        parts = candidates[0].get("content", {}).get("parts") or []
        text = "".join(p.get("text", "") for p in parts).strip()
        if not text:
            raise AIProviderError("Gemini returned empty response text.")
        return {"text": text, "raw": data}

    def generate_structured(self, system_prompt: str, payload: dict[str, Any]) -> dict[str, Any]:
        body = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {
                            "text": (
                                "Analyze this verified fitness summary JSON and respond with valid JSON only.\n"
                                + json.dumps(payload, separators=(",", ":"))
                            )
                        }
                    ],
                }
            ],
            "generationConfig": {
                "temperature": 0.3,
                "responseMimeType": "application/json",
            },
        }
        res = self._post(body)
        raw_text = res["text"]
        # Strip accidental markdown fences if any
        if raw_text.startswith("```"):
            raw_text = raw_text.strip("`").lstrip("json").strip()
        try:
            parsed = json.loads(raw_text)
        except json.JSONDecodeError as exc:
            raise AIProviderError(f"Gemini returned invalid JSON: {exc}") from exc
        if not isinstance(parsed, dict):
            raise AIProviderError("Gemini structured output must be a JSON object.")
        return parsed

    def chat(
        self,
        system_prompt: str,
        history: list[dict[str, str]],
        user_message: str,
        context_json: dict[str, Any],
    ) -> str:
        contents: list[dict[str, Any]] = [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            "Verified user fitness context JSON (do not invent numbers outside this JSON):\n"
                            + json.dumps(context_json, separators=(",", ":"))
                        )
                    }
                ],
            },
            {
                "role": "model",
                "parts": [{"text": "Understood. I will answer strictly based on the provided data."}],
            },
        ]
        for msg in history[-6:]:
            role = "model" if msg["role"] == "assistant" else "user"
            contents.append({"role": role, "parts": [{"text": msg["content"]}]})
        contents.append({"role": "user", "parts": [{"text": user_message}]})

        body = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.4},
        }
        return self._post(body)["text"]


class DisabledAIProvider(AIProvider):
    """Fallback provider when AI is disabled or no API key is configured."""

    provider_name = "deterministic"
    model_name = "python-sql-engine"

    def generate_structured(self, system_prompt: str, payload: dict[str, Any]) -> dict[str, Any]:
        raise AIProviderError("AI provider is disabled or unconfigured.")

    def chat(
        self,
        system_prompt: str,
        history: list[dict[str, str]],
        user_message: str,
        context_json: dict[str, Any],
    ) -> str:
        raise AIProviderError("AI provider is disabled or unconfigured.")


def get_ai_provider() -> AIProvider:
    settings = get_settings()
    provider_name = (settings.AI_PROVIDER or "gemini").lower()
    if provider_name == "gemini" and settings.GEMINI_API_KEY.strip():
        return GeminiProvider(
            api_key=settings.GEMINI_API_KEY,
            model_name=settings.AI_MODEL,
        )
    return DisabledAIProvider()
