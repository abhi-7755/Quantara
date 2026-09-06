"""
Quantara Analytics Service

FastAPI service for data ingestion, profiling, and analytics.
Runs as a sidecar to the Next.js application.
"""

import os
import uuid
import tempfile
import time
from typing import Optional, List
from datetime import datetime

# Load .env file if present (for local development)
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

from fastapi import FastAPI, UploadFile, File, HTTPException, Header, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, field_validator

import pandas as pd
from ingestion.pipeline import process_dataset, _read_file
from profiling.schema import profile_dataset
from analytics.metrics import calculate_metric, compare_periods, analyze_dimension

app = FastAPI(
    title="Quantara Analytics Service",
    description="Data ingestion, profiling, and analytics engine",
    version="0.1.0",
)

# CORS - restricted to Next.js server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Config ──
ANALYTICS_SECRET = os.environ.get("ANALYTICS_SERVICE_SECRET", "")
MAX_FILE_SIZE_MB = int(os.environ.get("MAX_FILE_SIZE_MB", "100"))


# ── Auth ──
def verify_secret(authorization: Optional[str] = Header(None)):
    """Verify service-to-service authentication."""
    if not ANALYTICS_SECRET:
        return  # No secret configured = open (dev mode)
    if not authorization or authorization.replace("Bearer ", "") != ANALYTICS_SECRET:
        raise HTTPException(status_code=401, detail="Invalid service secret")


# ── Storage Download ──

def _get_supabase_admin():
    """Get a Supabase admin client using the service role key."""
    from supabase import create_client
    url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        raise HTTPException(
            status_code=500,
            detail="Supabase credentials not configured",
        )
    return create_client(url, key)


def _download_from_storage(storage_path: str) -> Optional[bytes]:
    """Download a file from Supabase Storage (private bucket).

    Args:
        storage_path: Object path in the 'datasets' bucket.
                      Expected format: company/{companyId}/datasets/{datasetId}/{filename}

    Returns:
        File bytes if found, None otherwise.
    """
    try:
        supabase = _get_supabase_admin()
        response = supabase.storage.from_("datasets").download(storage_path)
        return response
    except Exception:
        return None


# ── Models ──

class IngestionRequest(BaseModel):
    dataset_id: str
    company_id: str
    storage_path: str
    file_type: str  # csv, xlsx, xls
    file_name: str

    @field_validator('storage_path')
    @classmethod
    def validate_storage_path(cls, v):
        """Reject path traversal and ensure expected format."""
        if '..' in v or v.startswith('/'):
            raise ValueError('Invalid storage path: path traversal detected')
        parts = v.split('/')
        if len(parts) < 4 or parts[0] != 'company':
            raise ValueError('Invalid storage path format')
        # Validate UUIDs in path
        import uuid
        try:
            uuid.UUID(parts[1])  # company_id
            uuid.UUID(parts[3])  # dataset_id
        except (ValueError, IndexError):
            raise ValueError('Invalid UUID in storage path')
        return v


class IngestionResponse(BaseModel):
    success: bool
    dataset_id: str
    row_count: Optional[int] = None
    column_count: Optional[int] = None
    columns: Optional[list] = None
    quality_score: Optional[float] = None
    error: Optional[str] = None
    processing_time_ms: Optional[int] = None


class ProfileResponse(BaseModel):
    success: bool
    dataset_id: str
    row_count: int
    column_count: int
    columns: list
    quality_score: float
    quality_breakdown: dict
    semantic_types: dict
    business_roles: dict
    statistics: dict
    issues: list


class CalculateMetricRequest(BaseModel):
    dataset_id: str
    company_id: str
    column: str
    metric: str  # sum, average, count, distinct_count, min, max
    filters: Optional[List[dict]] = None
    date_column: Optional[str] = None
    date_start: Optional[str] = None
    date_end: Optional[str] = None


class ComparePeriodsRequest(BaseModel):
    dataset_id: str
    company_id: str
    column: str
    aggregation: str
    date_column: str
    current_start: str
    current_end: str
    previous_start: str
    previous_end: str


