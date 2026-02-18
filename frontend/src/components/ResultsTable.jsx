export default function ResultsTable({ columns, rows, rowCount, onExportCsv }) {
  return (
    <div className="results-section">
      <div className="results-header">
        <h2>Results</h2>
        <div className="results-actions">
          <span className="row-count">{rowCount} row{rowCount !== 1 ? 's' : ''}</span>
          <button className="export-button" onClick={onExportCsv}>
            Export CSV
          </button>
        </div>
      </div>
      <div className="table-wrapper">
        <table className="results-table">
          <thead>
            <tr>
              {columns.map((col, i) => (
                <th key={i}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIdx) => (
              <tr key={rowIdx}>
                {columns.map((col, colIdx) => (
                  <td key={colIdx}>{row[col] ?? ''}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
