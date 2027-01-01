// Which changed files count as work that must be logged with a session entry in logs/sessions/.
// Everything counts except the progress files themselves and generated or local-only output,
// which change as a consequence of other work. The authoring log is written by ds log import.

/** One file of handoff notes per milestone (ADR 045). */
export const SESSIONS_DIR = 'logs/sessions';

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
  /^logs\/sessions\//,
  /^\.claude\/settings\.local\.json$/,
];

export const normalize = (p: string) => p.replace(/\\/g, '/');

export function countsAsWork(path: string): boolean {
  const p = normalize(path);
  return !NOT_WORK.some((re) => re.test(p));
}

export const isSessionLog = (path: string) => normalize(path).startsWith(`${SESSIONS_DIR}/`);
