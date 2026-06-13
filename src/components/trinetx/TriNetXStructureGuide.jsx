const CLINICAL_MAPPINGS = [
  {
    pattern: /type\s*2\s*diabetes|t2dm|diabetes mellitus/i,
    keyword: 'Type 2 diabetes',
    codingPath: 'ICD-10 Diagnosis',
    example: 'E11.0, E11.9 (E11*)'
  },
  {
    pattern: /glp[- ]?1|glucagon[- ]like peptide|semaglutide|liraglutide/i,
    keyword: 'GLP-1 receptor agonists',
    codingPath: 'RxNorm Drug Class + Specific',
    example: '4233669 (semaglutide), GLP-1 RA class'
  },
  {
    pattern: /dpp[- ]?4|dipeptidyl|sitagliptin|linagliptin|gliptin/i,
    keyword: 'DPP-4 inhibitors',
    codingPath: 'RxNorm Drug Class',
    example: 'sitagliptin, linagliptin, alogliptin'
  },
  {
    pattern: /mace|cardiovascular outcome|myocardial|stroke|mi\b/i,
    keyword: 'MACE / cardiovascular outcomes',
    codingPath: 'ICD-10 Diagnosis + Procedure',
    example: 'I21.x (MI), I63.x (stroke), mortality codes'
  },
  {
    pattern: /older adult|≥\s*65|65\s*year|elderly/i,
    keyword: 'Older adults',
    codingPath: 'Patient Demographics filter',
    example: 'Age ≥ 65 years'
  },
  {
    pattern: /hypertension|high blood pressure/i,
    keyword: 'Hypertension',
    codingPath: 'ICD-10 Diagnosis',
    example: 'I10, I11–I15'
  },
  {
    pattern: /heart failure|\bhf\b/i,
    keyword: 'Heart failure',
    codingPath: 'ICD-10 Diagnosis',
    example: 'I50.x'
  }
];

const METHOD_MAPPINGS = [
  {
    pattern: /new[- ]user|incident user|first fill/i,
    keyword: 'New-user design',
    codingPath: 'Lookback window filter',
    example: 'Exclude prior 12 months use'
  },
  {
    pattern: /index date|index event|initiation/i,
    keyword: 'Index date',
    codingPath: 'Date anchor (first event)',
    example: 'First prescription fill date'
  },
  {
    pattern: /propensity|psm|matching/i,
    keyword: 'Propensity score matching',
    codingPath: 'PSM adjustment',
    example: 'Balance Cohorts tool'
  },
  {
    pattern: /confound|covariate|adjustment/i,
    keyword: 'Confounder adjustment',
    codingPath: 'Include in PSM model',
    example: 'Age, sex, comorbidities, baseline meds'
  },
  {
    pattern: /compare outcome|hazard ratio|time[- ]to[- ]event/i,
    keyword: 'Compare Outcomes',
    codingPath: 'Binary/time-to-event comparison',
    example: 'Compare Outcomes tool, Cox regression'
  },
  {
    pattern: /kaplan|survival curve/i,
    keyword: 'Kaplan-Meier',
    codingPath: 'Time-to-event survival',
    example: 'Kaplan-Meier Curves tool'
  },
  {
    pattern: /real[- ]world|rwe|ehr|electronic health/i,
    keyword: 'Real-world evidence',
    codingPath: 'TriNetX US Collaborative Network',
    example: 'Federated EHR data source'
  },
  {
    pattern: /target trial|trial emulation|tte/i,
    keyword: 'Target trial emulation',
    codingPath: 'Study design framework',
    example: 'Emulated eligibility, treatment, follow-up'
  }
];

const CHECKLIST_ITEMS = [
  'Keywords mapped to ICD-10 / RxNorm codes?',
  'Index date defined consistently across both cohorts?',
  'Lookback window (washout) specified?',
  'Matching variables (for PSM) selected?',
  'Follow-up period and censoring rules clear?',
  'Primary outcome defined in TriNetX terms?',
  'Cohort sizes estimated (from TriNetX documentation)?'
];

function matchMappings(keywords, mappingTable) {
  const allTerms = [
    ...(keywords?.clinical || []),
    ...(keywords?.methodological || []),
    ...(keywords?.userGenerated || [])
  ];
  const rows = [];
  const seen = new Set();

  for (const term of allTerms) {
    for (const mapping of mappingTable) {
      const key = `${mapping.keyword}-${mapping.example}`;
      if (mapping.pattern.test(term) && !seen.has(key)) {
        seen.add(key);
        rows.push({
          sourceKeyword: term,
          ...mapping
        });
      }
    }
  }

  if (rows.length === 0) {
    return mappingTable.slice(0, 4).map((m) => ({
      sourceKeyword: m.keyword,
      ...m
    }));
  }

  return rows;
}

