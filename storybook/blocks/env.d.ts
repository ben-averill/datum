declare module '*.css';

// Set by storybook/vitest.config.ts for each test mode: brand, theme, density, and direction, as JSON.
interface ImportMetaEnv { readonly DATUM_MODE?: string }
interface ImportMeta {
  readonly env: ImportMetaEnv;
  // Vite's import.meta.glob, as the pipeline page uses it: eager, default exports, keyed by path.
  glob<T>(pattern: string, options: { eager: true; import: 'default' }): Record<string, T>;
}
