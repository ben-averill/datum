// Navigation generator. Pure function: the categories in specs/categories.yaml and the valid specs in,
// the Storybook navigation data out. The ds CLI owns reading and writing.
// Every generated component page and story takes its title from storyTitle, so the sidebar follows each
// spec's category field, and recategorizing a component changes that one field.

import type { Category, Spec } from '../../cli/src/lib/specs.ts';

export interface NavComponent {
  name: string;
  title: string;
  description: string;
  status: Spec['status'];
  /** The Storybook title for the component's pages and stories, such as Components/Actions/Button. */
  storyTitle: string;
}

export interface NavCategory extends Category {
  /** Sorted by title. */
  components: NavComponent[];
}

export interface Navigation {
  version: 1;
  /** In the order of specs/categories.yaml, empty categories included. */
  categories: NavCategory[];
}

export const COMPONENTS_SECTION = 'Components';

export function buildNavigation(categories: Category[], specs: Spec[]): Navigation {
  return {
    version: 1,
    categories: categories.map((c) => ({
      ...c,
      components: specs
        .filter((s) => s.category === c.id)
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((s) => ({ name: s.name, title: s.title, description: s.description, status: s.status, storyTitle: `${COMPONENTS_SECTION}/${c.title}/${s.title}` })),
    })),
  };
}
