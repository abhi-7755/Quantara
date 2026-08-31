"""
Quantara Schema Detection

Detects semantic types and business roles for dataset columns.
Uses deterministic heuristics based on column names, dtypes, and value patterns.
"""

import re
import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional
from profiling.quality import calculate_quality_score


# ── Semantic Type Detection ──

# Keywords for semantic type detection
SEMANTIC_KEYWORDS = {
    "identifier": {
        "names": ["id", "_id", "key", "code", "number", "num", "ref"],
        "suffixes": ["_id", "_key", "_code", "_no", "_num"],
        "confidence_boost": 0.8,
    },
    "date": {
        "names": ["date", "day", "month", "year", "time", "timestamp", "created", "updated", "start", "end"],
        "suffixes": ["_date", "_at", "_time", "_day"],
        "dtypes": ["datetime64", "datetime64[ns]", "datetime64[ns, UTC]"],
        "confidence_boost": 0.9,
    },
    "currency": {
        "names": ["revenue", "price", "cost", "amount", "total", "sum", "value", "income", "expense", "salary", "wage", "fee", "charge", "payment", "bill", "discount", "margin", "profit", "loss"],
        "suffixes": ["_amount", "_price", "_cost", "_revenue", "_value", "_total", "_sum"],
        "confidence_boost": 0.85,
    },
    "percentage": {
        "names": ["percent", "rate", "ratio", "discount", "margin", "growth", "change", "rate"],
        "suffixes": ["_pct", "_percent", "_rate", "_ratio", "_growth"],
        "confidence_boost": 0.8,
    },
    "quantity": {
        "names": ["quantity", "qty", "count", "volume", "units", "items", "stock", "inventory"],
        "suffixes": ["_qty", "_count", "_volume", "_units"],
        "confidence_boost": 0.8,
    },
    "email": {
        "names": ["email", "e-mail", "mail"],
        "suffixes": ["_email", "_mail"],
        "pattern": r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$",
        "confidence_boost": 0.95,
    },
    "location": {
        "names": ["address", "city", "state", "country", "region", "zip", "postal", "location", "place", "area", "zone"],
        "suffixes": ["_address", "_city", "_state", "_country", "_region", "_zip"],
        "confidence_boost": 0.7,
    },
    "category": {
        "names": ["category", "type", "segment", "channel", "group", "class", "tier", "level"],
        "suffixes": ["_type", "_category", "_segment", "_channel", "_group"],
        "confidence_boost": 0.7,
    },
    "boolean": {
        "names": ["is", "has", "was", "can", "should", "will", "flag", "active", "enabled", "deleted"],
        "suffixes": ["_flag", "_active", "_enabled"],
        "dtypes": ["bool"],
        "confidence_boost": 0.85,
    },
}

# ── Business Role Detection ──

BUSINESS_ROLE_KEYWORDS = {
    "revenue": ["revenue", "sales", "income", "total_revenue", "gross_revenue", "net_revenue", "turnover"],
    "cost": ["cost", "expense", "spend", "expenditure", "outflow"],
    "profit": ["profit", "margin", "net_profit", "gross_profit", "ebitda"],
    "quantity": ["quantity", "qty", "units", "items", "volume", "count"],
    "order_id": ["order_id", "orderid", "order_number", "order_no"],
    "customer_id": ["customer_id", "cust_id", "client_id", "user_id", "account_id"],
    "product_id": ["product_id", "prod_id", "item_id", "sku"],
    "date": ["date", "order_date", "transaction_date", "created_date", "timestamp"],
    "region": ["region", "territory", "area", "zone", "location"],
    "category": ["category", "segment", "channel", "type", "group"],
    "discount": ["discount", "discount_pct", "discount_rate"],
    "price": ["price", "unit_price", "list_price", "selling_price"],
}


def detect_semantic_type(column_name: str, dtype: str, sample_values: pd.Series) -> Dict[str, Any]:
    """
    Detect the semantic type of a column using heuristics.
    
    Returns:
        Dict with semantic_type and confidence
    """
    col_lower = column_name.lower().strip()
    dtype_str = str(dtype).lower()
    
    best_match = "unknown"
    best_confidence = 0.3
    
    for sem_type, config in SEMANTIC_KEYWORDS.items():
        confidence = 0.0
        
        # Check dtype match
        if "dtypes" in config:
            if any(d in dtype_str for d in config["dtypes"]):
                confidence = max(confidence, 0.6)
        
        # Check name match
        if "names" in config:
            if col_lower in config["names"] or any(n in col_lower for n in config["names"]):
                confidence = max(confidence, 0.7)
        
        # Check suffix match
        if "suffixes" in config:
            if any(col_lower.endswith(s) for s in config["suffixes"]):
                confidence = max(confidence, 0.75)
        
        # Check pattern match (for email)
        if "pattern" in config and confidence < 0.5:
            try:
                sample_str = sample_values.dropna().astype(str).head(20)
                if len(sample_str) > 0:
                    matches = sample_str.str.match(config["pattern"])
                    if matches.mean() > 0.8:
                        confidence = max(confidence, 0.9)
            except Exception:
                pass
        
        # Apply confidence boost
        if confidence > 0:
            confidence = min(confidence + config.get("confidence_boost", 0) * 0.3, 1.0)
        
        if confidence > best_confidence:
            best_confidence = confidence
            best_match = sem_type
    
    return {
        "semanticType": best_match,
        "confidence": round(best_confidence, 2),
    }


