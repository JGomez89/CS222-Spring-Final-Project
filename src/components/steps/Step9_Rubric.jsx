import { Loader2, Wand2 } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import { useProposal } from '../../context/ProposalContext.jsx';
import { BinaryBadge } from '../shared/BinaryBadge.jsx';

export function Step9_Rubric() {
  const { state, updateField, markStepComplete } = useProposal();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function gradeProposal() {
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.post('/api/rubric/grade', {
        proposal: { sections: state.draft.sections },
        studyType: state.studyType
      });
      updateField('rubricGrades', data.grades || []);
      updateField('rubricSummary', data.summary || {});
      markStepComplete(9, 'Rubric graded');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Grading failed.');
    } finally {
      setLoading(false);
    }
  }

  const summary = state.rubricSummary;
  const failed = (state.rubricGrades || []).filter((g) => g.verdict === 'no');

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Rubric Grader</h2>
      <p className="mb-6 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
        Grade the proposal using a study-type-specific binary rubric.
      </p>

      <button
        type="button"
        className="mb-6 flex items-center gap-2 rounded px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        style={{ background: 'var(--tnx-blue)' }}
        disabled={loading || !Object.keys(state.draft.sections).length}
        onClick={gradeProposal}
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
        Grade proposal
      </button>

      {error ? (
        <p className="mb-4 text-sm" style={{ color: 'var(--tnx-danger-text)' }}>
          {error}
        </p>
      ) : null}

      {summary.total ? (
        <div
          className="mb-4 rounded-lg border px-4 py-3"
          style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
        >
          <span className="font-semibold">
            {summary.passed} / {summary.total} passed
          </span>
        </div>
      ) : null}

      {state.rubricGrades.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--tnx-border)' }}>
          <table className="w-full text-sm" style={{ background: 'var(--tnx-surface)' }}>
            <thead>
              <tr style={{ background: 'var(--tnx-group-header)' }}>
                <th className="px-3 py-2 text-left">Criterion</th>
                <th className="px-3 py-2 text-left">Category</th>
                <th className="px-3 py-2 text-left">Verdict</th>
                <th className="px-3 py-2 text-left">Evidence</th>
                <th className="px-3 py-2 text-left">Fix</th>
              </tr>
            </thead>
            <tbody>
              {state.rubricGrades.map((grade, i) => (
                <tr key={i} className="border-t" style={{ borderColor: 'var(--tnx-border-light)' }}>
                  <td className="px-3 py-2">{grade.criterion}</td>
                  <td className="px-3 py-2" style={{ color: 'var(--tnx-text-secondary)' }}>
                    {grade.category}
                  </td>
                  <td className="px-3 py-2">
                    <BinaryBadge verdict={grade.verdict} />
                  </td>
                  <td className="px-3 py-2 text-xs" style={{ color: 'var(--tnx-text-secondary)' }}>
                    {grade.evidence}
                  </td>
                  <td className="px-3 py-2 text-xs">{grade.suggestion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {failed.length > 0 ? (
        <button
          type="button"
          className="mt-4 rounded px-4 py-2 text-sm font-medium text-white"
          style={{ background: 'var(--tnx-teal)' }}
          onClick={() => {
            /* targeted revision could call proposal agent per section */
          }}
        >
          Apply all fixes ({failed.length} items)
        </button>
      ) : null}
    </div>
  );
}
