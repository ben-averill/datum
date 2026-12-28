---
name: datum-buttons
description: Choose and write Datum buttons, deciding button or link, primary or secondary emphasis, size, icons, loading or disabled, and submit. Use when adding, reviewing, or changing an action in a UI built with Datum.
license: MIT
---

# Choose the right Datum button

Decide in this order. Each step names where the fact lives; read [references/button.md](references/button.md) for the full API, every state, and the accessibility contract, and [references/manifest.json](references/manifest.json) for the props in brief.

## 1. Button or link

- Going somewhere (another page, a URL, a section of this page) is a link, not a button. Use the app's link element.
- Doing something (save, send, open a dialog, delete) is a button.

## 2. Emphasis: one primary per view

- `<Button emphasis="primary" label="Save" />` (the default) is for the action most people take next. Use one per view: a page, a dialog, or a form.
- `<Button emphasis="secondary" label="Cancel" />` is for the actions beside it.
- Two actions of equal weight are both secondary. Never make every button primary.
- A destructive action is still primary or secondary by how likely it is. Datum has no danger emphasis yet; say what happens in the label (Delete project), and confirm it when it cannot be undone.

## 3. Label

- `label` is required and is also the accessible name. Name the action with a verb, in a word or two: Save, Send invite, Delete.
- Write the label as the action, not the outcome or an instruction: Save, not Saved or Click to save.
- A button never has an icon without a label. If there is no room for text, the design needs another component, which Datum does not have yet.

## 4. Size

Match the controls around it: `<Button size="sm" label="Edit" />` in a dense table row, `size="md"` (the default) in forms, `size="lg"` for a page's main call to action. Buttons in one row share a size.

## 5. Icons

- `iconLeading` reinforces what the action does: `<Button iconLeading="plus" label="Add item" />`.
- `iconTrailing` shows where it goes next: `<Button emphasis="secondary" iconTrailing="arrow-right" label="Continue" />`.
- Put icons only on the buttons in a group they make easier to tell apart, not on every one.
- Icon names come from the manifest's `icons`. Some mirror in right-to-left layouts; Datum does that for you.

## 6. Loading, not disabled, while the action runs

- While the action runs, set `loading` with a `loadingLabel` naming it in progress: `<Button loading loadingLabel="Saving" label="Save" />`. The button keeps its width, blocks a second press, and is announced as Saving.
- Set `disabled` only when the action is not available, and say nearby what would make it available. A disabled button leaves the tab order.
- Results the user must hear (saved, failed) go in a live region on the page. The button is announced only while it has focus.

## 7. Submit

The button that sends a form is `<Button type="submit" label="Send" />`, so Enter in a field sends it too. Every other button in a form keeps the default `type="button"`.

## 8. Handle the press

Use `onPress`, not `onClick`: `<Button label="Save" onPress={save} />`. It fires for pointer, touch, Enter, and Space, and not while the button is disabled or loading.

## Check

- At most one primary button per view.
- Every button has a verb label; none goes to another page.
- Long-running actions show loading with a loading label, rather than disabling.
- The form's sending button is `type="submit"`.
