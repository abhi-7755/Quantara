"""
Quantara Analytics - Metrics

Real calculation tools that operate on actual data.
All calculations are performed by code - never fabricated by LLM.
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional
import os
import tempfile
import json

# ── Supabase client for reading dataset storage ──

def _get_supabase_client():
    """Get a Supabase client for server-side operations."""
    try:
        from supabase import create_client
        url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "")
        key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
        if url and key:
            return create_client(url, key)
    except ImportError:
        pass
    return None


def _load_dataset_from_storage(company_id: str, dataset_id: str, storage_path: str) -> pd.DataFrame:
    """Load a dataset from Supabase Storage into a pandas DataFrame."""
    supabase = _get_supabase_client()
    if not supabase:
        raise ValueError("Cannot connect to Supabase Storage")
    
    # Download file from storage
    try:
        response = supabase.storage.from_("datasets").download(storage_path)
        
        # Determine file type from path
        if storage_path.endswith(".csv"):
            df = pd.read_csv(pd.io.common.BytesIO(response))
        elif storage_path.endswith((".xlsx", ".xls")):
            df = pd.read_excel(pd.io.common.BytesIO(response))
        else:
            df = pd.read_csv(pd.io.common.BytesIO(response))
        
        return df
    except Exception as e:
        raise ValueError(f"Failed to load dataset: {e}")


def _get_dataset_info(supabase, dataset_id: str, company_id: str) -> Dict[str, Any]:
    """Get dataset metadata from Supabase."""
    result = supabase.table("datasets").select("*").eq("id", dataset_id).eq("company_id", company_id).single().execute()
    if not result.data:
        raise ValueError(f"Dataset not found or access denied")
    return result.data


def _validate_column(df: pd.DataFrame, column: str, metric: Optional[str] = None) -> None:
    """Validate that a column exists and is compatible with the requested metric."""
    if column not in df.columns:
        available = list(df.columns)
        raise ValueError(f"Column '{column}' not found. Available columns: {available}")
    
    if metric and metric in ("sum", "average", "min", "max"):
        if not pd.api.types.is_numeric_dtype(df[column]):
            raise ValueError(
                f"Column '{column}' cannot be aggregated using {metric.upper()} "
                f"because it contains non-numeric data (dtype: {df[column].dtype})"
            )


def _apply_filters(df: pd.DataFrame, filters: Optional[List[Dict]] = None) -> pd.DataFrame:
    """Apply structured filters to a DataFrame."""
    if not filters:
        return df
    
    for f in filters:
        col = f.get("column")
        op = f.get("operator", "eq")
        value = f.get("value")
        
        if not col or col not in df.columns:
            continue
        
        if op == "eq":
            df = df[df[col] == value]
        elif op == "ne":
            df = df[df[col] != value]
        elif op == "gt":
            df = df[df[col] > value]
        elif op == "gte":
            df = df[df[col] >= value]
        elif op == "lt":
            df = df[df[col] < value]
        elif op == "lte":
            df = df[df[col] <= value]
        elif op == "in":
            df = df[df[col].isin(value)]
        elif op == "not_in":
            df = df[~df[col].isin(value)]
        elif op == "contains":
            df = df[df[col].astype(str).str.contains(str(value), case=False, na=False)]
    
    return df


def _apply_date_filter(df: pd.DataFrame, date_column: str, date_start: Optional[str], date_end: Optional[str]) -> pd.DataFrame:
    """Apply date range filter."""
    if not date_column or date_column not in df.columns:
        return df
    
    try:
        dates = pd.to_datetime(df[date_column], errors="coerce")
        if date_start:
            df = df[dates >= pd.to_datetime(date_start)]
        if date_end:
            df = df[dates <= pd.to_datetime(date_end)]
    except Exception:
        pass
    
    return df


# ═══════════════════════════════════════════════════════════════
# CALCULATE METRIC
# ═══════════════════════════════════════════════════════════════

def calculate_metric(
    dataset_id: str,
    company_id: str,
    column: str,
    metric: str,
    filters: Optional[List[Dict]] = None,
    date_column: Optional[str] = None,
    date_start: Optional[str] = None,
    date_end: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Calculate an aggregate metric on a dataset column.
    
    Supported metrics: sum, average, count, distinct_count, min, max
    
    Returns:
        Dict with success, metric, column, value, rowCount, evidence
    """
    supabase = _get_supabase_client()
    if not supabase:
        return {"success": False, "error": {"code": "SERVICE_UNAVAILABLE", "message": "Analytics service not connected"}}
    
    # Get dataset info
    ds_info = _get_dataset_info(supabase, dataset_id, company_id)
    
    # Load dataset
    storage_path = ds_info.get("storage_path")
    if not storage_path:
        return {"success": False, "error": {"code": "NO_STORAGE", "message": "Dataset has no associated file"}}
    
    df = _load_dataset_from_storage(company_id, dataset_id, storage_path)
    
    # Validate
    try:
        _validate_column(df, column, metric)
    except ValueError as e:
        return {"success": False, "error": {"code": "INVALID_COLUMN", "message": str(e)}}
    
    # Apply filters
    df = _apply_filters(df, filters)
    df = _apply_date_filter(df, date_column, date_start, date_end)
    
    # Calculate
    col = df[column].dropna()
    row_count = len(df)
    
    result_value = None
    if metric == "sum":
        result_value = float(col.sum())
    elif metric == "average":
        result_value = round(float(col.mean()), 4)
    elif metric == "count":
        result_value = int(len(col))
    elif metric == "distinct_count":
        result_value = int(col.nunique())
    elif metric == "min":
        result_value = float(col.min()) if len(col) > 0 else None
    elif metric == "max":
        result_value = float(col.max()) if len(col) > 0 else None
    else:
        return {"success": False, "error": {"code": "INVALID_METRIC", "message": f"Unsupported metric: {metric}. Use sum, average, count, distinct_count, min, or max."}}
    
    if result_value is None:
        return {"success": False, "error": {"code": "NO_DATA", "message": "No data available for this calculation"}}
    
    # Format for display
    if metric in ("sum", "average", "min", "max"):
        formatted = f"₹{result_value:,.2f}" if result_value >= 0 else f"-₹{abs(result_value):,.2f}"
    else:
        formatted = f"{result_value:,}"
    
    return {
        "success": True,
        "metric": metric,
        "column": column,
        "value": result_value,
        "formatted_value": formatted,
        "row_count": row_count,
        "filtered_rows": len(df),
        "evidence": {
            "dataset_id": dataset_id,
            "dataset_name": ds_info.get("name", "Unknown"),
            "calculation": f"{metric.upper()}({column})",
            "filters": filters or [],
        },
    }


