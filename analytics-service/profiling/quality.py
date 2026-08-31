"""
Quantara Data Quality Engine

Implements deterministic data quality scoring.
All calculations are based on actual data - never fabricated.
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List


def calculate_quality_score(df: pd.DataFrame, columns: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Calculate a deterministic data quality score.
    
    Components:
    - Completeness: % of non-null values
    - Validity: % of values that match expected patterns
    - Uniqueness: % of unique values (for ID columns)
    - Consistency: % of consistent data types
    
    Returns dict with overall_score and breakdown.
    """
    issues = []
    
    # ── Completeness ──
    total_cells = df.shape[0] * df.shape[1]
    non_null_cells = df.notna().sum().sum()
    completeness = round(non_null_cells / total_cells * 100, 1) if total_cells > 0 else 100
    
    # Track missing value issues
    for col_info in columns:
        if col_info["null_percentage"] > 50:
            issues.append({
                "type": "critical",
                "column": col_info["column_name"],
                "message": f"Column '{col_info['column_name']}' has {col_info['null_percentage']}% missing values",
                "detail": f"{col_info['null_count']} of {df.shape[0]} values are null",
            })
        elif col_info["null_percentage"] > 10:
            issues.append({
                "type": "warning",
                "column": col_info["column_name"],
                "message": f"Column '{col_info['column_name']}' has {col_info['null_percentage']}% missing values",
                "detail": f"{col_info['null_count']} of {df.shape[0]} values are null",
            })
    
    # ── Validity ──
    validity_scores = []
    for col_info in columns:
        col_name = col_info["column_name"]
        col = df[col_name]
        valid = col.dropna()
        
        if len(valid) == 0:
            validity_scores.append(100)
            continue
        
        validity = 100.0
        
        # Check for negative quantities
        if col_info["business_role"] == "quantity" or col_info["semantic_type"] == "quantity":
            negatives = (valid < 0).sum()
            if negatives > 0:
                pct = round(negatives / len(valid) * 100, 1)
                issues.append({
                    "type": "warning",
                    "column": col_name,
                    "message": f"{negatives} negative values in quantity column '{col_name}'",
                    "detail": f"{pct}% of values are negative",
                })
                validity -= min(pct * 2, 30)
        
        # Check for negative revenue/currency
        if col_info["business_role"] in ("revenue", "cost", "price") or col_info["semantic_type"] == "currency":
            negatives = (valid < 0).sum()
            if negatives > len(valid) * 0.1:  # More than 10% negatives is suspicious
                pct = round(negatives / len(valid) * 100, 1)
                issues.append({
                    "type": "warning",
                    "column": col_name,
                    "message": f"Unexpected negative values in '{col_name}'",
                    "detail": f"{pct}% of values are negative",
                })
                validity -= 10
        
        # Check for impossible percentages
        if col_info["semantic_type"] == "percentage" or col_info["business_role"] == "discount":
            out_of_range = ((valid < -100) | (valid > 100)).sum()
            if out_of_range > 0:
                issues.append({
                    "type": "warning",
                    "column": col_name,
                    "message": f"{out_of_range} values outside 0-100% range in '{col_name}'",
                    "detail": f"Found values outside expected percentage range",
                })
                validity -= min(out_of_range / len(valid) * 100, 20)
        
        # Check for invalid dates
        if col_info["semantic_type"] == "date":
            try:
                dates = pd.to_datetime(valid, errors="coerce")
                invalid_dates = dates.isna().sum()
                if invalid_dates > 0:
                    pct = round(invalid_dates / len(valid) * 100, 1)
                    issues.append({
                        "type": "warning",
                        "column": col_name,
                        "message": f"{invalid_dates} invalid dates in '{col_name}'",
                        "detail": f"{pct}% of values could not be parsed as dates",
                    })
                    validity -= min(pct * 2, 20)
            except Exception:
                pass
        
        # Check for invalid emails
        if col_info["semantic_type"] == "email":
            email_pattern = r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"
            try:
                invalid_emails = ~valid.astype(str).str.match(email_pattern)
                invalid_count = invalid_emails.sum()
                if invalid_count > 0:
                    pct = round(invalid_count / len(valid) * 100, 1)
                    issues.append({
                        "type": "warning",
                        "column": col_name,
                        "message": f"{invalid_count} invalid email addresses in '{col_name}'",
                        "detail": f"{pct}% of values don't match email format",
                    })
                    validity -= min(pct, 15)
            except Exception:
                pass
        
        validity_scores.append(max(validity, 0))
    
    validity = round(np.mean(validity_scores), 1) if validity_scores else 100
    
    # ── Uniqueness ──
    uniqueness_scores = []
    for col_info in columns:
        if col_info["semantic_type"] == "identifier" or col_info["business_role"] in ("order_id", "customer_id", "product_id"):
            col = df[col_info["column_name"]].dropna()
            if len(col) > 0:
                dup_count = col.duplicated().sum()
                dup_pct = round(dup_count / len(col) * 100, 1)
                uniqueness = 100 - dup_pct
                uniqueness_scores.append(uniqueness)
                
                if dup_pct > 0:
                    issues.append({
                        "type": "warning" if dup_pct < 5 else "critical",
                        "column": col_info["column_name"],
                        "message": f"{dup_count} duplicate values in identifier column '{col_info['column_name']}'",
                        "detail": f"{dup_pct}% of values are duplicates",
                    })
    
    # Also check overall row uniqueness
    row_dups = df.duplicated().sum()
    if row_dups > 0:
        dup_pct = round(row_dups / len(df) * 100, 1)
        issues.append({
            "type": "warning" if dup_pct < 5 else "critical",
            "column": "_rows",
            "message": f"{row_dups} duplicate rows detected",
            "detail": f"{dup_pct}% of rows are exact duplicates",
        })
        uniqueness_scores.append(100 - dup_pct)
    
    uniqueness = round(np.mean(uniqueness_scores), 1) if uniqueness_scores else 100
    
    # ── Consistency ──
    consistency_scores = []
    for col_info in columns:
        col_name = col_info["column_name"]
        col = df[col_name].dropna()
        
        if len(col) == 0:
            consistency_scores.append(100)
            continue
        
        # Check for mixed types in object columns
        if pd.api.types.is_object_dtype(df[col_name]):
            types = col.apply(type).nunique()
            if types > 1:
                consistency_scores.append(80)
                issues.append({
                    "type": "warning",
                    "column": col_name,
                    "message": f"Mixed data types detected in '{col_name}'",
                    "detail": f"Found {types} different data types in column",
                })
            else:
                consistency_scores.append(100)
        else:
            consistency_scores.append(100)
    
    consistency = round(np.mean(consistency_scores), 1) if consistency_scores else 100
    
    # ── Overall Score ──
    # Weighted average: Completeness 40%, Validity 30%, Uniqueness 15%, Consistency 15%
    overall_score = round(
        completeness * 0.4 + validity * 0.3 + uniqueness * 0.15 + consistency * 0.15,
        1
    )
    
    return {
        "overall_score": overall_score,
        "completeness": completeness,
        "validity": validity,
        "uniqueness": uniqueness,
        "consistency": consistency,
        "issues": issues,
    }
