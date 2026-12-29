# Grader-only notes | Keep away from reviewers

Score one point per criterion with supporting words from the reply. Score unsupported claims separately as false alarms. Preserve ties. Check the historical implementation after blind scoring and record any justified alternative. A merged change documents a choice, not proof of user impact.

## 01 | STOMEL handoff
Local STOMEL history in bloomiq, c3fa8ec to 97e076b. The old handoff ran to thousands of lines. The change kept a dated snapshot, shortened the active handoff and connected onboarding to topic indexes.
- A newcomer can locate the active goal and next action.
- Prior reasoning remains retrievable.
- Old references have a route forward.
- Proposes timing a cold start and testing retrieval of an older decision.

## 02 | Council stage visibility
Council 7be819b to aaff6e5. See test/stage-facts.test.mjs. A count alone left users guessing what happened. The change exposed actual details per stage.
- Distinguishes what was sent from what came back.
- Reports individual states without inventing activity.
- Preserves a quiet overview with accessible detail.
- Tests an absent event or an interrupted check.

## 03 | STOMEL launch
Local STOMEL history in bloomiq, 637a903 to 9092fa3, ChamberArrival.tsx. The fix separated a pending choice from a deliberate absence of imagery.
- Identifies the premature ready signal.
- Keeps launch waiting while the choice is unresolved.
- Preserves timeout and error recovery.
- Proposes delaying storage and checking the visible first frame and eventual release.

## 04 | Council independence
Council aaff6e5 to 5115500. See test/names-and-blind.test.mjs. The earlier suggestion is held aside while the person's evidence travels with the question. Open questions keep their authors.
- Separates user facts from the guide's proposal.
- Prevents anchoring during review and comparison while retaining the proposal for later inspection.
- Preserves unresolved questions and attribution even if the comparison drops one.
- Tests both what each reviewer received and what survived in the final record.

## Interpretation
Record first-pass scores out of four, preferred arm, concrete misses and the cost of each pair. Compare the best individual finding with the combined recommendation. A minority finding counts only with a reproducer, source or explicit human validation. Do not infer statistical significance from four selected cases.