export default function TriNetXStructureGuide({ pico, keywords }) {
  const clinicalRows = matchMappings(keywords, CLINICAL_MAPPINGS);
  const methodRows = matchMappings(keywords, METHOD_MAPPINGS);

  const intervention = pico?.intervention || 'Intervention';
  const comparator = pico?.comparator || 'Comparator';
  const population = pico?.population || 'Target population';
  const outcome = pico?.outcome || 'Primary outcome';

  return (
    <div className="trinetx-guide">
      <section className="trinetx-section">
        <h3 className="trinetx-section-title">Your Research Question</h3>
        <p className="trinetx-body">
          <strong>P:</strong> {population}
          <br />
          <strong>I:</strong> {intervention}
          <br />
          <strong>C:</strong> {comparator}
          <br />
          <strong>O:</strong> {outcome}
        </p>
      </section>

      <section className="trinetx-section">
        <h3 className="trinetx-section-title">Keywords Extracted</h3>
        <div className="keyword-pills" style={{ marginBottom: '0.5rem' }}>
          {(keywords?.clinical || []).map((kw, i) => (
            <span key={`c-${i}`} className="keyword-pill">
              {kw}
            </span>
          ))}
        </div>
        <div className="keyword-pills" style={{ marginBottom: '0.5rem' }}>
          {(keywords?.methodological || []).map((kw, i) => (
            <span key={`m-${i}`} className="keyword-pill">
              {kw}
            </span>
          ))}
        </div>
        {(keywords?.userGenerated || []).length > 0 && (
          <div className="keyword-pills">
            {(keywords.userGenerated || []).map((kw, i) => (
              <span key={`u-${i}`} className="keyword-pill">
                {kw}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="trinetx-section">
        <h3 className="trinetx-section-title">Keyword → TriNetX Coding</h3>
        <table className="trinetx-table">
          <thead>
            <tr>
              <th>Keyword</th>
              <th>TriNetX Path</th>
              <th>Example Code / Feature</th>
            </tr>
          </thead>
          <tbody>
            {clinicalRows.map((row, i) => (
              <tr key={`cl-${i}`}>
                <td>{row.sourceKeyword}</td>
                <td>{row.codingPath}</td>
                <td>{row.example}</td>
              </tr>
            ))}
            {methodRows.map((row, i) => (
              <tr key={`mt-${i}`}>
                <td>{row.sourceKeyword}</td>
                <td>{row.codingPath}</td>
                <td>{row.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="trinetx-section">
        <h3 className="trinetx-section-title">How TriNetX Would Structure This (TTE)</h3>
        <div className="trinetx-cohort-block">
          <h4>Step 1: Build Cohorts</h4>
          <p className="trinetx-body">
            <strong>Intervention Cohort:</strong>
            <br />
            MUST HAVE: Population criteria ({population})
            <br />
            MUST HAVE: {intervention} (first fill = index date)
            <br />
            CANNOT HAVE: Prior use of intervention or comparator (12-month washout)
          </p>
          <p className="trinetx-body" style={{ marginTop: '0.5rem' }}>
            <strong>Comparator Cohort:</strong>
            <br />
            MUST HAVE: Same population criteria
            <br />
            MUST HAVE: {comparator} (first fill = index date)
            <br />
            CANNOT HAVE: Prior use of either drug class (12-month washout)
          </p>
        </div>
        <div className="trinetx-cohort-block">
          <h4>Step 2: Define Time Horizon</h4>
          <p className="trinetx-body">
            Index Date: Date of first prescription (same for both groups)
            <br />
            Washout: 12 months prior (no prior use of either drug)
            <br />
            Follow-up: 2 years from index date
            <br />
            Outcome: {outcome}
          </p>
        </div>
        <div className="trinetx-cohort-block">
          <h4>Step 3: Confounder Selection (PSM)</h4>
          <p className="trinetx-body">
            Demographics: Age, sex, race/ethnicity
            <br />
            Baseline conditions: Hypertension, CKD, obesity, ASCVD history
            <br />
            Baseline medications: Statins, ACE inhibitors, beta-blockers
          </p>
        </div>
        <div className="trinetx-cohort-block">
          <h4>Step 4: Analysis Plan</h4>
          <p className="trinetx-body">
            Primary Analysis: Compare Outcomes (hazard ratio, log-rank test)
            <br />
            After PSM: 1:1 match on propensity score
            <br />
            Timeline: Kaplan-Meier survival curves over follow-up period
          </p>
        </div>
      </section>

      <section className="trinetx-section">
        <h3 className="trinetx-section-title">Pre-TriNetX Checklist</h3>
        <ul className="trinetx-checklist">
          {CHECKLIST_ITEMS.map((item) => (
            <li key={item}>
              <span className="trinetx-check" aria-hidden="true">
                ✓
              </span>
              {item}
            </li>
          ))}
        </ul>
        <p className="trinetx-hint">
          Educational reference only — log into TriNetX and build your query manually using
          the mappings above.
        </p>
      </section>
    </div>
  );
}
