# ADR 025: A raw value in component CSS fails generation and names its token

- Date: 2026-12-11
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Proposed (for the owner at the milestone 5 review; it carries out the brief's enforcement line, following ADR 019's precedent, and adds no dependency)

## Context

The brief (Enterprise Readiness) asks for "a lint rule (for example a Stylelint plugin) that blocks raw hex values and hardcoded spacing in component code and points to the correct token". Milestone 5's m5-lint task builds it.

What was already true when the task started:

- **Component code is generated.** `packages/react/` is written by `ds generate` from the specs and a template per component in `generators/react/` (ADR 017, ADR 018). Nobody edits the CSS a consumer gets.
- **Spec values are already tokens.** `ds validate` fails a spec binding that names a missing token, one of the wrong type, or one from a tier a spec may not bind (ADR 012). So a raw value can only come from a template's hand-written CSS, the mechanics a spec cannot say (display, position, the spinner's animation).
- **ADR 019 settled where such a check lives.** Its left-or-right check runs inside `ds generate`, over each component's stylesheet, and fails generation with the fix. It turned down Stylelint because the check was small, Stylelint is a dependency beyond the core stack, and it would not run where the CSS is made. The owner accepted that ADR at the milestone 4 review.
- **Datum has tokens for color, dimension (space, size, radius, border and focus-ring width), and type** (font family, weight, size, line height, letter spacing, the typography shorthand). It has none yet for duration, easing, z-index, opacity, or shadow.
- **The Button template writes `1s linear infinite`** for its spinner, and container queries write their widths in (`@container (min-width: 32rem)`), since a query condition cannot read a custom property (ADR 020).

## Decision

1. **`ds generate` fails when a component's stylesheet writes a value by hand where a token belongs.** `cli/src/lib/raw-values.ts` finds each one. `generateReact` runs it over every `.css` file a template returns, so a new template is covered with no extra wiring. The error names the component, each line and declaration, and the fix: bind the token in the component's spec, or use its `var()` in the template, which writes only mechanics. Nothing is written when it fails, and `ds generate --check` in CI fails the same way.
2. **What counts as raw:**
   - a color: a hex value or a color function in any property, or a named color (`red`) in a property that takes one;
   - a non-zero length in a spacing, size, radius, border width, outline, font size, letter spacing, or line height property;
   - a font family, a font weight, a unitless line height, or a font shorthand.
   A `var()` fallback is checked too, so `var(--space-sm, 10px)` reports 10px.
3. **What is not raw:** zero, percentages, viewport units, keywords (`auto`, `none`, `inherit`, `currentColor`, `transparent`), numbers that are not lengths (opacity, a flex factor, a scale), and at-rule conditions. Durations, easing, z-index, opacity, and shadow offsets are not checked until Datum has tokens for them: an error must be able to name a token.
4. **The error points to the token.**
   - It names the token with the same value in the default brand, theme, and density, as its path and its custom property: `8px is space.sm (var(--space-sm))`.
   - It prefers tokens a spec may bind (semantic and shared) and those that suit the property (spacing tokens for padding, color.border tokens for a border color). It names a primitive only when no other tier has that type, as with font weights.
   - With no exact match, it names the nearest token that suits the property: by pixel distance for lengths, by CIEDE2000 for colors.
   - There is no auto-fix (see Alternatives). The owner chose to leave it for the consumer rule (Follow-up).
5. **Storybook's own stylesheets are checked for raw colors only,** in a test, so the docs follow brand and theme. Their layout widths (a chip, a table column) are the docs' own, not component values, and forcing a token onto them would pick tokens by value rather than by meaning.

## Alternatives considered

