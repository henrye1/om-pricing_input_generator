import { useState } from 'react'
import ParameterForm, { PARAM_CONFIG } from './components/ParameterForm'
import ResultsTable from './components/ResultsTable'

// Defaults shown as whole-number percentages (e.g. 48.52 means 48.52%)
const DEFAULT_PARAMS = {
  report_date: '2025-12-31',
  lgd: 48.52,
  funding_rate_spread: 0.50,
  funding_rate_fallback: 6.50,
  hurdle_rate: 20,
  tax_rate: 27,
  liquidity_premium: 0,
  operating_cost_pct: 9.30,
  cap_base_rate: 12.50,
  default_lgd: 60.58,
  default_int_rate: 25,
  default_term: 6,
  group_name: 'MICRO_LOANS',
  product_desc: 'TERM_LOAN_SECURED',
}

// Build a set of all percent field keys for quick lookup
const PERCENT_KEYS = new Set(
  PARAM_CONFIG.flatMap((g) =>
    g.fields.filter((f) => f.isPercent).map((f) => f.key)
  )
)

export default function App() {
  const [params, setParams] = useState(DEFAULT_PARAMS)
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleParamChange = (key, value) => {
    setParams((prev) => ({ ...prev, [key]: value }))
  }

  // Convert display values to API values (divide percentages by 100)
  const buildApiParams = () => {
    const apiParams = { ...params }
    for (const key of PERCENT_KEYS) {
      const val = apiParams[key]
      apiParams[key] = val === '' ? 0 : val / 100
    }
    return apiParams
  }

  const handleRunQuery = async () => {
    setLoading(true)
    setError(null)
    setResults(null)
    try {
      const res = await fetch('/api/run-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildApiParams()),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Query execution failed')
      }
      const data = await res.json()
      setResults(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleExportCsv = async () => {
    try {
      const res = await fetch('/api/export-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildApiParams()),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'CSV export failed')
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `pricing_output_${params.report_date}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(e.message)
    }
  }

  // Compute metadata from results
  const metadata = results
    ? {
        rowCount: results.row_count,
        totalExposure: results.rows.reduce((sum, row) => {
          const val = parseFloat(row['Facility Amount'] || row['TOTAL_BALANCE'] || 0)
          return sum + (isNaN(val) ? 0 : val)
        }, 0),
      }
    : null

  return (
    <div className="app">
      <header className="app-header">
        <h1>OM Pricing Input Generator</h1>
        <p>Micro Loans Grouped Pricing Tool Upload</p>
      </header>

      <main className="app-main">
        <ParameterForm
          params={params}
          onChange={handleParamChange}
          onRun={handleRunQuery}
          loading={loading}
        />

        {error && (
          <div className="error-banner">
            <strong>Error:</strong> {error}
            <button className="error-dismiss" onClick={() => setError(null)}>
              Dismiss
            </button>
          </div>
        )}

        {loading && (
          <div className="loading-banner">
            Running query... This may take a moment.
          </div>
        )}

        {results && (
          <>
            {metadata && (
              <div className="metadata-bar">
                <div className="metadata-item">
                  <span className="metadata-label">Records</span>
                  <span className="metadata-value">{metadata.rowCount.toLocaleString()}</span>
                </div>
                <div className="metadata-item">
                  <span className="metadata-label">Total Exposure</span>
                  <span className="metadata-value">
                    R {metadata.totalExposure.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            )}
            <ResultsTable
              columns={results.columns}
              rows={results.rows}
              rowCount={results.row_count}
              onExportCsv={handleExportCsv}
            />
          </>
        )}
      </main>
    </div>
  )
}
