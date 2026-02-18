# OM Pricing Input Generator

A web application that provides a user-friendly interface for executing the **Micro Loans Grouped Pricing Tool Upload** SQL query against SQL Server, without needing SSMS.

## Architecture

- **Backend** - Python FastAPI server that connects to SQL Server via `pyodbc` and executes the parameterised pricing query
- **Frontend** - React (Vite) single-page application with a parameter input form, results table, and CSV export

## Prerequisites

- Python 3.10+
- Node.js 18+
- ODBC Driver 17 for SQL Server ([download](https://learn.microsoft.com/en-us/sql/connect/odbc/download-odbc-driver-for-sql-server))
- Network access to the SQL Server instance

## Project Structure

```
om-pricing_input_generator/
├── backend/
│   ├── app.py                 # FastAPI application
│   ├── requirements.txt       # Python dependencies
│   ├── .env                   # Database credentials (not committed)
│   └── sql/
│       └── pricing_query.sql  # SQL query template (CTEs + SELECT)
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── App.css
│       └── components/
│           ├── ParameterForm.jsx
│           └── ResultsTable.jsx
├── .gitignore
└── README.md
```

## Setup

### 1. Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt
```

Configure database credentials in `backend/.env`:

```
DB_SERVER=192.168.0.54
DB_DATABASE=Moodys
DB_USERNAME=APRadmin
DB_PASSWORD=CreditRisk@123
DB_PORT=2866
```

Start the API server:

```bash
uvicorn app:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

The app opens at **http://localhost:5173**. The Vite dev server proxies `/api/*` requests to the backend on port 8000.

## Usage

1. Adjust the query parameters in the input form (report date, LGD, funding rates, etc.)
2. Click **Run Query** to execute the pricing query
3. Review results in the data table
4. Click **Export CSV** to download the results

## Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| Report Date | date | 2025-12-31 | Reporting date for the analysis |
| LGD | decimal | 0.4852 | Loss Given Default rate |
| Funding Rate Spread | decimal | 0.0050 | Spread above swap rate |
| Funding Rate Fallback | decimal | 0.0650 | Refinitiv rate fallback |
| Hurdle Rate | decimal | 0.20 | Minimum required return |
| Tax Rate | decimal | 0.2700 | Corporate tax rate |
| Liquidity Premium | decimal | 0.0000 | Liquidity premium |
| Operating Cost % | decimal | 0.093 | Operating cost % of exposure |
| Cap Base Rate | decimal | 0.1250 | Capitalisation base rate |
| Default LGD | decimal | 0.6058 | Fallback LGD if missing |
| Default Interest Rate | decimal | 0.25 | Fallback interest rate |
| Default Term | integer | 6 | Fallback remaining term (months) |
| Group Name | string | MICRO_LOANS | Grouping label |
| Product Description | string | TERM_LOAN_SECURED | Product type label |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/run-query` | Execute query, return JSON results |
| POST | `/api/export-csv` | Execute query, return CSV file download |

Both endpoints accept a JSON body with the parameter fields listed above.
