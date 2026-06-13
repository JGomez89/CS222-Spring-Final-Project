# Keyword System Architecture
**Integrated keyword extraction → persistent AppState → Phase 2 agent access → Phase 4 TriNetX translation guide**

---

## 1. Keyword Data Model

### AppState Extension

```javascript
AppState {
  // ... existing fields ...
  
  // NEW: Keywords persist across all phases
  keywords: {
    clinical: string[],           // Population, outcome, disease-specific terms
    methodological: string[],     // Design, statistical methods, TriNetX-specific
    mechanistic: string[],        // Drug/mechanism, physiological pathway
    userGenerated: string[],      // Student additions/refinements
    lastUpdated: timestamp,
    source: 'extracted' | 'userEdited' | 'hybrid'
  },
  
  keywordEditMode: boolean,       // UI state: editing keywords?
  keywordValidation: {
    picopCoverage: { population: #/5, intervention: #/5, comparator: #/5, outcome: #/5 },
    coherence: 'good' | 'weak' | 'incomplete',
    warnings: string[]
  }
}
```

### Example: GLP-1 vs. DPP-4 Study

```javascript
keywords: {
  clinical: [
    'type 2 diabetes',
    'GLP-1 receptor agonists',
    'DPP-4 inhibitors',
    'cardiovascular outcomes',
    'major adverse cardiovascular events',
    'older adults',
    'polypharmacy'
  ],
  methodological: [
    'target trial emulation',
    'new-user design',
    'propensity score matching',
    'real-world evidence',
    'EHR-based'
  ],
  mechanistic: [
    'glucagon-like peptide-1',
    'incretin effect',
    'glucose homeostasis',
    'dipeptidyl peptidase-4',
    'glycemic control'
  ],
  userGenerated: [
    'concomitant metformin',
    'insurance coverage patterns'
  ],
  lastUpdated: 1718000000,
  source: 'hybrid'  // extracted + user-edited
}
```

---

## 2. A1.5 Keyword Extractor Agent

**Trigger:** Immediately after A1 PICO confirmation (→ A2 runs async in background, A1.5 runs sync)

**Model:** Claude Flash (fast, reliable for keyword tasks)

**Input:**
```javascript
{
  picoSeed: {
    population: string,
    intervention: string,
    comparator: string,
    outcome: string
  },
  therapeuticArea: string,
  secondaryTherapeuticArea?: string
}
```

**System Prompt:**

```
You extract domain-specific keywords from a research question.
Return ONLY valid JSON. No prose.

TASK: Given a PICO question, extract 5–8 keywords per category that:
1. Appear in the PICO or are directly implied by it
2. Are specific enough to search PubMed/TriNetX but broad enough to capture the research space
3. Span clinical (disease, drugs, outcomes), methodological (design, stats), and mechanistic (pathways)

RULES:
- Clinical keywords: disease names, drug names (generic preferred), outcome terms, population descriptors
- Methodological: study design terms, statistical methods, data source types (EHR, claims, RWE)
- Mechanistic: biological pathways, drug targets, physiological processes, biomarkers
- Do NOT include obvious synonyms (e.g., don't list both "hypertension" and "high blood pressure")
- Do NOT include generic terms like "study", "patients", "analysis"
- For drug names, use generic name + class if available (e.g., "semaglutide (GLP-1 agonist)" not just "Ozempic")

Return schema:
{
  "keywords": {
    "clinical": [string, ...],       // 5–8 terms
    "methodological": [string, ...], // 4–6 terms
    "mechanistic": [string, ...]     // 4–6 terms
  },
  "rationale": {
    "clinical": "...",     // 1–2 sentences explaining coverage
    "methodological": "...",
    "mechanistic": "..."
  },
  "coverage": {
    "population": [keywords covering P],
    "intervention": [keywords covering I],
    "comparator": [keywords covering C],
    "outcome": [keywords covering O]
  }
}
```

**Example Output:**

