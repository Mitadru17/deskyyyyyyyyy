"""Configuration, URL normalization/redaction, and directory sandboxing for Hunyuan3D MCP."""
from __future__ import annotations

import logging
import os
import re
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlparse, urlunparse

from dotenv import load_dotenv

MCP_DIR = Path(__file__).resolve().parent
ENV_PATH = MCP_DIR / ".env"
LOGS_DIR = MCP_DIR / "logs"
API_SCHEMA_PATH = MCP_DIR / "api_schema.json"
JOBS_FILE_PATH = LOGS_DIR / "jobs.json"
LOG_FILE_PATH = LOGS_DIR / "hunyuan3d_mcp.log"

_GRADIO_HOST_RE = re.compile(r"https?://[a-zA-Z0-9._-]+\.gradio\.(?:live|app)\b[^\s\"']*")


def normalize_gradio_url(raw_url: str) -> str:
    """Normalize a Gradio URL by trimming whitespace, query strings, fragments, and trailing slashes."""
    text = (raw_url or "").strip()
    if not text:
        raise ValueError("Gradio URL cannot be empty.")
    parsed = urlparse(text)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError(f"Invalid Gradio URL scheme or host: {redact_url(text)}")
    clean_path = parsed.path.rstrip("/")
    return urlunparse((parsed.scheme, parsed.netloc, clean_path, "", "", ""))


def redact_url(text: str) -> str:
    """Redact live Gradio endpoints from logs, errors, and public payloads."""
    if not text:
        return text
    return _GRADIO_HOST_RE.sub("https://[REDACTED_GRADIO_URL]", text)


def mask_url(url: str) -> str:
    """Return a masked summary showing scheme + TLD without exposing the random subdomain."""
    if not url:
        return ""
    parsed = urlparse(url)
    host = parsed.netloc
    if len(host) > 10:
        masked_host = f"{host[:4]}***{host[-11:]}"
    else:
        masked_host = "***"
    return f"{parsed.scheme}://{masked_host}"


@dataclass
class Settings:
    """Runtime settings loaded from .env with conservative safety and budget defaults."""

    hunyuan_url: str
    workspace_root: Path
    max_concurrent_jobs: int = 1
    default_preset: str = "high_fidelity"
    max_session_generations: int = 10
    max_session_minutes: int = 60
    compute_units_per_hour: float = 13.1
    request_timeout_sec: int = 600
    max_retries: int = 2
    allowed_dirs: list[Path] = field(default_factory=list)

    @classmethod
    def load(cls, env_path: Path = ENV_PATH) -> "Settings":
        load_dotenv(dotenv_path=env_path, override=True)
        raw_url = os.getenv("HUNYUAN3D_URL", "").strip()
        hunyuan_url = normalize_gradio_url(raw_url) if raw_url else ""
        ws = Path(os.getenv("HUNYUAN3D_WORKSPACE_ROOT", str(MCP_DIR.parent.parent))).resolve()
        allowed = [
            (ws / "references").resolve(),
            (ws / "assets").resolve(),
            (ws / "new glbs").resolve(),
            (ws / "tools" / "hunyuan3d-mcp").resolve(),
        ]
        return cls(
            hunyuan_url=hunyuan_url,
            workspace_root=ws,
            max_concurrent_jobs=max(1, int(os.getenv("HUNYUAN3D_MAX_CONCURRENT_JOBS", "1"))),
            default_preset=os.getenv("HUNYUAN3D_DEFAULT_PRESET", "high_fidelity").strip() or "high_fidelity",
            max_session_generations=max(1, int(os.getenv("HUNYUAN3D_MAX_SESSION_GENERATIONS", "10"))),
            max_session_minutes=max(1, int(os.getenv("HUNYUAN3D_MAX_SESSION_MINUTES", "60"))),
            compute_units_per_hour=float(os.getenv("HUNYUAN3D_COMPUTE_UNITS_PER_HOUR", "13.1")),
            request_timeout_sec=max(30, int(os.getenv("HUNYUAN3D_REQUEST_TIMEOUT_SEC", "600"))),
            max_retries=max(0, int(os.getenv("HUNYUAN3D_MAX_RETRIES", "2"))),
            allowed_dirs=allowed,
        )

    def ensure_allowed_path(self, candidate: str | Path, *, must_exist: bool = False) -> Path:
        """Resolve a path and verify it lies inside an explicitly permitted project directory."""
        p = Path(candidate)
        if not p.is_absolute():
            p = self.workspace_root / p
        resolved = p.resolve()
        if not any(resolved == d or resolved.is_relative_to(d) for d in self.allowed_dirs):
            allowed_str = ", ".join(str(d) for d in self.allowed_dirs)
            raise PermissionError(
                f"Access denied outside permitted directories ({allowed_str}): {resolved}"
            )
        if must_exist and not resolved.exists():
            raise FileNotFoundError(f"Path does not exist: {resolved}")
        return resolved

    def update_env_url(self, new_url: str, env_path: Path = ENV_PATH) -> str:
        """Persist an updated normalized Gradio URL into .env without printing it."""
        normalized = normalize_gradio_url(new_url)
        lines: list[str] = []
        found = False
        if env_path.exists():
            for line in env_path.read_text(encoding="utf-8").splitlines():
                if line.startswith("HUNYUAN3D_URL="):
                    lines.append(f"HUNYUAN3D_URL={normalized}")
                    found = True
                else:
                    lines.append(line)
        if not found:
            lines.insert(0, f"HUNYUAN3D_URL={normalized}")
        tmp = env_path.with_suffix(".env.tmp")
        tmp.write_text("\n".join(lines) + "\n", encoding="utf-8")
        tmp.replace(env_path)
        self.hunyuan_url = normalized
        os.environ["HUNYUAN3D_URL"] = normalized
        return normalized


class RedactingFormatter(logging.Formatter):
    """Log formatter that strips live Gradio URLs from log output."""

    def format(self, record: logging.LogRecord) -> str:
        return redact_url(super().format(record))


def configure_logging() -> logging.Logger:
    """Configure stderr + file logging so stdout stays strictly reserved for MCP JSON-RPC."""
    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger("hunyuan3d_mcp")
    if logger.handlers:
        return logger
    logger.setLevel(logging.INFO)
    logger.propagate = False
    fmt = RedactingFormatter("%(asctime)s [%(levelname)s] %(name)s: %(message)s")

    stderr_handler = logging.StreamHandler()
    stderr_handler.setFormatter(fmt)
    file_handler = logging.FileHandler(LOG_FILE_PATH, encoding="utf-8")
    file_handler.setFormatter(fmt)

    logger.addHandler(stderr_handler)
    logger.addHandler(file_handler)
    # Prevent third-party HTTP libraries from logging unredacted Gradio URLs to stderr.
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    return logger
