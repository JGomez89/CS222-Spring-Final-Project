import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { CodeChip } from '../../shared/CodeChip.jsx';
import { apiClient } from '../../../utils/api.js';

export function QueryBuilderGuide() {
  const { state, updateField } = useProposal();
  const [loading, setLoading] = useState(false);
  const pico = state.pico;

  const suggestCodes = async (criterion, fieldType) => {
    setLoading(true);
    try {
      const result = await apiClient.suggestCodes({ criterion, fieldType, pico });
      updateField('queryStructure', {
        ...state.queryStructure,
        [fieldType]: result.suggestions || []
      });
    } finally {
      setLoading(false);
    }
  };

  const buildStructure = () => {
    updateField('queryStructure', {
      cohortA: {
        mustHave: (state.cohortA?.inclusion || []).map((c) => c.text || c),
        cannotHave: (state.cohortA?.exclusion || []).map((c) => c.text || c)
      },
      cohortB: {
        mustHave: (state.cohortB?.inclusion || []).map((c) => c.text || c),
        cannotHave: (state.cohortB?.exclusion || []).map((c) => c.text || c)
      }
    });
  };

  return (
    <ToolShell title="Query Builder Guide" description="Translate plain-language criteria into TriNetX query structure.">
      <button type="button" onClick={buildStructure} className="mb-4 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        Build query structure
      </button>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-[11px] font-medium">Plain language — Cohort A</p>
          <ul className="text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
            {(state.cohortA?.inclusion || []).map((c, i) => <li key={i}>+ {c.text || c}</li>)}
          </ul>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-medium">TriNetX MUST HAVE</p>
          {(state.queryStructure?.cohortA?.mustHave || []).map((term, i) => (
            <p key={i} className="mb-1 text-[11px] mono">{term}</p>
          ))}
          <button type="button" onClick={() => suggestCodes(pico.exposure, 'exposure')} disabled={loading} className="mt-2 text-[10px] underline" style={{ color: 'var(--tnx-text-link)' }}>
            Suggest codes for exposure
          </button>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {(state.queryStructure?.exposure || []).map((chip, i) => (
          <CodeChip key={i} code={chip.code} system={chip.system} label={chip.label} captureQuality={chip.captureQuality} />
        ))}
      </div>
    </ToolShell>
  );
}