```json
{
  "keywords": {
    "clinical": [
      "Type 2 diabetes mellitus",
      "GLP-1 receptor agonists",
      "Dipeptidyl peptidase-4 inhibitors",
      "Cardiovascular outcomes",
      "Major adverse cardiovascular events (MACE)",
      "Older adults (≥65 years)",
      "Glycemic control"
    ],
    "methodological": [
      "Target trial emulation",
      "New-user cohort design",
      "Propensity score matching",
      "Real-world evidence",
      "Electronic health records"
    ],
    "mechanistic": [
      "Incretin effect",
      "Glucagon secretion",
      "Glucose homeostasis",
      "Dipeptidyl peptidase-4 inhibition",
      "Glucagon-like peptide-1 signaling"
    ]
  },
  "rationale": {
    "clinical": "Covers disease context (T2DM), specific drugs (GLP-1 vs DPP-4), outcomes (MACE), and population (older). No generic terms.",
    "methodological": "Reflects observational real-world study design, new-user logic to avoid immortal time, and EHR-based execution.",
    "mechanistic": "Captures GLP-1 and DPP-4 pathways, glucose regulation, and downstream cardioprotection mechanisms."
  },
  "coverage": {
    "population": ["Type 2 diabetes mellitus", "Older adults (≥65 years)"],
    "intervention": ["GLP-1 receptor agonists"],
    "comparator": ["Dipeptidyl peptidase-4 inhibitors"],
    "outcome": ["Cardiovascular outcomes", "Major adverse cardiovascular events (MACE)"]
  }
}
```

---

## 3. Phase 1 UI — IdeaScreen Keyword Component

### **New Component: `KeywordPanel.jsx`**

**Location:** IdeaScreen, below PICO fields, above "Build Proposal" button

**States:**
1. **Extracting** — A1.5 running → loading state
2. **Viewing** — Keywords extracted, read-only display
3. **Editing** — User can add/remove keywords per category

**Component Structure:**

```jsx
export default function KeywordPanel({ 
  keywords, 
  keywordStatus, 
  onEdit, 
  onSave, 
  pico 
}) {
  const [editMode, setEditMode] = useState(false);
  const [tempKeywords, setTempKeywords] = useState(keywords);

  if (keywordStatus === 'loading') {
    return <LoadingState message="Extracting keywords from PICO..." />;
  }

  return (
    <div className="keyword-panel">
      <div className="keyword-header">
        <h3>Research Space Keywords</h3>
        <button 
          onClick={() => setEditMode(!editMode)}
          className="button-secondary"
        >
          {editMode ? 'Done Editing' : 'Edit Keywords'}
        </button>
      </div>

      {/* Coverage indicator */}
      <CoverageIndicator keywords={keywords} pico={pico} />

      {/* Keyword categories */}
      {['clinical', 'methodological', 'mechanistic'].map(category => (
        <KeywordCategory
          key={category}
          category={category}
          keywords={editMode ? tempKeywords[category] : keywords[category]}
          editMode={editMode}
          onChange={(newKeywords) => 
            setTempKeywords({...tempKeywords, [category]: newKeywords})
          }
        />
      ))}

      {/* User-generated keywords (always editable) */}
      <KeywordCategory
        category="userGenerated"
        label="Your additions"
        keywords={editMode ? tempKeywords.userGenerated : keywords.userGenerated}
        editMode={editMode || true}  // Always editable even in view mode
        placeholder="Add custom keywords (e.g., 'polypharmacy', 'adherence patterns')"
        onChange={(newKeywords) => 
          setTempKeywords({...tempKeywords, userGenerated: newKeywords})
        }
      />

      {editMode && (
        <button 
          onClick={() => {
            onSave(tempKeywords);
            setEditMode(false);
          }}
          className="button-primary"
        >
          Save Keywords
        </button>
      )}
    </div>
  );
}
```

### **Coverage Indicator Subcomponent**

