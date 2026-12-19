import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('responsive layout contract', () => {
  it('sizes the skin media frame and skeleton by content width at 16:9', () => {
    const css = source('src/styles/global.css');
    const frame = css.match(/\.runtime-media-carousel-viewport,\s*\.runtime-media-carousel-skeleton\s*\{([^}]+)\}/)?.[1];
    expect(frame).toContain('width: 100%;');
    expect(frame).toContain('aspect-ratio: 16 / 9');
    expect(frame).not.toContain('max-height');
  });

  it('uses the same skin header spacing during loading and after render', () => {
    const css = source('src/styles/global.css');
    expect(css).toMatch(/\.runtime-entity-detail-summary \{[^}]*gap: var\(--space-3\)/);
    expect(css).toContain('.runtime-detail--entity { gap: var(--space-3); }');
    expect(css).toContain('.runtime-detail--entity:has(> .runtime-detail-summary--skin) > .runtime-lede { margin-block: 0; }');
    expect(css).not.toContain('.runtime-entity-detail-summary--skin .runtime-entity-description-skeleton { margin-bottom:');
    const summary = source('src/components/RuntimeDetailSummary.astro');
    expect(summary).toMatch(/\.runtime-source\.runtime-detail-summary--skin \{[^}]*width: 100%;[^}]*margin: 0; padding: 0; gap: var\(--space-1\) var\(--space-2\)/);
    expect(summary).toContain('skinSummaryPlaceholderWidths.map');
    expect(summary).toMatch(/\[data-runtime-summary-loading\] > \.runtime-skin-summary-skeleton \{[^}]*flex-wrap: wrap; gap: inherit/);
    expect(summary).toContain("data-summary-icon-tooltip={isZh ? '上架时间' : 'Release date'}");
    expect(summary).toMatch(/data-summary-icon-tooltip=\{isZh \? '上架版本' : 'Release patch'\} \/><span data-runtime-release-version-value>/);
  });

  it('keeps search and category visible while moving mobile sort into a modal drawer', () => {
    const filters = source('src/components/Filters.astro');
    expect(filters).toContain('<dialog id="catalog-filter-drawer"');
    expect(filters).toContain('drawer.showModal()');
    expect(filters).toContain('body.append(fields)');
    expect(filters).toContain('fieldsHome.after(fields)');
    expect(filters).toContain('data-filter-view');
    expect(filters).not.toContain('type="submit"');
    expect(filters).toContain('<Button htmlType="reset">');
    for (const name of ['q', 'hero', 'version', 'category', 'isNew', 'sort']) {
      expect(filters).toContain(`name="${name}"`);
    }
    const css = source('src/styles/global.css');
    expect(css).toContain('.filters > :is(.catalog-filter-fields,.catalog-filter-actions){display:none}');
  });

  it('keeps the complete detail list visible on desktop and collapsible on mobile', () => {
    const detail = source('src/pages/chromas/[slug].astro');
    expect(detail).not.toContain('class="detail-poster-copy"');
    expect(detail).toContain('<RuntimeDetailSummary locale={locale} kind="chroma">');
    expect(detail).toContain('class="detail-title-row"');
    expect(detail).toContain('class="detail-artwork-section"');
    expect(detail).toContain('class="sr-only"');
    expect(detail).toContain('class="detail-summary"');
    expect(detail).toContain('@media(max-width:767px)');
    for (const label of ['Category', 'Chroma parent skin', 'Champion', 'Skinlines', 'Universes', 'Patch', 'More']) {
      expect(detail).toContain(label);
    }
  });

  it('enforces upstream component sizes and responsive gallery progression', () => {
    const css = source('src/styles/global.css');
    const tokens = source('src/styles/tokens.css');
    expect(css).toContain('@import "./tokens.css"');
    expect(tokens).toMatch(/--control-height-sm:\s*24px/);
    expect(tokens).toMatch(/--control-height:\s*32px/);
    expect(tokens).toMatch(/--control-height-lg:\s*40px/);
    expect(css).not.toMatch(/--control-height:\s*44px/);

    const sizeApis = [
      source('src/components/Button.ts').match(/export type ButtonSize = ([^;]+);/)?.[1],
      source('src/components/Input.astro').match(/size\?: ([^;]+);/)?.[1],
      source('src/components/RadioButtonGroup.ts').match(/export type RadioButtonGroupSize = ([^;]+);/)?.[1],
      source('src/components/Select.astro').match(/size\?: ([^;]+);/)?.[1],
      source('src/components/Card.astro').match(/size\?: ([^;]+);/)?.[1],
    ];
    expect(sizeApis).toEqual([
      '"small" | "medium" | "large"',
      "'small' | 'medium' | 'large'",
      '"small" | "medium" | "large"',
      '"small" | "medium" | "large"',
      "'small' | 'medium'",
    ]);

    const mediaRules = [...css.matchAll(/@media[^{}]*\{((?:[^{}]|\{[^{}]*\})*)\}/g)];
    expect(mediaRules.length).toBeGreaterThan(0);
    const responsiveControlRules = mediaRules
      .flatMap(([, rules]) => [...(rules ?? '').matchAll(/([^{}]+)\{([^{}]*)\}/g)])
      .filter(([, selector]) => /\bbutton\b|\.button\b|\.ant-btn\b|\.cn-input\b|\.ant-select\b|\.ant-radio-button\b|\.card__tab\b|\.language-toggle\b/.test(selector ?? ''))
      .map(([, , declarations]) => declarations);
    expect(responsiveControlRules.join('\n')).not.toMatch(/(?:^|;)\s*(?:min-)?height\s*:(?!\s*var\(--control-height)/);

    expect(css).not.toContain('min-width:320px');
    expect(css).toMatch(/\.chroma-grid\{[^}]*grid-template-columns:repeat\(3/);
    expect(css).toMatch(/@media\(max-width:1023px\)[\s\S]*?\.chroma-grid\{grid-template-columns:repeat\(2/);
    expect(css).toMatch(/@media\(max-width:767px\)[\s\S]*?\.chroma-grid\{grid-template-columns:1fr/);
  });

  it('keeps overlays and reading pages inside mobile dynamic viewports', () => {
    const viewer = source('src/components/ImageViewer.astro');
    const about = source('src/pages/about.astro');
    const actions = source('src/components/DetailActionMenu.astro');
    expect(viewer).toContain('data-media-preview-trigger');
    expect(source('src/components/MediaViewer.astro')).toContain('class="ant-image-preview-root"');
    expect(source('src/components/MediaViewer.astro')).toContain('data-media-viewer-content');
    expect(viewer).not.toContain('aspect-ratio:16/9');
    expect(source('src/styles/global.css')).toContain('100dvh');
    expect(source('src/components/MediaViewer.astro')).toContain('class="ant-image-preview-actions"');
    expect(source('src/styles/global.css')).toContain('.ant-image-preview-root');
    expect(about).toContain('<BaseLayout');
    expect(source('src/layouts/BaseLayout.astro')).toContain("import '../styles/article.css'");
    expect(source('src/styles/article.css')).toMatch(/\.about-page[^\{]*\{[^}]*var\(--page-gutter\)/);
    expect(actions).toContain('calc(100vw - 28px)');
  });

  it('keeps runtime and PBE reference pages usable at the mobile breakpoint', () => {
    const runtimeRoot = source('src/components/RuntimeReferenceRoot.astro');
    const runtimeView = source('src/client/runtime-reference-pbe-renderer.ts');
    const css = source('src/styles/global.css');
    expect(runtimeRoot).toContain('data-runtime-page={page}');
    expect(runtimeRoot).toContain("const runtimeLocale = isZh ? 'zh_cn' : 'default'");
    expect(runtimeView).toContain('runtime-pbe-grid');
    expect(runtimeView).toContain('runtime-pbe-card-link');
    expect(css).toMatch(/@media\s*\(max-width:\s*767px\)[\s\S]*?\.runtime-page\{/);
    expect(css).toMatch(/@media\s*\(max-width:\s*767px\)\s*\{\s*\.runtime-pbe-grid\s*\{/);
    expect(css).toContain('min-height: var(--control-height)');
  });

  it('centers the header language toggle label in both axes', () => {
    const layout = source('src/layouts/BaseLayout.astro');
    expect(layout).toContain('class="ant-btn ant-btn-variant-text ant-btn-icon-only language-toggle"');
    expect(layout).toContain('.language-toggle-mark { position:relative; width:1em; height:1em; }');
  });

  it('uses medium detail background artwork while keeping the content and preview large', () => {
    const detail = source('src/pages/chromas/[slug].astro');
    const viewer = source('src/components/ImageViewer.astro');
    expect(detail).toContain('const mediumImage = imageUrl(chroma.images.medium)');
    expect(detail).toContain('<source media="(max-width: 767px)" srcset={mediumImage}');
    expect(detail).toContain("data-fallback={sourceImageUrl('medium', chroma.instanceId)}");
    const viewerUsage = detail.match(/<ImageViewer[\s\S]*?\/>/)?.[0];
    expect(viewerUsage).toBeDefined();
    expect(viewerUsage).not.toContain('mobileSrc=');
    expect(viewerUsage).not.toContain('mobileFallback=');
    expect(viewer).toContain('<img class="viewer-image" src={src}');
    expect(detail).toContain('.detail-image :global(.viewer-image){height:100%;object-fit:cover}');
  });

  it('orders uncropped mobile detail content over a first-screen background', () => {
    const detail = source('src/pages/chromas/[slug].astro');
    const css = source('src/styles/global.css');
    const summaryIndex = detail.indexOf('class="detail-summary"');
    const titleIndex = detail.indexOf('class="detail-title-row"');
    const artworkIndex = detail.indexOf('class="detail-artwork-section"');
    expect(css).toContain('.detail-image{width:100%;height:auto;aspect-ratio:auto;');
    expect(detail).toContain('page-backdrop page-backdrop--behind page-backdrop--detail detail-background');
    expect(titleIndex).toBeGreaterThan(-1);
    expect(titleIndex).toBeLessThan(summaryIndex);
    expect(summaryIndex).toBeLessThan(artworkIndex);
    expect(detail).toContain('page-backdrop--detail');
    expect(detail).not.toContain('.detail-background{height:540px}');
  });

  it('keeps the homepage catalog directly rendered over the fixed backdrop', () => {
    const home = source('src/pages/index.astro');
    const catalog = source('src/components/HomeChromaCatalog.astro');
    const latest = source('src/components/HomeLatestBlog.astro');
    expect(home).toContain('page-backdrop--home home-backdrop');
    expect(home).toContain('<ResponsiveHeroBackdrop');
    expect(home).not.toContain('class="hero-section"');
    expect(home).toContain('<HomeChromaCatalog {locale} />');
    expect(catalog).toContain('repeat(auto-fill, minmax(180px, 1fr))');
    expect(catalog).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
    expect(latest).not.toContain('-webkit-line-clamp');
  });
});
