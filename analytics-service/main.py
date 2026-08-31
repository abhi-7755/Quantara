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

from fastapi import FastAPI, UploadFile, File, HTTPException, Header, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ingestion.pipeline import process_dataset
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


# ── Models ──

class IngestionRequest(BaseModel):
    dataset_id: str
    company_id: str
    file_path: str
    file_type: str  # csv, xlsx, xls
    file_name: str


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
    file: UploadFile = File(...),
    _auth: None = Depends(verify_secret),
):
    """Process an uploaded dataset file."""
    start = time.time()

    try:
        # Validate file size
        content = await file.read()
        size_mb = len(content) / (1024 * 1024)
        if size_mb > MAX_FILE_SIZE_MB:
            raise HTTPException(
                status_code=413,
                detail=f"File too large: {size_mb:.1f}MB (max {MAX_FILE_SIZE_MB}MB)",
            )

        # Save to temp file
        suffix = f".{request.file_type}"
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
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
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = tmp.name

        try:
            result = profile_dataset(tmp_path, dataset_id, company_id)
            return result
        finally:
            os.unlink(tmp_path)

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


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
