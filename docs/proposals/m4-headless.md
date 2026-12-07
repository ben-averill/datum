# Proposal: milestone 4, the headless primitive

- Date: 2026-12-07
- Status: Accepted (2026-12-07, by Ben Averill, as written, with all five recommendations and the react-aria-components dependency). Recorded in ADR 017.
- Covers: which library gives generated React components their behavior, how the generated layer sits on it, and the decisions m4-icon and m4-button need first

Milestone 4 generates React components from the specs. The brief asks that interactive components be built on a headless primitive, React Aria or Radix, with Datum's own styling on top, and that the choice be recorded in an ADR. ADR 015 already keeps library names out of the specs: a spec names a WAI-ARIA pattern, and each platform's generator maps that pattern to a primitive. This proposal picks that primitive for React. It also settles the questions the generator meets right after: which layer of the library to use, how styles attach to it, what the components accept, and one conflict between the Button spec and the library.

## What the people we follow say

The owner asked that open decisions follow the practice of Nathan Curtis, Brad Frost, TJ Pitre, and the wider field. None of the three names a headless library for generated code. Each still shapes this choice:

- **Nathan Curtis** treats the spec as a platform-neutral hub. His spec-driven toolchain (August 2026) and authoring harness (November 2026) compile YAML specs into CSS, a TypeScript contract, React, and stories. Behavior and accessibility live in authored requirements per platform, not in Figma. Datum already works this way (ADRs 002, 013, 015). What his work adds here is that the React layer is downstream of the spec, so the library choice must not leak back into it.
- **Brad Frost** praises headless libraries (he names Headless UI and React Aria) for shipping behavior "without a default look and feel," but objects that they tie a system to one framework. His answer is web components, and his design system ecosystem model puts tokens and a technology-agnostic layer above an optional technology-specific layer. In Datum the specs and tokens are that agnostic layer, and the generated React is one technology-specific layer beside the Swift tokens and, later, native generators. His objection is met by where the library sits, not by which one it is.
- **TJ Pitre** (Southleft) writes that an AI-ready system's parts should have role-based names that match the CSS class names, and that component properties become the coded prop signature. Datum's anatomy part names and spec props already serve both roles, so the generator should carry them through unchanged.

