// ============================================================================
// RUBRIC CRITERIA FOR TRINETX PROPOSAL GRADING
// Improved version with severity tiers, revision keywords, and explicit examples
// ============================================================================

export const UNIVERSAL_CRITERIA = [
  {
    id: 'A1',
    name: 'Single focused question',
    category: 'A',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'Proposes ONE primary research question. Multiple SECONDARY outcomes acceptable if explicitly labeled secondary.',
    failCondition:
      'Proposes two or more CO-PRIMARY questions, multiple populations as co-equal, or multiple outcomes of equal weight.',
    passCues: [
      'explicitly states "primary question"',
      'names one primary outcome, others as secondary',
      'lists multiple aims but designates one primary'
    ],
    failCues: [
      '"compare outcome A and outcome B"',
      '"assess in population 1 and population 2"',
      'multiple outcomes presented without hierarchy'
    ],
    coreSCLabels: ['Goal', 'Hypothesis'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: ['primary question', 'secondary outcome', 'one question', 'specific question']
  },

  {
    id: 'A2',
    name: 'PICO completeness',
    category: 'A',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'Explicitly names or clearly implies all four PICO elements. Comparator must be non-trivial (not "no treatment" or "usual care" as placeholder).',
    failCondition:
      'One or more PICO elements absent, undefined, or too vague to operationalize in TriNetX.',
    passCues: [
      'names specific population diagnostic or demographic criteria',
      'names specific drug/therapy as intervention',
      'names specific alternative drug/therapy as comparator',
      'names specific clinical outcome'
    ],
    failCues: [
      'population undefined ("patients with X")',
      'intervention named but comparator is "usual care"',
      'outcome is "clinical benefit" without specificity',
      'missing any of P, I, C, or O'
    ],
    coreSCLabels: ['Goal', 'Hypothesis', 'Background'],
    minEvidence: 1,
    maxEvidence: 3,
    revisionKeywords: [
      'population',
      'inclusion criteria',
      'intervention',
      'comparator',
      'primary outcome'
    ]
  },

  {
    id: 'A3',
    name: 'Answerable with observational EHR data',
    category: 'A',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'blocking',
    passCondition:
      'Question asks about association, comparative effectiveness, incidence, prevalence, or descriptive pattern in existing EHR records.',
    failCondition:
      'Question requires prospective data collection, patient-reported outcomes, randomization, or clinical trial design.',
    passCues: [
      'asks "compare outcomes between groups"',
      'asks "is X associated with Y"',
      'asks "what is prevalence of X"',
      'asks "describe patterns in data"',
      'studies existing treatment patterns'
    ],
    failCues: [
      'asks "what is the effect of [experimental treatment]"',
      '"patient survey"',
      '"randomized trial"',
      '"prospective enrollment of new patients"'
    ],
    coreSCLabels: ['Goal', 'Method'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: ['observational', 'comparative', 'EHR', 'existing data', 'retrospective']
  },

  {
    id: 'A4',
    name: 'Novelty statement specific and domain-grounded',
    category: 'A',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'At least two sentences: (1) summarizes existing evidence for this PICO triple or closely related ones, (2) explicitly names what gap remains — must identify the specific P+I+C+O combination NOT YET STUDIED (not "understudied" or "not fully understood").',
    failCondition:
      'No gap statement, or gap is generic ("more research needed") without referencing prior evidence or naming the specific missing P+I+C+O combination.',
    passCues: [
      'names prior studies and their findings',
      'explicitly states "no prior study has compared X vs. Y for outcome Z in population P"',
      'cites 2+ papers establishing prior work',
      'distinguishes from "what is known" to "what is missing"'
    ],
    failCues: [
      '"This topic is understudied"',
      '"Limited evidence exists"',
      'gap statement does not name P, I, C, or O',
      'does not cite any prior evidence'
    ],
    coreSCLabels: ['Background', 'Motivation', 'Goal'],
    minEvidence: 2,
    maxEvidence: 3,
    revisionKeywords: [
      'prior studies',
      'gap',
      'not yet studied',
      'specific combination',
      'P+I+C+O'
    ]
  },

  {
    id: 'B1',
    name: 'Clinical burden established with concrete measure',
    category: 'B',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'improvable',
    passCondition:
      'Cites at least one concrete epidemiological measure BEFORE presenting prior literature: prevalence (%), incidence (per 100K), mortality rate, disability burden (DALYs, disability days), or healthcare utilization (cost, hospitalizations).',
    failCondition:
      'Background launches into prior studies without establishing why the disease or condition matters clinically and epidemiologically.',
    passCues: [
      '"affects X million people in the US"',
      '"prevalence of 15% in adults over 65"',
      '"leading cause of death in [population]"',
      '"costs $X billion annually"',
      '"responsible for Y hospitalizations per year"'
    ],
    failCues: [
      '"X disease is common"',
      '"X disease is important"',
      'no numbers or statistics cited',
      'burden statement in background vague and unquantified'
    ],
    coreSCLabels: ['Background', 'Motivation'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: [
      'prevalence',
      'incidence',
      'mortality',
      'burden',
      'affected patients',
      'epidemiology'
    ]
  },

  {
    id: 'B2',
    name: 'Prior literature cited',
    category: 'B',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'blocking',
    passCondition: 'At least one published study, trial, or landmark paper cited by name, year, or journal.',
    failCondition: 'No citations to published literature. Reference list empty or missing entirely.',
    passCues: [
      'cites by author and year: "Smith et al. 2023"',
      'lists citations in a References section',
      'cites RCTs, systematic reviews, or observational studies'
    ],
    failCues: [
      'no references section',
      'references section is empty',
      'cites only "previous work" without specific citations'
    ],
    coreSCLabels: ['Background'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: ['references', 'citations', 'cite', 'published', 'study']
  },

  {
    id: 'B3',
    name: 'Gap specific, named by P+I+C+O, and justified',
    category: 'B',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'Gap explicitly names the specific P+I+C+O triple absent from prior work AND justifies why this gap matters given existing evidence.',
    failCondition:
      'Gap vague ("understudied", "not fully understood", "needs further research") without naming what combination is missing.',
    passCues: [
      'identifies prior studies on related P+I or I+C+O combinations',
      'explicitly states "no study has compared [specific I] vs. [specific C] for [specific O] in [specific P]"',
      'justifies gap by referencing limits of existing studies'
    ],
    failCues: [
      '"this area is understudied"',
      '"more research is needed"',
      'gap statement lists P, I, C, O separately but does not name the missing triple',
      'does not reference existing evidence'
    ],
    coreSCLabels: ['Background', 'Motivation'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: [
      'specific combination',
      'not studied',
      'no prior study',
      'distinct from',
      'unique aspect'
    ]
  },

  {
    id: 'C1',
    name: 'Study design explicitly labeled',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'improvable',
    passCondition:
      'Recognized epidemiological study design term appears in methods section: cohort, case-control, cross-sectional, target trial emulation, comparative effectiveness, observational, retrospective, etc.',
    failCondition:
      'Study design described informally (e.g., "we will examine") without naming the epidemiological design; design label only in title.',
    passCues: [
      '"This is a retrospective cohort study"',
      '"We conduct a target trial emulation"',
      '"Comparative effectiveness study using EHR data"'
    ],
    failCues: [
      '"We will look at the data"',
      'design named only in title, not in methods',
      'informal description with no formal design label'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 1,
    revisionKeywords: ['cohort', 'target trial', 'design', 'study type', 'observational']
  },

  {
    id: 'C2',
    name: 'Cohort defined in plain language with criteria',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'Clinical characteristics described in natural language. Minimum: two INCLUSION criteria + at least one EXCLUSION criterion, specific enough to operationalize in TriNetX query builder.',
    failCondition:
      'Criteria expressed as ICD/RxNorm codes only; criteria too vague ("patients with disease X"); fewer than two inclusions or zero exclusions.',
    passCues: [
      'includes: "age 18–75 with confirmed type 2 diabetes" + "continuous treatment for 6+ months"',
      'excludes: "pregnancy", "dialysis", "prior condition Y"',
      'plain language understandable without coding knowledge'
    ],
    failCues: [
      'lists only ICD-10 codes without clinical description',
      'inclusion: "has diagnosis code X" without clinical specification',
      'no exclusion criteria stated',
      'one criterion that is too broad'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 2,
    maxEvidence: 4,
    revisionKeywords: [
      'inclusion',
      'exclusion',
      'eligibility',
      'age',
      'diagnosis',
      'disease duration'
    ]
  },

  {
    id: 'C3',
    name: 'Primary outcome specified and observable in EHR',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'One outcome explicitly designated PRIMARY. Observable in EHR as diagnosis code, procedure code, lab value, or prescription event. Secondary outcomes (if any) clearly marked secondary.',
    failCondition:
      'No primary outcome, multiple co-primary outcomes, or outcome not reliably observable in EHR (e.g., "patient satisfaction").',
    passCues: [
      '"Primary outcome: major adverse cardiovascular events (MACE), defined as hospitalization for MI or stroke"',
      '"Secondary outcomes: all-cause mortality, cardiovascular hospitalization"',
      'outcomes tied to measurable codes (ICD, CPT, LOINC)'
    ],
    failCues: [
      'no outcome stated',
      '"outcomes: mortality AND cardiovascular events (both primary)"',
      '"patient reported symptom improvement"',
      'outcome unmeasurable in claims/EHR'
    ],
    coreSCLabels: ['Goal', 'Method'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: ['primary outcome', 'secondary outcome', 'measure', 'observable', 'definition']
  },

  {
    id: 'C4',
    name: 'Feasibility acknowledged with patient count or comparator',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'improvable',
    passCondition:
      'States approximate cohort size from TriNetX, references similar study, or explicitly acknowledges feasibility: "estimated N=50,000" or "comparable to prior study X with N=Y".',
    failCondition: 'No mention of cohort size, feasibility, or supporting precedent.',
    passCues: [
      '"TriNetX estimate: N=45,000 eligible patients"',
      '"Similar to study X (N=12,000) but with larger network"',
      '"feasibility confirmed by prior TriNetX study"'
    ],
    failCues: [
      'no size estimate or feasibility statement',
      '"we expect sufficient patients"',
      'no reference to similar cohort'
    ],
    coreSCLabels: ['Method', 'Background'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: ['feasible', 'sample size', 'N=', 'estimated', 'comparable']
  },

  {
    id: 'C5',
    name: 'Timeline with concrete milestones or completion date',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'improvable',
    passCondition:
      'Provides a concrete timeline: milestone list with months (e.g., "Month 1–2: cohort query; Month 3–4: analysis; Month 5–6: manuscript"), target completion date (e.g., "by Dec 2025"), or calendar-bound schedule.',
    failCondition:
      'No timeline, vague timeline ("complete within reasonable timeframe"), or only sequential phrase ("first X, then Y") without timeframe.',
    passCues: [
      '"Month 1–3: data extraction; Month 4–5: PSM; Month 6–7: analysis; Month 8: manuscript"',
      '"Completion target: June 30, 2025"',
      '"Phase 1 (weeks 1–4): query building; Phase 2 (weeks 5–8): analysis"'
    ],
    failCues: [
      '"will be completed in a timely manner"',
      'only sequential steps, no dates or month numbers',
      'no timeline mentioned'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 1,
    revisionKeywords: ['timeline', 'months', 'phase', 'by [date]', 'completion', 'milestone']
  },

  {
    id: 'D1',
    name: 'IRB status stated',
    category: 'D',
    module: 'universal',
    autoFail: true,
    deterministic: false,
    severity: 'blocking',
    passCondition:
      'States ONE of: (a) "determined exempt by [institution]", (b) "approved by IRB [number/date]", or (c) "IRB approval sought" or "will submit for IRB review".',
    failCondition: 'IRB not mentioned anywhere. HARD FAIL regardless of other criteria scores.',
    passCues: [
      '"Determined exempt by UCR #30442 DNHSR"',
      '"Approved by Stanford IRB, Protocol 12345"',
      '"IRB approval will be sought before data access"'
    ],
    failCues: [
      'no mention of IRB',
      '"not subject to IRB review" without basis'
    ],
    coreSCLabels: ['Method', 'Background'],
    minEvidence: 1,
    maxEvidence: 1,
    revisionKeywords: ['IRB', 'exempt', 'approved', 'human subjects', 'ethical']
  },

  {
    id: 'D2',
    name: 'At least one specific limitation acknowledged',
    category: 'D',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    severity: 'improvable',
    passCondition:
      'Identifies one or more specific, named limitation: EHR capture bias, residual confounding, immortal time bias, missing lab values, network variability, generalizability to other populations, etc.',
    failCondition:
      'No limitations section, only generic disclaimer ("inherent limitations"), or limitation mentioned without specificity.',
    passCues: [
      '"Limitations: (1) EHR data capture may miss events in other systems; (2) residual confounding not measured in TriNetX"',
      '"This study is limited by missing laboratory values in some records"',
      '"Generalizability may be limited to participating health systems"'
    ],
    failCues: [
      '"there are limitations to this study"',
      'no limitations section',
      'generic disclaimer without naming limitations'
    ],
    coreSCLabels: ['Conclusion', 'Observation'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: [
      'limitations',
      'bias',
      'confounding',
      'capture',
      'generalizability',
      'missing data'
    ]
  },

  {
    id: 'E1',
    name: 'Length within acceptable range',
    category: 'E',
    module: 'universal',
    autoFail: false,
    deterministic: true,
    severity: 'improvable',
    passCondition: '375–1000 words of non-reference content.',
    failCondition: 'Fewer than 375 or more than 1000 words of non-reference content.',
    coreSCLabels: [],
    minEvidence: 0,
    maxEvidence: 0,
    revisionKeywords: ['expand', 'condense', 'length', 'word count']
  },

  {
    id: 'E2',
    name: 'Methods ≤ 60% of total word count (background emphasis)',
    category: 'E',
    module: 'universal',
    autoFail: false,
    deterministic: true,
    severity: 'improvable',
    passCondition: 'Background + significance + aims comprise at least 40% of total word count.',
    failCondition: 'Methods section exceeds 60% of total word count.',
    coreSCLabels: [],
    minEvidence: 0,
    maxEvidence: 0,
    revisionKeywords: ['methods', 'background', 'significance', 'rebalance']
  }
];

export const TTE_CRITERIA = [
  {
    id: 'TTE1',
    name: 'Target trial explicitly described',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'States "emulates a target trial" AND describes the hypothetical trial: who would be enrolled (population), how they would be assigned (treatment assignment), and what would be measured (primary outcome).',
    failCondition:
      'Labeled as TTE but hypothetical trial never described. Proceeds directly to observational query logic without framing trial structure.',
    passCues: [
      '"We emulate a target trial in which patients newly diagnosed with X are randomized to drug A or drug B, with MACE as primary outcome"',
      'clearly states hypothetical population, assignment mechanism, outcome',
      'distinguishes trial logic from observational implementation'
    ],
    failCues: [
      '"This is a target trial emulation" with no further description',
      'proceeds to cohort definition without hypothetical trial framing',
      'trial mentioned only in title'
    ],
    coreSCLabels: ['Goal', 'Method'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: ['target trial', 'hypothetical', 'randomized', 'assignment', 'emulation']
  },

  {
    id: 'TTE2',
    name: 'Active comparator — not non-users or untreated',
    category: 'TTE',
    module: 'tte',
    autoFail: true,
    deterministic: false,
    severity: 'blocking',
    passCondition:
      'Comparator receives a different ACTIVE therapy for the SAME condition. Both intervention and comparator are new initiators (not prevalent users).',
    failCondition:
      'Comparator is non-users, untreated patients, "usual care" placeholder, or general population. Requires complete redesign.',
    passCues: [
      '"Compare semaglutide vs. DPP-4 inhibitor (both for type 2 diabetes)"',
      '"drug A vs. drug B, both indicated for hypertension"',
      'clearly states both arms receive active treatment'
    ],
    failCues: [
      '"compare treatment to non-users"',
      '"drug vs. no treatment"',
      '"intervention vs. general population"',
      '"usual care as comparator"'
    ],
    coreSCLabels: ['Method', 'Goal'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: ['active', 'alternative drug', 'different therapy', 'both treated']
  },

  {
    id: 'TTE3',
    name: 'New-user (incident) design with lookback window',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'Explicitly restricts to NEW INITIATORS. Lookback window defined (e.g., "6-month washout", "12-month clean period"). Prevalent users explicitly excluded.',
    failCondition:
      'No restriction to new users. Prevalent users included without acknowledgment or washout specification missing.',
    passCues: [
      '"6-month washout: no prior use of either drug in previous 6 months"',
      '"new-user design, excluding prevalent users"',
      '"incident users only, with 12-month lookback clean period"'
    ],
    failCues: [
      'no washout or lookback mentioned',
      '"includes both new and prevalent users"',
      'new-user design mentioned but no window duration'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: ['new-user', 'washout', 'lookback', 'clean period', 'incident']
  },

  {
    id: 'TTE4',
    name: 'Index date (time-zero) explicitly defined',
    category: 'TTE',
    module: 'tte',
    autoFail: true,
    deterministic: false,
    severity: 'blocking',
    passCondition:
      'Specific, measurable event defines time-zero for cohort entry (e.g., "date of first prescription", "diagnosis date", "treatment initiation date"). Applied SYMMETRICALLY to both arms.',
    failCondition:
      'Index date undefined, vague ("treatment start"), or asymmetrically applied between intervention and comparator.',
    passCues: [
      '"Index date = date of first prescription of either drug"',
      '"date of diagnosis + treatment initiation"',
      '"first filled prescription, applied identically to both groups"'
    ],
    failCues: [
      '"index date not defined"',
      '"time of treatment start" (too vague)',
      'different index criteria for each arm'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: [
      'index date',
      'time-zero',
      'first prescription',
      'baseline',
      'symmetrically'
    ]
  },

  {
    id: 'TTE5',
    name: 'Washout period with duration specified',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition: 'Washout/lookback window stated as a concrete duration: "6 months", "12 months", "2 years", etc.',
    failCondition: 'Washout period not mentioned, or stated without duration ("appropriate washout period").',
    passCues: [
      '"12-month lookback window"',
      '"6-month washout period"',
      '"2-year clean period before index date"'
    ],
    failCues: [
      'no washout mentioned',
      '"appropriate washout"',
      'vague duration like "several months"'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 1,
    revisionKeywords: ['washout', 'lookback', 'months', 'years', 'duration']
  },

  {
    id: 'TTE6',
    name: 'Eligibility criteria applied symmetrically',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    severity: 'improvable',
    passCondition:
      'Same inclusion and exclusion criteria apply to both intervention and comparator groups. Criteria apply at index date.',
    failCondition:
      'Criteria stated for only one group, or criteria differ between groups without explicit justification.',
    passCues: [
      '"all patients meeting inclusion/exclusion criteria at index date enter one of two groups based on treatment"',
      '"same eligibility criteria apply to both arms"'
    ],
    failCues: [
      'criteria specified only for intervention group',
      'different age ranges or inclusion criteria per arm'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: ['symmetrically', 'same criteria', 'both groups', 'equally']
  },

  {
    id: 'TTE7',
    name: 'Follow-up period fully defined with censoring',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'Follow-up STARTS at: index date. Maximum DURATION stated (e.g., "up to 2 years"). At least ONE censoring condition named (end of insurance, death, disenrollment, end of study period).',
    failCondition:
      'Follow-up described vaguely ("followed until outcome"), maximum duration missing, or no censoring conditions stated.',
    passCues: [
      '"follow-up from index date through 2 years or until MACE, disenrollment, or end of study period"',
      '"up to 12 months follow-up, censored at death or insurance disenrollment"',
      '"maximum 24-month follow-up with censoring at [event]"'
    ],
    failCues: [
      '"followed until outcome occurs"',
      '"follow-up period: [no duration]"',
      'censoring conditions not stated'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: [
      'follow-up',
      'duration',
      'months',
      'years',
      'censoring',
      'disenrollment'
    ]
  },

  {
    id: 'TTE8',
    name: 'Analytic approach named — ITT or per-protocol',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    severity: 'improvable',
    passCondition: 'Explicitly names analytic approach: "intention-to-treat (ITT)", "per-protocol", or both.',
    failCondition:
      'Describes analysis steps (PSM, Cox regression) without specifying treatment switching rule.',
    passCues: [
      '"intention-to-treat analysis: classification based on index treatment"',
      '"per-protocol analysis as sensitivity"',
      '"both ITT and per-protocol approaches"'
    ],
    failCues: [
      '"propensity score matching will be applied" [no ITT/per-protocol]',
      '"Cox regression model" [no treatment rule]'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 1,
    revisionKeywords: ['intent-to-treat', 'ITT', 'per-protocol', 'treatment rule']
  },

  {
    id: 'TTE9',
    name: 'Confounding by indication explicitly identified and addressed',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'IDENTIFIES confounding by indication by name ("confounding by indication") OR describes the mechanism (why patients choose drug A vs. B differently). NAMES a remediation method: PSM, IPTW, or multivariable regression.',
    failCondition:
      'States "we will control for confounders with PSM" WITHOUT acknowledging that treatment selection itself is the confounding mechanism.',
    passCues: [
      '"confounding by indication: disease severity or comorbidity drive treatment choice. We address this with propensity score matching"',
      '"sicker patients preferentially receive drug A; we use IPTW to balance this selection bias"',
      '"patients with [risk factor] more likely to receive [treatment]; multivariable adjustment includes [risk factors]"'
    ],
    failCues: [
      '"we will use PSM to control for confounders" [no acknowledgment of confounding mechanism]',
      'PSM or IPTW mentioned but selection bias not identified'
    ],
    coreSCLabels: ['Method', 'Motivation'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: [
      'confounding by indication',
      'selection bias',
      'treatment choice',
      'propensity score',
      'IPTW'
    ]
  },

  {
    id: 'TTE10',
    name: 'Confounder adjustment variables and method fully described',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    severity: 'critical',
    passCondition:
      'Adjustment METHOD named (PSM, IPTW, or multivariable regression) AND variable CATEGORIES described (e.g., "age, comorbidities [list], lab values [which ones], prior medications").',
    failCondition:
      'Method stated ("PSM will be used") with no description of which variables or categories will be included.',
    passCues: [
      '"propensity score matching on age, gender, comorbidity index (Charlson), baseline HbA1c, prior antidiabetic use"',
      '"inverse probability weighting on demographics, [list], and clinical covariates at baseline"',
      '"multivariable Cox regression adjusted for age, sex, comorbidities, laboratory values"'
    ],
    failCues: [
      '"propensity score matching" [no covariates listed]',
      '"we will adjust for confounders" [vague, no list]'
    ],
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2,
    revisionKeywords: [
      'propensity score',
      'IPTW',
      'covariates',
      'adjusted',
      'variables',
      'demographics',
      'comorbidities'
    ]
  }
];

export const UNIVERSAL_PASS_THRESHOLD = 14;
export const TTE_PASS_THRESHOLD = 8;
export const METHODS_WORD_FRACTION_FAIL = 0.60;
export const METHODS_WORD_FRACTION_WARN = 0.50;
export const MIN_WORD_COUNT = 375;
export const MAX_WORD_COUNT = 1000;

export function getCriteriaForStudyType(studyType) {
  const base = [...UNIVERSAL_CRITERIA];
  if (studyType === 'tte') return [...base, ...TTE_CRITERIA];
  return base;
}

export function getAutoFailIds(studyType) {
  return getCriteriaForStudyType(studyType)
    .filter((c) => c.autoFail)
    .map((c) => c.id);
}

// NEW: Helper to get severity distribution (for anti-halo enforcement in LLM)
export function getSeverityDistribution(studyType) {
  const criteria = getCriteriaForStudyType(studyType);
  return {
    blocking: criteria.filter((c) => c.severity === 'blocking').length,
    critical: criteria.filter((c) => c.severity === 'critical').length,
    improvable: criteria.filter((c) => c.severity === 'improvable').length
  };
}
