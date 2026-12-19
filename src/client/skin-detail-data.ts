import { imageUrl, sourceImageUrl } from "../domain/chroma";
import { localizedPath, type Locale } from "../i18n/config";
import type { CommunityDragonLocale } from "../domain/communitydragon-runtime";
import {
  skinCatalogReleaseDate,
  skinCatalogReleaseVersion,
  type SkinCatalogReleaseDate,
} from "../domain/skin-catalog";

export interface PrestigeChromaLinkEntry {
  readonly href: string;
  readonly imageUrl: string;
  readonly fallbackUrl: string;
  readonly previewUrl: string;
  readonly previewFallbackUrl: string;
  readonly colors: string[];
}

export type SkinReleaseTuple = readonly [string | null, string | null, boolean];

let prestigeTuplesPromise:
  | Promise<readonly (readonly [string, string, string, string, string, string[]])[]>
  | undefined;
let releaseTuplesPromise:
  | Promise<readonly (readonly [number, string | null, string | null, string | null, string | null])[]>
  | undefined;

export async function loadPrestigeChromaLinks(
  locale: Locale,
): Promise<Record<string, PrestigeChromaLinkEntry>> {
  prestigeTuplesPromise ??= import("virtual:skin-detail-prestige-links")
    .then((mod) => mod.prestigeChromaTuples)
    .catch(() => {
      prestigeTuplesPromise = undefined;
      return [];
    });
  const tuples = await prestigeTuplesPromise;
  return Object.fromEntries(
    tuples.map(([skinId, slug, instanceId, medium, large, colors]) => [
      skinId,
      {
        href: localizedPath(locale, `/chromas/${slug}/`),
        imageUrl: medium ? imageUrl(medium) : sourceImageUrl("medium", instanceId),
        fallbackUrl: sourceImageUrl("medium", instanceId),
        previewUrl: large ? imageUrl(large) : sourceImageUrl("large", instanceId),
        previewFallbackUrl: sourceImageUrl("large", instanceId),
        colors,
      },
    ]),
  );
}

export async function loadSkinReleases(
  runtimeLocale: CommunityDragonLocale,
): Promise<Partial<Record<number, SkinReleaseTuple>>> {
  releaseTuplesPromise ??= import("virtual:skin-detail-releases")
    .then((mod) => mod.skinReleaseTuples)
    .catch(() => {
      releaseTuplesPromise = undefined;
      return [];
    });
  const tuples = await releaseTuplesPromise;
  const dates = new Map<number, SkinCatalogReleaseDate>(
    tuples.map(([skinId, globalReleaseDate, chinaReleaseDate, globalReleaseVersion, chinaReleaseVersion]) => [
      skinId,
      {
        skinId,
        globalReleaseDate,
        chinaReleaseDate,
        globalReleaseVersion,
        chinaReleaseVersion,
      } as SkinCatalogReleaseDate,
    ]),
  );
  return Object.fromEntries(
    tuples.flatMap(([skinId]) => {
      const release = skinCatalogReleaseDate({ skinId }, runtimeLocale, dates);
      const version = skinCatalogReleaseVersion({ skinId }, runtimeLocale, dates);
      return release || version
        ? [[skinId, [release?.date ?? null, version ?? null, release?.source === "global"] as const]]
        : [];
    }),
  );
}
