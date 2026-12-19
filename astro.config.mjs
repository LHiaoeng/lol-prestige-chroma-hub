import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

const VIRTUAL_PRESTIGE_LINKS_ID = 'virtual:skin-detail-prestige-links';
const RESOLVED_PRESTIGE_LINKS_ID = `\0${VIRTUAL_PRESTIGE_LINKS_ID}`;
const VIRTUAL_SKIN_RELEASES_ID = 'virtual:skin-detail-releases';
const RESOLVED_SKIN_RELEASES_ID = `\0${VIRTUAL_SKIN_RELEASES_ID}`;

function skinDetailDataPlugin() {
  return {
    name: 'skin-detail-data-virtual-modules',
    resolveId(id) {
      if (id === VIRTUAL_PRESTIGE_LINKS_ID) return RESOLVED_PRESTIGE_LINKS_ID;
      if (id === VIRTUAL_SKIN_RELEASES_ID) return RESOLVED_SKIN_RELEASES_ID;
      return undefined;
    },
    load(id) {
      if (id === RESOLVED_PRESTIGE_LINKS_ID) {
        const raw = JSON.parse(readFileSync(fileURLToPath(new URL('./data/prestige-chromas.json', import.meta.url)), 'utf8'));
        const items = (Array.isArray(raw) ? raw : raw.items ?? []).map((item) => [
          String(item.skinId),
          item.slug,
          item.instanceId,
          item.images?.medium ?? '',
          item.images?.large ?? '',
          Array.isArray(item.colors) ? item.colors : [],
        ]);
        return `export const prestigeChromaTuples = ${JSON.stringify(items)};`;
      }
      if (id === RESOLVED_SKIN_RELEASES_ID) {
        const raw = JSON.parse(readFileSync(fileURLToPath(new URL('./data/skin-release-dates.json', import.meta.url)), 'utf8'));
        const rows = (raw.skins ?? []).map((record) => [
          record.skinId,
          record.globalReleaseDate ?? null,
          record.chinaReleaseDate ?? null,
          record.globalReleaseVersion ?? null,
          record.chinaReleaseVersion ?? null,
        ]);
        return `export const skinReleaseTuples = ${JSON.stringify(rows)};`;
      }
      return undefined;
    },
  };
}

export default defineConfig({
  site: 'https://chromaart.lol',
  output: 'static',
  build: { format: 'directory' },
  i18n: {
    locales: ['en', 'zh-cn'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  vite: {
    plugins: [skinDetailDataPlugin()],
    build: { sourcemap: false },
  },
});
