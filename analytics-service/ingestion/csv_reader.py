"""
Quantara CSV Reader

Handles CSV file parsing with encoding detection and error handling.
"""

import pandas as pd
from typing import Optional


def read_csv(file_path: str, encoding: Optional[str] = None) -> pd.DataFrame:
    """
    Read a CSV file with automatic encoding detection.
    
    Tries common encodings in order:
    1. utf-8
    2. latin-1 (iso-8859-1)
    3. cp1252 (Windows)
    4. utf-16
    
    Returns a pandas DataFrame.
    Raises ValueError if the file cannot be parsed.
    """
    encodings = [encoding or "utf-8", "latin-1", "cp1252", "utf-16"]
    
    last_error = None
    for enc in encodings:
        try:
            df = pd.read_csv(
                file_path,
                encoding=enc,
                dtype_backend="numpy_nullable",
                on_bad_lines="warn",
            )
            return df
        except (UnicodeDecodeError, pd.errors.ParserError) as e:
            last_error = e
            continue
    
    raise ValueError(
        f"Could not parse CSV file. Tried encodings: {encodings}. "
        f"Last error: {last_error}"
    )
