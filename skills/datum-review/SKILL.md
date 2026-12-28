---
name: datum-review
description: Review UI code built with the Datum design system against each component's usage guidance, its accessibility contract, and DESIGN.md's rules, reporting each finding as must, should, or consider with a fix. Use when asked to review, audit, or check a screen, component, or pull request that uses Datum.
license: MIT
---

# Review UI built with Datum

Read the code under review, then check it against the references, never against memory. Report only what you can point at in the code you read, with its file and line.

- [references/manifest.json](references/manifest.json): each component's props and values, its `usage` do and don't lists, and its `accessibility` contract (role, accessible name, keyboard, focus, announced states, contrast).
- [references/button.md](references/button.md) and [references/icon.md](references/icon.md): each component's full page.
- [references/DESIGN.md](references/DESIGN.md): the rules under Do's and Don'ts, and the token roles.

## Checklist

Go through each in order, for every Datum component the code uses.

1. **The API exists.** Each prop and value is in the manifest, for example `emphasis` is primary or secondary. A prop the component does not declare is a must.
2. **Usage.** Each item in the component's `usage.do` and `usage.dont`. For Button: one primary per view, a verb label, loading rather than disabled while an action runs, `type="submit"` on the form's sending button, and no button that goes to another page.
3. **Accessible name.** The prop the contract names gives every instance a name: Button's `label`, and Icon's `label` when the icon stands alone. An icon beside text that repeats it has no label.
4. **Keyboard and focus.** Nothing removes a Datum component from the tab order or overrides its focus ring. Custom elements wrapping one do not swallow Enter or Space.
5. **Announcements.** A result the user must hear (saved, failed) is in a live region, since a button is announced only while focused.
6. **Tokens, not values.** The app's own CSS uses the CSS variables of semantic and shared tokens (the manifest's `tokens`, each with its `cssVar`), never a hex color, a raw length for spacing, or a primitive variable. A hard-coded color breaks the dark theme and the second brand.
7. **Contrast.** Text the app places on a Datum surface uses a text role (`--color-text-default`, `--color-text-muted`), which Datum checks at 4.5:1 in every brand and theme. A custom pairing needs its own check.
8. **Axes.** Theme and brand are set with `data-theme` and `data-brand`, not with separate stylesheets or class names, and a nested region sets its own.

## Findings

Report each finding as:

- **Severity:**
  - **must**: breaks the API, an accessibility contract, or a MUST rule in DESIGN.md;
  - **should**: goes against a usage item or a SHOULD rule;
  - **consider**: a judgment call, with the reason.
- **Where:** the file and line you read.
- **What:** the rule it breaks, quoting the usage item or rule.
- **Fix:** the change, as code.

End with a one-line verdict: ready, ready after the must findings, or needs another pass. Say which checklist items you could not check, such as contrast on a background set at runtime.
