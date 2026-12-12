# ADR 027: Two read-only subagents review what validation cannot judge

- Date: 2026-12-11
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-12, by Ben Averill, in the milestone 5 review, as written)
- Components: button

## Context

The brief's Agent-Friendly Repo Conventions name "/agents (subagents such as a spec reviewer or accessibility checker)" in `.claude/`, and milestone 5's m5-agents task builds them.

What was already true when the task started:

- **Rules are already automated.** `ds validate` checks each spec's schema, cross-references, composition, contrast on every resolved row, and the accessibility contract's consistency. `npm run test-storybook` runs axe-core on every story and checks each spec's contract (ADR 022). Generation fails on a raw value (ADR 025), and CI gates all of it (ADR 026).
- **What is left is judgment.** No rule can say whether a prop should exist, whether a token is bound for its meaning or its value, whether usage guidance helps an agent choose, or whether the contract is the right one for the component. Deque reports that axe-core finds about 57% of issues found in its audits, and by criterion: contrast 83%, Name, Role, Value 54%, Keyboard 2.49%, Focus Visible 0%.
- **Claude Code subagents** are Markdown files in `.claude/agents/` with a `name`, a `description` that tells the main agent when to delegate, optional `tools` and `model`, and a body that is the subagent's instructions. A subagent runs in its own context and returns a report, so its read is not anchored on the author's reasoning.
- Specs and templates are written by agents and reviewed by the owner at the merge. There is one spec with a template beyond Icon today: Button.

## Decision

1. **Two subagents, `spec-reviewer` and `accessibility-checker`,** in `.claude/agents/`. They read and report; neither changes a file. Their tools are Read, Grep, Glob, and Bash (for `npm run validate`, `ds build --check`, and `git diff`), and the accessibility checker also has WebFetch, to read the APG pattern the spec names. Both run on the session's model.
2. **Each covers what automation cannot.** Each first runs `npm run validate` and stops on its errors, since a spec that fails validation is not ready for review. Then:
   - `spec-reviewer` reads the spec, `specs/AGENTS.md`, the other specs, its resolved table, and the diff against main, and judges twelve items: purpose, name and category, anatomy, minimal props, prop shape, prop descriptions, variants and states, token intent, consistency, composition, usage guidance, and readiness.
   - `accessibility-checker` reads the spec, its resolved table, the generated React and CSS, the template, the stories, the token values, and the APG pattern, and judges twelve items: pattern, role, name, keyboard, focus, states announced, contrast minimums, target size (WCAG 2.5.8), text resizing and spacing, reduced motion, direction, and usage guidance.
3. **Every item gets a verdict:** pass, a finding, not applicable, or not checked with the reason. A pass rests on something the reviewer read; evidence out of reach is not checked, and the accessibility checker names the checks that need a person (a screen reader, real zoom, forced colors). The review is done when each item has one.
4. **One report shape.** A verdict (ready, or changes needed with the count of must-fix findings), then each finding with its severity (must, should, could), where (file, line, field), what, why (the checklist item, the rule, the WCAG criterion, or the APG section), and the fix. A finding that a rule could catch every time says so, so it can move into `ds validate`. The checklist closes the report. The report informs the author and the owner; the owner decides.
5. **When they run.** Before opening a pull request that adds or changes a spec or a React template, the author runs both on each component it touches, fixes the must findings, and puts each verdict and its open findings in the pull request. `AGENTS.md` and `specs/AGENTS.md` say so. An agent without Claude Code subagents follows the same file as a checklist.

## Alternatives considered

- **Skills instead of subagents.** A skill runs in the author's own context, where the review is anchored on the reasoning that wrote the spec. A subagent starts fresh and reads the files, which is the point of a second reader. The checklists could later also ship as a skill for consumers.
- **One reviewer for both.** The accessibility review reads different material (generated code, CSS, the APG, WCAG) and needs WebFetch; the spec review reads the other specs. Two short checklists each stay legible, and a combined one sprawls. The brief names both.
- **Run them in CI.** A model in CI needs an API key as a secret, costs money on every pull request, and gives an answer that can change between runs, which is a poor fit for a required check (ADR 026). Their findings inform the owner's merge, which is already the human gate.
- **Let them fix what they find.** Most findings are judgment calls (a default, a token's meaning, a label's length), and Primer's component API grader says the same of its own: agent judgment is not maintainer sign-off. The author applies the fixes, and the owner sees them in the diff.

## Consequences

- **Easier:**
  - Every spec or template change arrives with a second reading on API and accessibility, with each item's verdict, before the owner looks.
  - Findings that a rule could catch become candidates for `ds validate`, so the deterministic layer grows from real reviews.
