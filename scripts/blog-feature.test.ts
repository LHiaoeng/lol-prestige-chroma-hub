import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { blogArticles } from '../src/blog/articles';

const source = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('blog feature contract', () => {
  it('loads shared responsive article styles through the base layout for every article', () => {
    expect(source('src/layouts/BaseLayout.astro')).toContain("import '../styles/article.css'");
    const css = source('src/styles/article.css');
    expect(css).toContain('width: min(var(--content-width), calc(100% - (var(--page-gutter) * 2)))');
    expect(css).toContain('@media (max-width: 767px)');
    expect(css).toContain('.blog-article figure img { display: block; width: 100%; height: auto;');
    for (const article of blogArticles) {
      const page = source(`src/pages/blog/${article.slug}.astro`);
      expect(page).toContain('<BaseLayout');
      expect(page).toContain('class="blog-article"');
      expect(page).not.toMatch(/\.blog-article\s*\{[^}]*width:/);
    }
  });

  it('centralizes catalog-backed blog chroma cards and grid layout', () => {
    const grid = source('src/components/BlogChromaGrid.astro');
    const card = source('src/components/BlogPrestigeChromaCard.astro');
    expect(grid).toContain("['chroma-grid', 'blog-chroma-grid'");
    expect(grid).toContain('padding:0');
    expect(grid).toContain('grid-template-columns:repeat(var(--blog-chroma-columns)');
    expect(card).toContain('ChromaColorCircle');
    expect(card).toContain('sourceImageUrl');
    expect(card).toContain('labelEn?: string');
    expect(card).toContain('labelZh?: string');
    for (const pagePath of [
      'src/pages/blog/full-gift-reward-prestige-chroma-202608.astro',
      'src/pages/blog/canyon-peak-2026-split-2-rewards.astro',
      'src/pages/blog/champion-most-prestige-chromas.astro',
      'src/pages/blog/joy-club-peak-gala-202607.astro',
      'src/pages/blog/joy-club-peak-gala-202606.astro',
      'src/pages/blog/joy-club-peak-gala-202608.astro',
      'src/pages/blog/joy-club-peak-gala-202609.astro',
      'src/pages/blog/joy-club-peak-gala-202610.astro',
      'src/pages/blog/joy-club-peak-gala-202611.astro',
      'src/pages/blog/kaisa-prestige-chroma.astro',
      'src/pages/blog/lucky-gate-petals-of-spring-chromas-202607.astro',
      'src/pages/blog/lucky-gate-porcelain-charm-202608.astro',
      'src/pages/blog/lucky-gate-ocean-song-202609.astro',
      'src/pages/blog/lucky-gate-summon-october-2026.astro',
      'src/pages/blog/lucky-gate-summon-202620.astro',
      'src/pages/blog/patch-26-15-prestige-chromas.astro',
      'src/pages/blog/patch-26-16-prestige-chromas.astro',
      'src/pages/blog/patch-26-17-prestige-chromas.astro',
      'src/pages/blog/patch-26-18-prestige-chromas.astro',
      'src/pages/blog/patch-26-19-prestige-chromas.astro',
      'src/pages/blog/patch-26-22-prestige-chromas.astro',
      'src/pages/blog/prestige-chroma-summon-august-2026.astro',
      'src/pages/blog/prestige-chroma-summon-september-2026.astro',
      'src/pages/blog/splendid-treasure-august-2026.astro',
      'src/pages/blog/splendid-treasure-september-2026.astro',
      'src/pages/blog/top-2-prestige-chroma-champions.astro',
      'src/pages/blog/heartsong-seraphine-prestige-chromas-202608.astro',
    ]) {
      const page = source(pagePath);
      expect(page).toContain('BlogChromaGrid');
      expect(page).toContain('BlogPrestigeChromaCard');
      expect(page).not.toContain('.chroma-card-link');
      expect(page).not.toContain('.chroma-card-img-wrap');
    }
  });

  it('links every verified official prestige chroma source in both languages', () => {
    const page = source('src/pages/blog/what-are-prestige-chromas.astro');
    const officialUrls = [
      'https://lol.qq.com/act/a202610094865prizewheel/index.html?e_code=500132',
      'https://lol.qq.com/act/a202609233754lustertreasure/index.html',
      'https://lol.qq.com/act/a202610168353tendraws37/index.html',
      'https://lol.qq.com/act/a202609170214tendraws36/index.html',
      'https://lol.qq.com/act/a202608077548tendraws34/index.html',
      'https://lol.qq.com/act/a202609047293tendraws35/index.html',
      'https://lol.qq.com/act/a202607034771tendraws31/index.html',
      'https://lol.qq.com/act/a202606264151prizewheel/index.html',
      'https://lol.qq.com/act/a202606117610prizewheel/index.html',
      'https://www.bilibili.com/video/BV1EQF3z7ETt',
      'https://www.bilibili.com/video/BV1w5E96ME4h',
      'https://lol.qq.com/act/a2023lpl10celebration2s/index.html?pos=2',
      'https://lol.qq.com/news/space-detail.shtml?docid=2507283551738806898',
    ];
    for (const url of officialUrls) expect(page.split(url)).toHaveLength(3);
    expect(page.match(/class="official-source-link"/g)).toHaveLength(26);
    expect(page.match(/target="_blank" rel="noreferrer"/g)).toHaveLength(26);
    for (const label of [
      'Official acquisition sources',
      'Official cultural sources',
      'Lucky Gate — October 9, 2026',
      'Splendid Treasure Summoning — September 2026',
      'Brilliant Prestige Summoning — Session 202622',
      'Brilliant Prestige Summoning — Session 202621',
      'Brilliant Prestige Summoning — August 2026',
      'Brilliant Prestige Summoning — September 2026',
      'Brilliant Prestige Summoning — July 2026',
      'Lucky Gate — June 26, 2026',
      'Lucky Gate — June 11, 2026',
      '“Rushi Ge” — Bamboo and Plum Prestige Chroma theme song',
      'Dunhuang Prestige Chroma showcase',
      'LPL 10th Anniversary commemorative Prestige Chromas',
      'Panda Lux Prestige Chroma charity project',
      '官方获取来源',
      '官方文化来源',
      '幸运之门 — 2026 年 10 月 9 日',
      '华彩秘宝·召唤 — 2026 年 9 月场',
      '璀璨臻彩召唤 — 第 202622 期',
      '璀璨臻彩召唤 — 第 202621 期',
      '璀璨臻彩召唤 — 2026 年 8 月',
      '璀璨臻彩召唤 — 2026 年 9 月',
      '璀璨臻彩召唤 — 2026 年 7 月',
      '幸运之门 — 2026 年 6 月 26 日',
      '幸运之门 — 2026 年 6 月 11 日',
      '《如是歌》— 竹映梅香臻彩系列主题曲',
      '敦煌臻彩展示片',
      'LPL 十周年纪念臻彩',
      '熊猫拉克丝臻彩公益项目',
    ]) expect(page).toContain(label);
    expect(page).toContain('/blog/prestige-chroma-summon-2026-22/');
    expect(page).toContain('Session 202622 article');
    expect(page).toContain('第 202622 期活动文章');
  });

  it('defines China Exclusive as an artwork property in the prestige chroma FAQ', () => {
    const page = source('src/pages/blog/what-are-prestige-chromas.astro');
    expect(page).toContain("import { CHINA_EXCLUSIVE_DEFINITION, SITE } from '../../seo/site'");
    expect(page).toContain('CHINA_EXCLUSIVE_DEFINITION.en');
    expect(page).toContain('CHINA_EXCLUSIVE_DEFINITION.zh');
    expect(page).toContain('The chroma itself may also be available in other regions');
    expect(page).toContain('炫彩本身也可能在其他地区提供');
    expect(page).not.toContain('Some prestige chromas are released for all regions, while others may be limited to the Chinese server');
  });

  it('renders shared non-circular previous and next navigation on every article', () => {
    const component = source('src/components/BlogAdjacentNavigation.astro');
    expect(component).toContain('adjacentBlogArticles(currentSlug)');
    expect(component).toContain('Previous article');
    expect(component).toContain('Next article');
    expect(component).toContain('上一篇');
    expect(component).toContain('下一篇');
    expect(component).toContain('href={articleHref(older, locale)}');
    expect(component).toContain('href={articleHref(newer, locale)}');
    expect(component).toContain('aria-label=');
    expect(component).toContain('width:min(var(--content-width),calc(100% - (var(--page-gutter) * 2)))');
    expect(component).toContain('grid-template-columns:repeat(2,minmax(0,1fr))');
    expect(component).toContain('@media (max-width:767px)');
    for (const pagePath of [
      'src/pages/blog/full-gift-reward-prestige-chroma-202608.astro',
      'src/pages/blog/canyon-peak-2026-split-2-rewards.astro',
      'src/pages/blog/patch-26-15-prestige-chromas.astro',
      'src/pages/blog/kaisa-prestige-chroma.astro',
      'src/pages/blog/champions-without-prestige-chroma.astro',
      'src/pages/blog/what-are-prestige-chromas.astro',
      'src/pages/blog/what-are-chroma-skins.astro',
      'src/pages/blog/what-is-league-of-legends.astro',
      'src/pages/blog/top-2-prestige-chroma-champions.astro',
      'src/pages/blog/prestige-chroma-summon-august-2026.astro',
      'src/pages/blog/prestige-chroma-summon-september-2026.astro',
      'src/pages/blog/splendid-treasure-august-2026.astro',
      'src/pages/blog/splendid-treasure-september-2026.astro',
      'src/pages/blog/joy-club-peak-gala-202607.astro',
      'src/pages/blog/joy-club-peak-gala-202606.astro',
      'src/pages/blog/joy-club-peak-gala-202608.astro',
      'src/pages/blog/joy-club-peak-gala-202609.astro',
      'src/pages/blog/joy-club-peak-gala-202610.astro',
      'src/pages/blog/joy-club-peak-gala-202611.astro',
      'src/pages/blog/blue-porcelain-prestige-chromas.astro',
      'src/pages/blog/patch-26-16-prestige-chromas.astro',
      'src/pages/blog/patch-26-17-prestige-chromas.astro',
      'src/pages/blog/patch-26-18-prestige-chromas.astro',
      'src/pages/blog/patch-26-19-prestige-chromas.astro',
      'src/pages/blog/patch-26-22-prestige-chromas.astro',
      'src/pages/blog/challenger-mayhem-jax-prestige-chroma.astro',
      'src/pages/blog/lucky-gate-porcelain-charm-202608.astro',
      'src/pages/blog/lucky-gate-ocean-song-202609.astro',
      'src/pages/blog/lucky-gate-summon-october-2026.astro',
      'src/pages/blog/lucky-gate-summon-202620.astro',
      'src/pages/blog/heartsong-seraphine-prestige-chromas-202608.astro',
    ]) {
      const page = source(pagePath);
      expect(page.match(/<BlogAdjacentNavigation currentSlug=\{article\.slug\} \{locale\} \/>/g)).toHaveLength(1);
    }
  });

  it('creates a zh-cn locale wrapper page for every blog article', () => {
    for (const article of blogArticles) {
      const zhPath = join('src', 'pages', 'zh-cn', 'blog', `${article.slug}.astro`);
      expect(existsSync(zhPath)).toBe(true);
      const wrapper = source(zhPath);
      expect(wrapper).toContain(`import Article from '../../blog/${article.slug}.astro'`);
      expect(wrapper).toContain('<Article locale="zh-cn" />');
    }
  });

  it('links the blog from the header and footer on every page', () => {
    const layout = source('src/layouts/BaseLayout.astro');
    expect(layout.match(/localizedPath\(locale, '\/blog\/'\)/g)).toHaveLength(2);
    expect(layout).toMatch(/<a\b[^>]*class="[^"]*\bheader-blog-link\b[^"]*"[^>]*>\s*<Icon name="FileTextOutlined" \/>/);
    expect(source('src/components/HomeLatestBlog.astro')).toContain('<Icon name="FileTextOutlined" />');
    expect(layout).toContain("isZh ? '博客' : 'Blog'");
    expect(layout).toContain('.header-controls .ant-btn { min-height:var(--control-height-sm);');
    expect(layout).toContain("ogType?: 'website' | 'article'");
    expect(layout).toContain('const socialImage = new URL(image, SITE.origin).toString()');
    expect(layout).toContain('property="article:published_time"');
    expect(layout).toContain('property="article:modified_time"');
  });

  it('renders a locale-aware responsive featured blog list', () => {
    const page = source('src/components/BlogIndexView.astro');
    expect(page).toContain("'@type': 'CollectionPage'");
    expect(page).toContain("const isZh = locale === 'zh-cn'");
    expect(page).toMatch(/<article class="[^"]*\bfeatured-post\b[^"]*">/);
    expect(page).toContain('visibleArticles.map((entry, index)');
    expect(page).toContain('href={articleHref(entry, locale)}');
    expect(page).toContain("formatBlogDate(entry.publishedAt, isZh ? 'zh' : 'en')");
    expect(page).toContain('data-placeholder="/placeholder.svg"');
    expect(page).toContain('@media (max-width: 1023px)');
    expect(page).toContain('@media (max-width: 767px)');
    expect(page).toContain('grid-template-columns:minmax(0,1fr) minmax(320px,1fr)');
    expect(page).toContain('min-height:360px');
    expect(page).toContain('-webkit-line-clamp:3');
    expect(page).toContain('.featured-post-link { grid-template-columns:1fr; height:auto; min-height:0; }');
  });

  it('renders the localized chroma history article from portable local media', () => {
    const page = source('src/pages/blog/what-are-chroma-skins.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain('推出背景');
    expect(page).toContain('皮肤展示');
    expect(page).toContain('购买方式');
    expect(page).toContain('配色方案');
    expect(page).toContain('限时促销');
    expect(page).not.toContain('<h2>基本信息</h2>');
    expect(page).toContain('${mediaRoot}individual-purchase-en.png');
    expect(page).toContain('${mediaRoot}blue-essence-en.png');
    expect(page.match(/<details>/g)).toHaveLength(16);
    expect(page).toContain("const mediaRoot = '/img/blog/chroma-history-'");
    expect(page).toContain('loading="lazy"');
    expect(page).not.toContain('Baidu Baike');
    expect(page).not.toContain('百度百科');
    expect(page).toContain('炫彩皮肤于 6.17 版本上线');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
  });

  it('uses the rank-one chroma artwork as a responsive full-page atmosphere layer', () => {
    const page = source('src/components/BlogIndexView.astro');
    const backdrop = source('src/components/ResponsiveHeroBackdrop.astro');
    expect(page).toContain("const backgroundChroma = catalog.find((item) => item.rank === 1)");
    expect(page).toContain('<section class="blog-hero" data-backdrop-scope>');
    expect(page).toContain('<div class="blog-backdrop">');
    expect(page).toContain('largeSrc={imageUrl(backgroundChroma.images.large)}');
    expect(page).toContain('mediumSrc={imageUrl(backgroundChroma.images.medium)}');
    expect(page).toContain('height:100svh; min-height:calc(480px + var(--site-header-height))');
    expect(page.match(/<section class="blog-hero"[\s\S]*?<section class="blog-index">/)?.[0]).toBeDefined();
    expect(backdrop).toContain('<source media="(max-width: 767px)" srcset={mediumSrc}');
    expect(backdrop).toMatch(/<img\s+data-backdrop-image\s+src=\{largeSrc\}/);
  });

  it('renders a complete localized illustrated article', () => {
    const page = source('src/pages/blog/what-is-league-of-legends.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page.match(/<figure>/g)?.length).toBeGreaterThanOrEqual(3);
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page).toContain('loading="lazy"');
    expect(page).toContain('data-placeholder="/placeholder.svg"');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).not.toContain('width:min(760px');
    expect(page).not.toContain('max-width:720px');
    for (const heading of [
      'A team strategy game',
      'Summoner\u2019s Rift and the Nexus',
      'Five players, five positions',
      'How a match gains momentum',
      'A game that keeps evolving',
      '团队策略游戏',
      '召唤师峡谷与水晶枢纽',
      '五名玩家，五个位置',
      '一场对局如何积累优势',
      '持续进化的游戏',
    ]) expect(page).toContain(heading);
  });

  it('renders a complete localized prestige chroma article', () => {
    const page = source('src/pages/blog/what-are-prestige-chromas.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page).toContain('data-placeholder="/placeholder.svg"');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    for (const heading of [
      'What are prestige chromas?',
      'The chroma art showcase',
      'What defines a prestige chroma',
      'The collection system',
      'How to obtain prestige chromas',
      'Design philosophy',
      'Cultural content and collaborations',
      '什么是臻彩？',
      '臻彩原画展示',
      '臻彩的核心特征',
      '臻彩藏馆系统',
      '获取方式',
      '设计理念',
      '文化内容与合作',
    ]) expect(page).toContain(heading);
    for (const fact of [
      'January 13, 2023',
      '2023 年 1 月 13 日',
      'Splendid Treasure Summoning',
      '华彩秘宝·召唤',
      'theme music',
      '主题音乐',
      'charitable',
      '公益',
      'LPL tenth anniversary',
      'LPL 十周年',
    ]) expect(page).toContain(fact);
    expect(page).not.toMatch(/\[[0-9]+(?:-[0-9]+)?\]/);
    expect(page).toContain("e26f28ec-534a-442a-b4be-3406116f93da");
    expect(page).toContain("9c393600-64bc-402b-8b02-f57f3211d9c3");
    expect(page).toContain('天龙之子 伊泽瑞尔 飞天 — 东方配色、纹样与装饰细节');
    expect(page).toContain('无畏竞巅峰 薇恩 — LPL 十周年纪念臻彩');
    expect(page).toContain('href={localizedPath(locale, `/chromas/${chroma.slug}/`)}');
    expect(page).toContain('href={localizedPath(locale, `/chromas/${designChroma.slug}/`)}');
    expect(page).toContain('href={localizedPath(locale, `/chromas/${cultureChroma.slug}/`)}');
    expect(page).toContain('class="chroma-art-link"');
    expect(page.match(/<details>/g)).toHaveLength(12);
  });

  it('renders a complete localized Kai\'Sa prestige chroma spotlight', () => {
    const page = source('src/pages/blog/kaisa-prestige-chroma.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page).toContain('data-placeholder="/placeholder.svg"');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("const kaisaHeroId = '145'");
    expect(page).toContain('kaisaChromas');
    expect(page).toContain('kaisaSkinGroups');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    for (const heading of [
      'Champion profile: Kai\'Sa',
      'Kai\'Sa\'s prestige chroma collection',
      'What are prestige chromas?',
      'How to obtain Kai\'Sa\'s prestige chromas',
      '英雄简介：卡莎',
      '卡莎的臻彩收藏',
      '什么是臻彩？',
      '如何获取卡莎的臻彩',
    ]) expect(page).toContain(heading);
    expect(page.match(/<details>/g)).toHaveLength(10);
    expect(page.match(/class="article-hero"/g)).toHaveLength(2);
    expect(page).not.toContain('.chroma-card-');
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).not.toContain('most played and most banned');
    expect(page).not.toContain('出场率和禁率最高');
    expect(page).not.toContain('may rotate into the Mythic Shop');
    expect(page).not.toContain('会不定期进入神话商店');
    expect(page).not.toContain("Heavenscale Kai\\'a");
  });

  it('renders a complete localized top-2 prestige chroma champions article', () => {
    const page = source('src/pages/blog/top-2-prestige-chroma-champions.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>Patch 26.15: {article.titleEn}</h1>');
    expect(page).toContain('<h1>26.15 版本：{article.titleZh}</h1>');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page).toContain('data-placeholder="/placeholder.svg"');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain('<BlogChromaGrid>');
    expect(page).toContain('<BlogPrestigeChromaCard chroma={chroma} {locale} />');
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/champion-most-prestige-chromas/')}");
    expect(page.match(/class="article-hero"/g)).toHaveLength(2);
    expect(page.match(/<details>/g)).toHaveLength(6);
    expect(page).not.toContain('？---');
  });

  it('derives and refreshes every champion coverage fact', () => {
    const page = source('src/pages/blog/champions-without-prestige-chroma.astro');
    const client = source('src/client/champion-coverage-refresh.ts');
    expect(page).toContain('championCoverageRepositorySnapshot');
    expect(page).not.toContain('fetchChampionCoverage(fetch, coveredHeroIds, patchVersion)');
    expect(page).toContain('championCoverageCopy(snapshot)');
    expect(page).toContain('id="champion-coverage-config"');
    expect(page).toContain('initializeChampionCoverageRefresh(document)');
    expect(page.match(/data-coverage-list="(?:en|zh)"/g)).toHaveLength(2);
    expect(page).not.toContain('data-coverage-status');
    expect(page).not.toContain('已从 CommunityDragon 刷新实时数据。');
    expect(page).not.toContain('下面就是目前<strong>还没有</strong>臻彩原画的英雄。');
    expect(page).not.toContain("Below is every champion that <strong>doesn't have</strong> a prestige chroma splash art yet.");
    expect(page.match(/data-coverage-refresh(?!-status)/g)).toHaveLength(2);
    expect(client).toMatch(/querySelectorAll<HTMLButtonElement>\([\s\S]*?data-coverage-refresh/);
    expect(page.indexOf('<h2>By the numbers</h2>')).toBeLessThan(page.indexOf('<h2>Complete list</h2>'));
    expect(page.indexOf('<h2>数据一览</h2>')).toBeLessThan(page.indexOf('<h2>完整名单</h2>'));
    for (const key of [
      'deckEn', 'deckZh', 'captionEn', 'captionZh', 'overviewEn', 'overviewZh',
      'listIntroEn', 'listIntroZh', 'totalValue', 'coveredValue', 'missingValue', 'coverageValue',
    ]) {
      expect(page).toContain(`data-coverage-text="${key}"`);
    }
    for (const stale of [
      'Patch 26.14', '173 champions', '68 champions', '>60.7%</span>', '按上线时间从早到晚排列',
    ]) {
      expect(page).not.toContain(stale);
    }
    expect(page).not.toContain('/img/champions/${c.alias}.png');
    expect(page).not.toContain('prestige-chromas.json');
  });

  it('renders a complete localized Joy Club Peak Gala article', () => {
    const page = source('src/pages/blog/joy-club-peak-gala-202607.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain('data-placeholder="/placeholder.svg"');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('imageUrl(rewardChroma.images');
    expect(page).toContain('sourceImageUrl');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain('class="chroma-art-link"');
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('https://act.xinyue.qq.com/act/joyclubgala202608/index.html');
    expect(page.match(/<details>/g)).toHaveLength(12);
    for (const heading of [
      'What is the Joy Club Peak Gala?',
      'How peak value is earned',
      'Rewards, settlement, and claiming',
      '什么是心悦巅峰盛典？',
      '巅峰值如何累积',
      '奖励、结算与领取',
    ]) expect(page).toContain(heading);
    // No Chinese text mixed into the English article block
    expect(page).not.toContain('Tencent Game Joy Club</a> (&ldquo;腾讯游戏心悦俱乐部&rdquo;)');
    expect(page).not.toContain('(&ldquo;巅峰值&rdquo;)');
  });

  it('renders a complete localized blue porcelain prestige chromas article', () => {
    const page = source('src/pages/blog/blue-porcelain-prestige-chromas.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain('data-placeholder="/placeholder.svg"');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/prestige-chroma-summon-august-2026/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=8872043071403757220');
    expect(page.match(/<details>/g)).toHaveLength(8);
    for (const heading of [
      'Four porcelain styles, four chromas',
      'August 13: Irelia and Lissandra',
      'August 19: Ezreal and Lux',
      'A collaboration with Jingdezhen',
      '四种瓷艺，四款臻彩',
      '8 月 13 日：艾瑞莉娅与丽桑卓先启',
      '8 月 19 日：伊泽瑞尔与拉克丝再临',
      '不只是皮肤，也是非遗传承',
    ]) expect(page).toContain(heading);
    expect(page.match(/class="article-hero"/g)).toHaveLength(2);
  });

  it('renders a complete localized patch 26.16 prestige chromas article', () => {
    const page = source('src/pages/blog/patch-26-16-prestige-chromas.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'ItemList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(1);
    expect(page).toContain("formatBlogDate(article.publishedAt, isZh ? 'zh' : 'en')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/blue-porcelain-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/champion-most-prestige-chromas/')}");
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('sourceImageUrl');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page.match(/class="article-hero"/g)).toHaveLength(1);
    expect(page.match(/<details>/g)).toHaveLength(1);
    expect(page).toContain('faqEntries.map');
    for (const heading of [
      'Seven chromas across three skinlines',
      'Four Diamond Porcelain chromas in one patch',
      'Heavenscale and Battle Princess round out the patch',
      'Patch 26.16 prestige chroma gallery',
      '七款，分成三个系列',
      '青花瓷四款钻石臻彩，一次到位',
      '天龙之子和战斗公主各添新成员',
      '26.16 臻彩原画一览',
    ]) expect(page).toContain(heading);
    expect(page).toContain("const patchChromas: Chroma[] = catalog.filter((item) => item.gameVer === '26.16')");
  });

  it('renders a complete localized patch 26.17 prestige chromas article', () => {
    const page = source('src/pages/blog/patch-26-17-prestige-chromas.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'ItemList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(1);
    expect(page).toContain("formatBlogDate(article.publishedAt, isZh ? 'zh' : 'en')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/challenger-mayhem-jax-prestige-chroma/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/champion-most-prestige-chromas/')}");
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('sourceImageUrl');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page.match(/class="article-hero"/g)).toHaveLength(1);
    expect(page.match(/<details>/g)).toHaveLength(1);
    expect(page).toContain('faqEntries.map');
    for (const heading of [
      'Seven chromas across four skinlines',
      'Heartsong: three Diamond chromas for Seraphine',
      'Ocean Song: Pearl Diamond chromas for Jinx and Soraka',
      'Heavenscale Diana and the free PROJECT: Jax',
      'Patch 26.17 prestige chroma gallery',
      '七款臻彩，分属四个皮肤系列',
      '心之歌：萨勒芬妮一次三款钻石臻彩',
      '海之歌：金克丝与索拉卡的珍珠白钻石臻彩',
      '天龙之子黛安娜与免费的源计划贾克斯',
      '26.17 臻彩原画一览',
    ]) expect(page).toContain(heading);
    expect(page).toContain("const patchChromas: Chroma[] = catalog.filter((item) => item.gameVer === '26.17')");
  });

  it('renders a complete localized patch 26.18 prestige chromas article', () => {
    const page = source('src/pages/blog/patch-26-18-prestige-chromas.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'ItemList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(1);
    expect(page).toContain("formatBlogDate(article.publishedAt, isZh ? 'zh' : 'en')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-17-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/champion-most-prestige-chromas/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('target="_blank" rel="noreferrer"');
    expect(page).toContain('https://lol.qq.com/gicp/news/410/37096116.html');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('sourceImageUrl');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page.match(/class="article-hero"/g)).toHaveLength(1);
    expect(page.match(/<details>/g)).toHaveLength(1);
    expect(page).toContain('faqEntries.map');
    for (const heading of [
      'Four existing chromas upgraded across three categories',
      'Two chromas from 2021: Miss Fortune and Ahri',
      'Demoncursed Vayne and Lunar Goddess Diana',
      'Patch 26.18 prestige chroma gallery',
      '四款既有炫彩升级，分属三个分类',
      '两款 2021 年的老炫彩：厄运小姐与阿狸',
      '万魔殿薇恩与广寒仙子嫦娥',
      '26.18 臻彩原画一览',
    ]) expect(page).toContain(heading);
    expect(page).toContain("const patchChromas: Chroma[] = catalog.filter((item) => item.gameVer === '26.18')");
  });

  it('renders a complete localized patch 26.19 prestige chromas article', () => {
    const page = source('src/pages/blog/patch-26-19-prestige-chromas.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'ItemList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(1);
    expect(page).toContain("formatBlogDate(article.publishedAt, isZh ? 'zh' : 'en')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-18-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/champion-most-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/lucky-gate-petals-of-spring-chromas-202607/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('target="_blank" rel="noreferrer"');
    expect(page).toContain('https://lol.qq.com/gicp/news/410/37097271.html');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('sourceImageUrl');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page.match(/class="article-hero"/g)).toHaveLength(1);
    expect(page.match(/<details>/g)).toHaveLength(1);
    expect(page).toContain('faqEntries.map');
    for (const heading of [
      'Four new Petals of Spring colourways',
      'Panda Pal Lux: two Diamond prestige chromas at once',
      'Patch 26.19 prestige chroma gallery',
      '踏雪寻梅系列四款新配色',
      '熊猫娃娃拉克丝：两款钻石臻彩同台',
      '26.19 臻彩原画一览',
    ]) expect(page).toContain(heading);
    expect(page).toContain("const patchChromas: Chroma[] = catalog.filter((item) => item.gameVer === '26.19')");
  });

  it('renders a complete localized patch 26.22 prestige chromas article', () => {
    const page = source('src/pages/blog/patch-26-22-prestige-chromas.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'ItemList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(1);
    expect(page).toContain("formatBlogDate(article.publishedAt, isZh ? 'zh' : 'en')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-19-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/champion-most-prestige-chromas/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('target="_blank" rel="noreferrer"');
    expect(page).toContain('https://lol.qq.com/gicp/news/410/37101296.html');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('sourceImageUrl');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page.match(/class="article-hero"/g)).toHaveLength(1);
    expect(page.match(/<details>/g)).toHaveLength(1);
    expect(page).toContain('faqEntries.map');
    for (const heading of [
      'Spirit Blossom Springs: three Diamond prestige chromas',
      'Four Rose Quartz entries across three skinlines',
      'Patch 26.22 prestige chroma gallery',
      '莲华温泉系列三款钻石臻彩',
      '三个皮肤系列共享粉晶配色',
      '26.22 臻彩原画一览',
    ]) expect(page).toContain(heading);
    expect(page).toContain("const patchChromas: Chroma[] = catalog.filter((item) => item.gameVer === '26.22')");
  });

  it('renders the July 2026 Joy Club Peak Gala article in both languages', () => {
    const page = source('src/pages/blog/joy-club-peak-gala-202606.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('titleEn');
    expect(page).toContain('titleZh');
    expect(page).toContain('data-alt-en={article.coverAltEn}');
    expect(page).toContain('data-alt-zh={article.coverAltZh}');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('https://act.xinyue.qq.com/act/joyclubgala202607/index.html');
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-chroma-skins/')}");
    expect(page).toContain('2026 年 7 月 1 日');
    expect(page).toContain('202606');
    expect(page).toContain('July 1&ndash;31');
    expect(page).toContain('赠送者');
    expect(page).toContain('云顶召唤商店');
    expect(page).toContain('Apple 并非本活动赞助方');
    expect(page).toContain('Apple is not a sponsor');
    expect(page.match(/<details>/g)).toHaveLength(6);

    const chineseArticle = page.slice(page.indexOf('{isZh &&'));
    expect(chineseArticle).not.toContain('rewardChroma.nameEn');
    expect(chineseArticle).not.toContain('Global Server');
  });

  it('renders the October 2026 Joy Club Peak Gala article in both languages', () => {
    const page = source('src/pages/blog/joy-club-peak-gala-202609.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("'@type': 'ItemList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain('data-placeholder="/placeholder.svg"');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain("import { joyClubPeakGalaSessions } from '../../domain/joy-club-gala'");
    expect(page).toContain("const currentSessionId = '202609'");
    expect(page).toContain("heroId === '157'");
    expect(page).toContain("'Petals of Spring Yasuo'");
    expect(page).toContain("'Petals of Spring Yasuo (Sapphire)'");
    expect(page).toContain('imageUrl(rewardChroma.images');
    expect(page).toContain('sourceImageUrl');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page).toContain('https://act.xinyue.qq.com/act/joyclubgala202610/index.html');
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/joy-club-peak-gala-202608/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-19-prestige-chromas/')}");
    expect(page).toContain('class="chroma-art-link"');
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('2026-10-01');
    expect(page).toContain('2026-10-31');
    expect(page).toContain('202609');
    expect(page).toContain('November 10');
    expect(page).toContain('11 月 10 日');
    expect(page).toContain('赠送方');
    expect(page).toContain('云顶召唤商店');
    expect(page).toContain('苹果公司并非本活动赞助者');
    expect(page).toContain('Apple is not a sponsor');
    expect(page.match(/<details>/g)).toHaveLength(2);
    expect(page.match(/question: '/g)).toHaveLength(12);
    for (const heading of [
      'What is the Joy Club Peak Gala?',
      'How peak value is earned',
      'What does <em>not</em> count toward peak value',
      'Rewards, settlement, and claiming',
      'Past Peak Gala sessions',
      'Eligibility at a glance',
      '什么是心悦巅峰盛典？',
      '巅峰值如何累积',
      '哪些消费不计入巅峰值',
      '奖励、结算与领取',
      '往期巅峰盛典',
      '参与资格一览',
    ]) expect(page).toContain(heading);

    const chineseArticle = page.slice(page.indexOf('{isZh &&'));
    expect(chineseArticle).not.toContain('rewardChroma.nameEn');
    expect(chineseArticle).not.toContain('Global Server');
  });

  it('renders the Lucky Gate Petals of Spring prestige chroma article', () => {
    const page = source('src/pages/blog/lucky-gate-petals-of-spring-chromas-202607.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("catalog.filter((item) => item.gameVer === '26.15'");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-15-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=15850902128487429757');
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page.match(/<details>/g)).toHaveLength(6);
    for (const heading of [
      'Three chromas share one spring theme',
      'What the July 29 announcement confirms',
      'These are Prestige Chromas, not Prestige Skins',
      '三款臻彩，统一叫“独步早春”',
      '公告确认了哪些信息？',
      '它们是臻彩，不是至臻皮肤',
    ]) expect(page).toContain(heading);
  });

  it('renders a complete localized Haibow Jax prestige chroma article', () => {
    const page = source('src/pages/blog/challenger-mayhem-jax-prestige-chroma.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/prestige-chroma-summon-august-2026/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/splendid-treasure-august-2026/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=1223329969537437457');
    expect(page.match(/<details>/g)).toHaveLength(2);
    expect(page.match(/<figure>/g)).toHaveLength(2);
    expect(page).toContain('/img/blog/challenger-mayhem-jax-prestige-chroma-cover.jpg');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    for (const heading of [
      '15 wins, one free prestige chroma',
      'How the tournament works',
      'What else you get along the way',
      '15 胜换一款免费臻彩',
      '六条赛道，12 支战队进上海总决赛',
      '宝典奖励同步开放',
    ]) expect(page).toContain(heading);
  });

  it('renders a complete localized Lucky Gate Porcelain Charm article', () => {
    const page = source('src/pages/blog/lucky-gate-porcelain-charm-202608.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/blue-porcelain-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-16-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/prestige-chroma-summon-august-2026/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/splendid-treasure-august-2026/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=17896616915886300256');
    expect(page).toContain('https://lol.qq.com/act/a202608199962prizewheel/index.html');
    expect(page).toContain('mythical fantasy quality skin');
    expect(page).toContain('神话幻想品质皮肤');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).not.toContain('imageUrl(chroma.images.medium)');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page.match(/<details>/g)).toHaveLength(2);
    expect(page.match(/<figure>/g)).toHaveLength(2);
    expect(page).toContain('article.coverUrl');
    for (const heading of [
      'Three prestige chromas and one mythical fantasy skin in the prize pool',
      'Porcelain chromas carry the Jingdezhen collaboration',
      'Event runs one month',
      '三款臻彩加一款神话幻想皮肤，奖池内容一览',
      '青花瓷臻彩背后的景德镇瓷艺',
      '活动持续一个月',
    ]) expect(page).toContain(heading);
  });

  it('renders a complete localized Lucky Gate Ocean Song article', () => {
    const page = source('src/pages/blog/lucky-gate-ocean-song-202609.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-chroma-skins/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-17-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/lucky-gate-porcelain-charm-202608/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/prestige-chroma-summon-september-2026/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=17083628231197355254');
    expect(page).toContain('https://lol.qq.com/act/a202609139891prizewheel/index.html');
    expect(page).toContain('mythic-tier skin');
    expect(page).toContain('神话品质');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('<BlogChromaGrid columns={3}>');
    expect(page).not.toContain('imageUrl(chroma.images.medium)');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page.match(/<details>/g)).toHaveLength(2);
    expect(page.match(/<figure>/g)).toHaveLength(2);
    expect(page).toContain('article.coverUrl');
    expect(page).toContain("heroId === '16'");
    expect(page).toContain("heroId === '222'");
    expect(page).toContain("heroId === '777'");
    expect(page).toContain("'Ocean Song Soraka'");
    expect(page).toContain("'Ocean Song Jinx'");
    expect(page).toContain("'Ocean Song Yone'");
    for (const heading of [
      'Three Ocean Song prestige chromas and one mythic skin',
      'How the Lucky Gate wheel works',
      'Open through October 11, alongside the September Brilliant summon',
      '三款海之歌臻彩，外加一款神话皮肤',
      '幸运之门玩法：自选奖池与门票轮次',
      '持续至 10 月 11 日，与 9 月璀璨召唤并行',
    ]) expect(page).toContain(heading);
  });

  it('renders a complete localized Lucky Gate Session 202620 article', () => {
    const page = source('src/pages/blog/lucky-gate-summon-202620.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-chroma-skins/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-15-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-18-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/lucky-gate-summon-october-2026/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/lucky-gate-ocean-song-202609/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/splendid-treasure-september-2026/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/prestige-chroma-summon-2026-21/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/full-gift-reward-prestige-chroma-202608/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=10333356014946692462');
    expect(page).toContain('https://lol.qq.com/act/a202610094865prizewheel/index.html?e_code=500132');
    expect(page).toContain('mythic-tier skin');
    expect(page).toContain('神话品质');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('<BlogChromaGrid columns={3}>');
    expect(page).not.toContain('imageUrl(chroma.images.medium)');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page).not.toContain('labelEn=');
    expect(page).not.toContain('labelZh=');
    expect(page).toContain("heroId === '39'");
    expect(page).toContain("heroId === '99'");
    expect(page).toContain("heroId === '21'");
    expect(page).toContain("'Breadsticks Irelia'");
    expect(page).toContain("'Porcelain Lux'");
    expect(page).toContain("'Ruined Miss Fortune'");
    expect(page).toContain('?id=245056&champion=245');
    expect(page.match(/<details>/g)).toHaveLength(2);
    expect(page.match(/<figure>/g)).toHaveLength(2);
    expect(page).toContain('article.coverUrl');
    for (const heading of [
      'Three prestige chromas and one mythic skin',
      'How the Lucky Gate wheel works',
      'Open October 9 through November 5, alongside two other summon events',
      'Previous Lucky Gate sessions still open',
      'Other active prestige chroma events',
      '三款臻彩，外加一款神话皮肤',
      '幸运之门玩法：自选奖池与门票轮次',
      '10 月 9 日至 11 月 5 日，与两场并行召唤活动同期',
      '仍在开放中的往期幸运之门活动',
      '其他未过期臻彩获取活动',
    ]) expect(page).toContain(heading);
  });

  it('renders a complete localized Brilliant Prestige Chroma Summoning Session 202622 article', () => {
    const page = source('src/pages/blog/prestige-chroma-summon-2026-22.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("'@type': 'ItemList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("import { brilliantSummonSessions } from '../../domain/brilliant-summon'");
    expect(page).toContain("sessionId === '202622'");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/brilliant-prestige-chroma-summoning-guide/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/prestige-chroma-summon-2026-21/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=5082358224246800614');
    expect(page).toContain('https://lol.qq.com/act/a202610168353tendraws37/index.html');
    expect(page).toContain('Prestige Spirit Blossom Lux');
    expect(page).toContain('至臻皮肤 灵魂莲华 拉克丝');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).not.toContain('imageUrl(chroma.images.medium)');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page).toContain('labelEn="Spirit Blossom Zyra (Tanzanite)"');
    expect(page).toContain('labelZh="灵魂莲华 婕拉 星回"');
    expect(page).toContain('labelEn="Cafe Cuties Poppy (Sandstone)"');
    expect(page).toContain('labelZh="咖啡甜心 波比 冰花蛋球"');
    expect(page).toContain("heroId === '143'");
    expect(page).toContain("heroId === '78'");
    expect(page).toContain("'Spirit Blossom Zyra'");
    expect(page).toContain("'Cafe Cuties Poppy'");
    expect(page).toContain("'Spirit Blossom Zyra (Tanzanite)'");
    expect(page).toContain("'Cafe Cuties Poppy (Sandstone)'");
    expect(page).toContain('summon-table');
    expect(page.match(/<details>/g)).toHaveLength(5);
    expect(page.match(/<figure/g)).toHaveLength(2);
    expect(page).toContain('article.coverUrl');
    for (const heading of [
      'Two prestige chromas and a prestige skin in the pools',
      'Spirit Blossom Zyra (Tanzanite)',
      'Cafe Cuties Poppy (Sandstone)',
      'Summon prices and odds',
      'Participation rules worth knowing',
      'Past sessions',
      'Prestige chromas need the base skin',
      '奖池里的两款臻彩与一款至臻皮肤',
      '灵魂莲华 婕拉 星回',
      '咖啡甜心 波比 冰花蛋球',
      '召唤价格与概率',
      '参与规则要点',
      '往期活动',
      '臻彩需要原皮肤',
    ]) expect(page).toContain(heading);
  });

  it('renders a complete localized Heartsong Seraphine launch article', () => {
    const page = source('src/pages/blog/heartsong-seraphine-prestige-chromas-202608.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/patch-26-17-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/lucky-gate-porcelain-charm-202608/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=5139631504250084137');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=15049214926825968357');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=1922461044220370320');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=5497789012765032025');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=13410569553974498576');
    expect(page).toContain('https://lol.qq.com/act/a20260828heartsong/index.html?e_code=558109');
    expect(page).toContain('https://lol.qq.com/act/a202608277402prizewheel/index.html');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).not.toContain('ChromaColorCircle');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page.match(/<details>/g)).toHaveLength(2);
    expect(page.match(/<figure>/g)).toHaveLength(2);
    expect(page).toContain('article.coverUrl');
    for (const heading of [
      'Three Diamond prestige chromas for Seraphine',
      'GEM as League of Legends IP Starry Messenger and the 10 million RMB charity commitment',
      'Lucky Gate: Heartsong summoning event runs through September 27',
      'A 15th anniversary live commerce stream',
      '三款钻石臻彩，一次到位',
      '邓紫棋出任 IP 系列星籁合伙人，承诺捐赠不低于 1000 万元',
      '幸运之门·心之歌召唤活动持续至 9 月 27 日',
      '15 周年直播带货专场同步开启',
    ]) expect(page).toContain(heading);
  });

  it('renders a complete localized September 2026 Brilliant Prestige Chroma Summoning article', () => {
    const page = source('src/pages/blog/prestige-chroma-summon-september-2026.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("'@type': 'ItemList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(2);
    expect(page).toContain('<h1>{article.titleEn}</h1>');
    expect(page).toContain('<h1>{article.titleZh}</h1>');
    expect(page).toContain("formatBlogDate(article.publishedAt, 'en')");
    expect(page).toContain("formatBlogDate(article.publishedAt, 'zh')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/prestige-chroma-summon-august-2026/')}");
    expect(page).toContain('class="official-source-link"');
    expect(source('src/domain/brilliant-summon.ts')).toContain('https://lol.qq.com/act/a202609047293tendraws35/index.html');
    expect(page).toContain("import { brilliantSummonSessions } from '../../domain/brilliant-summon'");
    expect(page).toContain('summon-table');
    expect(page).toContain('const currentSessionId = \'202620\'');
    expect(page).toContain('const currentSummonSession = brilliantSummonSessions.find');
    expect(source('src/domain/brilliant-summon.ts')).toContain('[1200, 1800, 2400, 3000, 3600, 4200, 4800, 6000, 12000, 18000]');
    expect(page).toContain('<td><strong>All ten</strong></td>');
    expect(page).toContain('<td><strong>十次合计</strong></td>');
    expect(page).toContain('Heartseeker Vayne');
    expect(page).toContain('觅心猎手 薇恩');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).not.toContain('ChromaColorCircle');
    expect(page).toContain('data-alt-en=');
    expect(page).toContain('data-alt-zh=');
    expect(page.match(/<details>/g)).toHaveLength(2);
    expect(page.match(/question: '/g)).toHaveLength(8);
    expect(page.match(/<figure class="article-hero"/g)).toHaveLength(2);
    expect(page).toContain('article.coverUrl');
    for (const heading of [
      'Two prestige chromas in the prize pool',
      'Summon prices and odds',
      'Participation rules worth knowing',
      'Past sessions',
      'Prestige chromas need the base skin',
      '奖池里的两款臻彩',
      '召唤价格与概率',
      '参与规则要点',
      '往期活动',
      '臻彩需要原皮肤',
    ]) expect(page).toContain(heading);
  });

  it('renders a complete localized Canyon Peak 2026 Split 2 rewards article', () => {
    const page = source('src/pages/blog/canyon-peak-2026-split-2-rewards.astro');
    expect(page).toContain("'@type': 'BlogPosting'");
    expect(page).toContain("'@type': 'BreadcrumbList'");
    expect(page).toContain("'@type': 'FAQPage'");
    expect(page).toContain("'@type': 'ItemList'");
    expect(page).toContain("inLanguage: isZh ? 'zh-CN' : 'en'");
    expect(page).toContain('ogType="article"');
    expect(page.match(/<article class="blog-article"/g)).toHaveLength(1);
    expect(page).toContain("formatBlogDate(article.publishedAt, isZh ? 'zh' : 'en')");
    expect(page).toContain("href={localizedPath(locale, '/blog/what-are-prestige-chromas/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/challenger-mayhem-jax-prestige-chroma/')}");
    expect(page).toContain("href={localizedPath(locale, '/blog/joy-club-peak-gala-202608/')}");
    expect(page).toContain('class="official-source-link"');
    expect(page).toContain('target="_blank" rel="noreferrer"');
    expect(page).toContain('https://lol.qq.com/news/detail.shtml?docid=16574079340694607129');
    expect(page).toContain('https://lol.qq.com/act/a20180929awards/index.html');
    expect(page).toContain("import BlogChromaGrid from '../../components/BlogChromaGrid.astro'");
    expect(page).toContain("import BlogPrestigeChromaCard from '../../components/BlogPrestigeChromaCard.astro'");
    expect(page).toContain('sourceImageUrl');
    expect(page).not.toContain('ChromaColorCircle');
    expect(page.match(/class="article-hero"/g)).toHaveLength(1);
    expect(page.match(/<details>/g)).toHaveLength(1);
    expect(page).toContain('faqEntries.map');
    expect(page).toContain("const rewardChroma = catalog.find(");
    expect(page).toContain("heroId === '84'");
    expect(page).toContain("'Headhunter Akali'");
    expect(page).toContain("'Headhunter Akali (Pearl)'");
    for (const heading of [
      'Top 2000 by LP get the chroma',
      'Distribution timeline and how to claim',
      'The reward chroma: Headhunter Akali (Pearl)',
      '前 2000 名的排位奖励',
      '发放时间与领取方式',
      '奖励臻彩：铁血女忍 阿卡丽 斩魂粉樱',
    ]) expect(page).toContain(heading);
  });
});
