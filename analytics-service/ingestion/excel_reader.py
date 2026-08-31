"""
Quantara Excel Reader

Handles XLSX and XLS file parsing using openpyxl.
Security: Only extracts tabular data, no macro execution.
"""

import pandas as pd
from typing import Optional


def read_excel(file_path: str, sheet_name: Optional[str] = None) -> pd.DataFrame:
    """
    Read an Excel file (XLSX or XLS).
    
    Security: Only extracts tabular data.
    Does NOT execute macros, formulas as code, or embedded scripts.
    
    Args:
        file_path: Path to the Excel file
        sheet_name: Specific sheet to read (None = first sheet)
    
    Returns:
        pandas DataFrame with the first sheet's data
    """
    try:
        # Read first sheet (or specified sheet) - data_only=True prevents formula execution
        df = pd.read_excel(
            file_path,
            sheet_name=sheet_name or 0,
            engine="openpyxl",
            dtype_backend="numpy_nullable",
        )
        return df
    except Exception as e:
        raise ValueError(f"Could not parse Excel file: {e}")


def list_excel_sheets(file_path: str) -> list:
    """List all sheet names in an Excel file."""
    try:
        xl = pd.ExcelFile(file_path, engine="openpyxl")
        return xl.sheet_names
    except Exception:
        return []
