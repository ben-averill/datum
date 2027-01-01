# ADR 046: One renderer and a recipe per role replace component templates, as an experiment

- Date: 2026-12-31
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-31, by Ben Averill, approving decision 2 of docs/proposals/m8-first-exploration-round.md as written) as an experiment: m8-text-field decides whether it stays
- Components: button, icon

## Context

ADR 018 gave each component a hand-written React template for its markup and behavior, and ADR 030 a Figma one. It rejected generating whole components because a spec would need a markup language. Milestone 8 asks what adding a component costs, and two templates per component was the largest part written by hand.

Most of Button's templates were not about Button. They walked the anatomy in order, showed a part while its `when` held, passed props to child components, and mapped states and events to the element.

## Decision

- **One renderer per platform** (`generators/react/render.ts`, `generators/figma/render.ts`) writes a component from what its spec already says. Three conventions, already true of both specs, are now relied on:
  - the first part is the root;
  - a part that is not a component shows the string prop with its name;
  - a component part shown while loading (Button's spinner) sits over the others. Any other state's part stays in the flow.
- **A recipe per role** (`generators/react/recipes.ts`) names the element, how states and events map to it, its layout mechanics, and the accessibility contract it delivers. In Figma a role has only a layout direction. Recipes are keyed by `accessibility.role`, not by `behavior.pattern` as the proposal said: the pattern is `none` for every role the Authoring Practices has no pattern for, Icon's `img` among them, so it cannot choose an element.
- **An override** holds what neither can say, in a file named for the component. Icon has one per platform (drawing a glyph). Button's holds only its doc comment.
- **No markup enters a spec.** That part of ADR 018 stands.
- **Nothing is dropped in silence.** Generation fails, naming it, on a prop, event, or part that nothing renders, on a pattern, key, focus rule, or announced state the recipe does not deliver, on a button whose name a prop can turn off, on loading with no spinner or label, and on a recipe or override that reads something the spec does not declare. A spec whose role has no recipe is skipped and named, as one without a template was.

## What the first half showed

- Button and Icon moved over with `packages/react/` and `packages/figma/` byte for byte unchanged. Only the prose in the two `GENERATED.md` files changed afterwards, since it described templates.
- A made-up component with Button's role and no loading generates for both platforms with no code of its own, and its React code typechecks. A test keeps that true.
- **It is more code so far:** 495 lines replace 367, about 45 of them the checks above. The renderers are a fixed cost that only more components can repay. The proposal's limit is the four templates plus two for the new component, so about 550 to 590 lines once Text field exists, depending on how large its templates would have been.
- **Icon gained nothing in Figma.** Its override there is its old template.

## Alternatives considered

- **Keep templates.** Simple to read, one file per component and platform, but every component repeats the same walk over its spec. It remains the fallback if the experiment fails.
- **Key recipes by `behavior.pattern`.** It reads well for Button, but gives Icon and a text field the same key.
- **Keep the loading layout in Button's override.** The first version did. The accessibility review showed that a second loading button would then show its label beside the spinner and be named "Save Saving", so the layout belongs to the role.
- **Treat Icon as an `img` recipe alone.** Drawing a glyph's SVG is about the icon set, not about images.

## Consequences

- A component whose role has a recipe needs a spec and nothing else, unless it does something no other does.
- A recipe change reaches every component with that role, so its diff shows in each one's generated files.
- Reading one component's code now means following a renderer, a recipe, and perhaps an override.
- A new role costs a recipe and a Figma layout direction.
- The renderers handle parts in one row or column. A text field needs more: an input, a description, and an error tied to it. The role enum has no textbox, and a role belongs to the root, where a text field's belongs to its input. m8-text-field-spec settles the spec, and m8-text-field tests it and applies the proposal's pass and fail rules.

## Links

- [ADR 018: React from a template per component](018-generated-react-is-typescript-source-from-a-template-per-component.md) (decision 3 amended by this), [ADR 030](030-figma-is-generated-as-plugin-chunks-run-through-the-figma-console-mcp.md), [ADR 017: React Aria Components](017-generated-react-builds-on-react-aria-components.md)
- [Proposal: the first exploration round](../proposals/m8-first-exploration-round.md)
- [Nathan Curtis, Generating Code from Figma via Specs](https://nathanacurtis.substack.com/p/generating-code-from-specs), whose generator also works from a role
- `generators/react/`, `generators/figma/`
