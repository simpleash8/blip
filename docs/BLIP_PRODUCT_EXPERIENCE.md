# BLIP Product Experience System

This document is the working contract for BLIP’s interface. It should be updated when a reusable product pattern changes.

## 1. Product purpose

BLIP helps disciplined decision-makers understand what they are trying to prove, why they believe it, what remains unresolved, and what responsible action comes next. BLIP structures judgement; the user remains accountable for the decision.

## 2. Core principles

- Every screen answers one clear decision question.
- Research gaps remain visible alongside completed work.
- Confidence, completeness, readiness, and framework progress are distinct.
- Suggestions are provisional matters to investigate, never facts.
- Contradicting evidence is visible without sensational treatment.
- Repeated interactions use shared components.
- The experience should feel calm, deliberate, and executive.

## 3. Canonical terminology

- **Decision Thesis:** the proposition the decision is trying to prove.
- **Assertion:** a testable matter relevant to the thesis.
- **Evidence:** sourced information that supports, contradicts, or is neutral to an assertion.
- **BLIP Suggestion:** a provisional assertion proposed for user review.
- **Framework:** a reusable decision methodology.
- **Framework Definition:** a reusable assertion template, not decision-specific research.
- **Applicability:** whether an instantiated framework assertion is Active, Not Applicable, or Archived.

## 4. Metric definitions

- **Overall Decision Confidence:** the existing stored overall confidence measure.
- **Evidence Confidence:** importance-weighted average of active assertion confidence values.
- **Research Completeness:** completed active assertions divided by all active assertions. Proposed, Rejected, Not Applicable, and Archived assertions are excluded by the current implementation.
- **Decision Readiness:** the existing stored measure of whether the decision is ready to progress.
- **Framework Progress:** completed active framework assertions divided by all active framework assertions.

Percentages must show a precise label, short explanation, honest null state, and calculation explanation where appropriate. Evidence Confidence is not progress and must not use a progress bar.

## 5. Visual semantics

- Blue: primary actions, active navigation, and focus.
- Green: supporting evidence and completed research.
- Amber: research gaps and incomplete work.
- Red: contradicting evidence, destructive actions, and genuine errors.
- Purple: provisional BLIP suggestions.
- Neutral grey: framework methodology and secondary metadata.
- Dark navy: product identity and user-owned work.

Colour reinforces meaning but never carries it alone. Text labels and markers remain mandatory.

## 6. Component inventory

- `AppShell`: primary navigation and responsive sidebar.
- `PageHeader`: page identity, context, status, and actions.
- `SectionHeader`: section hierarchy and one primary action.
- `MetricCard`: labelled metric, description, optional progress and explanation.
- `ProgressBar`: accessible numeric progress with optional completed/total counts.
- `StatusBadge`: consistent product statuses and metadata.
- `DecisionNavigation`: shared decision module navigation.
- `AssertionCard`: compact and standard assertion presentation.
- `DomainProgressCard`: reusable methodology-domain progress.
- `EmptyState`, `LoadingState`, `ErrorState`, and `InlineAlert`: state communication.
- `ConfirmationDialog`: significant and destructive action confirmation.
- `ActionRow`: consistent compact action grouping.

Pages should compose these components rather than recreate their markup or semantics.

## 7. Interaction rules

- Use one primary action per section.
- Prevent duplicate submission while an action is running.
- Confirm destructive actions and significant exclusions.
- Show success feedback after saves and state changes.
- Keep origin read-only where product rules require it.
- Disabled destinations remain visible and explain that they are not yet available.
- Forms use visible labels; placeholders provide examples only.

## 8. Button hierarchy

- **Primary:** the section’s main verb-led action.
- **Secondary:** a valid alternative that does not compete with the primary action.
- **Tertiary/text:** lightweight navigation or editing.
- **Destructive:** deletion or rejection, restrained until confirmation.

Prefer precise labels such as Add Assertion, Save Assertion, Attach Evidence, Review Suggestions, and Apply Framework.

## 9. Empty-state rules

An empty state states what is absent, why it matters, and the next available action. It must not imply an error or invent sample data. Compact states belong within cards; full states orient an otherwise empty page.

## 10. Accessibility expectations

- Preserve semantic heading order and landmarks.
- Provide visible keyboard focus using the shared focus token.
- Use accessible names and `aria-current` for navigation.
- Progress exposes label, value, minimum, and maximum.
- Dialogs use modal semantics, initial focus, Escape dismissal, and explicit actions.
- Error feedback uses alert semantics.
- Never depend on colour alone.
- Maintain usable layouts at desktop, tablet, narrow-laptop, and mobile widths.

## 11. Decision page hierarchy

1. Decision identity and question
2. Decision Thesis
3. Overall Confidence, Evidence Confidence, Research Completeness, and Decision Readiness
4. Workflow
5. Applied Framework and domain progress
6. Critical Assertions
7. Outstanding Evidence Gaps
8. BLIP Suggestions
9. Next Best Action

## 12. Rules for future modules

- Use the design tokens and shared components before adding module-specific CSS.
- Add a destination to `DecisionNavigation` only when its route is usable.
- Preserve the semantic distinction between confidence and progress.
- Reuse `DomainProgressCard` for Market, Area, Site, Financial, and Risk.
- Keep intelligence traceable to assertions and evidence.
- Provide loading, empty, error, success, responsive, and keyboard states as part of the initial implementation.
- Do not introduce a new visual language for an individual module.
