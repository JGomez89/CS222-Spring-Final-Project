import { useState, useEffect } from 'react';
import AgentStatus from '../shared/AgentStatus.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';

const CATEGORY_LABELS = {
  clinical: 'Clinical',
  methodological: 'Methodological',
  mechanistic: 'Mechanistic',
  userGenerated: 'Your Additions'
};

function CoverageIndicator({ keywords, pico }) {
  const clinical = keywords?.clinical || [];
  const coverage = {
    population: clinical.filter(
      (k) =>
        pico.population?.toLowerCase().includes(k.toLowerCase()) ||
        k.toLowerCase().includes('age') ||
        k.toLowerCase().includes('older')
    ).length,
    intervention: clinical.filter(
      (k) =>
        pico.intervention?.toLowerCase().includes(k.toLowerCase()) ||
        k.toLowerCase().includes(pico.intervention?.split(' ')[0]?.toLowerCase() || '')
    ).length,
    comparator: clinical.filter((k) =>
      pico.comparator?.toLowerCase().includes(k.toLowerCase())
    ).length,
    outcome: clinical.filter(
      (k) =>
        pico.outcome?.toLowerCase().includes(k.toLowerCase()) ||
        k.toLowerCase().includes('outcome') ||
        k.toLowerCase().includes('cardiovascular')
    ).length
  };

  const allCovered = Object.values(coverage).every((c) => c > 0);

  return (
    <div className={`coverage-indicator ${allCovered ? 'good' : 'incomplete'}`}>
      <p className="coverage-indicator-title">PICO Coverage</p>
      <div className="coverage-items">
        {Object.entries(coverage).map(([element, count]) => (
          <span
            key={element}
            className={`coverage-item ${count > 0 ? 'covered' : 'missing'}`}
          >
            {element}: {count > 0 ? '✓' : '—'}
          </span>
        ))}
      </div>
      {!allCovered && (
        <p className="coverage-warning">
          Some PICO elements may lack keywords. Consider refining after novelty search.
        </p>
      )}
    </div>
  );
}

function KeywordCategory({
  category,
  label,
  keywords = [],
  editMode,
  onChange,
  placeholder
}) {
  const displayLabel = label || CATEGORY_LABELS[category] || category;

  return (
    <div className="keyword-category">
      <h4 className="keyword-category-label">{displayLabel}</h4>
      {editMode ? (
        <textarea
          value={keywords.join(', ')}
          onChange={(e) =>
            onChange(
              e.target.value
                .split(',')
                .map((k) => k.trim())
                .filter(Boolean)
            )
          }
          placeholder={placeholder || 'Enter keywords separated by commas'}
          className="keyword-textarea"
          rows={3}
        />
      ) : (
        <div className="keyword-pills">
          {keywords.length > 0 ? (
            keywords.map((kw, i) => (
              <span key={`${category}-${i}`} className="keyword-pill">
                {kw}
              </span>
            ))
          ) : (
            <p className="keyword-empty-state">No keywords in this category yet</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function KeywordPanel({ keywords, keywordStatus, keywordError, pico, onSave }) {
  const [editMode, setEditMode] = useState(false);
  const [tempKeywords, setTempKeywords] = useState(keywords);

  useEffect(() => {
    if (!editMode) {
      setTempKeywords(keywords);
    }
  }, [keywords, editMode]);

  if (keywordStatus === 'extracting') {
    return (
      <div className="keyword-panel">
        <AgentStatus message="Extracting keywords from PICO…" />
      </div>
    );
  }

  const hasKeywords =
    (keywords?.clinical?.length || 0) +
      (keywords?.methodological?.length || 0) +
      (keywords?.mechanistic?.length || 0) >
    0;

  if (keywordStatus === 'idle' && !hasKeywords) {
    return null;
  }

  const active = editMode ? tempKeywords : keywords;

  function handleUserGeneratedChange(newList) {
    const updated = { ...active, userGenerated: newList };
    if (editMode) {
      setTempKeywords(updated);
    } else {
      onSave({ ...updated, source: 'hybrid' });
    }
  }

  function handleSave() {
    onSave({ ...tempKeywords, source: 'hybrid' });
    setEditMode(false);
  }

  return (
    <div className="keyword-panel">
      <div className="keyword-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <h3>Research Space Keywords</h3>
          {keywordStatus === 'done' && <StatusBadge variant="blue">AI extracted</StatusBadge>}
        </div>
        <button
          type="button"
          onClick={() => {
            if (editMode) {
              handleSave();
            } else {
              setTempKeywords(keywords);
              setEditMode(true);
            }
          }}
          className="btn-secondary"
        >
          {editMode ? 'Done Editing' : 'Edit Keywords'}
        </button>
      </div>

      {keywordError && (
        <StatusBadge variant="amber" icon="ti-alert-circle">
          {keywordError}
        </StatusBadge>
      )}

      <CoverageIndicator keywords={keywords} pico={pico} />

      {['clinical', 'methodological', 'mechanistic'].map((category) => (
        <KeywordCategory
          key={category}
          category={category}
          keywords={active[category] || []}
          editMode={editMode}
          onChange={(newKeywords) =>
            setTempKeywords({ ...tempKeywords, [category]: newKeywords })
          }
        />
      ))}

      <KeywordCategory
        category="userGenerated"
        label="Your Additions"
        keywords={active.userGenerated || []}
        editMode={editMode || true}
        placeholder="Add custom keywords (e.g., polypharmacy, adherence patterns)"
        onChange={handleUserGeneratedChange}
      />

      {editMode && (
        <button type="button" onClick={handleSave} className="btn-primary keyword-save-btn">
          Save Keywords
        </button>
      )}
    </div>
  );
}
