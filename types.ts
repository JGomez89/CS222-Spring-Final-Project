// =============================================================================
// SUPERSEDED — Runtime source of truth is server/agents/proposal/types.js
// This file is kept for IDE type hints only. Do not import at runtime.
// =============================================================================
// Phase 3 Proposal Generator — Types, JSON Schemas, Rubric Map, Section Template
// Drop into: src/server/proposal/types.ts
// =============================================================================

// ----------------------------------------------------------------------------
// 0. PIPELINE INPUT  (assembled from Phase 1/2 state + novelty agent)
// ----------------------------------------------------------------------------

export type EffectDir = "favors intervention" | "favors comparator" | "mixed" | null;
export type PicoElement = "P" | "I" | "C" | "O";

export interface RawAbstract {
  pmid: string;
  title: string;
  abstract: string;
  url: string;
}

export interface PicoWithRationale {
  P: { text: string; rationale: string };
  I: { text: string; rationale: string };
  C: { text: string; rationale: string };
  O: { text: string; rationale: string };
}

/**
 * designSpec carries the FACTS produced by Phase 2 tools (index event, washout,
 * follow-up, comparator, confounders). The proposal agent NEVER authors these —
 * it only justifies them clinically. The auto-fail gate reads them directly.
 */
export interface DesignSpec {
  indexEvent: string | null;                 // time-zero; null => C20/TTE4 auto-fail
  comparator: {
    type: "active-user" | "non-user" | "general-pop"; // !== active-user => C18/TTE2 auto-fail
    drug: string;
  };
  washoutMonths: number | null;              // TTE5
  newUser: { lookbackMonths: number | null; prevalentExcluded: boolean }; // TTE3
  followUp: { startsAt: string; maxDurationMonths: number | null; censoring: string[] }; // TTE7
  analyticApproach: "ITT" | "per-protocol" | "both" | null;   // TTE8
  cohortCriteria: { inclusion: string[]; exclusion: string[] }; // C2, TTE6
  confounders: string[];                     // TTE9 / TTE10
  adjustmentMethod: "PSM" | "IPTW" | "multivariable" | null;   // TTE10
  feasibilityN: number | null;               // C4 (may be a placeholder estimate)
  irbDetermination: string | null;           // D1 (e.g. "#30442"); null => flag + inject
}

export interface ProposalInput {
  pico: PicoWithRationale;
  abstracts: RawAbstract[];                  // 50–200 typical; pre-filtered top-K upstream
  whatIsKnown: string[];
  whatIsMissing: string;
  domainNarrative: string;
  studyTypeLock: "TTE";                       // only TTE implemented; others stub
  therapeuticArea: { primary: string; secondary?: string };
  keywords: {
    clinical: string[];
    methodological: string[];
    mechanistic: string[];
    user: string[];
  };
  designSpec: DesignSpec;
}

// ----------------------------------------------------------------------------
// 1. PASS 0 OUTPUT — EvidenceLedger
// ----------------------------------------------------------------------------

export interface EvidenceRecord {
  id: string;            // "E1", "E2", ... assigned by orchestrator, NOT the LLM
  pmid: string;
  finding: string;       // <= 25 words, neutral
  design: string;
  population: string;
  effectDir: EffectDir;
  picoTag: PicoElement[];
  relevance: number;     // 0..1
  url: string;
}

export type EvidenceLedger = EvidenceRecord[];

// LLM returns this shape per abstract (no id/url — orchestrator attaches those):
export interface DistilledAbstract {
  finding: string;
  design: string;
  population: string;
  effectDir: EffectDir;
  picoTag: PicoElement[];
  relevance: number;
}

export const DISTILLED_ABSTRACT_SCHEMA = {
  type: "object",
  required: ["finding", "design", "population", "effectDir", "picoTag", "relevance"],
  additionalProperties: false,
  properties: {
    finding: { type: "string", maxLength: 240 },
    design: { type: "string" },
    population: { type: "string" },
    effectDir: { type: ["string", "null"], enum: ["favors intervention", "favors comparator", "mixed", null] },
    picoTag: { type: "array", items: { type: "string", enum: ["P", "I", "C", "O"] } },
    relevance: { type: "number", minimum: 0, maximum: 1 },
  },
} as const;

// ----------------------------------------------------------------------------
// 2. PASS 1 OUTPUT — Clinical Argument Graph (CAG)
// ----------------------------------------------------------------------------

type EvId = string; // "E12"