class AnalyzeDimensionRequest(BaseModel):
    dataset_id: str
    company_id: str
    metric_column: str
    dimension_column: str
    aggregation: str
    filters: Optional[List[dict]] = None
    date_column: Optional[str] = None
    date_start: Optional[str] = None
    date_end: Optional[str] = None


# ── Routes ──

@app.get("/health")
async def health():
    return {"status": "ok", "service": "quantara-analytics"}


@app.post("/ingest", response_model=IngestionResponse)
async def ingest_dataset(
    request: IngestionRequest,
    _auth: None = Depends(verify_secret),
):
    """Process a dataset file from Supabase Storage.

    Accepts JSON with storage_path, downloads the file server-side,
    profiles it, and returns structured results.
    """
    start = time.time()

    try:
        # Validate company_id matches storage_path
        import uuid
        path_parts = request.storage_path.split('/')
        path_company_id = path_parts[1] if len(path_parts) > 1 else ''
        if path_company_id != request.company_id:
            raise HTTPException(
                status_code=400,
                detail="company_id does not match storage_path",
            )

        # Validate dataset_id matches storage_path
        path_dataset_id = path_parts[3] if len(path_parts) > 3 else ''
        if path_dataset_id != request.dataset_id:
            raise HTTPException(
                status_code=400,
                detail="dataset_id does not match storage_path",
            )

        # Download file from Supabase Storage
        file_bytes = _download_from_storage(request.storage_path)
        if file_bytes is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset file not found in storage",
            )

        # Validate file size
        size_mb = len(file_bytes) / (1024 * 1024)
        if size_mb > MAX_FILE_SIZE_MB:
            raise HTTPException(
                status_code=413,
                detail=f"File too large: {size_mb:.1f}MB (max {MAX_FILE_SIZE_MB}MB)",
            )

        if size_mb == 0:
            raise HTTPException(
                status_code=400,
                detail="File is empty",
            )

        # Save to temp file for parsing
        suffix = f".{request.file_type}"
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(file_bytes)
            tmp_path = tmp.name

        try:
            # Process the dataset
            result = process_dataset(
                file_path=tmp_path,
                file_type=request.file_type,
                dataset_id=request.dataset_id,
                company_id=request.company_id,
            )

            elapsed = int((time.time() - start) * 1000)

            return IngestionResponse(
                success=True,
                dataset_id=request.dataset_id,
                row_count=result["row_count"],
                column_count=result["column_count"],
                columns=result["columns"],
                quality_score=result["quality_score"],
                processing_time_ms=elapsed,
            )
        finally:
            os.unlink(tmp_path)

    except HTTPException:
        raise
    except Exception as e:
        elapsed = int((time.time() - start) * 1000)
        return IngestionResponse(
            success=False,
            dataset_id=request.dataset_id,
            error=str(e),
            processing_time_ms=elapsed,
        )


@app.post("/profile/{dataset_id}", response_model=ProfileResponse)
async def profile_dataset_endpoint(
    dataset_id: str,
    file: UploadFile = File(...),
    company_id: str = Query(...),
    _auth: None = Depends(verify_secret),
):
    """Profile a dataset file and return detailed statistics."""
    try:
        content = await file.read()
        suffix = f".{file.filename.split('.')[-1]}" if file.filename else ".csv"
        file_type = suffix.lstrip(".")
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = tmp.name

        try:
            # profile_dataset expects a DataFrame — parse the file first.
            df = _read_file(tmp_path, file_type)
            if df is None or df.empty:
                raise HTTPException(status_code=400, detail="File is empty or could not be parsed")
            result = profile_dataset(df, dataset_id, company_id)
            return result
        finally:
            os.unlink(tmp_path)

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Dataset Preview ──