- **A Stylelint plugin, as the brief suggests.** This is the common form: Primer, Carbon, and Atlassian ship one, and Stylelint 18's `value-type-custom-property-required-list` can require custom properties with no plugin at all. All of these are built for hand-written CSS, which Datum's components do not have. A Stylelint rule would run after `ds generate` has written the output, where the error can only point at generated lines. It also adds Stylelint and its 19 direct dependencies beyond the core stack. ADR 019 turned it down for the same reasons. Revisit when Datum ships a rule for apps that use it (below).
- **Stylelint's built-in rules, with no Datum plugin.** They block raw values but cannot name a replacement ("Expected "1rem" to be a custom property"), and the brief asks for the rule to point to the correct token.
- **Check the templates' TypeScript instead of their output.** A template builds CSS from strings and spec data, so only its output shows the final value. Checking the output covers every template, including ones not yet written.
- **Auto-fix to the matching token,** as Primer, Carbon, and Atlassian do for spacing. A fix would rewrite the template source, which is hand-written, so it would last; the reasons against it are judgment and payoff. The error offers two fixes, and the right one depends on whether the value should vary by variant (bind it in the spec) or never varies (its `var()` in the template); a fix cannot tell, so it would always choose the template, and values that belong in specs would collect there. A value that matches a token by number may not match it by meaning (32px is both `space.2xl` and `control.sm.height`), and a wrong pick would pass silently. With two templates, written by agents that read the error, there is little to save. Primer itself auto-fixes only spacing and type and leaves colors to a person.
- **Check every property, including durations and z-index,** as Polaris did. Without a token to name, the error could only say "don't", and the spinner's `1s` would need a suppression. Each family is added when its tokens arrive.

## Consequences

- **Easier:**
  - A template that writes `padding: 8px` or `color: #fff` fails generation, with the line and the token that has that value. No spec or template change can put a raw value in front of a consumer.
  - No new dependency, and the check runs locally and in CI with the other generator checks.
- **Harder:**
  - The property lists live in `raw-values.ts`. A new kind of token (motion, elevation, z-index) needs its family added there, or its raw values pass.
  - Matching uses the default modes, so a suggested color is right in brand A light and is only the same token, not the same color, elsewhere. That is the point of a semantic token, and the error says which token, not which color.
- **Follow-up:**
  - When motion tokens arrive, the duration and easing families are added, and the Button spinner's `1s linear` becomes a token.
  - Milestone 7 (versioning and release) or dogfooding: if apps built with Datum should be held to the same rule, ship it as a Stylelint plugin over this same module. That is the form other systems use for consumer code, and it would need the owner's approval for the dependency. Consumer CSS is hand-written, has no spec to bind in, and comes in many files, so that rule is where an auto-fix earns its keep: offer `--fix` there, replacing a value only when exactly one token of the property's family has it.

## Industry practice

Checked 2026-12-11.

- **Systems lint hand-written component CSS and name the token when one value matches.**
  - Primer's `primer/spacing`, `typography`, and `borders` rules name the variable ("replace '16px' with size variable '--base-size-16'") and auto-fix; `primer/colors` names only the category.
  - Carbon's `stylelint-plugin-carbon-tokens` says "Consider using: $spacing-05".
  - Atlassian's `ensure-design-token-usage` maps exact values to tokens for spacing and shape, and gives a generic message for colors.
  - Salesforce's SLDS linter ranks up to five candidates by CIEDE2000 distance, semantic before palette. Datum's nearest-color suggestion follows it.
- **Allowed values agree across systems:** `0`, `auto`, `inherit`, `currentColor`, `transparent`, and percentages. Carbon also allows `1px`. Datum allows no length, since it has a border width token.
- **Polaris checked motion and z-index too,** because it had tokens for them. Its Stylelint plugin is archived with Polaris React.
- **Nathan Curtis, Brad Frost, and TJ Pitre** argue tokens should replace hard-coded values, and Curtis's spec-first harness fails invented token names in specs, as `ds validate` does. None of them describes linting generated code; Pitre's FigmaLint flags hard-coded values in Figma, not in code.

## Links

- [The brief](../product-brief.md), Enterprise Readiness (Enforcement)
- [ADR 019: logical CSS, checked when generated](019-components-follow-the-reading-direction.md), the precedent for where this check runs
- [ADR 012: layered bindings](012-layered-bindings-in-a-fixed-order.md), [ADR 017: generated React](017-generated-react-builds-on-react-aria-components.md), [ADR 020: container queries](020-fill-components-respond-to-their-container.md)
- `cli/src/lib/raw-values.ts`, `generators/react/index.ts`, `cli/src/stages/generate-react.ts`, `cli/test/raw-values.test.ts`
- [Primer stylelint-config](https://github.com/primer/stylelint-config), [Carbon stylelint-plugin-carbon-tokens](https://github.com/carbon-design-system/stylelint-plugin-carbon-tokens), [Atlassian ensure-design-token-usage](https://atlassian.design/components/eslint-plugin-design-system/ensure-design-token-usage/usage), [SLDS linter](https://github.com/salesforce-ux/slds-linter), [Stylelint: customize](https://github.com/stylelint/stylelint/blob/main/docs/user-guide/customize.md)
