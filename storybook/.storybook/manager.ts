import { createElement, useEffect, useState } from 'react';
import { addons, types, useStorybookApi } from 'storybook/manager-api';
import { datumTheme } from './theme.ts';

addons.setConfig({ theme: datumTheme });

// The version menu and the old-version notice (ADR 043). On the docs site each version is a folder beside
// versions.json (written by ds site), and each folder has a version.json saying what it is. Both are read at
// runtime, so an old build lists the releases made after it. Locally neither file exists, and both stay off.

interface SiteVersions { latest?: string; versions: string[]; next: boolean }
interface FolderVersion { version: string; channel: 'release' | 'next' }
interface Site { here: FolderVersion; all: SiteVersions }

let site: Promise<Site | undefined> | undefined;
function loadSite(): Promise<Site | undefined> {
  const get = async <T,>(url: string): Promise<T | undefined> => {
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      return r.ok ? ((await r.json()) as T) : undefined;
    } catch {
      return undefined;
    }
  };
  site ??= Promise.all([get<FolderVersion>('version.json'), get<SiteVersions>('../versions.json')]).then(([here, all]) => (here && all ? { here, all } : undefined));
  return site;
}

const folderOf = (v: FolderVersion | { version: string; channel: string }) => (v.channel === 'next' ? 'next' : `v${v.version}`);
const labelOf = (v: FolderVersion) => (v.channel === 'next' ? 'next (unreleased)' : v.version);

/** The same page in another version's folder, or that folder's first page when the page did not exist there. */
async function samePage(folder: string, storyId: string | undefined, path: string | undefined): Promise<string> {
  const base = new URL(`../${folder}/`, window.location.href).href;
  if (!storyId || !path) return base;
  try {
    const index = (await (await fetch(`${base}index.json`)).json()) as { entries?: Record<string, unknown> };
    return index.entries?.[storyId] ? `${base}?path=${encodeURIComponent(path).replaceAll('%2F', '/')}` : base;
  } catch {
    return base;
  }
}

function VersionMenu() {
  const api = useStorybookApi();
  const [s, setSite] = useState<Site>();
  useEffect(() => { void loadSite().then(setSite); }, []);
  if (!s) return null;
  const options = [...(s.all.next ? [{ version: s.all.latest ?? '', channel: 'next' as const }] : []), ...s.all.versions.map((version) => ({ version, channel: 'release' as const }))];
  return createElement(
    'label',
    { style: { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 8px', fontSize: 12 } },
    'Version',
    createElement(
      'select',
      {
        value: folderOf(s.here),
        onChange: async (e: { target: { value: string } }) => {
          const { storyId, path } = api.getUrlState();
          window.location.href = await samePage(e.target.value, storyId, path);
        },
      },
      options.map((o) => createElement('option', { key: folderOf(o), value: folderOf(o) }, labelOf(o))),
    ),
  );
}

addons.register('datum/versions', (api) => {
  addons.add('datum/versions/menu', { type: types.TOOL, title: 'Version', render: VersionMenu });
  void loadSite().then((s) => {
    if (!s || !s.all.latest) return;
    const old = s.here.channel === 'next' || s.here.version !== s.all.latest;
    if (!old) return;
    api.addNotification({
      id: 'datum/versions/old',
      content: {
        headline: s.here.channel === 'next' ? 'Viewing unreleased changes on main' : `Viewing ${s.here.version}`,
        subHeadline: `The latest release is ${s.all.latest}. Open it.`,
      },
      onClick: async () => { const { storyId, path } = api.getUrlState(); window.location.href = await samePage(`v${s.all.latest}`, storyId, path); },
    });
  });
});