# ═══════════════════════════════════════════════════════════════
# COMPARE PERIODS
# ═══════════════════════════════════════════════════════════════

def compare_periods(
    dataset_id: str,
    company_id: str,
    column: str,
    aggregation: str,
    date_column: str,
    current_start: str,
    current_end: str,
    previous_start: str,
    previous_end: str,
) -> Dict[str, Any]:
    """
    Compare a metric between two time periods.
    
    Returns current value, previous value, absolute change, and percentage change.
    """
    supabase = _get_supabase_client()
    if not supabase:
        return {"success": False, "error": {"code": "SERVICE_UNAVAILABLE", "message": "Analytics service not connected"}}
    
    ds_info = _get_dataset_info(supabase, dataset_id, company_id)
    storage_path = ds_info.get("storage_path")
    if not storage_path:
        return {"success": False, "error": {"code": "NO_STORAGE", "message": "Dataset has no associated file"}}
    
    df = _load_dataset_from_storage(company_id, dataset_id, storage_path)
    
    # Validate
    try:
        _validate_column(df, column, aggregation)
        if date_column not in df.columns:
            raise ValueError(f"Date column '{date_column}' not found")
    except ValueError as e:
        return {"success": False, "error": {"code": "INVALID_INPUT", "message": str(e)}}
    
    # Parse dates
    try:
        dates = pd.to_datetime(df[date_column], errors="coerce")
    except Exception:
        return {"success": False, "error": {"code": "INVALID_DATE", "message": f"Could not parse dates in column '{date_column}'"}}
    
    # Split into periods
    current_mask = (dates >= pd.to_datetime(current_start)) & (dates <= pd.to_datetime(current_end))
    previous_mask = (dates >= pd.to_datetime(previous_start)) & (dates <= pd.to_datetime(previous_end))
    
    current_df = df[current_mask]
    previous_df = df[previous_mask]
    
    # Calculate aggregation for each period
    def _agg(data, col, agg):
        c = data[col].dropna()
        if agg == "sum":
            return float(c.sum())
        elif agg == "average":
            return round(float(c.mean()), 4)
        elif agg == "count":
            return int(len(c))
        elif agg == "distinct_count":
            return int(c.nunique())
        elif agg == "min":
            return float(c.min()) if len(c) > 0 else 0
        elif agg == "max":
            return float(c.max()) if len(c) > 0 else 0
        return 0
    
    current_value = _agg(current_df, column, aggregation)
    previous_value = _agg(previous_df, column, aggregation)
    
    # Calculate change
    absolute_change = current_value - previous_value
    percentage_change = round((absolute_change / previous_value * 100), 1) if previous_value != 0 else 0
    
    return {
        "success": True,
        "metric": aggregation,
        "column": column,
        "current_period": {
            "start": current_start,
            "end": current_end,
            "value": current_value,
            "row_count": len(current_df),
        },
        "previous_period": {
            "start": previous_start,
            "end": previous_end,
            "value": previous_value,
            "row_count": len(previous_df),
        },
        "absolute_change": absolute_change,
        "percentage_change": percentage_change,
        "evidence": {
            "dataset_id": dataset_id,
            "dataset_name": ds_info.get("name", "Unknown"),
            "calculation": f"{aggregation.upper()}({column})",
            "periods": {
                "current": f"{current_start} to {current_end}",
                "previous": f"{previous_start} to {previous_end}",
            },
        },
    }


