// Which changed files count as work that must be logged in progress.yaml.
// Everything counts except the progress files themselves and generated or local-only output,
// which change as a consequence of other work. The authoring log is written by the Stop hook itself.

const NOT_WORK = [
  /^progress\.yaml$/,
  /^PROGRESS\.md$/,
  /^storybook\/\.generated\//,
  /^storybook-static\//,
  /^packages\//,
  /^figma\.config\.json$/,
  /^stories\//,
  /(^|\/)node_modules\//,
  /^\.claude\/\.session-state\//,
  /^logs\/authoring\//,
  /^\.claude\/settings\.local\.json$/,
];

export const normalize = (p: string) => p.replace(/\\/g, '/');

export function countsAsWork(path: string): boolean {
  const p = normalize(path);
  return !NOT_WORK.some((re) => re.test(p));
}

export const isProgressFile = (path: string) => normalize(path) === 'progress.yaml';