export interface CAG {
  burden: {
    claim: string;
    metrics: { prevalence?: string; incidence?: string; mortality?: string; cost?: string };
    evidence: EvId[];
    nonExpertClear: boolean;
  };
  gap: {
    exactCombo: string;        // names P + I + C + O combination unstudied at EHR scale
    whyMissing: string;
    connectsToBurden: boolean;
    evidence: EvId[];
  };
  picoRationale: {
    P: { why: string; evidence: EvId[] };
    I: { why: string; evidence: EvId[] };
    C: { why: string; evidence: EvId[] };
    O: { why: string; evidence: EvId[] };
  };
  designJustif: {
    // each field JUSTIFIES a designSpec fact; the spec itself is authoritative
    targetTrial: { population: string; assignment: string; outcome: string }; // TTE1
    timeZero: { clinicalJustification: string; evidence: EvId[] };            // TTE4
    comparator: { isActiveUser: boolean; clinicalChoice: string; evidence: EvId[] }; // TTE2
    newUserRationale: string;                                                 // TTE3
    washoutRationale: string;                                                 // TTE5
    followUpRationale: string;                                                // TTE7
    analyticRationale: string;                                                // TTE8
    confoundingByIndication: { named: boolean; mechanism: string; strategy: string; evidence: EvId[] }; // TTE9/10
  };
  impact: { mondayMorning: string; specific: boolean };
  intellectualMerit: { methodContribution: string; whyTTEnecessary: string };
}

export const CAG_SCHEMA = {
  type: "object",
  required: ["burden", "gap", "picoRationale", "designJustif", "impact", "intellectualMerit"],
  additionalProperties: false,
  properties: {
    burden: {
      type: "object",
      required: ["claim", "metrics", "evidence", "nonExpertClear"],
      properties: {
        claim: { type: "string" },
        metrics: {
          type: "object",
          properties: {
            prevalence: { type: "string" }, incidence: { type: "string" },
            mortality: { type: "string" }, cost: { type: "string" },
          },
        },
        evidence: { type: "array", items: { type: "string" } },
        nonExpertClear: { type: "boolean" },
      },
    },
    gap: {
      type: "object",
      required: ["exactCombo", "whyMissing", "connectsToBurden", "evidence"],
      properties: {
        exactCombo: { type: "string" },
        whyMissing: { type: "string" },
        connectsToBurden: { type: "boolean" },
        evidence: { type: "array", items: { type: "string" } },
      },
    },
    picoRationale: {
      type: "object",
      required: ["P", "I", "C", "O"],
      properties: {
        P: { $ref: "#/$defs/rationaleNode" },
        I: { $ref: "#/$defs/rationaleNode" },
        C: { $ref: "#/$defs/rationaleNode" },
        O: { $ref: "#/$defs/rationaleNode" },
      },
    },
    designJustif: {
      type: "object",
      required: ["targetTrial", "timeZero", "comparator", "newUserRationale",
        "washoutRationale", "followUpRationale", "analyticRationale", "confoundingByIndication"],
      properties: {
        targetTrial: {
          type: "object",
          required: ["population", "assignment", "outcome"],
          properties: { population: { type: "string" }, assignment: { type: "string" }, outcome: { type: "string" } },
        },
        timeZero: {
          type: "object",
          required: ["clinicalJustification", "evidence"],
          properties: { clinicalJustification: { type: "string" }, evidence: { type: "array", items: { type: "string" } } },
        },
        comparator: {
          type: "object",
          required: ["isActiveUser", "clinicalChoice", "evidence"],
          properties: { isActiveUser: { type: "boolean" }, clinicalChoice: { type: "string" }, evidence: { type: "array", items: { type: "string" } } },
        },
        newUserRationale: { type: "string" },
        washoutRationale: { type: "string" },
        followUpRationale: { type: "string" },
        analyticRationale: { type: "string" },
        confoundingByIndication: {
          type: "object",
          required: ["named", "mechanism", "strategy", "evidence"],
          properties: { named: { type: "boolean" }, mechanism: { type: "string" }, strategy: { type: "string" }, evidence: { type: "array", items: { type: "string" } } },
        },
      },
    },
    impact: {
      type: "object",
      required: ["mondayMorning", "specific"],
      properties: { mondayMorning: { type: "string" }, specific: { type: "boolean" } },
    },
    intellectualMerit: {
      type: "object",
      required: ["methodContribution", "whyTTEnecessary"],
      properties: { methodContribution: { type: "string" }, whyTTEnecessary: { type: "string" } },
    },
  },
  $defs: {
    rationaleNode: {
      type: "object",
      required: ["why", "evidence"],
      properties: { why: { type: "string" }, evidence: { type: "array", items: { type: "string" } } },
    },
  },
} as const;

// ----------------------------------------------------------------------------
// 3. PASS 2 OUTPUT — SectionPlan (DETERMINISTIC, no LLM call)
// ----------------------------------------------------------------------------