```jsx
function CoverageIndicator({ keywords, pico }) {
  const coverage = {
    population: keywords.clinical.filter(k => 
      pico.population?.toLowerCase().includes(k.toLowerCase()) ||
      k.toLowerCase().includes('age') ||
      k.toLowerCase().includes('older')
    ).length,
    intervention: keywords.clinical.filter(k => 
      pico.intervention?.toLowerCase().includes(k.toLowerCase()) ||
      k.toLowerCase().includes(pico.intervention?.split(' ')[0]?.toLowerCase())
    ).length,
    comparator: keywords.clinical.filter(k => 
      pico.comparator?.toLowerCase().includes(k.toLowerCase())
    ).length,
    outcome: keywords.clinical.filter(k => 
      pico.outcome?.toLowerCase().includes(k.toLowerCase()) ||
      k.toLowerCase().includes('outcome') ||
      k.toLowerCase().includes('cardiovascular')
    ).length
  };

  const allCovered = Object.values(coverage).every(c => c > 0);

  return (
    <div className={`coverage-indicator ${allCovered ? 'good' : 'incomplete'}`}>
      <p>PICO Coverage:</p>
      <div className="coverage-items">
        {Object.entries(coverage).map(([pico, count]) => (
          <span key={pico} className={`coverage-item ${count > 0 ? 'covered' : 'missing'}`}>
            {pico}: {count > 0 ? '✓' : '—'}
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
```

### **Keyword Category Subcomponent**

```jsx
function KeywordCategory({ 
  category, 
  label,
  keywords, 
  editMode, 
  onChange,
  placeholder 
}) {
  const categoryLabels = {
    clinical: '🏥 Clinical',
    methodological: '📊 Methodological',
    mechanistic: '🔬 Mechanistic',
    userGenerated: '✏️ Your Additions'
  };

  return (
    <div className="keyword-category">
      <h4>{label || categoryLabels[category]}</h4>
      
      {editMode ? (
        // Edit mode: textarea with comma-separated input
        <textarea
          value={keywords.join(', ')}
          onChange={(e) => onChange(
            e.target.value
              .split(',')
              .map(k => k.trim())
              .filter(Boolean)
          )}
          placeholder={placeholder || 'Enter keywords separated by commas'}
          className="keyword-textarea"
          rows={3}
        />
      ) : (
        // View mode: pills/tags
        <div className="keyword-pills">
          {keywords.length > 0 ? (
            keywords.map((kw, i) => (
              <span key={i} className="keyword-pill">
                {kw}
              </span>
            ))
          ) : (
            <p className="empty-state">No keywords in this category yet</p>
          )}
        </div>
      )}
    </div>
  );
}
```

### **CSS**

```css
.keyword-panel {
  padding: 1rem;
  border: 1px solid var(--color-border-tertiary);
  border-radius: var(--border-radius-md);
  background: var(--color-background-secondary);
  margin-bottom: 1.5rem;
}

.keyword-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  border-bottom: 1px solid var(--color-border-tertiary);
  padding-bottom: 0.75rem;
}

.keyword-header h3 {
  font-size: 14px;
  font-weight: 500;
  margin: 0;
}

.coverage-indicator {
  padding: 0.75rem;
  border-radius: var(--border-radius-md);
  background: var(--color-background-primary);
  margin-bottom: 1rem;
  font-size: 11px;
}

.coverage-indicator.good {
  border-left: 3px solid #10b981; /* green */
}

.coverage-indicator.incomplete {
  border-left: 3px solid #f59e0b; /* amber */
}

.coverage-items {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin: 0.5rem 0 0 0;
}

.coverage-item {
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  background: var(--color-background-secondary);
  font-weight: 500;
}

.coverage-item.covered {
  color: #10b981;
}

.coverage-item.missing {
  color: #f59e0b;
}

.keyword-category {
  margin-bottom: 1rem;
}

.keyword-category h4 {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-primary);
  margin: 0 0 0.5rem 0;
}

.keyword-textarea {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid var(--color-border-tertiary);
  border-radius: 4px;
  font-size: 11px;
  font-family: var(--font-sans);
  resize: vertical;
}

.keyword-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.keyword-pill {
  display: inline-block;
  padding: 0.35rem 0.6rem;
  background: var(--color-background-primary);
  border: 0.5px solid var(--color-border-tertiary);
  border-radius: 12px;
  font-size: 10px;
  color: var(--color-text-secondary);
}

.empty-state {
  font-size: 11px;
  color: var(--color-text-tertiary);
  font-style: italic;
  margin: 0;
}
```