The wider field moved this year. shadcn/ui, the largest consumer of Radix, made Base UI its default on 3 July 2026, keeping Radix as an option. Base UI (MUI, with several of Radix's original authors) reached 1.0 in December 2025. Radix is maintained but slower. React Aria Components (Adobe, Apache-2.0, 1.23 on main) underlies Spectrum 2 and HeroUI.

## How the candidates fit the specs

The deciding test is how directly each library expresses what a spec already says.

| Spec says | React Aria Components | Base UI | Radix |
| --- | --- | --- | --- |
| State `hover` | `data-hovered` (touch-safe) | CSS `:hover` | CSS `:hover` |
| State `pressed` | `data-pressed` (pointer, touch, keyboard) | CSS `:active` | CSS `:active` |
| State `focus-visible` | `data-focus-visible` | CSS `:focus-visible` | CSS `:focus-visible` |
| State `loading` | `isPending`, `data-pending`: focus kept, presses ignored, announced | none; `focusableWhenDisabled` by hand | none |
| State `disabled` | `isDisabled`, `data-disabled`, native `disabled` | `disabled`, `data-disabled` | no Button primitive |
| Event `press` | `onPress`, one event for pointer, touch, and keyboard | `onClick` | `onClick` |
| Patterns beyond Button | most WAI-ARIA patterns, with i18n and right-to-left keyboard handling | broad, growing | broad, slowing |

Every state in the spec schema's fixed set has a React Aria data attribute, so the generator can turn the spec's `states` layer into CSS selectors with no translation step. The `press` event the spec names is React Aria's own word. Its pending Button already does what the milestone 3 review chose for loading. Base UI is the strongest alternative and would be a reasonable choice, but its Button has no pending state and no interaction-state attributes, so the generator would rebuild what React Aria ships.

## Decisions needed from you

Each has a recommendation. Approving this proposal as written accepts all of them.

1. **Build generated React components on React Aria Components** (`react-aria-components`). It maps the spec's states, events, and patterns most directly, it is the most accessibility-tested of the three, and it handles locale and direction, which m4-rtl needs. This adds a dependency beyond the core stack, which needs your approval: `react-aria-components`, pinned to an exact version, as a dependency of the generated React package (it brings `react-aria` and `react-stately` with it).
2. **Use the components layer, not the hooks layer.** The generator emits `<Button>` from `react-aria-components`, not `useButton` with hand-built markup. Generated code stays short, and it is the layer Spectrum 2 itself uses. A pattern the components layer lacks can use the hooks for that component alone, recorded in its spec's generator notes.
3. **Styles are generated CSS on data attributes, read from tokens.** Each component gets a CSS file in a `datum.components` cascade layer after `datum.tokens`.
   - Part names become class names (`datum-button`, `datum-button-label`), as Pitre recommends.
   - Variant props become data attributes on the root (`data-emphasis="secondary"`, `data-size="lg"`).
   - States use React Aria's attributes (`[data-hovered]`, `[data-pending]`), in the spec's precedence order.
   - Every value is a token custom property (`var(--color-action-primary-background)`).

   No CSS-in-JS and no Tailwind: both would add a dependency and a second way to express tokens.
4. **Components accept the spec's props and events, and nothing that restyles them.** Button takes `emphasis`, `size`, `label`, `iconLeading`, `iconTrailing`, `disabled`, `loading`, and `onPress`, plus a forwarded ref and `aria-*` or `data-*` attributes. It takes no `className` or `style`, following ADR 014 (each component owns its styling) and Curtis's props-as-data. Adding them later is a minor release; taking them away would be a major one, so starting without them is the reversible choice.
5. **Announce loading the way React Aria does, and change the Button spec to match.** Milestone 3's Button spec announces loading with `aria-busy`. React Aria's pending Button instead sets `aria-disabled`, keeps focus, and speaks the change through a live announcement, with the spinner's label added to the button's name (for example "Save, pending"). Adobe tests this with screen readers, and support for `aria-busy` on a button is inconsistent, so m4-button changes `accessibility.states.loading` to `aria-disabled` and hides the label with `opacity: 0`, which keeps it in the accessible name as the spec requires. ADR 015 gets a note saying so.

## What the rest of milestone 4 does with this

- **m4-icon** generates Icon. It is not interactive, so it uses no React Aria component: an inline SVG from the pinned Lucide release, `absoluteStrokeWidth` on, `aria-hidden` unless `label` is set (ADR 015), and mirrored in right-to-left layouts when the set's `mirror` flag says so.
- **m4-button** generates Button on React Aria's `Button`, its spinner on `ProgressBar`, and applies decision 5.
- **m4-rtl** writes logical properties in the generated CSS and lets React Aria's locale provider set direction for keyboard behavior.
- **m4-stories** adds a direction toggle that drives the same provider.

## If you approve

ADR 017 (in this pull request, Proposed) becomes Accepted, the brief's "React Aria or Radix" lines name React Aria and cite it, and m4-icon starts.

## Sources

- Nathan Curtis, [Spec-Driven UI Component Development](https://nathanacurtis.substack.com/p/spec-driven-ui-component-development) and [A Spec-first Component Authoring Harness](https://nathanacurtis.substack.com/p/a-spec-first-component-authoring)
- Brad Frost, [A Global Design System](https://bradfrost.com/blog/post/a-global-design-system/) and [The Design System Ecosystem](https://bradfrost.com/blog/post/the-design-system-ecosystem/)
- TJ Pitre, [Anatomy of an AI-Ready Design System](https://southleft.substack.com/p/anatomy-of-an-ai-ready-design-system)
- shadcn/ui, [July 2026: Base UI as the default](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default)
- React Aria, [Button](https://react-aria.adobe.com/Button) and [its source](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Button.tsx)
- Base UI, [Button](https://base-ui.com/react/components/button)