@app.get("/preview")
async def preview_dataset(
    dataset_id: str = Query(...),
    company_id: str = Query(...),
    rows: int = Query(100, ge=1, le=1000),
    _auth: None = Depends(verify_secret),
):
    """Return a limited preview of a dataset (never the full file)."""
    try:
        from analytics.metrics import _get_supabase_client, _get_dataset_info, _load_dataset_from_storage
        import json as _json

        supabase = _get_supabase_client()
        if not supabase:
            raise HTTPException(status_code=503, detail="Supabase not configured")

        ds_info = _get_dataset_info(supabase, dataset_id, company_id)
        storage_path = ds_info.get("storage_path")
        if not storage_path:
            raise HTTPException(status_code=404, detail="Dataset has no associated file")

        df = _load_dataset_from_storage(company_id, dataset_id, storage_path)
        preview_df = df.head(rows)

        # to_json handles numpy types and converts NaN to null safely.
        return {
            "rows": _json.loads(preview_df.to_json(orient="records")),
            "columns": [str(c) for c in df.columns],
            "total_rows": int(len(df)),
            "preview_rows": int(len(preview_df)),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/analytics/calculate")
async def calculate_metric_endpoint(
    request: CalculateMetricRequest,
    _auth: None = Depends(verify_secret),
):
    """Calculate an aggregate metric on a dataset."""
    try:
        result = calculate_metric(
            dataset_id=request.dataset_id,
            company_id=request.company_id,
            column=request.column,
            metric=request.metric,
            filters=request.filters,
            date_column=request.date_column,
            date_start=request.date_start,
            date_end=request.date_end,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "error": str(e)})


@app.post("/analytics/compare")
async def compare_periods_endpoint(
    request: ComparePeriodsRequest,
    _auth: None = Depends(verify_secret),
):
    """Compare a metric between two time periods."""
    try:
        result = compare_periods(
            dataset_id=request.dataset_id,
            company_id=request.company_id,
            column=request.column,
            aggregation=request.aggregation,
            date_column=request.date_column,
            current_start=request.current_start,
            current_end=request.current_end,
            previous_start=request.previous_start,
            previous_end=request.previous_end,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "error": str(e)})


@app.post("/analytics/dimension")
async def analyze_dimension_endpoint(
    request: AnalyzeDimensionRequest,
    _auth: None = Depends(verify_secret),
):
    """Analyze a metric broken down by a dimension."""
    try:
        result = analyze_dimension(
            dataset_id=request.dataset_id,
            company_id=request.company_id,
            metric_column=request.metric_column,
            dimension_column=request.dimension_column,
            aggregation=request.aggregation,
            filters=request.filters,
            date_column=request.date_column,
            date_start=request.date_start,
            date_end=request.date_end,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "error": str(e)})


class DetectAnomaliesRequest(BaseModel):
    dataset_id: str
    company_id: str
    column: str
    date_column: Optional[str] = None
    threshold: Optional[float] = 2.0  # z-score threshold


class ForecastRequest(BaseModel):
    dataset_id: str
    company_id: str
    column: str
    date_column: str
    periods: int  # number of periods to forecast
    aggregation: Optional[str] = "sum"


class WhatIfRequest(BaseModel):
    dataset_id: str
    company_id: str
    column: str
    change_percent: float  # e.g., 10 for +10%, -5 for -5%
    filters: Optional[List[dict]] = None
    date_column: Optional[str] = None
    date_start: Optional[str] = None
    date_end: Optional[str] = None


# ── Detect Anomalies ──

