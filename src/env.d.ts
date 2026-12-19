/// <reference types="astro/client" />

declare module 'virtual:skin-detail-prestige-links' {
  export const prestigeChromaTuples: readonly (readonly [string, string, string, string, string, string[]])[];
}

declare module 'virtual:skin-detail-releases' {
  export const skinReleaseTuples: readonly (readonly [number, string | null, string | null, string | null, string | null])[];
}
