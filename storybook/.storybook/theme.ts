import { create } from 'storybook/theming';
import type { ExplorerData } from '../../cli/src/lib/tokens/explorer-types.ts';
import raw from '../../packages/tokens/explorer.json';

// Storybook's own chrome (sidebar, toolbar, and the docs page around the blocks) themed from Datum tokens
// under the default brand, theme, and density. Storybook's theme needs plain values rather than custom
// properties, and its color helpers need sRGB, so this reads the hex fallbacks from the explorer data.
const data = raw as unknown as ExplorerData;
const at = data.permutations.findIndex((p) => data.axes.every((a) => p.inputs[a.name] === a.default));

function token(path: string): { value: string; hex?: string } {
  const t = data.tokens.find((x) => x.path === path);
  if (!t) throw new Error(`Storybook theme: no token ${path}; rebuild packages/tokens with npm run build`);
  return t.values[t.values.length === 1 ? 0 : at]!;
}
const color = (path: string) => token(path).hex ?? token(path).value;
const px = (path: string) => Number.parseFloat(token(path).value);

export const datumTheme = create({
  base: 'light',
  brandTitle: 'Datum',
  brandUrl: './',
  colorPrimary: color('color.action.primary.background'),
  colorSecondary: color('color.text.link'),
  appBg: color('color.surface.raised'),
  appContentBg: color('color.surface.default'),
  appPreviewBg: color('color.surface.default'),
  appBorderColor: color('color.border.default'),
  appBorderRadius: px('radius.md'),
  fontBase: token('brand.font.family.body').value,
  fontCode: token('brand.font.family.code').value,
  textColor: color('color.text.default'),
  textInverseColor: color('color.text.inverse'),
  textMutedColor: color('color.text.muted'),
  barTextColor: color('color.text.muted'),
  barHoverColor: color('color.text.link'),
  barSelectedColor: color('color.text.link'),
  barBg: color('color.surface.default'),
  buttonBg: color('color.action.secondary.background'),
  buttonBorder: color('color.border.default'),
  booleanBg: color('color.surface.sunken'),
  booleanSelectedBg: color('color.surface.default'),
  inputBg: color('color.surface.default'),
  inputBorder: color('color.border.strong'),
  inputTextColor: color('color.text.default'),
  inputBorderRadius: px('radius.md'),
});