---

## 4. Phase 2 Agent Integration

### **A3 Novelty Agent — Uses Keywords**

**Updated signature:**
```javascript
export async function synthesizeNovelty({
  pico,
  keywords,           // ← NEW
  domainNarrative,
  refilter = false
})
```

**In novelty synthesis LLM prompt:**
```javascript
const noveltyPayload = {
  pico: { population, intervention, comparator, outcome },
  keywords: {         // ← NEW
    clinical,
    methodological,
    mechanistic
  },
  instructions: `
    Use keywords to enhance PubMed search strategy:
    1. Primary search: (keyword1 OR keyword1-variant) AND (keyword2) AND ...
    2. Rank papers by keyword overlap (more matches = higher relevance score)
    3. In gap statement, note which keywords are NEW (not found in prior studies)
    
    Example: If keyword "GLP-1 agonist AND DPP-4 inhibitor AND direct comparison" 
    not found in prior work, that's the novelty.
  `
};
```

**Enhanced A3 output:**
```javascript
{
  whatIsKnown: "...",
  whatIsMissing: "...",
  gapStatement: "...",
  saturationFlag: boolean,
  supportingPmids: string[],
  keywordAnalysis: {
    // NEW: keyword prevalence in retrieved papers
    clinicalKeywordsFound: { 'GLP-1': 5, 'DPP-4': 5, 'MACE': 4, 'type 2 diabetes': 8 },
    clinicalKeywordsMissing: { 'older adults': 0, 'polypharmacy': 0 },
    noveltyIndicators: [
      'GLP-1 vs. DPP-4 direct comparison: found in 2/15 papers (novel)',
      'Older adult population focus: found in 1/15 papers (novel)'
    ]
  }
}
```

### **A6 Rubric Grader — Checks Keyword Coherence**

**Updated signature:**
```javascript
export async function gradeProposal({
  proposalText,
  studyType,
  pico,
  keywords,           // ← NEW
  domainNarrative
})
```

**In rubric batch payload:**
```javascript
const batchPayload = {
  criteria: [...],
  relevantSentences: [...],
  pico,
  keywords,           // ← NEW
  expectedSeverityDistribution: {...}
};
```

**New criterion (implicit, within A4 gap statement check):**
```javascript
// In RUBRIC_BATCH_SYSTEM_PROMPT_V2:
`
KEYWORD COHERENCE (implicit in A4 scoring):
- Does gap statement mention specific keywords distinguishing this study?
- Are clinical keywords (P, I, C, O) present in background + methods?
- Are methodological keywords coherent with study design stated in C1?
- Flag if major keywords are absent from proposal body (isolated to PICO only).
`
```

### **Proposal Agent (A7) — Uses Keywords for Coherence**

**Updated signature:**
```javascript
export async function generateProposal({
  pico,
  keywords,           // ← NEW
  gapStatement,
  studyType,
  domainNarrative
})
```

**In proposal generation prompt:**
```javascript
const proposalPayload = {
  pico: { population, intervention, comparator, outcome },
  keywords: {           // ← NEW
    clinical,
    methodological,
    mechanistic
  },
  instructions: `
    Weave keywords throughout the proposal naturally:
    1. Background: use clinical keywords to establish disease burden + prior evidence
    2. Methods: use methodological keywords to describe design (new-user, PSM, etc.)
    3. Approach: use mechanistic keywords to explain why intervention works
    
    Target: Each clinical keyword appears 2–4 times across proposal (not just title).
    Avoid: Jamming keywords unnaturally; keywords should support narrative flow.
  `
};
```

---

## 5. Phase 4 — TriNetX Translation Guide (No API Calls)

**Phase 4 is purely educational/structural.** No live TriNetX API integration.

### **Phase 4 Output: Structural Translation (Not Live Queries)**

**Component: TriNetXStructureGuide.jsx**

Shows how keywords translate to TriNetX structure:

```
Your Research Question
━━━━━━━━━━━━━━━━━━━━━━━━━━
PICO: "In patients with type 2 diabetes newly initiated on GLP-1 agonists vs. 
       DPP-4 inhibitors, does GLP-1 improve MACE?"

Keywords Extracted
━━━━━━━━━━━━━━━━━━━━━━━━━━
Clinical: Type 2 diabetes, GLP-1 receptor agonists, DPP-4 inhibitors, MACE
Methodological: Target trial emulation, new-user design, propensity score matching
Mechanistic: Incretin effect, glucose homeostasis, glucagon secretion

How TriNetX Would Structure This
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

STEP 1: Build Cohorts (MUST HAVE groups)
  Intervention Cohort:
    MUST HAVE: ICD-10 E11* (Type 2 diabetes) 
    MUST HAVE: RxNorm "GLP-1 receptor agonist" (first fill = index date)
    CANNOT HAVE: Prior GLP-1 or DPP-4 (in last 12 months)
  
  Comparator Cohort:
    MUST HAVE: ICD-10 E11* (Type 2 diabetes)
    MUST HAVE: RxNorm "DPP-4 inhibitor" (first fill = index date)
    CANNOT HAVE: Prior GLP-1 or DPP-4 (in last 12 months)

STEP 2: Define Time Horizon
  Index Date: Date of first prescription (same for both groups)
  Washout: 12 months prior (no prior use of either drug)
  Follow-up: 2 years from index date
  Outcome: MACE (ICD-10 I21*, I63*, I64* = MI, stroke, mortality)

STEP 3: Confounder Selection (For Propensity Score Matching)
  Demographics: Age, sex, race/ethnicity
  Baseline conditions: Hypertension, CKD, obesity, ASCVD history
  Baseline medications: Statins, ACE inhibitors, beta-blockers
  TriNetX will compute propensity score on these variables

STEP 4: Analysis Plan
  Primary Analysis: Compare Outcomes (hazard ratio, log-rank test)
  After PSM: 1:1 match on propensity score, compare MACE between groups
  Timeline: Kaplan-Meier survival curves over 2-year follow-up

EXAMPLE COHORT SIZES (Estimated from TriNetX US Collaborative)
  Eligible patients with T2DM + new GLP-1 initiation: ~50,000
  After exclusions (prior use, contraindications): ~30,000
  Matched cohort (1:1 PSM): ~6,000 per arm
```

### **TriNetX Structure → Code Mapping (Educational)**

Table showing keyword → TriNetX coding:

```
Clinical Keyword          → TriNetX Coding Path          → Example Code
─────────────────────────────────────────────────────────────────────────
Type 2 diabetes           ICD-10 Diagnosis               E11.0, E11.9
GLP-1 receptor agonists   RxNorm Drug Class + Specific   4233669 (semaglutide)
DPP-4 inhibitors          RxNorm Drug Class              Various (sitagliptin, etc.)
MACE (MI)                 ICD-10 Diagnosis + Procedure   I21.x (MI), CPT 88.5x
MACE (Stroke)             ICD-10 Diagnosis               I63.x (ischemic stroke)
Older adults (≥65)        Patient Demographics filter    Age ≥ 65 years

Methodological Keyword    → TriNetX Feature              → TriNetX Tool
─────────────────────────────────────────────────────────────────────────
New-user design           Lookback window filter         Exclude prior 12 months
Index date                Date anchor (first event)      First prescription fill
Propensity score matching PSM adjustment                 Balance Cohorts tool
Confounder adjustment     Include in PSM model           Select variables
Compare Outcomes          Binary outcome comparison      Compare Outcomes tool
Kaplan-Meier              Time-to-event survival        Kaplan-Meier Curves tool
```

### **Phase 4 Checklist**

```
Before moving to live TriNetX research:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✓ Keywords mapped to ICD-10 / RxNorm codes?
✓ Index date defined consistently across both cohorts?
✓ Lookback window (washout) specified?
✓ Matching variables (for PSM) selected?
✓ Follow-up period and censoring rules clear?
✓ Primary outcome defined in TriNetX terms?
✓ Cohort sizes estimated (from TriNetX documentation)?

If all ✓: Your proposal is TriNetX-ready (student can log in and build the query).
If missing: Return to Phase 2 (refine methods, clarify design).
```