- **Harder:**
  - A pull request that changes a spec takes two more agent runs, a few minutes and some tokens each.
  - The checklists must keep up with the schema and the rules: a new spec section, or a rule moved into `ds validate`, means editing the matching file.
  - Results vary between runs; the checklist and the cited evidence keep them comparable.
- **Trials,** with each definition run as written:
  - On Button as it is, both said ready. The spec reviewer gave 2 should and 6 could findings, and the accessibility checker 2 should and 3 could.
  - Five problems planted in Button that all pass `ds validate` (a vague description, a lorem ipsum example, a text token on the secondary border, Enter without Space, and a usage line that dropped the link alternative): the spec reviewer found all five (3 must, 2 should), and the accessibility checker all five (Space as must), plus the existing findings.
- **Follow-up,** accepted as written at the milestone 5 review and scheduled as m6-button-fixes, the first task of milestone 6 (findings on Button as it is):
  - A loading Button without a loading label announces nothing new; make `loading-label` required with `loading`, or say why not.
  - The container's height is a fixed `block-size` and the label does not wrap, which can clip text at 200% or with text spacing (WCAG 1.4.10, 1.4.12); emit `min-block-size`, or say why one line is safe.
  - The `size` description says text size comes from the control tier, but the label binds `typography.label.{size}`.
  - Nothing lets a Button submit its form, though the description names saving a form.
  - Rule candidates for `ds validate`: a `button` pattern needs Enter and Space; the spec contrast check could cover `border-color` and `focus-ring-color` against the surface.
  - Resolved in m6-button-fixes (2026-12-12): `loading-label` has `required-with: loading`, which the React props type enforces (ADR 029); `height` now emits `min-block-size` and the label may wrap; the `size` description names `typography.label`; a `type` prop (button, submit, reset) submits a form; `ds validate` requires every activation key of a pattern and checks borders and focus rings against every surface.

## Industry practice

- **Primer** ships a read-only `component-api-grader` agent with verdicts PASS, GAP, N/A, and NOT MEASURED, severities BLOCK, FIX, and NIT, and the rule that unknown evidence is never a pass; its review rules each cite the ADR they come from.
- **Fluent** ships a `review-pr` skill with BLOCKER, WARNING, and INFO findings, accessibility among them. **Spectrum** ships a report-only `spectrum-audit` that cites `file:line` and "only line numbers you actually read". **Salesforce** has an accessibility review skill that ties each finding to a WCAG criterion and flags only clear violations. **Coinbase CDS** has an accessibility skill whose manual screen reader checks must be marked done or pending.
- **TJ Pitre** separates deterministic checks, governance (such as accessibility rules), and taste, and says the first two should run before an engineer opens the pull request.
- **Nathan Curtis's** component review marks each checklist item pass, fail, or not applicable.
- Kaelig's State of AI in Design Systems survey (July 2026, 21 systems) records review agents or skills in Primer, Fluent, MUI, Chakra, Spectrum, Coinbase CDS, Atlassian, and Salesforce.

## Links

- [Product brief](../product-brief.md): Agent-Friendly Repo Conventions
- [ADR 022: accessibility tests](022-every-story-is-an-accessibility-test-checked-against-its-spec.md), [ADR 025: raw values](025-a-raw-value-in-component-css-fails-generation-and-names-its-token.md), [ADR 026: one required check](026-one-required-check-gates-every-pull-request.md)
- `.claude/agents/spec-reviewer.md`, `.claude/agents/accessibility-checker.md`, `AGENTS.md`, `specs/AGENTS.md`
- [Claude Code subagents](https://code.claude.com/docs/en/sub-agents), [Primer component-api-grader](https://github.com/primer/react/blob/main/.github/agents/component-api-grader.agent.md), [Fluent review-pr](https://github.com/microsoft/fluentui/blob/master/.agents/skills/review-pr/SKILL.md), [Spectrum audit](https://react-spectrum.adobe.com/.well-known/skills/spectrum-audit/SKILL.md), [Salesforce accessibility validate](https://github.com/forcedotcom/sf-skills/blob/main/skills/experience-accessibility-validate/SKILL.md), [Coinbase CDS accessibility](https://github.com/coinbase/cds/blob/8a553e592884490f47365f0feafba6d5e5971f79/skills/cds-accessibility/SKILL.md), [Pitre: design engineering has a handoff](https://southleft.substack.com/p/design-engineering-has-a-handoff), [Curtis: the Figma component review](https://medium.com/eightshapes-llc/the-figma-component-review-f42114450b4d), [Kaelig's survey](https://github.com/kaelig/state-of-ai-in-design-systems), [axe-core](https://github.com/dequelabs/axe-core), [Deque coverage report](https://www.deque.com/automated-accessibility-coverage-report/), [APG button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/)
