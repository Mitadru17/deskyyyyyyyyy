"""Sequential job execution, persistent job history, duplicate detection, and budget tracking."""
from __future__ import annotations

import hashlib
import json
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from config import JOBS_FILE_PATH, LOGS_DIR, Settings


class JobManager:
    """Tracks sequential GPU jobs, duplicate requests, cancellation state, and estimated CU consumption."""

    def __init__(self, settings: Settings, jobs_path: Path = JOBS_FILE_PATH) -> None:
        self.settings = settings
        self.jobs_path = jobs_path
        self.execution_lock = threading.Lock()
        self._state_lock = threading.Lock()
        self._active_handles: dict[str, Any] = {}
        self._session_start_mono = time.monotonic()
        self._session_generations = 0
        LOGS_DIR.mkdir(parents=True, exist_ok=True)
        if not self.jobs_path.exists():
            self._save_all({})

    def _load_all(self) -> dict[str, dict[str, Any]]:
        if not self.jobs_path.exists():
            return {}
        try:
            return json.loads(self.jobs_path.read_text(encoding="utf-8"))
        except Exception:
            return {}

    def _save_all(self, data: dict[str, dict[str, Any]]) -> None:
        tmp = self.jobs_path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
        tmp.replace(self.jobs_path)

    @staticmethod
    def compute_request_hash(
        image_path: Path,
        endpoint: str,
        params: dict[str, Any],
        mv_images: dict[str, str | None] | None = None,
    ) -> str:
        h = hashlib.sha256()
        h.update(endpoint.encode("utf-8"))
        h.update(image_path.read_bytes())
        if mv_images:
            for k in sorted(mv_images.keys()):
                v = mv_images[k]
                h.update(k.encode("utf-8"))
                if v and Path(v).exists():
                    h.update(Path(v).read_bytes())
        canonical = json.dumps(params, sort_keys=True)
        h.update(canonical.encode("utf-8"))
        return h.hexdigest()

    def check_session_budget(self) -> None:
        elapsed_min = (time.monotonic() - self._session_start_mono) / 60.0
        if self._session_generations >= self.settings.max_session_generations:
            raise RuntimeError(
                f"Session generation limit reached ({self._session_generations}/"
                f"{self.settings.max_session_generations}). Increase HUNYUAN3D_MAX_SESSION_GENERATIONS to continue."
            )
        if elapsed_min >= self.settings.max_session_minutes:
            raise RuntimeError(
                f"Session duration limit reached ({elapsed_min:.1f}/"
                f"{self.settings.max_session_minutes} min). Increase HUNYUAN3D_MAX_SESSION_MINUTES to continue."
            )

    def find_duplicate_completed(self, request_hash: str) -> dict[str, Any] | None:
        with self._state_lock:
            jobs = self._load_all()
            for job in reversed(list(jobs.values())):
                if (
                    job.get("request_hash") == request_hash
                    and job.get("status") == "completed"
                    and job.get("outputs")
                ):
                    primary = job["outputs"].get("primary_model_path")
                    if primary and Path(primary).exists():
                        return job
        return None

    def create_job(
        self,
        *,
        endpoint: str,
        image_path: str,
        params: dict[str, Any],
        request_hash: str,
    ) -> dict[str, Any]:
        job_id = f"job_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
        record = {
            "job_id": job_id,
            "status": "pending",
            "endpoint": endpoint,
            "image_path": image_path,
            "params": params,
            "request_hash": request_hash,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "started_at": None,
            "completed_at": None,
            "duration_sec": None,
            "estimated_compute_units": None,
            "outputs": None,
            "error": None,
            "cancellation": None,
        }
        with self._state_lock:
            jobs = self._load_all()
            jobs[job_id] = record
            self._save_all(jobs)
        return record

    def register_remote_handle(self, job_id: str, remote_job: Any) -> None:
        with self._state_lock:
            self._active_handles[job_id] = remote_job

    def clear_remote_handle(self, job_id: str) -> None:
        with self._state_lock:
            self._active_handles.pop(job_id, None)

    def mark_running(self, job_id: str) -> None:
        with self._state_lock:
            jobs = self._load_all()
            if job_id in jobs:
                jobs[job_id]["status"] = "running"
                jobs[job_id]["started_at"] = datetime.now(timezone.utc).isoformat()
                self._save_all(jobs)

    def mark_completed(
        self,
        job_id: str,
        *,
        duration_sec: float,
        outputs: dict[str, Any],
    ) -> dict[str, Any]:
        est_cu = round((duration_sec / 3600.0) * self.settings.compute_units_per_hour, 4)
        with self._state_lock:
            self._session_generations += 1
            jobs = self._load_all()
            rec = jobs.get(job_id, {})
            rec["status"] = "completed"
            rec["completed_at"] = datetime.now(timezone.utc).isoformat()
            rec["duration_sec"] = round(duration_sec, 3)
            rec["estimated_compute_units"] = est_cu
            rec["outputs"] = outputs
            jobs[job_id] = rec
            self._save_all(jobs)
            return rec

    def mark_failed(self, job_id: str, error: str, *, duration_sec: float | None = None) -> dict[str, Any]:
        with self._state_lock:
            jobs = self._load_all()
            rec = jobs.get(job_id, {})
            if rec.get("status") != "cancelled":
                rec["status"] = "failed"
            rec["completed_at"] = datetime.now(timezone.utc).isoformat()
            if duration_sec is not None:
                rec["duration_sec"] = round(duration_sec, 3)
            rec["error"] = error
            jobs[job_id] = rec
            self._save_all(jobs)
            return rec

    def cancel_job(self, job_id: str) -> dict[str, Any]:
        """Cancel a pending/running job locally and attempt remote Gradio cancellation if handle exists."""
        with self._state_lock:
            jobs = self._load_all()
            if job_id not in jobs:
                raise KeyError(f"Unknown job_id: {job_id}")
            rec = jobs[job_id]
            if rec["status"] in ("completed", "failed", "cancelled"):
                return {
                    "job_id": job_id,
                    "status": rec["status"],
                    "local_cancelled": False,
                    "remote_cancellation_confirmed": False,
                    "message": f"Job is already in terminal state '{rec['status']}'.",
                }
            handle = self._active_handles.get(job_id)

        remote_confirmed = False
        remote_note = "No active remote Gradio job handle attached (pending locally or handle cleared)."
        if handle is not None:
            try:
                cancel_res = handle.cancel()
                remote_confirmed = bool(cancel_res)
                remote_note = (
                    "Gradio Client Job.cancel() returned True."
                    if remote_confirmed
                    else "Gradio Client Job.cancel() returned False; remote worker may finish current step."
                )
            except Exception as exc:
                remote_note = f"Remote cancel raised {type(exc).__name__}: {exc}"

        with self._state_lock:
            jobs = self._load_all()
            rec = jobs[job_id]
            rec["status"] = "cancelled"
            rec["completed_at"] = datetime.now(timezone.utc).isoformat()
            rec["cancellation"] = {
                "local_cancelled": True,
                "remote_cancellation_confirmed": remote_confirmed,
                "note": remote_note,
            }
            self._save_all(jobs)

        return {
            "job_id": job_id,
            "status": "cancelled",
            "local_cancelled": True,
            "remote_cancellation_confirmed": remote_confirmed,
            "note": remote_note,
        }

    def get_job(self, job_id: str) -> dict[str, Any]:
        with self._state_lock:
            jobs = self._load_all()
            if job_id not in jobs:
                raise KeyError(f"Unknown job_id: {job_id}")
            return jobs[job_id]

    def list_jobs(self, status_filter: str | None = None, limit: int = 50) -> dict[str, Any]:
        with self._state_lock:
            jobs = list(self._load_all().values())
        if status_filter:
            jobs = [j for j in jobs if j.get("status") == status_filter]
        jobs = jobs[-limit:]
        total_est_cu = round(sum(float(j.get("estimated_compute_units") or 0.0) for j in jobs), 4)
        return {
            "count": len(jobs),
            "session_generations": self._session_generations,
            "max_session_generations": self.settings.max_session_generations,
            "total_estimated_compute_units": total_est_cu,
            "budget_note": "Compute units are estimates based on runtime and HUNYUAN3D_COMPUTE_UNITS_PER_HOUR; exact remaining Colab balance is not queried.",
            "jobs": jobs,
        }
