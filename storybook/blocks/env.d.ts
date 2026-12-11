declare module '*.css';

// Set by storybook/vitest.config.ts for each test mode: brand, theme, density, and direction, as JSON.
interface ImportMetaEnv { readonly DATUM_MODE?: string }
interface ImportMeta { readonly env: ImportMetaEnv }
