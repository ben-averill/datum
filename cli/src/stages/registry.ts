// Pipeline stages implemented in code. `ds validate` checks this list against pipeline.yaml in both
// directions, so the pipeline diagram can never show a stage that does not exist, or miss one that does.
// Add a stage id here in the same change that implements it.

export const IMPLEMENTED_STAGES: readonly string[] = ['validate-project', 'validate-tokens', 'validate-specs', 'validate-icons', 'validate-skills', 'build-tokens', 'build-icons', 'expand-specs', 'generate-progress', 'generate-navigation', 'generate-authoring', 'generate-governance', 'generate-react', 'generate-stories', 'generate-figma', 'generate-docs', 'generate-manifest', 'generate-design-md', 'generate-skills', 'figma-sync', 'analyze', 'release'];