@app.post("/analytics/detect_anomalies")
async def detect_anomalies_endpoint(
    request: DetectAnomaliesRequest,
    _auth: None = Depends(verify_secret),
):
    """Detect anomalies using z-score method."""
    try:
        from analytics.metrics import _get_supabase_client, _get_dataset_info, _load_dataset_from_storage, _apply_filters, _apply_date_filter
        import numpy as np

        supabase = _get_supabase_client()
        if not supabase:
            return {"success": False, "error": {"code": "SERVICE_UNAVAILABLE", "message": "Analytics service not connected"}}

        ds_info = _get_dataset_info(supabase, request.dataset_id, request.company_id)
        storage_path = ds_info.get("storage_path")
        if not storage_path:
            return {"success": False, "error": {"code": "NO_STORAGE", "message": "Dataset has no associated file"}}

        df = _load_dataset_from_storage(request.company_id, request.dataset_id, storage_path)

        if request.column not in df.columns:
            return {"success": False, "error": {"code": "INVALID_COLUMN", "message": f"Column '{request.column}' not found"}}

        col = df[request.column].dropna()
        if not pd.api.types.is_numeric_dtype(col):
            return {"success": False, "error": {"code": "INVALID_COLUMN", "message": f"Column '{request.column}' is not numeric"}}

        if len(col) < 3:
            return {"success": False, "error": {"code": "INSUFFICIENT_DATA", "message": "Need at least 3 observations for anomaly detection"}}

        mean = float(col.mean())
        std = float(col.std())
        if std == 0:
            std = 1.0  # avoid division by zero

        z_scores = ((col - mean) / std).abs()
        threshold = request.threshold or 2.0
        anomalies = col[z_scores > threshold]

        anomaly_indices = anomalies.index.tolist()
        anomaly_values = anomalies.tolist()

        # Get date info if available
        anomaly_details = []
        for i, (idx, val) in enumerate(zip(anomaly_indices, anomaly_values)):
            detail = {"index": int(idx), "value": round(float(val), 4), "z_score": round(float(z_scores.loc[idx]), 2)}
            if request.date_column and request.date_column in df.columns:
                detail["date"] = str(df[request.date_column].loc[idx])[:10]
            anomaly_details.append(detail)

        return {
            "success": True,
            "dataset_id": request.dataset_id,
            "metric": request.column,
            "anomaly_count": len(anomalies),
            "total_observations": len(col),
            "anomaly_percentage": round(len(anomalies) / len(col) * 100, 1) if len(col) > 0 else 0,
            "method": "z-score",
            "threshold": threshold,
            "statistics": {
                "mean": round(mean, 4),
                "std": round(std, 4),
                "min": round(float(col.min()), 4),
                "max": round(float(col.max()), 4),
            },
            "anomalies": anomaly_details[:20],  # limit to 20 for safety
            "evidence": {
                "dataset_id": request.dataset_id,
                "dataset_name": ds_info.get("name", "Unknown"),
                "calculation": f"Z-SCORE({request.column}) > {threshold}",
                "row_count": len(col),
            },
        }
    except Exception as e:
        return {"success": False, "error": {"code": "PROCESSING_ERROR", "message": str(e)}}


# ── Forecast Metric ──

@app.post("/analytics/forecast")
async def forecast_metric_endpoint(
    request: ForecastRequest,
    _auth: None = Depends(verify_secret),
):
    """Generate a simple moving average forecast."""
    try:
        from analytics.metrics import _get_supabase_client, _get_dataset_info, _load_dataset_from_storage

        supabase = _get_supabase_client()
        if not supabase:
            return {"success": False, "error": {"code": "SERVICE_UNAVAILABLE", "message": "Analytics service not connected"}}

        ds_info = _get_dataset_info(supabase, request.dataset_id, request.company_id)
        storage_path = ds_info.get("storage_path")
        if not storage_path:
            return {"success": False, "error": {"code": "NO_STORAGE", "message": "Dataset has no associated file"}}

        df = _load_dataset_from_storage(request.company_id, request.dataset_id, storage_path)

        if request.column not in df.columns:
            return {"success": False, "error": {"code": "INVALID_COLUMN", "message": f"Column '{request.column}' not found"}}
        if request.date_column not in df.columns:
            return {"success": False, "error": {"code": "INVALID_COLUMN", "message": f"Date column '{request.date_column}' not found"}}

        # Sort by date
        df = df.sort_values(request.date_column).copy()
        col = df[request.column].dropna()

        if len(col) < 3:
            return {"success": False, "error": {"code": "INSUFFICIENT_DATA", "message": "Need at least 3 observations for forecasting"}}

        # Simple moving average forecast
        window = min(5, len(col))
        ma = col.rolling(window=window).mean().dropna()

        if len(ma) == 0:
            return {"success": False, "error": {"code": "INSUFFICIENT_DATA", "message": "Not enough data for moving average"}}

        # Calculate trend from MA
        ma_values = ma.tolist()
        trend = (ma_values[-1] - ma_values[0]) / len(ma_values) if len(ma_values) > 1 else 0

        # Generate forecast
        last_ma = ma_values[-1]
        forecast_values = []
        for i in range(1, request.periods + 1):
            forecast_values.append({
                "period": i,
                "predicted": round(float(last_ma + trend * i), 4),
            })

        # Historical summary
        historical = {
            "count": len(col),
            "mean": round(float(col.mean()), 4),
            "min": round(float(col.min()), 4),
            "max": round(float(col.max()), 4),
            "last_value": round(float(col.iloc[-1]), 4),
            "moving_average_window": window,
        }

        # Date range
        date_range = {}
        if request.date_column in df.columns:
            dates = pd.to_datetime(df[request.date_column], errors="coerce").dropna()
            if len(dates) > 0:
                date_range = {
                    "start": str(dates.min().date()),
                    "end": str(dates.max().date()),
                }

        return {
            "success": True,
            "dataset_id": request.dataset_id,
            "metric": request.column,
            "method": "moving_average",
            "window_size": window,
            "forecast_horizon": request.periods,
            "trend_per_period": round(float(trend), 4),
            "forecast": forecast_values,
            "historical": historical,
            "date_range": date_range,
            "limitations": [
                "Uses simple moving average - does not account for seasonality",
                "Assumes recent trends will continue",
                "No confidence intervals provided",
                "For more accurate forecasting, consider external factors",
            ],
            "evidence": {
                "dataset_id": request.dataset_id,
                "dataset_name": ds_info.get("name", "Unknown"),
                "calculation": f"MA({request.column}, window={window}) + trend",
                "row_count": len(col),
            },
        }
    except Exception as e:
        return {"success": False, "error": {"code": "PROCESSING_ERROR", "message": str(e)}}


