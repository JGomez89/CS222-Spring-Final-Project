# Rubric Agent v2 — Issues & Fixes

Based on Cursor's implementation plan audit, two bugs were found in the provided `rubricAgent.js` and corrected in `rubricAgent.js.corrected`.

---

## Issue 1: TTE2 Keyword Fallback Pattern Syntax Error

### Problem
The original pattern array for TTE2 tried to use negated RegExp directly in an array:
```javascript
TTE2: [/\bactive\s+.*\bcomparator|drug.*vs.*drug|treatment.*vs.*treatment/, !/\bnon.?user|\buntreated|\bno\s+treatment|\bgeneral\s+population/]
```

This fails at runtime because:
- `!/regex/` returns a boolean (`false`), not a RegExp
- The loop `patternArray.some((p) => { if (p instanceof RegExp && p.source.startsWith('(?!')...) }` can't handle mixed types
- Causes TTE2 keyword fallback to always fail

### Solution (Applied)
Replaced with explicit positive/negative pattern logic:

```javascript
TTE2: {
  positive: /\bactive\s+.*\bcomparator|drug.*vs.*drug|treatment.*vs.*treatment/,
  negative: /\bnon.?user|\buntreated|\bno\s+treatment|\bgeneral\s+population|\busual\s+care/
}
```

New `testPattern()` function handles both simple RegExp and object-based patterns:

```javascript
const testPattern = (patternSpec) => {
  if (patternSpec instanceof RegExp) {
    // Simple positive match
    return patternSpec.test(t);
  }
  if (typeof patternSpec === 'object' && patternSpec !== null) {
    // Explicit positive/negative logic
    const positivePass = !patternSpec.positive || patternSpec.positive.test(t);
    const negativePass = !patternSpec.negative || !patternSpec.negative.test(t);
    return positivePass && negativePass;
  }
  return false;
};
```

### Impact
- TTE2 (active comparator) now correctly fails when proposal mentions "non-user" or "untreated" comparator
- Fallback is safer and more predictable
- No breaking changes to other criteria

**Affected line:** `function keywordFallback()` — Lines 134–180 rewritten

---

## Issue 2: antiHaloCheck Data Lost in Aggregation

### Problem
The LLM batch prompt returns `antiHaloCheck` metadata:
```javascript
{
  passCount: number,
  failCount: number,
  autoFailCount: number,
  expectedRange: { min, max },
  flagged: boolean  // true if distribution suspicious
}
```

But the grading pipeline discarded this data:
- `gradeBatch()` extracted `parsed.results` but ignored `parsed.antiHaloCheck`
- No metadata flowed to `aggregateResults()`
- Frontend couldn't audit grading quality or see which batches triggered anti-halo warnings
- Risk: subtle biases in LLM grading go undetected

### Solution (Applied)
Modified grading pipeline to thread antiHaloCheck data through:

1. **`gradeBatch()` now returns object instead of array:**
   ```javascript
   // Before:
   return batch.map((c) => keywordFallback(c, proposalText));
   
   // After:
   return {
     results: batch.map((c) => keywordFallback(c, proposalText)),
     antiHaloCheck: antiHaloCheckFromBatch
   };
   ```

2. **Main grading loop collects antiHaloChecks:**
   ```javascript
   const antiHaloChecks = [];
   for (const batch of batches) {
     const { results, antiHaloCheck } = await gradeBatch(...);
     llmResults.push(...results);
     if (antiHaloCheck) {
       antiHaloChecks.push(antiHaloCheck);
     }
   }
   ```

3. **`aggregateResults()` receives and exposes audit data:**
   ```javascript
   const antiHaloAudit = {
     batchChecks: antiHaloChecks.filter(Boolean),
     flaggedCount: antiHaloChecks.filter((c) => c?.flagged).length,
     shouldReview: antiHaloChecks.some((c) => c?.flagged)
   };
   
   if (antiHaloAudit.shouldReview) {
     console.warn(`[rubricAgent] Anti-halo audit: ...`);
   }
   ```

4. **Result includes audit trail:**
   ```javascript
   return {
     ...
     antiHaloAudit,  // { batchChecks, flaggedCount, shouldReview }
     advancement: ...
   };
   ```

### Impact
- Grading quality audit trail now visible in server logs
- Frontend can display warning if grading quality is questionable
- Enables monitoring for systematic biases in LLM grading
- `antiHaloAudit.shouldReview` signals when human review is recommended
- **Backwards compatible**: existing code ignoring `antiHaloAudit` continues to work

**Affected functions:**
- `gradeBatch()` — Lines 217–247 rewritten to return object
- `aggregateResults()` — Lines 250–310 updated to accept and process antiHaloChecks
- `gradeProposal()` — Lines 314–339 updated to collect and pass antiHaloChecks

---

## Testing These Fixes

### Fix 1 — TTE2 Fallback
```javascript
// Test case: proposal mentions "usual care" as comparator
const t = "we compare drug A to usual care in patients with diabetes".toLowerCase();
const pass = testPattern(patterns.TTE2);
// Expected: false (positive matches but negative also matches "usual care")
```

### Fix 2 — antiHaloCheck Threading
```javascript
const { gradeResult, sentenceBank, wordCount } = await gradeProposal({
  proposalText: "...",
  studyType: "tte",
  pico: {...}
});

console.log(gradeResult.antiHaloAudit);
// Expected shape:
// {
//   batchChecks: [
//     { passCount: 4, failCount: 0, flagged: false },
//     { passCount: 3, failCount: 2, flagged: false },
//     ...
//   ],
//   flaggedCount: 0,
//   shouldReview: false
// }
```

---

## File Versions

- **Original (buggy):** `/mnt/user-data/uploads/rubricAgent.js`
- **Corrected:** `/mnt/user-data/outputs/rubricAgent.js.corrected`

For Cursor implementation: **Use `rubricAgent.js.corrected`** as the final version.

---

## Cursor Integration Checklist

- [ ] Replace `server/agents/rubricAgent.js` with `rubricAgent.js.corrected`
- [ ] Verify TTE2 keyword fallback test case passes (proposal with "usual care" fails)
- [ ] Check server logs for `[rubricAgent] Anti-halo audit:` messages during grading
- [ ] Frontend can access `gradeResult.antiHaloAudit` in RubricPane (optional display)
- [ ] Regression: `gradeResult.advancement` still gates Export button correctly
- [ ] Regression: `gradeResult.criteria[].severity` / `.confidence` still present on all items
