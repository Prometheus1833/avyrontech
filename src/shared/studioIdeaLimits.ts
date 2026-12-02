/** Shared daily generation allowance across Studio service pages. Resets at 00:00 UTC. */
export const studioIdeaLimits = { free: 1, pro: 3, studio: 8 } as const;
export const studioImageLimits = { free: 0, pro: 1, studio: 2 } as const;