---

## 6. AppContext Extension

```javascript
// src/context/AppContext.jsx

const initialState = {
  // ... existing fields ...
  
  // NEW: Keyword system
  keywords: {
    clinical: [],
    methodological: [],
    mechanistic: [],
    userGenerated: [],
    lastUpdated: null,
    source: 'extracted'
  },
  keywordStatus: 'idle',  // 'idle' | 'extracting' | 'done' | 'error'
  keywordError: null,
  keywordEditMode: false,
};

// In reducer:
case 'setKeywords':
  return {
    ...state,
    keywords: action.payload,
    keywordStatus: 'done',
    keywordEditMode: false
  };

case 'setKeywordEditMode':
  return { ...state, keywordEditMode: action.payload };

case 'setKeywordStatus':
  return { ...state, keywordStatus: action.payload };
```

---

## 7. API Route — Extract Keywords

```javascript
// server/index.js

app.post('/api/keywords/extract', async (request, response) => {
  try {
    const { pico, therapeuticArea, secondaryTherapeuticArea } = request.body || {};
    const extracted = await extractKeywords({
      picoSeed: pico,
      therapeuticArea,
      secondaryTherapeuticArea
    });
    response.json(extracted);
  } catch (error) {
    response.status(500).json({ error: error.message });
  }
});
```

**Server-side:**

```javascript
// server/agents/keywordExtractor.js

export async function extractKeywords({
  picoSeed,
  therapeuticArea,
  secondaryTherapeuticArea
}) {
  const systemPrompt = `[As defined above in A1.5 spec]`;

  const userPayload = {
    picoSeed,
    therapeuticArea,
    secondaryTherapeuticArea,
    instructions: 'Extract domain keywords across clinical, methodological, mechanistic categories.'
  };

  const result = await callLLM({
    system: systemPrompt,
    user: JSON.stringify(userPayload, null, 2),
    responseFormat: 'json',
    maxTokens: 1500,
    temperature: 0.7,
    model: 'claude-haiku-4-4'  // Fast + cheap for keyword extraction
  });

  return {
    keywords: result.keywords,
    rationale: result.rationale,
    coverage: result.coverage,
    extractedAt: new Date().toISOString()
  };
}
```

---

## 8. Summary: Data Flow

```
IdeaScreen
  ↓
User confirms PICO (A1)
  ↓
POST /api/keywords/extract
  ↓
A1.5 Keyword Extractor (Flash)
  ↓
AppState.keywords = { clinical, methodological, mechanistic, userGenerated }
  ↓
KeywordPanel.jsx displays keywords (editable)
  ↓
User refines keywords + clicks "Build Proposal"
  ↓
Post to /api/novelty/synthesize (A3 receives keywords)
  ↓
A3 uses keywords to refine PubMed search
  ↓
Post to /api/rubric/grade (A6 receives keywords for coherence check)
  ↓
Post to /api/proposal/generate (A7 receives keywords for narrative weaving)
  ↓
Post to /api/rubric/grade (with keywords, checks coherence)
  ↓
Phase 4: TriNetX Translation Guide uses keywords → code mapping
```

---

## 9. Integration Checklist for Cursor

- [ ] **A1.5 Agent**: Create `server/agents/keywordExtractor.js` with system prompt
- [ ] **AppContext**: Add `keywords`, `keywordStatus`, `keywordEditMode` fields + reducer cases
- [ ] **IdeaScreen**: Import & render `<KeywordPanel />` post-PICO
- [ ] **API route**: Add `POST /api/keywords/extract` to `server/index.js`
- [ ] **Phase 2 agents**: Accept `keywords` param in `synthesizeNovelty`, `gradeProposal`, `generateProposal`
- [ ] **Novelty agent**: Thread keywords into PubMed query builder + output `keywordAnalysis`
- [ ] **Rubric prompt**: Add implicit coherence check leveraging keywords
- [ ] **Phase 4 component**: Create educational `<TriNetXStructureGuide />` with keyword → code table
- [ ] **No TriNetX API calls**: Phase 4 is structural translation only, not live cohort building
