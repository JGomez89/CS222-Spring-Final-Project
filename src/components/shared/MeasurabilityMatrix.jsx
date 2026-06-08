export function MeasurabilityMatrix({ rows = [], onAction, compact = false }) {
  const captureColor = {
    well: 'var(--tnx-success-text)',
    partial: 'var(--tnx-warn-text)',
    poor: 'var(--tnx-danger-text)'
  };

  return (
    <div className="overflow-x-auto rounded border" style={{ borderColor: 'var(--tnx-border)' }}>
      <table className="w-full text-left text-[11px]">
        <thead style={{ background: 'var(--tnx-group-header)' }}>
          <tr>
            <th className="px-3 py-2 font-medium">Variable</th>
            <th className="px-3 py-2 font-medium">Category</th>
            <th className="px-3 py-2 font-medium">Capture</th>
            <th className="px-3 py-2 font-medium">Rationale</th>
            {!compact && <th className="px-3 py-2 font-medium">Action</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.variable}-${index}`} className="border-t" style={{ borderColor: 'var(--tnx-border-light)' }}>
              <td className="px-3 py-2">{row.variable}</td>
              <td className="px-3 py-2" style={{ color: 'var(--tnx-text-secondary)' }}>{row.category}</td>
              <td className="px-3 py-2 font-medium" style={{ color: captureColor[row.capture] || 'inherit' }}>
                {row.capture === 'well' && '🟢 Well captured'}
                {row.capture === 'partial' && '🟡 Partial'}
                {row.capture === 'poor' && '🔴 Poorly captured'}
              </td>
              <td className="px-3 py-2" style={{ color: 'var(--tnx-text-secondary)' }}>{row.rationale}</td>
              {!compact && onAction && (
                <td className="px-3 py-2">
                  {row.capture !== 'well' && (
                    <div className="flex gap-2">
                      <button type="button" className="text-[10px] underline" style={{ color: 'var(--tnx-text-link)' }} onClick={() => onAction(index, 'proxy')}>
                        Add proxy
                      </button>
                      <button type="button" className="text-[10px] underline" style={{ color: 'var(--tnx-text-link)' }} onClick={() => onAction(index, 'limitation')}>
                        Flag limitation
                      </button>
                    </div>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