export type SectionName =
  | "Specific Aims"
  | "Significance"
  | "Approach"
  | "Limitations"
  | "Timeline"
  | "Broader Impacts"   // optional; included only if requested
  | "References";

export interface SectionPlan {
  section: SectionName;
  order: number;
  realizesNodes: string[];   // dot-paths into CAG, e.g. "designJustif.comparator"
  mustReference: string[];   // CAG node keys this section MUST connect to
  evidenceIds: EvId[];       // union of evidence on realized nodes (filled by orchestrator)
}

/**
 * Canonical TTE section taxonomy + mandatory cross-reference edges.
 * This is a CONSTANT, not LLM output. Pass 2 = template + evidence union (pure fn).
 */
export const SECTION_TEMPLATE: Omit<SectionPlan, "evidenceIds">[] = [
  { section: "Specific Aims", order: 1, realizesNodes: ["gap", "picoRationale", "impact"], mustReference: ["gap"] },
  { section: "Significance", order: 2, realizesNodes: ["burden", "gap", "intellectualMerit"], mustReference: ["burden", "gap"] },
  { section: "Approach", order: 3, realizesNodes: ["picoRationale", "designJustif"], mustReference: ["picoRationale", "designJustif"] },
  { section: "Limitations", order: 4, realizesNodes: ["designJustif.confoundingByIndication"], mustReference: [] },
  { section: "Timeline", order: 5, realizesNodes: [], mustReference: [] },
  { section: "References", order: 99, realizesNodes: [], mustReference: [] },
];

export const BROADER_IMPACTS_SECTION: Omit<SectionPlan, "evidenceIds"> = {
  section: "Broader Impacts", order: 6, realizesNodes: ["gap", "impact"], mustReference: ["gap", "impact"],
};

// ----------------------------------------------------------------------------
// 4. PASS 4 OUTPUT — ClaimMap
// ----------------------------------------------------------------------------

export interface ClaimRecord {
  span: string;            // verbatim sentence/clause from draft
  claimText: string;       // the atomic factual claim
  supportedBy: EvId[] | "UNSUPPORTED";
}
export type ClaimMap = ClaimRecord[];

export const CLAIMMAP_SCHEMA = {
  type: "object",
  required: ["claims"],
  properties: {
    claims: {
      type: "array",
      items: {
        type: "object",
        required: ["span", "claimText", "supportedBy"],
        properties: {
          span: { type: "string" },
          claimText: { type: "string" },
          supportedBy: {
            oneOf: [
              { type: "array", items: { type: "string" } },
              { const: "UNSUPPORTED" },
            ],
          },
        },
      },
    },
  },
} as const;

// ----------------------------------------------------------------------------
// 5. PASS 5 — Refiner critique
// ----------------------------------------------------------------------------

export interface RefineCritique {
  node: string | null;     // dot-path into CAG to edit; null => no further changes
  deficiency: string;
  fix: string;             // the corrected content for that node (prose/JSON fragment)
}

export const REFINE_SCHEMA = {
  type: "object",
  required: ["node", "deficiency", "fix"],
  properties: {
    node: { type: ["string", "null"] },
    deficiency: { type: "string" },
    fix: { type: "string" },
  },
} as const;

// ----------------------------------------------------------------------------
// 6. AUTO-FAIL + RUBRIC RESULT
// ----------------------------------------------------------------------------

export type AutoFailCode = "C18" | "C20"; // halting auto-fails (TTE2/TTE4 equivalents)

export interface AutoFailReport {
  halted: boolean;
  failures: { code: AutoFailCode; reason: string; routeTo: string }[];
  flags: { code: "C13"; reason: string; injected: string | null }[]; // IRB: flag + inject, not halt
}

export type RubricStatus = "pass" | "fail" | "external" | "render-checked" | "post-hoc";

export interface RubricResult {
  // criterionId -> status + how it was determined
  [criterionId: string]: { status: RubricStatus; note: string };
}

// ----------------------------------------------------------------------------
// 7. STREAM EVENTS (orchestrator -> UI)
// ----------------------------------------------------------------------------

export type PipelineEvent =
  | { type: "pass-start"; pass: number; label: string }
  | { type: "ledger"; ledger: EvidenceLedger }
  | { type: "cag"; cag: CAG }
  | { type: "autofail"; report: AutoFailReport }   // if halted:true, pipeline stops after this
  | { type: "spine"; plan: SectionPlan[] }
  | { type: "section-delta"; section: SectionName; delta: string }
  | { type: "section-done"; section: SectionName; text: string }
  | { type: "claimmap"; claimMap: ClaimMap; strickenCount: number }
  | { type: "refine"; critique: RefineCritique; iteration: number }
  | { type: "done"; proposal: string; rubric: RubricResult }
  | { type: "error"; pass: number; message: string };
