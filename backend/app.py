import csv
import io
import os
import re
from datetime import date
from pathlib import Path

import pyodbc
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, field_validator

load_dotenv()

app = FastAPI(title="OM Pricing Input Generator")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SQL_DIR = Path(__file__).parent / "sql"


class QueryParams(BaseModel):
    report_date: date = date(2025, 12, 31)
    lgd: float = 0.4852
    funding_rate_spread: float = 0.0050
    funding_rate_fallback: float = 0.0650
    hurdle_rate: float = 0.20
    tax_rate: float = 0.2700
    liquidity_premium: float = 0.0000
    operating_cost_pct: float = 0.093
    cap_base_rate: float = 0.1250
    default_lgd: float = 0.6058
    default_int_rate: float = 0.25
    default_term: int = 6
    group_name: str = "MICRO_LOANS"
    product_desc: str = "TERM_LOAN_SECURED"

    @field_validator("group_name", "product_desc")
    @classmethod
    def validate_safe_string(cls, v: str) -> str:
        if not re.match(r"^[A-Za-z0-9_\- ]+$", v):
            raise ValueError(
                "Only alphanumeric characters, underscores, hyphens, and spaces allowed"
            )
        if len(v) > 50:
            raise ValueError("Maximum 50 characters")
        return v


def get_connection():
    conn_str = (
        "DRIVER={ODBC Driver 17 for SQL Server};"
        f"SERVER={os.getenv('DB_SERVER')},{os.getenv('DB_PORT')};"
        f"DATABASE={os.getenv('DB_DATABASE')};"
        f"UID={os.getenv('DB_USERNAME')};"
        f"PWD={os.getenv('DB_PASSWORD')};"
        "Encrypt=yes;"
        "TrustServerCertificate=yes;"
    )
    return pyodbc.connect(conn_str, timeout=30)


def build_query(params: QueryParams) -> str:
    query_body = (SQL_DIR / "pricing_query.sql").read_text(encoding="utf-8")

    declares = f"""\
DECLARE @ReportDate          DATE            = '{params.report_date.isoformat()}'
DECLARE @LGD                 DECIMAL(8,5)    = {params.lgd}
DECLARE @FundingRateSpread   DECIMAL(8,5)    = {params.funding_rate_spread}
DECLARE @FundingRateFallback DECIMAL(8,5)    = {params.funding_rate_fallback}
DECLARE @HurdleRate          DECIMAL(8,5)    = {params.hurdle_rate}
DECLARE @TaxRate             DECIMAL(8,5)    = {params.tax_rate}
DECLARE @LiquidityPremium    DECIMAL(8,5)    = {params.liquidity_premium}
DECLARE @OperatingCostPct    DECIMAL(8,5)    = {params.operating_cost_pct}
DECLARE @CapBaseRate         DECIMAL(8,5)    = {params.cap_base_rate}
DECLARE @DefaultLGD          DECIMAL(8,5)    = {params.default_lgd}
DECLARE @DefaultIntRate      DECIMAL(8,5)    = {params.default_int_rate}
DECLARE @DefaultTerm         INT             = {params.default_term}
DECLARE @GroupName           VARCHAR(50)     = '{params.group_name}'
DECLARE @ProductDesc         VARCHAR(50)     = '{params.product_desc}';

"""
    return declares + query_body


def execute_query(params: QueryParams):
    sql = build_query(params)
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(sql)

        raw_columns = [desc[0] for desc in cursor.description]

        # Make duplicate column names unique by appending a suffix
        seen = {}
        columns = []
        for col in raw_columns:
            if col in seen:
                seen[col] += 1
                columns.append(f"{col}_{seen[col]}")
            else:
                seen[col] = 0
                columns.append(col)

        rows = cursor.fetchall()
        cursor.close()
        return columns, rows
    finally:
        conn.close()


@app.post("/api/run-query")
async def run_query(params: QueryParams):
    try:
        columns, rows = execute_query(params)
        data = []
        for row in rows:
            data.append(
                {
                    col: (str(val) if val is not None else None)
                    for col, val in zip(columns, row)
                }
            )
        return {"columns": columns, "rows": data, "row_count": len(data)}
    except pyodbc.Error as e:
        raise HTTPException(status_code=500, detail=f"Database error: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/export-csv")
async def export_csv(params: QueryParams):
    try:
        columns, rows = execute_query(params)

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(columns)
        for row in rows:
            writer.writerow([str(val) if val is not None else "" for val in row])

        output.seek(0)
        filename = f"pricing_output_{params.report_date.isoformat()}.csv"
        return StreamingResponse(
            io.BytesIO(output.getvalue().encode("utf-8")),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    except pyodbc.Error as e:
        raise HTTPException(status_code=500, detail=f"Database error: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
