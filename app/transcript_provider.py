"""Fetch timestamped native captions through Supadata's transcript API."""
import re
import time
from collections.abc import Callable

import requests

BASE_URL = "https://api.supadata.ai/v1/transcript"


class ProviderError(ValueError):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


def response_data(response: requests.Response) -> dict:
    if response.status_code in (401, 403):
        raise ProviderError("provider_key", "Supadata rejected the API key. Check SUPADATA_API_KEY in the server environment.")
    if response.status_code in (402, 429):
        raise ProviderError("provider_limit", "Supadata's usage limit was reached. Check your plan or try again later.")
    if response.status_code in (404, 206):
        raise ProviderError("no_captions", "Supadata could not find available captions for this video. Paste a transcript to continue.")
    if not 200 <= response.status_code < 300:
        raise ProviderError("provider_service", "Supadata could not retrieve captions. Try again later or paste a transcript.")
    try:
        data = response.json()
    except ValueError as exc:
        raise ProviderError("provider_service", "Supadata returned an unexpected response. Try again later.") from exc
    if not isinstance(data, dict):
        raise ProviderError("provider_service", "Supadata returned an unexpected response. Try again later.")
    return data


def fetch_segments(video_id: str, api_key: str, on_wait: Callable[[], None] | None = None) -> list[dict]:
    headers = {"x-api-key": api_key}
    try:
        response = requests.get(BASE_URL, headers=headers, params={
            "url": f"https://www.youtube.com/watch?v={video_id}", "text": "false", "mode": "native",
        }, timeout=(10, 60))
        data = response_data(response)
        if response.status_code == 202 or data.get("jobId"):
            job_id = data.get("jobId")
            if not isinstance(job_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", job_id):
                raise ProviderError("provider_service", "Supadata returned an invalid job ID.")
            if on_wait:
                on_wait()
            deadline = time.monotonic() + 1200
            while time.monotonic() < deadline:
                time.sleep(2)
                data = response_data(requests.get(f"{BASE_URL}/{job_id}", headers=headers, timeout=(10, 60)))
                status = data.get("status")
                if status == "completed":
                    result = data.get("result")
                    if isinstance(result, dict):
                        data = result
                    break
                if status == "failed":
                    raise ProviderError("provider_service", "Supadata's caption job failed. Try again later or paste a transcript.")
                if status not in ("queued", "active"):
                    raise ProviderError("provider_service", "Supadata returned an unexpected job status.")
            else:
                raise ProviderError("provider_timeout", "Supadata's caption job timed out. Try again later or paste a transcript.")
    except requests.RequestException as exc:
        raise ProviderError("provider_service", "Could not reach Supadata. Try again later or paste a transcript.") from exc
    content = data.get("content")
    if not isinstance(content, list) or not content:
        raise ProviderError("no_captions", "No caption text is available for this video. Paste a transcript to continue.")
    return content
