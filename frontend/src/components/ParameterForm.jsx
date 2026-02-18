const PARAM_CONFIG = [
  {
    group: 'Report Settings',
    fields: [
      { key: 'report_date', label: 'Report Date', type: 'date', hint: 'Reporting date for the analysis' },
      { key: 'group_name', label: 'Group Name', type: 'text', hint: 'Grouping name (e.g. MICRO_LOANS)' },
      { key: 'product_desc', label: 'Product Description', type: 'text', hint: 'Product description (e.g. TERM_LOAN_SECURED)' },
    ],
  },
  {
    group: 'Risk Parameters',
    fields: [
      { key: 'lgd', label: 'LGD', type: 'number', step: 0.01, isPercent: true, hint: 'Loss Given Default rate' },
      { key: 'default_lgd', label: 'Default LGD', type: 'number', step: 0.01, isPercent: true, hint: 'Fallback LGD if missing' },
      { key: 'hurdle_rate', label: 'Hurdle Rate', type: 'number', step: 0.01, isPercent: true, hint: 'Minimum required return rate' },
    ],
  },
  {
    group: 'Funding Parameters',
    fields: [
      { key: 'funding_rate_spread', label: 'Funding Rate Spread', type: 'number', step: 0.01, isPercent: true, hint: 'Spread above swap rate' },
      { key: 'funding_rate_fallback', label: 'Funding Rate Fallback', type: 'number', step: 0.01, isPercent: true, hint: 'Refinitiv fallback if no date match' },
      { key: 'liquidity_premium', label: 'Liquidity Premium', type: 'number', step: 0.01, isPercent: true, hint: 'Liquidity premium rate' },
    ],
  },
  {
    group: 'Cost & Rate Parameters',
    fields: [
      { key: 'tax_rate', label: 'Tax Rate', type: 'number', step: 0.01, isPercent: true, hint: 'Corporate tax rate' },
      { key: 'cap_base_rate', label: 'Capitalisation Base Rate', type: 'number', step: 0.01, isPercent: true, hint: 'Capitalisation base rate' },
      { key: 'operating_cost_pct', label: 'Operating Cost', type: 'number', step: 0.01, isPercent: true, hint: 'Operating cost as % of exposure' },
    ],
  },
  {
    group: 'Default Values',
    fields: [
      { key: 'default_int_rate', label: 'Default Interest Rate', type: 'number', step: 0.01, isPercent: true, hint: 'Default interest rate if missing' },
      { key: 'default_term', label: 'Default Term (months)', type: 'integer', hint: 'Default remaining term in months' },
    ],
  },
]

export default function ParameterForm({ params, onChange, onRun, loading }) {
  const handleChange = (key, type, e) => {
    const raw = e.target.value
    if (type === 'date' || type === 'text') {
      onChange(key, raw)
    } else if (type === 'integer') {
      onChange(key, raw === '' ? '' : parseInt(raw, 10))
    } else {
      onChange(key, raw === '' ? '' : parseFloat(raw))
    }
  }

  return (
    <div className="parameter-form">
      <h2>Query Parameters</h2>
      <div className="param-groups">
        {PARAM_CONFIG.map((group) => (
          <fieldset key={group.group} className="param-group">
            <legend>{group.group}</legend>
            <div className="param-fields">
              {group.fields.map((field) => (
                <div key={field.key} className="param-field">
                  <label htmlFor={field.key}>
                    {field.label}
                    <span className="param-hint">{field.hint}</span>
                  </label>
                  <div className={field.isPercent ? 'input-with-suffix' : ''}>
                    <input
                      id={field.key}
                      type={field.type === 'integer' ? 'number' : field.type}
                      step={field.step || (field.type === 'integer' ? 1 : undefined)}
                      value={params[field.key]}
                      onChange={(e) => handleChange(field.key, field.type, e)}
                      disabled={loading}
                    />
                    {field.isPercent && <span className="input-suffix">%</span>}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <button
        className="run-button"
        onClick={onRun}
        disabled={loading}
      >
        {loading ? 'Running...' : 'Run Query'}
      </button>
    </div>
  )
}

export { PARAM_CONFIG }
