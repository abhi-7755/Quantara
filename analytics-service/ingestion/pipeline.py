"""
Quantara Ingestion Pipeline

Processes uploaded files, profiles them, and returns structured results.
This is called by the Next.js API route after file upload to Supabase Storage.
"""

import os
import pandas as pd
from typing import Dict, Any, Optional

from ingestion.csv_reader import read_csv
from ingestion.excel_reader import read_excel
from profiling.schema import profile_dataset
from profiling.quality import calculate_quality_score


def process_dataset(
    file_path: str,
    file_type: str,
    dataset_id: str,
    company_id: str,
) -> Dict[str, Any]:
    """
    Process an uploaded dataset file.
    
    Steps:
    1. Parse the file (CSV/XLSX/XLS)
    2. Profile the dataset
    3. Calculate quality score
    4. Return structured results
    
    Returns dict with:
    - row_count
    - column_count
    - columns (list of column info)
    - quality_score
    - profiling data
    """
    # Step 1: Parse file
    df = _read_file(file_path, file_type)
    
    if df is None or df.empty:
        raise ValueError("File is empty or could not be parsed")
    
    # Step 2: Profile dataset
    profiling_result = profile_dataset(df, dataset_id, company_id)
    
    # Step 3: Return results
    return {
        "row_count": len(df),
        "column_count": len(df.columns),
        "columns": profiling_result.get("columns", []),
        "quality_score": profiling_result.get("quality_score", 0),
        "quality_breakdown": profiling_result.get("quality_breakdown", {}),
        "semantic_types": profiling_result.get("semantic_types", {}),
        "business_roles": profiling_result.get("business_roles", {}),
        "statistics": profiling_result.get("statistics", {}),
        "issues": profiling_result.get("issues", []),
    }


def _read_file(file_path: str, file_type: str) -> Optional[pd.DataFrame]:
    """Read a file based on its type."""
    file_type = file_type.lower().strip(".")
    
    if file_type == "csv":
        return read_csv(file_path)
    elif file_type in ("xlsx", "xls"):
        return read_excel(file_path)
    else:
        raise ValueError(f"Unsupported file type: {file_type}")