# ═══════════════════════════════════════════════════════════════
# ANALYZE DIMENSION
# ═══════════════════════════════════════════════════════════════

def analyze_dimension(
    dataset_id: str,
    company_id: str,
    metric_column: str,
    dimension_column: str,
    aggregation: str,
    filters: Optional[List[Dict]] = None,
    date_column: Optional[str] = None,
    date_start: Optional[str] = None,
    date_end: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Analyze a metric broken down by a categorical dimension.
    
    Example: Revenue by Region, Orders by Channel
    """
    supabase = _get_supabase_client()
    if not supabase:
        return {"success": False, "error": {"code": "SERVICE_UNAVAILABLE", "message": "Analytics service not connected"}}
    
    ds_info = _get_dataset_info(supabase, dataset_id, company_id)
    storage_path = ds_info.get("storage_path")
    if not storage_path:
        return {"success": False, "error": {"code": "NO_STORAGE", "message": "Dataset has no associated file"}}
    
    df = _load_dataset_from_storage(company_id, dataset_id, storage_path)
    
    # Validate
    try:
        _validate_column(df, metric_column, aggregation)
        if dimension_column not in df.columns:
            raise ValueError(f"Dimension column '{dimension_column}' not found")
    except ValueError as e:
        return {"success": False, "error": {"code": "INVALID_INPUT", "message": str(e)}}
    
    # Apply filters
    df = _apply_filters(df, filters)
    df = _apply_date_filter(df, date_column, date_start, date_end)
    
    # Group by dimension and aggregate
    results = []
    
    for dim_value, group in df.groupby(dimension_column):
        col = group[metric_column].dropna()
        
        if aggregation == "sum":
            value = float(col.sum())
        elif aggregation == "average":
            value = round(float(col.mean()), 4)
        elif aggregation == "count":
            value = int(len(col))
        elif aggregation == "distinct_count":
            value = int(col.nunique())
        elif aggregation == "min":
            value = float(col.min()) if len(col) > 0 else 0
        elif aggregation == "max":
            value = float(col.max()) if len(col) > 0 else 0
        else:
            value = 0
        
        results.append({
            "dimension": str(dim_value),
            "value": value,
            "row_count": len(group),
        })
    
    # Sort by value descending
    results.sort(key=lambda x: x["value"], reverse=True)
    
    # Calculate total and percentages
    total = sum(r["value"] for r in results)
    for r in results:
        r["percentage"] = round(r["value"] / total * 100, 1) if total > 0 else 0
    
    return {
        "success": True,
        "metric": aggregation,
        "metric_column": metric_column,
        "dimension_column": dimension_column,
        "total": total,
        "dimensions": results,
        "row_count": len(df),
        "evidence": {
            "dataset_id": dataset_id,
            "dataset_name": ds_info.get("name", "Unknown"),
            "calculation": f"{aggregation.upper()}({metric_column}) BY {dimension_column}",
            "filters": filters or [],
        },
    }