# ── What-If Simulation ──

@app.post("/analytics/what_if")
async def what_if_endpoint(
    request: WhatIfRequest,
    _auth: None = Depends(verify_secret),
):
    """Run a what-if simulation by applying percentage change."""
    try:
        from analytics.metrics import _get_supabase_client, _get_dataset_info, _load_dataset_from_storage, _apply_filters, _apply_date_filter

        supabase = _get_supabase_client()
        if not supabase:
            return {"success": False, "error": {"code": "SERVICE_UNAVAILABLE", "message": "Analytics service not connected"}}

        ds_info = _get_dataset_info(supabase, request.dataset_id, request.company_id)
        storage_path = ds_info.get("storage_path")
        if not storage_path:
            return {"success": False, "error": {"code": "NO_STORAGE", "message": "Dataset has no associated file"}}

        df = _load_dataset_from_storage(request.company_id, request.dataset_id, storage_path)

        if request.column not in df.columns:
            return {"success": False, "error": {"code": "INVALID_COLUMN", "message": f"Column '{request.column}' not found"}}

        col = df[request.column].dropna()
        if not pd.api.types.is_numeric_dtype(col):
            return {"success": False, "error": {"code": "INVALID_COLUMN", "message": f"Column '{request.column}' is not numeric"}}

        if len(col) == 0:
            return {"success": False, "error": {"code": "NO_DATA", "message": "No data available"}}

        # Calculate baseline
        baseline_sum = float(col.sum())
        baseline_mean = float(col.mean())
        baseline_count = int(len(col))

        # Apply scenario
        change_pct = request.change_percent
        multiplier = 1 + (change_pct / 100)

        projected_sum = baseline_sum * multiplier
        projected_mean = baseline_mean * multiplier

        return {
            "success": True,
            "dataset_id": request.dataset_id,
            "metric": request.column,
            "scenario": {
                "change_percent": change_pct,
                "description": f"{request.column} {'increases' if change_pct > 0 else 'decreases'} by {abs(change_pct)}%",
            },
            "baseline": {
                "total": round(baseline_sum, 4),
                "average": round(baseline_mean, 4),
                "observations": baseline_count,
            },
            "projected": {
                "total": round(projected_sum, 4),
                "average": round(projected_mean, 4),
            },
            "absolute_change": {
                "total": round(projected_sum - baseline_sum, 4),
                "average": round(projected_mean - baseline_mean, 4),
            },
            "percentage_change": change_pct,
            "evidence": {
                "dataset_id": request.dataset_id,
                "dataset_name": ds_info.get("name", "Unknown"),
                "calculation": f"{request.column} * {multiplier:.2f}",
                "row_count": baseline_count,
            },
        }
    except Exception as e:
        return {"success": False, "error": {"code": "PROCESSING_ERROR", "message": str(e)}}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