def detect_business_role(column_name: str, semantic_type: str) -> Dict[str, Any]:
    """
    Detect the business role of a column.
    
    Returns:
        Dict with business_role and confidence
    """
    col_lower = column_name.lower().strip()
    
    best_match = "unknown"
    best_confidence = 0.3
    
    for role, keywords in BUSINESS_ROLE_KEYWORDS.items():
        confidence = 0.0
        
        # Exact match
        if col_lower in keywords:
            confidence = 0.95
        # Partial match
        elif any(kw in col_lower for kw in keywords):
            confidence = 0.75
        
        # Boost confidence if semantic type aligns
        if role == "revenue" and semantic_type == "currency":
            confidence = min(confidence + 0.15, 1.0)
        elif role == "quantity" and semantic_type == "quantity":
            confidence = min(confidence + 0.15, 1.0)
        elif role == "date" and semantic_type == "date":
            confidence = min(confidence + 0.15, 1.0)
        elif role in ("order_id", "customer_id", "product_id") and semantic_type == "identifier":
            confidence = min(confidence + 0.1, 1.0)
        
        if confidence > best_confidence:
            best_confidence = confidence
            best_match = role
    
    return {
        "businessRole": best_match,
        "confidence": round(best_confidence, 2),
    }


def profile_dataset(df: pd.DataFrame, dataset_id: str, company_id: str) -> Dict[str, Any]:
    """
    Profile a pandas DataFrame and return comprehensive metadata.
    
    Returns dict with columns, quality_score, semantic_types, business_roles, etc.
    """
    columns = []
    semantic_types = {}
    business_roles = {}
    statistics = {}
    
    for col_name in df.columns:
        col = df[col_name]
        dtype = str(col.dtype)
        
        # Basic stats
        null_count = int(col.isna().sum())
        null_pct = round(null_count / len(df) * 100, 1) if len(df) > 0 else 0
        unique_count = int(col.nunique())
        unique_pct = round(unique_count / len(df) * 100, 1) if len(df) > 0 else 0
        
        # Sample values (limited, safe)
        sample_values = col.dropna().head(5).tolist()
        sample_values = [str(v)[:100] for v in sample_values]  # Truncate long values
        
        # Semantic type detection
        sem_result = detect_semantic_type(col_name, dtype, col)
        
        # Business role detection
        biz_result = detect_business_role(col_name, sem_result["semanticType"])
        
        # Column statistics
        col_stats = _compute_column_statistics(col, dtype, sem_result["semanticType"])
        
        column_info = {
            "column_name": col_name,
            "data_type": dtype,
            "semantic_type": sem_result["semanticType"],
            "semantic_confidence": sem_result["confidence"],
            "business_role": biz_result["businessRole"],
            "business_role_confidence": biz_result["confidence"],
            "null_count": null_count,
            "null_percentage": null_pct,
            "unique_count": unique_count,
            "unique_percentage": unique_pct,
            "sample_values": sample_values,
            "possible_sensitive": _detect_sensitive_column(col_name, sem_result["semanticType"]),
            "statistics": col_stats,
        }
        
        columns.append(column_info)
        semantic_types[col_name] = sem_result
        business_roles[col_name] = biz_result
        statistics[col_name] = col_stats
    
    # Quality score
    quality = calculate_quality_score(df, columns)
    
    # Dataset-level statistics
    dataset_stats = {
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "memory_usage_mb": round(df.memory_usage(deep=True).sum() / (1024 * 1024), 2),
        "duplicate_rows": int(df.duplicated().sum()),
        "duplicate_percentage": round(df.duplicated().sum() / len(df) * 100, 1) if len(df) > 0 else 0,
    }
    
    return {
        "success": True,
        "dataset_id": dataset_id,
        "row_count": len(df),
        "column_count": len(df.columns),
        "columns": columns,
        "quality_score": quality["overall_score"],
        "quality_breakdown": quality,
        "semantic_types": semantic_types,
        "business_roles": business_roles,
        "statistics": statistics,
        "dataset_statistics": dataset_stats,
        "issues": quality.get("issues", []),
    }


def _compute_column_statistics(col: pd.Series, dtype: str, semantic_type: str) -> Dict[str, Any]:
    """Compute statistics for a single column."""
    stats = {}
    
    # Numeric statistics
    if pd.api.types.is_numeric_dtype(col):
        valid = col.dropna()
        if len(valid) > 0:
            stats["min"] = float(valid.min())
            stats["max"] = float(valid.max())
            stats["mean"] = round(float(valid.mean()), 4)
            stats["median"] = round(float(valid.median()), 4)
            stats["std"] = round(float(valid.std()), 4) if len(valid) > 1 else 0
    
    # Date statistics
    if semantic_type == "date" or "datetime" in dtype:
        try:
            dates = pd.to_datetime(col.dropna(), errors="coerce").dropna()
            if len(dates) > 0:
                stats["min_date"] = str(dates.min().date())
                stats["max_date"] = str(dates.max().date())
                stats["date_range_days"] = (dates.max() - dates.min()).days
        except Exception:
            pass
    
    # Categorical statistics
    if pd.api.types.is_object_dtype(col) or semantic_type in ("category", "location"):
        valid = col.dropna()
        if len(valid) > 0:
            value_counts = valid.value_counts()
            stats["top_values"] = value_counts.head(5).to_dict()
            stats["cardinality"] = int(len(value_counts))
    
    # Boolean statistics
    if pd.api.types.is_bool_dtype(col) or semantic_type == "boolean":
        valid = col.dropna()
        if len(valid) > 0:
            stats["true_count"] = int(valid.sum())
            stats["false_count"] = int(len(valid) - valid.sum())
    
    return stats


def _detect_sensitive_column(column_name: str, semantic_type: str) -> bool:
    """Detect if a column might contain sensitive/PII data."""
    sensitive_names = ["email", "phone", "address", "ssn", "social", "password", "secret", "credit", "card"]
    col_lower = column_name.lower()
    
    if semantic_type == "email":
        return True
    if any(name in col_lower for name in sensitive_names):
        return True
    
    return False
