// React generator, Button's override: its doc comment. Everything Button does comes from its spec and the button
// recipe (recipes.ts).

import type { Override } from './render.ts';

export const buttonOverride: Override = {
  reads: { props: ['loading', 'loading-label'], parts: ['spinner'] },
  notes: [
    'Disabled, it leaves the tab order as a native disabled button does. Loading, it keeps its focus and width,',
    'ignores presses, and shows the spinner over its hidden icons and label; its loading label, required with',
    'loading, is its accessible name until loading ends. Its type is button unless set to submit or reset a form.',
  ],
};
