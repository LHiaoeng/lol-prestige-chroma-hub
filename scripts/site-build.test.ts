import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { auditBuild, isSensitiveDeploymentArtifact } from "./audit-build";
import { catalog } from "../src/data/catalog";
import { BLOG_PAGE_SIZE, blogArticles, blogArticlesNewestFirst } from "../src/blog/articles";

const root = process.cwd();
const dist = join(root, "dist");

describe("static site build", () => {
  beforeAll(() => {
    rmSync(dist, { recursive: true, force: true });
    execFileSync(
      process.execPath,
      [
        "--require",
        join(root, "scripts", "block-communitydragon-fetch.cjs"),
        join(root, "node_modules", "astro", "bin", "astro.mjs"),
        "build",
      ],
      { cwd: root, stdio: "pipe", env: { ...process.env, AD_PROVIDER: "adsterra" } },
    );
  }, 180_000);

  it('embeds the original synchronous Adsterra code directly on static and runtime detail pages', () => {
    for (const prefix of ['', 'zh-cn/']) {
      for (const route of ['', 'champions/detail/', 'skins/detail/', 'skinlines/detail/', 'universes/detail/']) {
        const html = readFileSync(join(dist, prefix, route, 'index.html'), 'utf8');
        const slot = html.match(/<aside\b[^>]*data-ad-provider="adsterra"[^>]*>([\s\S]*?)<\/aside>/)?.[1] ?? '';
        const scripts = [...slot.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
        expect(scripts).toHaveLength(2);
        expect(scripts[0][2]).toContain('var atOptions = ');
        expect(scripts[0][2]).toContain('"key":"77357bee0c4371d3773095ac4d08de0b"');
        expect(scripts[0][2]).toContain('"format":"iframe","height":250,"width":300');
        expect(scripts[1][1]).toContain('src="https://bauval.org/22/77357bee0c4371d3773095ac4d08de0b"');
        expect(scripts[1][1]).not.toMatch(/async|defer|type=/);
        expect(slot).not.toMatch(/srcdoc|sandbox|<iframe\b/);
        expect(html).not.toContain('data-ad-deferred');
      }
    }
  });

  it.each(["adsense", "none"] as const)("builds and audits the %s configuration independently of the test environment", (provider) => {
    const output = mkdtempSync(join(root, ".astro", "ad-provider-build-"));
    try {
      execFileSync(process.execPath, [
        "--require", join(root, "scripts", "block-communitydragon-fetch.cjs"),
        join(root, "node_modules", "astro", "bin", "astro.mjs"),
        "build", "--outDir", output,
      ], {
        cwd: root,
        stdio: "pipe",
        env: { ...process.env, AD_PROVIDER: provider, ADSENSE_AD_SLOT: "12345" },
      });
      expect(() => auditBuild(output, provider)).not.toThrow();
      const home = readFileSync(join(output, "index.html"), "utf8");
      const privacy = readFileSync(join(output, "privacy", "index.html"), "utf8");
      if (provider === "none") {
        expect(home).not.toContain("data-ad-boundary=");
        expect(privacy).toContain("Advertising slots are currently paused via site configuration");
      } else {
        expect(home).toContain('data-ad-provider="adsense"');
        expect(home).toContain('data-ad-slot="12345"');
        expect(home).not.toContain('data-ad-provider="adsterra"');
        expect(privacy).toContain("Google AdSense currently provides display ads");
      }
      expect(privacy).toMatch(/<html\b[^>]*\sdata-ads-disabled(?:=""|\s|>)/);
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  }, 180_000);

  it("emits the public routes and SEO metadata", () => {
    expect(existsSync(join(dist, "index.html"))).toBe(true);
    expect(existsSync(join(dist, "404.html"))).toBe(true);
    expect(existsSync(join(dist, "robots.txt"))).toBe(true);
    expect(existsSync(join(dist, "sitemap.xml"))).toBe(true);
    const home = readFileSync(join(dist, "index.html"), "utf8");
    expect(home).toContain('<html lang="en"');
    for (const [prefix, pathname, locale] of [['', '/', 'zh-cn'], ['zh-cn', '/zh-cn/', 'en']]) {
      const page = readFileSync(join(dist, prefix, 'index.html'), 'utf8');
      const form = page.match(/<form action="\/_language\/" method="post"[^>]*>[\s\S]*?<\/form>/)?.[0];
      expect(form).toContain(`name="locale" value="${locale}"`);
      expect(form).toContain(`name="from" value="${pathname}"`);
      expect(form).toContain('<button type="submit"');
    }
    expect(home).toContain(
      '<link rel="canonical" href="https://chromaart.lol/">',
    );
    expect(home).toContain(
      '<link rel="alternate" hreflang="en" href="https://chromaart.lol/">',
    );
    expect(home).toContain(
      '<link rel="alternate" hreflang="zh-CN" href="https://chromaart.lol/zh-cn/">',
    );
    expect(home).toContain(
      '<link rel="alternate" hreflang="x-default" href="https://chromaart.lol/">',
    );
    expect(home).toContain('<meta property="og:locale" content="en_US">');
    expect(home).toContain(
      '<meta property="og:locale:alternate" content="zh_CN">',
    );
    expect(home).toContain("application/ld+json");
    expect(home).not.toContain("data-chroma-list");
    expect(home).not.toContain('id="catalog-data"');
    expect(home).not.toContain("data-chroma-card-template");
    expect(home).not.toContain("/api/chromas");
    expect(home).not.toContain("prestige-chromas.json");
    expect(home).toContain(
      "<title>League of Legends, Teamfight Tactics &amp; Wild Rift Content Hub | LoL Chroma Art</title>",
    );
    expect(home).toContain(
      '<meta property="og:site_name" content="LoL Chroma Art">',
    );
    expect(home).toContain(
      '<meta name="twitter:title" content="League of Legends, Teamfight Tactics &amp; Wild Rift Content Hub | LoL Chroma Art">',
    );
    expect(home).toContain("League of Legends");
    expect(home).toContain("China-server prestige chroma splash arts");
    expect(home).toContain('"@type":"WebSite"');
    expect(home).toContain('"@type":"CollectionPage"');
    expect(home).toContain('data-ad-boundary="catalog-index"');
    expect(home).toContain('data-ad-provider="adsterra"');
    expect(
      home.match(/googletagmanager\.com\/gtm\.js\?id=GTM-N2XNGMV2/g),
    ).toHaveLength(1);
    expect(home.match(/gtag\('js', new Date\(\)\);/g)).toHaveLength(1);
    expect(
      home.indexOf("googletagmanager.com/gtm.js?id=GTM-N2XNGMV2"),
    ).toBeLessThan(home.indexOf("</head>"));
    expect(existsSync(join(dist, "blog", "index.html"))).toBe(true);
    expect(
      existsSync(join(dist, "blog", "kaisa-prestige-chroma", "index.html")),
    ).toBe(true);
    expect(
      existsSync(join(dist, "blog", "what-is-league-of-legends", "index.html")),
    ).toBe(true);
    expect(
      existsSync(join(dist, "blog", "what-are-prestige-chromas", "index.html")),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "champions-without-prestige-chroma", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "top-2-prestige-chroma-champions", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "blue-porcelain-prestige-chromas", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "patch-26-16-prestige-chromas", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "patch-26-17-prestige-chromas", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "patch-26-18-prestige-chromas", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "patch-26-18-prestige-chromas",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "patch-26-19-prestige-chromas", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "patch-26-19-prestige-chromas",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "patch-26-22-prestige-chromas", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "patch-26-22-prestige-chromas",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "lucky-gate-summon-202620", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "lucky-gate-summon-202620",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "blog",
          "prestige-chroma-summon-2026-22",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "prestige-chroma-summon-2026-22",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "lucky-gate-summon-october-2026", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "lucky-gate-summon-october-2026",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "canyon-peak-2026-split-2-rewards", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "canyon-peak-2026-split-2-rewards",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "lucky-gate-ocean-song-202609", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "lucky-gate-ocean-song-202609",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "splendid-treasure-september-2026", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "splendid-treasure-september-2026",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "blog",
          "heartsong-seraphine-prestige-chromas-202608",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "heartsong-seraphine-prestige-chromas-202608",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "blog",
          "full-gift-reward-prestige-chroma-202608",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "full-gift-reward-prestige-chroma-202608",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "blog",
          "challenger-mayhem-jax-prestige-chroma",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "blog", "lucky-gate-porcelain-charm-202608", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(join(dist, "blog", "joy-club-peak-gala-202607", "index.html")),
    ).toBe(true);
    expect(
      existsSync(join(dist, "blog", "joy-club-peak-gala-202606", "index.html")),
    ).toBe(true);
    expect(
      existsSync(join(dist, "blog", "joy-club-peak-gala-202608", "index.html")),
    ).toBe(true);
    expect(
      existsSync(join(dist, "blog", "joy-club-peak-gala-202609", "index.html")),
    ).toBe(true);
    expect(
      existsSync(join(dist, "blog", "joy-club-peak-gala-202611", "index.html")),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "blog",
          "prestige-chroma-summon-september-2026",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "prestige-chroma-summon-september-2026",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "blog",
          "brilliant-prestige-chroma-summoning-guide",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "brilliant-prestige-chroma-summoning-guide",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "zh-cn", "blog", "joy-club-peak-gala-202607", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "zh-cn", "blog", "joy-club-peak-gala-202606", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "zh-cn", "blog", "joy-club-peak-gala-202608", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "zh-cn", "blog", "joy-club-peak-gala-202609", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(dist, "zh-cn", "blog", "joy-club-peak-gala-202611", "index.html"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "blog",
          "lucky-gate-petals-of-spring-chromas-202607",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "lucky-gate-petals-of-spring-chromas-202607",
          "index.html",
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dist,
          "zh-cn",
          "blog",
          "patch-26-17-prestige-chromas",
          "index.html",
        ),
      ),
    ).toBe(true);
    const blog = readFileSync(join(dist, "blog", "index.html"), "utf8");
    const article = readFileSync(
      join(dist, "blog", "what-is-league-of-legends", "index.html"),
      "utf8",
    );
    const eventArticle = readFileSync(
      join(dist, "blog", "challenger-mayhem-jax-prestige-chroma", "index.html"),
      "utf8",
    );
    const petalsArticle = readFileSync(
      join(
        dist,
        "blog",
        "lucky-gate-petals-of-spring-chromas-202607",
        "index.html",
      ),
      "utf8",
    );
    const prestigeArticle = readFileSync(
      join(dist, "blog", "what-are-prestige-chromas", "index.html"),
      "utf8",
    );
    const kaisaArticle = readFileSync(
      join(dist, "blog", "kaisa-prestige-chroma", "index.html"),
      "utf8",
    );
    expect(kaisaArticle).toContain(
      '<link rel="canonical" href="https://chromaart.lol/blog/kaisa-prestige-chroma/">',
    );
    expect(kaisaArticle).toContain('"@type":"BlogPosting"');
    expect(kaisaArticle).not.toContain("卡莎与臻彩");
    const coverageArticle = readFileSync(
      join(dist, "blog", "champions-without-prestige-chroma", "index.html"),
      "utf8",
    );
    expect(blog).toContain(
      '<link rel="canonical" href="https://chromaart.lol/blog/">',
    );
    expect(blog).toContain('"@type":"CollectionPage"');
    expect(article).toContain(
      '<link rel="canonical" href="https://chromaart.lol/blog/what-is-league-of-legends/">',
    );
    expect(article).toContain('"@type":"BlogPosting"');
    expect(article).toContain('data-ad-boundary="editorial-article"');
    expect(article).toContain('data-ad-provider="adsterra"');
    expect(eventArticle).toContain('data-ad-boundary="editorial-article"');
    expect(eventArticle).toContain('data-ad-provider="adsterra"');
    expect(petalsArticle).toContain(
      '<link rel="canonical" href="https://chromaart.lol/blog/lucky-gate-petals-of-spring-chromas-202607/">',
    );
    expect(petalsArticle).toContain(
      "Lucky Gate: Three Petals of Spring Prestige Chromas",
    );
    expect(petalsArticle).toContain("Petals of Spring Lillia (Emerald)");
    expect(petalsArticle).toContain("15850902128487429757");
    expect(blog).toContain('data-ad-boundary="editorial-article"');
    expect(blog).toContain('data-ad-provider="adsterra"');
    expect(article).not.toContain("召唤师峡谷与水晶枢纽");
    expect(prestigeArticle).toContain(
      '<link rel="canonical" href="https://chromaart.lol/blog/what-are-prestige-chromas/">',
    );
    expect(prestigeArticle).toContain('"@type":"BlogPosting"');
    expect(prestigeArticle).toContain(
      'href="/blog/brilliant-prestige-chroma-summoning-guide/"',
    );
    expect(prestigeArticle).not.toContain("什么是臻彩");
    expect(coverageArticle).toContain(
      '<link rel="canonical" href="https://chromaart.lol/blog/champions-without-prestige-chroma/">',
    );
    expect(coverageArticle).toContain('data-coverage-list="en"');
    expect(coverageArticle).not.toContain('data-coverage-list="zh"');
    expect(coverageArticle).toContain('id="champion-coverage-config"');
    expect(coverageArticle).toContain(
      "https://raw.communitydragon.org/pbe/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/",
    );
    expect(coverageArticle).not.toContain("按英文英雄名 A–Z 排列");
    expect(coverageArticle).not.toContain("prestige-chromas.json");
    expect(coverageArticle).not.toContain("按上线时间从早到晚排列");
    const configJson = coverageArticle.match(
      /<script[^>]*id="champion-coverage-config"[^>]*>([\s\S]*?)<\/script>/,
    )?.[1];
    expect(configJson).toBeDefined();
    expect(Object.keys(JSON.parse(configJson!)).sort()).toEqual([
      "coveredHeroIds",
      "locale",
      "patchVersion",
    ]);
    expect(coverageArticle).toContain(".champion-list li{");
    expect(coverageArticle).not.toMatch(
      /\.champion-list\[data-astro-cid-[\w-]+] li\[data-astro-cid-/,
    );
  });

  it('emits the eight League of Legends cosmetic directory shells', () => {
    for (const prefix of ['', 'zh-cn/']) {
      for (const slug of ['summoner-icons', 'emotes', 'ward-skins', 'nexus-finishers']) {
        const route = `/${prefix}${slug}/`;
        const alternate = prefix ? `/${slug}/` : `/zh-cn/${slug}/`;
        const html = readFileSync(join(dist, route.slice(1), 'index.html'), 'utf8');
        expect(html).toContain(`rel="canonical" href="https://chromaart.lol${route}"`);
        expect(html).toContain(`href="https://chromaart.lol${alternate}"`);
        expect(html).toContain(`href="${route}" aria-current="page"`);
        expect(html).toContain('data-runtime-channel-label');
        expect(html).toContain('data-runtime-list-count');
        expect(html).toContain('data-compare-notice');
        expect(html).toContain('data-pbe');
        expect(html).not.toMatch(/<input\b[^>]*data-pbe[^>]*checked/);
        expect(html).toContain('data-sort');
        expect(html.includes('data-rarity-filter')).toBe(slug !== 'emotes');
        expect(html.includes('data-cosmetic-view')).toBe(slug !== 'emotes');
      }
    }
  });

  it("renders bilingual homepage navigation and all new prestige chromas", () => {
    for (const [prefix, labels] of [
      ['', ['Prestige Chroma Splash Art', 'PBE additions', 'Champions', 'Skins', 'Skinlines', 'Universes', 'Summoner Icons', 'Emotes', 'Ward Skins', 'Nexus Finishers']],
      ['zh-cn', ['臻彩原画', 'PBE 新增', '英雄', '皮肤', '皮肤系列', '皮肤宇宙', '召唤师图标', '表情', '守卫皮肤', '终结特效']],
    ] as const) {
      const home = readFileSync(join(dist, prefix, 'index.html'), 'utf8');
      const navStart = home.indexOf('<nav class="card__tabs"');
      expect(navStart).toBeGreaterThanOrEqual(0);
      const nav = home.slice(navStart, home.indexOf('</nav>', navStart));
      const route = (path: string) => `/${prefix ? `${prefix}/` : ''}${path}`;
      const paths = [
        'prestige-chromas/', 'pbe-additions/', 'champions/', 'skins/', 'skinlines/', 'universes/',
        'summoner-icons/', 'emotes/', 'ward-skins/', 'nexus-finishers/',
      ];
      const tabs = [...nav.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
      expect(tabs.map((tab) => tab[1])).toEqual([route(''), ...paths.slice(1).map(route)]);
      const mobileNav = home.match(/<nav class="home-tool-links"[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? '';
      const mobileCards = [...mobileNav.matchAll(/<a class="home-catalog-card card--hoverable" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
      expect(mobileCards.map((card) => card[1])).toEqual(paths.map(route));
      for (const [index, label] of labels.entries()) {
        expect(tabs[index][2]).toContain(label);
        expect(mobileCards[index][2]).toContain(label);
      }
      expect(tabs[0][0]).toContain('aria-current="page"');
      expect(home.indexOf('id="home-new-chromas"')).toBeGreaterThan(navStart);
      expect(home.indexOf('id="home-new-chromas"')).toBeLessThan(home.indexOf(mobileNav));
      const collapseTrigger = home.match(/<button\b[^>]*class="home-catalog-toggle"[^>]*>([\s\S]*?)<\/button>/);
      expect(collapseTrigger?.[0]).toContain('aria-expanded="false"');
      expect(collapseTrigger?.[0]).toContain('aria-controls="home-new-chromas-panel"');
      expect(collapseTrigger?.[1]).toContain(prefix ? '新增臻彩' : 'New Prestige Chromas');
      const header = home.match(/<div class="home-catalog-header"[^>]*>([\s\S]*?)<\/div>/)?.[1];
      expect(header).toContain(`href="${route('prestige-chromas/')}"`);
      expect(header).toContain('ant-btn ant-btn-color-primary ant-btn-variant-solid');
      expect(header).toMatch(/class="home-catalog-title"[^>]*><svg\b[^>]*data-domain-icon-name="prestige-chromas"/);
      expect(collapseTrigger?.[1]).toMatch(/class="home-catalog-label"[^>]*><svg\b[^>]*data-domain-icon-name="prestige-chromas"/);
      expect(header).toMatch(/<a\b[^>]*ant-btn-variant-solid[^>]*>\s*<svg\b[^>]*aria-hidden="true"/);
      expect(header).not.toContain('ant-btn-lg');
      expect(collapseTrigger?.[0]).not.toContain('<a ');
      expect(home).toContain('id="home-new-chromas-panel"');
      expect(mobileCards[1][2]).toContain('home-catalog-cover-mark');
      expect(mobileCards.slice(6).every((card) => /<img\b[^>]*loading="lazy"[^>]*data-fallback="\/placeholder.svg"/.test(card[2]))).toBe(true);
      const headings = [
        ['latest-title', prefix ? '博客' : 'Blog'],
        ['home-tools-title', prefix ? '英雄联盟' : 'League of Legends'],
        ['home-tft-title', prefix ? '云顶之弈' : 'Teamfight Tactics'],
      ];
      let previousHeading = -1;
      for (const [id, label] of headings) {
        const heading = home.match(new RegExp(`<h2 id="${id}"[^>]*>([\\s\\S]*?)</h2>`));
        expect(heading?.index).toBeGreaterThan(previousHeading);
        expect(heading?.[1]).toMatch(/<svg\b[^>]*aria-hidden="true"/);
        expect(heading?.[1]).toContain(label);
        previousHeading = heading!.index!;
      }
      const latestBlog = home.match(/<section\b[^>]*aria-labelledby="latest-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
      const blogLink = latestBlog?.match(/<a\b[^>]*class="ant-btn ant-btn-color-primary ant-btn-variant-solid"[^>]*>/)?.[0];
      expect(blogLink).toContain(`href="${route('blog/')}"`);
      const tft = home.match(/<section\b[^>]*aria-labelledby="home-tft-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
      const tftCards = [...(tft ?? '').matchAll(/<a class="home-catalog-card card--hoverable"[^>]*>([\s\S]*?)<\/a>/g)];
      expect(tftCards).toHaveLength(4);
      for (const [card, path, title, caption, cover] of [
        [tftCards[0][0], 'tft/companions/', prefix ? '小小英雄' : 'Tacticians', prefix ? '小小阿狸' : 'Chibi Ahri', 'companions/tooltip_chibiahri_base_classic_tier1.png'],
        [tftCards[1][0], 'tft/arenas/', prefix ? '棋盘' : 'Arenas', prefix ? 'K/DA练习室' : 'K/DA Practice Room', 'tftmapskins/square_battlefield_lg_backstage_day.png'],
        [tftCards[2][0], 'tft/booms/', prefix ? '进攻特效' : 'Booms', prefix ? '水晶玫瑰 小小格温 快刀剪乱' : 'Crystal Rose Snip Snip!', 'tftdamageskins/boom_gwen_crystalrose.png'],
        [tftCards[3][0], 'tft/portals/', prefix ? '传送门' : 'Portals', prefix ? '馥郁晶昙' : 'Crystal Caress', 'tftzoomskins/portal1_crystalrose.png'],
      ]) {
        expect(card).toContain('tft-catalog-icon');
        expect(card).toContain(`href="${route(path)}"`);
        expect(card).toContain(title);
        expect(card).toContain(caption);
        expect(card).toContain(`src="https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/${cover}"`);
        expect(card).toMatch(/<img\b[^>]*alt=""[^>]*loading="lazy"[^>]*data-fallback="\/placeholder.svg"/);
      }
      expect(home).not.toContain('class="card__title"');
      expect(nav).not.toContain('help-link');
      expect(home).not.toContain('id="prestige-chroma-explanation"');
      expect(home).not.toContain(
        prefix
          ? '什么是臻彩？'
          : 'What are Prestige Chromas?',
      );
      expect(home).not.toContain(
        prefix
          ? '臻彩是附属于已有皮肤的炫彩，在中国大陆服拥有特有的专属原画。'
          : 'Prestige chromas are chromas tied to existing skins, with exclusive splash art on the mainland China server.',
      );
      const cards = [...home.matchAll(/class="chroma-card"[^>]*>\s*<a href="([^"]+)"/g)].map(match => match[1]);
      expect(cards).toEqual(catalog.filter(item => item.isNew).map(item => route(`chromas/${item.slug}/`)));
      expect(home).not.toContain('data-filters');
      expect(home).not.toContain('prestige-chroma-gallery');
      expect(home).toContain(`href="${route('prestige-chromas/')}"`);
      expect(home).not.toContain('class="hero-section"');
    }
  });

  it('renders bilingual prestige chroma lists with the complete trimmed browser catalog', () => {
    for (const prefix of ['', 'zh-cn/']) {
      const html = readFileSync(join(dist, prefix, 'prestige-chromas/index.html'), 'utf8');
      expect(html).toContain(`https://chromaart.lol/${prefix}prestige-chromas/`);
      expect(html).toContain('data-result-count');
      expect(html).toContain('data-chroma-list');
      expect(html).toContain('data-filters');
      expect(html).toContain('id="prestige-chroma-explanation"');
      expect(html).toContain('data-alert-close');
      expect(html).toContain(prefix ? '关闭臻彩说明' : 'Close Prestige Chroma explanation');
      expect(html).toContain(prefix ? '什么是臻彩？' : 'What are Prestige Chromas?');
      expect(html).toContain(prefix
        ? '臻彩是附属于已有皮肤的炫彩，在中国大陆服拥有特有的专属原画。'
        : 'Prestige chromas are chromas tied to existing skins, with exclusive splash art on the mainland China server.');
      expect(html).toContain(`href="/${prefix}blog/what-are-prestige-chromas/"`);
      expect(html).not.toContain('data-pagination');
      expect(html).not.toContain('prestige-chromas.json');
      const embedded = html.match(/<script[^>]*id="catalog-data"[^>]*>([\s\S]*?)<\/script>/)?.[1];
      const items = JSON.parse(embedded ?? '[]') as { slug: string; isNew: boolean }[];
      expect(items.map(item => item.slug)).toEqual(catalog.map(item => item.slug));
      expect(items.some(item => !item.isNew)).toBe(true);
      expect(html).toContain(prefix ? '臻彩原画 | LoL Chroma Art' : 'Prestige Chroma Splash Art | LoL Chroma Art');
      expect(html).not.toContain('臻彩原画图鉴');
      const detail = readFileSync(join(dist, prefix, 'chromas', catalog[0].slug, 'index.html'), 'utf8');
      expect(detail).toContain(`href="/${prefix}prestige-chromas/"`);
    }
  });

  it("keeps runtime directories as static shells without entity HTML", () => {
    for (const prefix of ["", "zh-cn/"]) {
      for (const page of ["champions", "skinlines", "universes"]) {
        const html = readFileSync(
          join(dist, prefix, page, "index.html"),
          "utf8",
        );
        expect(html).not.toContain("CommunityDragon");
        expect(html).toContain(">PBE<");
        expect(html).toContain('class="runtime-reference-root"');
        expect(html).toContain('data-runtime-channel="pbe"');
        expect(html).toContain('data-runtime-channel="latest"');
        expect(html).not.toContain(
          '<meta name="robots" content="noindex, nofollow">',
        );
        expect(html).toContain(
          `<link rel="canonical" href="https://chromaart.lol/${prefix}${page}/">`,
        );
      }
      expect(existsSync(join(dist, prefix, "skins", "index.html"))).toBe(true);
    }
    const files = readdirSync(dist, { recursive: true })
      .map(String)
      .map((file) => file.replaceAll("\\", "/"));
    expect(
      files.some((file) =>
        /(?:^|\/)(?:champions|skins|skinlines|universes)\/(?!detail\/)[^/]+\/index\.html$/.test(
          file,
        ),
      ),
    ).toBe(false);
  });

  it("emits record-specific chroma splash art metadata", () => {
    const sample = catalog[0];
    const detail = readFileSync(
      join(dist, "chromas", sample.slug, "index.html"),
      "utf8",
    );
    expect(detail).toContain(
      `League of Legends ${sample.nameEn} Chroma Splash Art | LoL Chroma Art`,
    );
    expect(detail).toContain("the Chinese version of League of Legends");
    expect(detail).toContain(
      `League of Legends ${sample.nameEn} China-Server Chroma Splash Art`,
    );
    expect(detail).toContain("data-media-preview-trigger");
    expect(detail).toContain("data-runtime-channel-link");
    expect(detail).toContain("detail-editorial-section");
    expect(detail).not.toContain("点击图片预览");
    expect(detail).toMatch(/More [^<]+ Prestige Chromas/);
    expect(detail).toContain('"representativeOfPage":true');
    expect(detail).not.toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(detail).toContain('data-ad-boundary="page"');
    expect(detail).toContain('data-ad-provider="adsterra"');
    expect(detail).toContain(`href="/champions/detail/?id=${sample.heroId}"`);
    expect(detail).not.toMatch(/href="\/champions\/[a-z0-9-]+\/"/);
  });

  it("emits stable catalog links for chroma relations in both locales", () => {
    const sample = catalog.find(
      (item) => item.skinSets.length > 0 && item.universes.length > 0,
    );
    expect(sample).toBeDefined();
    if (!sample) return;
    const htmlHref = (path: string) => path.replaceAll("&", "&amp;");
    const expectedLinks = (prefix: string) => [
      `/${prefix}skins/detail/?id=${sample.sourceSkinId}&champion=${sample.heroId}`,
      ...sample.skinSets.map(
        (item) => `/${prefix}skinlines/detail/?id=${item.id}`,
      ),
      ...sample.universes.map(
        (item) => `/${prefix}universes/detail/?id=${item.id}`,
      ),
    ];
    for (const [prefix, route] of [
      ["", "chromas"],
      ["zh-cn/", "zh-cn/chromas"],
    ] as const) {
      const detail = readFileSync(
        join(dist, ...route.split("/"), sample.slug, "index.html"),
        "utf8",
      );
      for (const link of expectedLinks(prefix)) {
        expect(detail).toContain(`href="${htmlHref(link)}"`);
      }
      expect(detail).toContain('data-runtime-channel-link');
    }
  });

  it("audits the generated IA links and sitemap uniqueness", () => {
    expect(() => auditBuild(dist, "adsterra")).not.toThrow();
    const sitemap = readFileSync(join(dist, "sitemap.xml"), "utf8");
    const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1],
    );
    expect(new Set(locations).size).toBe(locations.length);
  }, 20_000);

  it("emits bilingual runtime shell metadata and no entity pages", () => {
    const english = readFileSync(join(dist, "champions", "index.html"), "utf8");
    const chinese = readFileSync(
      join(dist, "zh-cn", "champions", "index.html"),
      "utf8",
    );
    const englishDetail = readFileSync(
      join(dist, "champions", "detail", "index.html"),
      "utf8",
    );
    const chineseDetail = readFileSync(
      join(dist, "zh-cn", "champions", "detail", "index.html"),
      "utf8",
    );
    expect(english).toContain(
      '<link rel="canonical" href="https://chromaart.lol/champions/">',
    );
    expect(english).toContain('class="runtime-reference-root"');
    expect(english).toContain(
      "Enable JavaScript to browse dynamic game references.",
    );
    expect(chinese).toContain(
      '<link rel="canonical" href="https://chromaart.lol/zh-cn/champions/">',
    );
    expect(chinese).toContain('<html lang="zh-CN"');
    expect(chinese).toContain("请启用 JavaScript 以浏览动态游戏资料。");
    expect(englishDetail).toContain(
      '<link rel="canonical" href="https://chromaart.lol/champions/detail/">',
    );
    expect(englishDetail).toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(englishDetail).toContain(
      "<title>Champion detail | LoL Chroma Art</title>",
    );
    expect(englishDetail).toContain('data-runtime-mode="detail"');
    expect(englishDetail).toContain('data-runtime-channel-link');
    expect(englishDetail).toContain('href="/champions/"');
    expect(chineseDetail).toContain(
      '<link rel="canonical" href="https://chromaart.lol/zh-cn/champions/detail/">',
    );
    expect(chineseDetail).toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(chineseDetail).toContain("<title>英雄详情 | LoL Chroma Art</title>");
    expect(chineseDetail).toContain('data-runtime-mode="detail"');
    expect(chineseDetail).toContain('data-runtime-channel-link');
    expect(chineseDetail).toContain('href="/zh-cn/champions/"');
    expect(existsSync(join(dist, "champions", "103", "index.html"))).toBe(
      false,
    );
    expect(
      existsSync(join(dist, "zh-cn", "champions", "103", "index.html")),
    ).toBe(false);

    const skinlineList = readFileSync(
      join(dist, "skinlines", "index.html"),
      "utf8",
    );
    const skinlineDetail = readFileSync(
      join(dist, "skinlines", "detail", "index.html"),
      "utf8",
    );
    const chineseSkinlineList = readFileSync(
      join(dist, "zh-cn", "skinlines", "index.html"),
      "utf8",
    );
    const chineseSkinlineDetail = readFileSync(
      join(dist, "zh-cn", "skinlines", "detail", "index.html"),
      "utf8",
    );
    const universeList = readFileSync(
      join(dist, "universes", "index.html"),
      "utf8",
    );
    const universeDetail = readFileSync(
      join(dist, "universes", "detail", "index.html"),
      "utf8",
    );
    const chineseUniverseList = readFileSync(
      join(dist, "zh-cn", "universes", "index.html"),
      "utf8",
    );
    const chineseUniverseDetail = readFileSync(
      join(dist, "zh-cn", "universes", "detail", "index.html"),
      "utf8",
    );
    const skinDetail = readFileSync(
      join(dist, "skins", "detail", "index.html"),
      "utf8",
    );
    const chineseSkinDetail = readFileSync(
      join(dist, "zh-cn", "skins", "detail", "index.html"),
      "utf8",
    );
    expect(skinlineList).toContain('data-runtime-mode="list"');
    expect(skinlineList).not.toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(skinlineDetail).toContain(
      '<link rel="canonical" href="https://chromaart.lol/skinlines/detail/">',
    );
    expect(skinlineDetail).toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(skinlineDetail).toContain('data-runtime-mode="detail"');
    expect(skinlineDetail).toContain('href="/skinlines/"');
    expect(chineseSkinlineList).toContain('data-runtime-mode="list"');
    expect(chineseSkinlineDetail).toContain(
      '<link rel="canonical" href="https://chromaart.lol/zh-cn/skinlines/detail/">',
    );
    expect(chineseSkinlineDetail).toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(chineseSkinlineDetail).toContain('data-runtime-mode="detail"');
    expect(chineseSkinlineDetail).toContain('href="/zh-cn/skinlines/"');
    expect(universeList).toContain('data-runtime-mode="list"');
    expect(universeList).not.toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(universeDetail).toContain(
      '<link rel="canonical" href="https://chromaart.lol/universes/detail/">',
    );
    expect(universeDetail).toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(universeDetail).toContain('data-runtime-mode="detail"');
    expect(universeDetail).toContain('href="/universes/"');
    expect(chineseUniverseList).toContain('data-runtime-mode="list"');
    expect(chineseUniverseDetail).toContain(
      '<link rel="canonical" href="https://chromaart.lol/zh-cn/universes/detail/">',
    );
    expect(chineseUniverseDetail).toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(chineseUniverseDetail).toContain('data-runtime-mode="detail"');
    expect(chineseUniverseDetail).toContain('href="/zh-cn/universes/"');
    expect(skinDetail).toContain(
      '<link rel="canonical" href="https://chromaart.lol/skins/detail/">',
    );
    expect(skinDetail).not.toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(skinDetail).toContain('<title>Skin detail | LoL Chroma Art</title>');
    expect(skinDetail).toContain('data-runtime-page="skins"');
    expect(skinDetail).toContain('data-runtime-mode="detail"');
    expect(skinDetail).not.toContain('直营服参考');
    expect(chineseSkinDetail).toContain(
      '<link rel="canonical" href="https://chromaart.lol/zh-cn/skins/detail/">',
    );
    expect(chineseSkinDetail).not.toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(chineseSkinDetail).toContain("<title>皮肤详情 | LoL Chroma Art</title>");
    expect(chineseSkinDetail).toContain('data-runtime-page="skins"');
    expect(chineseSkinDetail).toContain('data-runtime-mode="detail"');
    expect(chineseSkinDetail).toContain('class="runtime-ssr-guide"');
  });

  it("emits crawlable bilingual PBE additions shells with matching SEO metadata", () => {
    const english = readFileSync(
      join(dist, "pbe-additions", "index.html"),
      "utf8",
    );
    const chinese = readFileSync(
      join(dist, "zh-cn", "pbe-additions", "index.html"),
      "utf8",
    );

    expect(english).toContain(
      "<title>League of Legends PBE additions | LoL Chroma Art</title>",
    );
    expect(english).toContain(
      '<meta name="description" content="Compare new League of Legends champions, skins, skinlines, and universes between PBE and Live.">',
    );
    expect(english).toContain(
      '<link rel="canonical" href="https://chromaart.lol/pbe-additions/">',
    );
    expect(english).toContain(
      '<link rel="alternate" hreflang="zh-CN" href="https://chromaart.lol/zh-cn/pbe-additions/">',
    );
    expect(english).toContain(
      '<link rel="alternate" hreflang="x-default" href="https://chromaart.lol/pbe-additions/">',
    );
    expect(english).not.toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(english).toContain('data-runtime-page="pbe-additions"');
    expect(english).toContain('data-runtime-mode="pbe"');
    expect(english).not.toContain("PBE vs Live");
    expect(english).not.toContain("Compare additions between PBE and Live in one localization view.");
    expect(english).toContain('runtime-page--pbe');
    expect(english.indexOf('data-runtime-pbe-summary')).toBeLessThan(english.indexOf('runtime-header-divider'));

    expect(chinese).toContain('<html lang="zh-CN"');
    expect(chinese).toContain("<title>英雄联盟 PBE 新增 | LoL Chroma Art</title>");
    expect(chinese).toContain(
      '<meta name="description" content="比较英雄联盟 PBE 与正式服的英雄、皮肤、皮肤系列和皮肤宇宙新增资料。">',
    );
    expect(chinese).toContain(
      '<link rel="canonical" href="https://chromaart.lol/zh-cn/pbe-additions/">',
    );
    expect(chinese).toContain(
      '<link rel="alternate" hreflang="en" href="https://chromaart.lol/pbe-additions/">',
    );
    expect(chinese).toContain(
      '<link rel="alternate" hreflang="x-default" href="https://chromaart.lol/pbe-additions/">',
    );
    expect(chinese).not.toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(chinese).not.toContain("PBE 与正式服比较");
    expect(chinese).not.toContain("在同一语言视图内比较 PBE 与正式服的新增资料。");
    expect(chinese.indexOf('data-runtime-pbe-summary')).toBeLessThan(chinese.indexOf('runtime-header-divider'));
  });

  it("emits the bilingual Teamfight Tactics Little Legends page shells", () => {
    const english = readFileSync(join(dist, "tft", "companions", "index.html"), "utf8");
    const chinese = readFileSync(join(dist, "zh-cn", "tft", "companions", "index.html"), "utf8");

    expect(english).toContain("<title>Teamfight Tactics Tacticians | LoL Chroma Art</title>");
    expect(english).toContain('<meta name="description" content="Browse Teamfight Tactics Tacticians across Little Legends, Chibis, and Unbound by type, species, rarity, and level.">');
    expect(english).toContain('<link rel="canonical" href="https://chromaart.lol/tft/companions/">');
    expect(english).toContain('<link rel="alternate" hreflang="zh-CN" href="https://chromaart.lol/zh-cn/tft/companions/">');
    expect(english).toMatch(/href="\/tft\/companions\/"[^>]*>[\s\S]*?Tacticians<\/a>/);
    expect(english).toMatch(/href="\/tft\/arenas\/"[^>]*>[\s\S]*?Arenas<\/a>/);
    expect(english).toContain('href="https://teamfighttactics.leagueoflegends.com/en-us/index/"');
    expect(english).toContain('Teamfight Tactics</a></li><li class="cn-breadcrumb-separator');
    expect(english.match(/data-domain-icon-name="teamfight-tactics"/g)).toHaveLength(2);
    expect(english).toContain("Tacticians</h1>");
    expect(english).toContain('data-tft-companions-default-channel="pbe"');
    expect(english).toContain('data-runtime-spin data-spinning="false" aria-live="polite" aria-busy="false"');
    expect(english).toContain('class="ant-spin-container"><div data-tft-companions-content>');
    expect(english).not.toContain("Loading Tacticians");
    expect(english).toContain("All rarities");
    expect(english).toContain("<span>Rarity</span>");
    expect(english).toContain("All types");
    expect(english).toContain("<span>Type</span>");
    expect(english).toContain("Enable JavaScript to browse Tacticians.");
    expect(english).toContain('"@type":"BreadcrumbList"');

    expect(chinese).toContain("<title>云顶之弈小小英雄 | LoL Chroma Art</title>");
    expect(chinese).toContain('<meta name="description" content="浏览云顶之弈小小英雄资料，涵盖小小英雄、英雄级小小英雄和不朽弈士形象，并按类别、种类、稀有度和等级查找。">');
    expect(chinese).toContain('<link rel="canonical" href="https://chromaart.lol/zh-cn/tft/companions/">');
    expect(chinese).toContain('<link rel="alternate" hreflang="en" href="https://chromaart.lol/tft/companions/">');
    expect(chinese).toMatch(/href="\/zh-cn\/tft\/companions\/"[^>]*>[\s\S]*?小小英雄<\/a>/);
    expect(chinese).toMatch(/href="\/zh-cn\/tft\/arenas\/"[^>]*>[\s\S]*?棋盘<\/a>/);
    expect(chinese).toContain('云顶之弈</a></li><li class="cn-breadcrumb-separator');
    expect(chinese.match(/data-domain-icon-name="teamfight-tactics"/g)).toHaveLength(2);
    expect(chinese).toContain("小小英雄</h1>");
    expect(chinese).toContain("全部稀有度");
    expect(chinese).toContain("<span>稀有度</span>");
    expect(chinese).toContain("全部类别");
    expect(chinese).toContain("<span>类别</span>");
    expect(chinese).toContain('data-runtime-spin data-spinning="false" aria-live="polite" aria-busy="false"');
    expect(chinese).toContain('class="ant-spin-container"><div data-tft-companions-content>');
    expect(chinese).not.toContain('正在加载小小英雄资料');
    expect(chinese).toContain("请启用 JavaScript 以浏览小小英雄列表。");
    expect(chinese).toContain('"@type":"BreadcrumbList"');
  });

  it.each(["prestige-chromas", "skins", "tft/companions", "tft/arenas"])(
    "uses the shared sticky filter bar on %s in both languages",
    (directory) => {
      for (const prefix of ["", "zh-cn"]) {
        const html = readFileSync(join(dist, prefix, directory, "index.html"), "utf8");
        expect(html).toMatch(/<(?:div|form)\b[^>]*class="[^"]*\bcatalog-sticky-filterbar\b/);
      }
    },
  );

  it.each(["companions", "arenas"])("renders decorative TFT heading icons for %s", (directory) => {
    for (const prefix of ["", "zh-cn"]) {
      const html = readFileSync(join(dist, prefix, "tft", directory, "index.html"), "utf8");
      const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1];
      expect(heading).toMatch(/<span class="tft-catalog-icon\b[^"]*"[^>]*aria-hidden="true"[^>]*><\/span>/);
    }
  });

  it("describes the three-game blog in both languages and on paginated pages", () => {
    const locales = [
      { prefix: "", name: "Game News &amp; Guides", page: "Page 2", games: "League of Legends, Teamfight Tactics, and Wild Rift" },
      { prefix: "zh-cn", name: "游戏资讯与指南", page: "第 2 页", games: "《英雄联盟》《云顶之弈》与《英雄联盟手游》" },
    ];
    for (const { prefix, name, page, games } of locales) {
      const index = readFileSync(join(dist, prefix, "blog", "index.html"), "utf8");
      const pageTwo = readFileSync(join(dist, prefix, "blog", "page", "2", "index.html"), "utf8");
      expect(index).toContain(`<title>${name} | LoL Chroma Art</title>`);
      expect(pageTwo).toContain(`<title>${name} — ${page} | LoL Chroma Art</title>`);
      for (const html of [index, pageTwo]) {
        expect(html).toContain(`${name}</h1>`);
        expect(html).toMatch(new RegExp(`<meta name="description" content="[^"]*${games}`));
      }
    }
  });

  it("identifies the blog as fan-run without implying official affiliation", () => {
    const english = readFileSync(join(dist, "blog", "index.html"), "utf8");
    const chinese = readFileSync(join(dist, "zh-cn", "blog", "index.html"), "utf8");
    expect(english).toContain("LoL Chroma Art is an independent fan-run site and is not affiliated with or endorsed by Riot Games or Tencent.");
    expect(chinese).toContain("LoL Chroma Art 由爱好者独立维护，与 Riot Games 或腾讯不存在关联，也未获得其认可。");
  });

  it("uses factual informational SEO copy", () => {
    const home = readFileSync(join(dist, "index.html"), "utf8");
    const chineseHome = readFileSync(join(dist, "zh-cn", "index.html"), "utf8");
    const about = readFileSync(join(dist, "about", "index.html"), "utf8");
    const chineseAbout = readFileSync(
      join(dist, "zh-cn", "about", "index.html"),
      "utf8",
    );
    expect(home).toContain("China-server prestige chroma splash arts");
    expect(home).not.toContain('"alternateName":"China-Exclusive Chroma Splash Art Archive"');
    expect(home).not.toContain(
      "“中国服专属”指中国大陆服为臻彩单独提供的臻彩原画，并不表示对应炫彩一定仅限中国大陆服。",
    );
    expect(chineseHome).toContain("<title>英雄联盟、云顶之弈与英雄联盟手游内容聚合站 | LoL Chroma Art</title>");
    expect(chineseHome).toContain("浏览国服臻彩原画、皮肤目录和云顶之弈外观");
    expect(about).toContain(
      "<title>About LoL Chroma Art</title>",
    );
    expect(about).toContain("League of Legends, Teamfight Tactics, and League of Legends: Wild Rift");
    expect(about).toContain(
      "“China Exclusive” describes the standalone Prestige Chroma splash art provided on the League of Legends China Server—not necessarily the regional availability of the chroma itself.",
    );
    expect(about).not.toContain(
      "“中国服专属”指中国大陆服为臻彩单独提供的臻彩原画，并不表示对应炫彩一定仅限中国大陆服。",
    );
    expect(chineseAbout).toContain(
      "<title>关于 LoL Chroma Art</title>",
    );
    expect(chineseAbout).toContain("《英雄联盟》《云顶之弈》和《英雄联盟手游》");
    expect(chineseAbout).toContain(
      "“中国服专属”指中国大陆服为臻彩单独提供的臻彩原画，并不表示对应炫彩一定仅限中国大陆服。",
    );
    expect(about).toContain("Most chromas reuse their base skin's splash art");
    expect(about).toContain("operated by Tencent");
    expect(about).toContain("LoL Chroma Art Editorial Team");
    expect(about).toContain("Editorial principles");
    expect(about).toContain("Sources and verification");
    expect(about).toContain("Corrections and updates");
    expect(about).not.toContain("/editorial-policy/");
    expect(chineseAbout).toContain("LoL Chroma Art 编辑团队");
    expect(chineseAbout).toContain("编辑原则");
    expect(chineseAbout).toContain("资料来源与核验方式");
    expect(chineseAbout).toContain("纠错与更新");
    expect(chineseAbout).not.toContain("/zh-cn/editorial-policy/");
    expect(about).not.toContain("will likely be priced higher");
    expect(about).not.toContain("Players should prepare");
  });

  it("keeps the Worlds and prestige chroma articles focused on their own topics", () => {
    const worldsSlug = "worlds-2026-blg-champion-memes";
    const patchSlug = "patch-26-22-prestige-chromas";
    for (const prefix of ["", "zh-cn"]) {
      const worlds = readFileSync(join(dist, prefix, "blog", worldsSlug, "index.html"), "utf8");
      const patch = readFileSync(join(dist, prefix, "blog", patchSlug, "index.html"), "utf8");
      const worldsBody = worlds.match(/<article\b[\s\S]*?<\/article>/)?.[0] ?? "";
      const patchBody = patch.match(/<article\b[\s\S]*?<\/article>/)?.[0] ?? "";
      expect(worldsBody).toContain("/blog/what-is-league-of-legends/");
      expect(worldsBody).not.toContain(`/blog/${patchSlug}/`);
      expect(worldsBody).not.toContain("/blog/what-are-prestige-chromas/");
      expect(patchBody).toContain("/blog/what-are-prestige-chromas/");
      expect(patchBody).not.toContain(`/blog/${worldsSlug}/`);
    }
  });

  it("surfaces the latest blog articles on the homepage", () => {
    const home = readFileSync(join(dist, "index.html"), "utf8");
    const chineseHome = readFileSync(join(dist, "zh-cn", "index.html"), "utf8");
    expect(home).toContain(`Blog <span class="heading-count"`);
    expect(home).toContain(`>(${blogArticles.length} articles)</span>`);
    expect(home).toContain('href="/blog/"');
    expect(home).toContain(`href="/blog/${blogArticlesNewestFirst[0].slug}/"`);
    expect(home).toContain(`href="/blog/${blogArticlesNewestFirst[1].slug}/"`);
    expect(home).toContain(`href="/blog/${blogArticlesNewestFirst[2].slug}/"`);
    expect(home).not.toContain(
      'href="/blog/prestige-chroma-summon-2026-23/"',
    );
    expect(home).not.toContain(
      'href="/blog/lucky-gate-summon-october-2026/"',
    );
    expect(home).not.toContain(
      'href="/blog/patch-26-19-prestige-chromas/"',
    );
    expect(home).not.toContain(
      'href="/blog/splendid-treasure-september-2026/"',
    );
    expect(home).not.toContain(
      'href="/blog/prestige-chroma-summon-2026-21/"',
    );
    expect(home).not.toContain(
      'href="/blog/brilliant-prestige-chroma-summoning-guide/"',
    );
    expect(home).not.toContain(
      'href="/blog/lucky-gate-ocean-song-202609/"',
    );
    expect(home).not.toContain(
      'href="/blog/canyon-peak-2026-split-2-rewards/"',
    );
    expect(home).not.toContain('href="/blog/patch-26-18-prestige-chromas/"');
    expect(home).not.toContain(
      'href="/blog/prestige-chroma-summon-september-2026/"',
    );
    expect(home).not.toContain('href="/blog/joy-club-peak-gala-202608/"');
    expect(home).not.toContain(
      'href="/blog/full-gift-reward-prestige-chroma-202608/"',
    );
    expect(chineseHome).toContain(`博客 <span class="heading-count"`);
    expect(chineseHome).toContain(`>（共 ${blogArticles.length} 篇）</span>`);
    expect(chineseHome).toContain('href="/zh-cn/blog/"');
    expect(chineseHome).toContain(
      `href="/zh-cn/blog/${blogArticlesNewestFirst[0].slug}/"`,
    );
    expect(chineseHome).toContain(
      `href="/zh-cn/blog/${blogArticlesNewestFirst[1].slug}/"`,
    );
    expect(chineseHome).toContain(
      `href="/zh-cn/blog/${blogArticlesNewestFirst[2].slug}/"`,
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/prestige-chroma-summon-2026-23/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/lucky-gate-summon-october-2026/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/patch-26-19-prestige-chromas/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/splendid-treasure-september-2026/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/prestige-chroma-summon-2026-21/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/brilliant-prestige-chroma-summoning-guide/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/lucky-gate-ocean-song-202609/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/canyon-peak-2026-split-2-rewards/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/patch-26-18-prestige-chromas/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/prestige-chroma-summon-september-2026/"',
    );
    expect(chineseHome).not.toContain(
      'href="/zh-cn/blog/joy-club-peak-gala-202608/"',
    );
  });

  it("emits Simplified Chinese canonical routes as server-rendered pages", () => {
    const sample = catalog[0];
    const chineseHome = readFileSync(join(dist, "zh-cn", "index.html"), "utf8");
    const chineseDetail = readFileSync(
      join(dist, "zh-cn", "chromas", sample.slug, "index.html"),
      "utf8",
    );
    const chineseBlog = readFileSync(
      join(dist, "zh-cn", "blog", "index.html"),
      "utf8",
    );
    const chineseKaisa = readFileSync(
      join(dist, "zh-cn", "blog", "kaisa-prestige-chroma", "index.html"),
      "utf8",
    );
    const chineseEditorial = readFileSync(
      join(dist, "zh-cn", "blog", "what-is-league-of-legends", "index.html"),
      "utf8",
    );
    expect(chineseKaisa).toContain('<html lang="zh-CN"');
    expect(chineseKaisa).toContain("卡莎与臻彩");
    expect(chineseKaisa).not.toContain('data-language-content="en"');
    const chineseArticle = readFileSync(
      join(dist, "zh-cn", "blog", "what-is-league-of-legends", "index.html"),
      "utf8",
    );
    const chineseCoverage = readFileSync(
      join(
        dist,
        "zh-cn",
        "blog",
        "champions-without-prestige-chroma",
        "index.html",
      ),
      "utf8",
    );
    expect(chineseHome).toContain('<html lang="zh-CN"');
    expect(chineseHome).toContain(
      '<link rel="canonical" href="https://chromaart.lol/zh-cn/">',
    );
    expect(chineseHome).toContain("英雄联盟、云顶之弈与英雄联盟手游内容聚合站");
    expect(chineseHome).toContain('data-ad-boundary="catalog-index"');
    expect(chineseHome).toContain('data-ad-provider="adsterra"');
    expect(chineseHome).not.toContain('data-language-content="en"');
    expect(chineseDetail).toContain(
      `<link rel="canonical" href="https://chromaart.lol/zh-cn/chromas/${sample.slug}/">`,
    );
    expect(chineseDetail).toContain(
      `英雄联盟 ${sample.nameZh} 臻彩原画 | LoL Chroma Art`,
    );
    expect(chineseDetail).not.toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(chineseDetail).toContain('data-ad-boundary="page"');
    expect(chineseDetail).toContain('data-ad-provider="adsterra"');
    expect(chineseEditorial).toContain('data-ad-boundary="editorial-article"');
    expect(chineseBlog).toContain('data-ad-boundary="editorial-article"');
    expect(chineseDetail).toContain(`href="/zh-cn/chromas/`);
    expect(chineseBlog).toContain(
      '<link rel="canonical" href="https://chromaart.lol/zh-cn/blog/">',
    );
    expect(chineseBlog).toContain("游戏资讯与指南");
    expect(chineseBlog).not.toContain(
      'href="/zh-cn/blog/brilliant-prestige-chroma-summoning-guide/"',
    );
    const chineseBlogPageTwo = readFileSync(
      join(dist, "zh-cn", "blog", "page", "2", "index.html"),
      "utf8",
    );
    expect(chineseBlogPageTwo).toContain(`href="/zh-cn/blog/${blogArticlesNewestFirst[BLOG_PAGE_SIZE].slug}/"`);
    expect(chineseBlogPageTwo).not.toContain(
      'href="/zh-cn/blog/brilliant-prestige-chroma-summoning-guide/"',
    );
    expect(chineseArticle).toContain('<html lang="zh-CN"');
    expect(chineseArticle).toContain("召唤师峡谷与水晶枢纽");
    expect(chineseArticle).not.toContain('data-language-content="en"');
    expect(chineseCoverage).toContain('data-coverage-list="zh"');
    expect(chineseCoverage).not.toContain('data-coverage-list="en"');
  });

  it("publishes the bilingual Brilliant Prestige Chroma Summoning pillar guide", () => {
    const guide = readFileSync(
      join(
        dist,
        "blog",
        "brilliant-prestige-chroma-summoning-guide",
        "index.html",
      ),
      "utf8",
    );
    const chineseGuide = readFileSync(
      join(
        dist,
        "zh-cn",
        "blog",
        "brilliant-prestige-chroma-summoning-guide",
        "index.html",
      ),
      "utf8",
    );

    expect(guide).toContain(
      '<link rel="canonical" href="https://chromaart.lol/blog/brilliant-prestige-chroma-summoning-guide/">',
    );
    expect(chineseGuide).toContain(
      '<link rel="canonical" href="https://chromaart.lol/zh-cn/blog/brilliant-prestige-chroma-summoning-guide/">',
    );
    expect(guide).toContain(
      "Brilliant Prestige Chroma Summoning: Complete Guide",
    );
    expect(chineseGuide).toContain("璀璨臻彩召唤完全指南");
    expect(guide).toContain("China Server");
    expect(guide).toContain("Global Server");
    expect(guide).toContain("Server Region");
    expect(guide).toContain("drawn rewards leave the pool");
    expect(guide).toContain("570 RMB for the full round");
    expect(guide).toContain(
      "one QQ account can participate in one bound Server Region",
    );
    expect(guide).toContain("33.3% each for three items");
    expect(chineseGuide).toContain("抽出的奖励会从奖池中移除");
    expect(chineseGuide).toContain(
      "1200、1800、2400、3000、3600、4200、4800、6000、12000、18000",
    );
    expect(chineseGuide).toContain("单个 QQ 账号只能绑定一个参与大区");
    expect(chineseGuide).toContain("三个奖项权重相同");
    expect(guide).toContain(
      "https://lol.qq.com/act/a202609047293tendraws35/index.html",
    );
    expect(chineseGuide).toContain(
      "https://lol.qq.com/act/a202609047293tendraws35/index.html",
    );
    expect(guide).toContain(
      "https://lol.qq.com/act/a202609170214tendraws36/index.html",
    );
    expect(chineseGuide).toContain(
      "https://lol.qq.com/act/a202609170214tendraws36/index.html",
    );
    expect(guide).toContain(
      "https://lol.qq.com/act/a202610168353tendraws37/index.html",
    );
    expect(chineseGuide).toContain(
      "https://lol.qq.com/act/a202610168353tendraws37/index.html",
    );
    expect(guide).toContain('"@type":"FAQPage"');
    expect(chineseGuide).toContain('"@type":"FAQPage"');
    expect(guide).toContain("data-article-maintenance");
    expect(chineseGuide).toContain("data-article-maintenance");
    expect(guide).toContain('href="/blog/prestige-chroma-summon-2026-22/"');
    expect(guide).toContain('href="/blog/prestige-chroma-summon-2026-21/"');
    expect(guide).toContain(
      'href="/blog/prestige-chroma-summon-september-2026/"',
    );
    expect(guide).toContain('href="/blog/what-are-prestige-chromas/"');
    expect(guide).toContain('href="/"');
    for (const slug of [
      "rise-of-the-thorns-zyra-spirit-blossom-zyra-tanzanite-143070",
      "keeper-of-the-hammer-poppy-cafe-cuties-poppy-sandstone-78041",
      "the-rogue-assassin-akali-spirit-blossom-akali-pearl-84098",
      "the-hallowed-seamstress-gwen-soul-fighter-gwen-sapphire-887023",
      "the-rebel-xayah-battle-academia-xayah-sapphire-498060",
      "the-frost-archer-ashe-lunar-empress-ashe-rose-quartz-22056",
      "the-dark-sovereign-syndra-dumpling-darlings-syndra-pearl-134073",
      "the-prodigal-explorer-ezreal-faerie-court-ezreal-rose-quartz-81038",
    ]) {
      expect(guide).toContain(`href="/chromas/${slug}/"`);
      expect(chineseGuide).toContain(`href="/zh-cn/chromas/${slug}/"`);
      const detail = readFileSync(
        join(dist, "chromas", slug, "index.html"),
        "utf8",
      );
      const chineseDetail = readFileSync(
        join(dist, "zh-cn", "chromas", slug, "index.html"),
        "utf8",
      );
      expect(detail).toContain(
        'href="/blog/brilliant-prestige-chroma-summoning-guide/"',
      );
      expect(chineseDetail).toContain(
        'href="/zh-cn/blog/brilliant-prestige-chroma-summoning-guide/"',
      );
    }
    expect(chineseGuide).toContain(
      'href="/zh-cn/blog/prestige-chroma-summon-2026-22/"',
    );
    expect(chineseGuide).toContain(
      'href="/zh-cn/blog/prestige-chroma-summon-2026-21/"',
    );
    expect(chineseGuide).toContain(
      'href="/zh-cn/blog/prestige-chroma-summon-september-2026/"',
    );
    expect(chineseGuide).toContain(
      'href="/zh-cn/blog/what-are-prestige-chromas/"',
    );
    expect(chineseGuide).toContain('href="/zh-cn/"');
    expect(guide).toContain('data-ad-boundary="editorial-article"');
    expect(chineseGuide).toContain('data-ad-boundary="editorial-article"');
    expect(guide).not.toContain('data-language-content="zh"');
    expect(chineseGuide).not.toContain('data-language-content="en"');
  });

  it("keeps dated session rules separate from the durable guide", () => {
    const august = readFileSync(
      join(dist, "blog", "prestige-chroma-summon-august-2026", "index.html"),
      "utf8",
    );
    const augustChinese = readFileSync(
      join(
        dist,
        "zh-cn",
        "blog",
        "prestige-chroma-summon-august-2026",
        "index.html",
      ),
      "utf8",
    );
    expect(august).not.toContain("The format is consistent:");
    expect(augustChinese).not.toContain("形式固定：");
    expect(august).toContain("In this August 2026 Session 202619");
    expect(augustChinese).toContain("2026 年 8 月第 202619 期公布的形式");
  });

  it("removes list indentation from blog chroma grids", () => {
    const styles = readFileSync(
      join(root, "src", "styles", "global.css"),
      "utf8",
    );
    const grid = readFileSync(
      join(root, "src", "components", "BlogChromaGrid.astro"),
      "utf8",
    );
    expect(styles).toContain(".blog-article ul.chroma-grid{padding-left:0}");
    expect(grid).toContain("padding:0");
    expect(grid).toContain(
      "grid-template-columns:repeat(var(--blog-chroma-columns)",
    );
  });

  it("publishes bilingual maintenance details for all evergreen guides", () => {
    const evergreenGuideSlugs = [
      "what-is-league-of-legends",
      "what-are-chroma-skins",
      "what-are-prestige-chromas",
      "kaisa-prestige-chroma",
      "champion-most-prestige-chromas",
      "champions-without-prestige-chroma",
      "brilliant-prestige-chroma-summoning-guide",
    ];

    for (const slug of evergreenGuideSlugs) {
      for (const localePrefix of ["", "zh-cn"]) {
        const article = readFileSync(
          join(dist, localePrefix, "blog", slug, "index.html"),
          "utf8",
        );
        expect(article, `${localePrefix || "en"} ${slug}`).toContain(
          "data-article-maintenance",
        );
        expect(article, `${localePrefix || "en"} ${slug}`).toContain(
          "data-article-author",
        );
        expect(article, `${localePrefix || "en"} ${slug}`).toContain(
          "data-article-updated",
        );
        expect(article, `${localePrefix || "en"} ${slug}`).toContain(
          "data-article-sources",
        );
        expect(article, `${localePrefix || "en"} ${slug}`).toContain(
          "data-article-corrections",
        );
        expect(article, `${localePrefix || "en"} ${slug}`).toContain(
          "data-article-related",
        );
        expect(article, `${localePrefix || "en"} ${slug}`).toContain(
          localePrefix
            ? "LoL Chroma Art 编辑团队"
            : "LoL Chroma Art Editorial Team",
        );
        expect(article, `${localePrefix || "en"} ${slug}`).toContain(
          'href="mailto:lolchromaart@outlook.com?subject=LoL%20Chroma%20Art%20correction"',
        );
        expect(article, `${localePrefix || "en"} ${slug}`).toContain(
          `href="/${localePrefix ? `${localePrefix}/` : ""}about/"`,
        );

        const updatedAt = article.match(
          /data-article-updated[\s\S]*?<time datetime="([^"]+)"/,
        )?.[1];
        expect(
          updatedAt,
          `${localePrefix || "en"} ${slug} review date`,
        ).toBeDefined();
        expect(
          article,
          `${localePrefix || "en"} ${slug} Open Graph review date`,
        ).toContain(
          `<meta property="article:modified_time" content="${updatedAt}">`,
        );
        expect(
          article,
          `${localePrefix || "en"} ${slug} structured review date`,
        ).toContain(`"dateModified":"${updatedAt}"`);

        const sources =
          article.match(/data-article-sources[\s\S]*?<\/ul>/)?.[0] ?? "";
        expect(sources, `${localePrefix || "en"} ${slug} sources`).toContain(
          "<a ",
        );
        const related =
          article.match(/data-article-related[\s\S]*?<\/ul>/)?.[0] ?? "";
        expect(
          related.match(/<a /g),
          `${localePrefix || "en"} ${slug} related guides`,
        ).toHaveLength(2);
      }
    }
  });

  it("supports legacy numeric chroma detail URLs in Simplified Chinese", () => {
    const chroma = catalog.find((item) => item.skinId === 147063);
    expect(chroma).toBeDefined();
    const numericDetail = readFileSync(
      join(dist, "zh-cn", "chromas", "147063", "index.html"),
      "utf8",
    );
    expect(numericDetail).toContain(
      `<link rel="canonical" href="https://chromaart.lol/zh-cn/chromas/${chroma!.slug}/">`,
    );
    expect(numericDetail).toContain(
      `英雄联盟 ${chroma!.nameZh} 臻彩原画 | LoL Chroma Art`,
    );
  });

  it("publishes separate localized privacy policies for the selected ad provider", () => {
    const privacy = readFileSync(join(dist, "privacy", "index.html"), "utf8");
    const chinesePrivacy = readFileSync(
      join(dist, "zh-cn", "privacy", "index.html"),
      "utf8",
    );
    expect(privacy).toContain("<title>Privacy Policy | LoL Chroma Art</title>");
    expect(privacy).toContain("LoL Chroma Art is a static, read-only site for game content.");
    expect(chinesePrivacy).toContain("LoL Chroma Art 是一个静态、只读的游戏内容站。");
    expect(privacy).toContain('<code>site-language</code> cookie for one year');
    expect(chinesePrivacy).toContain('<code>site-language</code> Cookie 将选择保存一年');
    expect(privacy).toContain("Adsterra currently provides display ads");
    expect(privacy).toContain("Google's information about partner sites");
    expect(privacy).toContain("Google AdSense");
    expect(privacy).toContain('href="https://adsterra.com/privacy-policy/"');
    expect(privacy).toContain("Google tag and measurement");
    expect(privacy).toContain("GTM-N2XNGMV2");
    expect(privacy).toContain("adssettings.google.com");
    expect(privacy).toContain("companions.json");
    expect(privacy).toContain("all three companion categories");
    expect(privacy).toContain("their images directly from CommunityDragon");
    expect(privacy).not.toContain("隐私说明");
    expect(chinesePrivacy).toContain(
      "<title>隐私说明 | LoL Chroma Art</title>",
    );
    expect(chinesePrivacy).toContain("Google AdSense");
    expect(chinesePrivacy).toContain("当前由 Adsterra 在启用广告的页面展示广告");
    expect(chinesePrivacy).toContain('href="https://adsterra.com/privacy-policy/"');
    expect(chinesePrivacy).toContain("Google 代码与访问衡量");
    expect(chinesePrivacy).toContain("GTM-N2XNGMV2");
    expect(chinesePrivacy).toContain("companions.json");
    expect(chinesePrivacy).toContain("英雄级小小英雄和不朽弈士形象");
    expect(chinesePrivacy).toContain("直接读取");
    expect(chinesePrivacy).toContain('href="mailto:lolchromaart@outlook.com"');
    expect(privacy).toContain('href="mailto:lolchromaart@outlook.com"');
    expect(privacy).not.toContain(
      "github.com/LHiaoeng/lol-prestige-chroma-hub/issues",
    );

    const home = readFileSync(join(dist, "index.html"), "utf8");
    const header = home.match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";
    const footer = home.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
    expect(header).toContain('aria-label="Switch to Simplified Chinese"');
    expect(header).not.toContain('href="/about/"');
    expect(header).not.toContain('href="/privacy/"');
    expect(footer).toContain('href="/about/"');
    expect(footer).toContain('href="/privacy/"');
    expect(header).toContain('href="/blog/"');
    expect(footer).toContain('href="/blog/"');
    expect(footer).toContain('class="footer-separator" aria-hidden="true"');
  });

  it("merges editorial trust content into the about page and links it from public content", () => {
    const about = readFileSync(join(dist, "about", "index.html"), "utf8");
    const chineseAbout = readFileSync(
      join(dist, "zh-cn", "about", "index.html"),
      "utf8",
    );
    const article = readFileSync(
      join(dist, "blog", "what-are-prestige-chromas", "index.html"),
      "utf8",
    );
    const chineseArticle = readFileSync(
      join(dist, "zh-cn", "blog", "what-are-prestige-chromas", "index.html"),
      "utf8",
    );
    const home = readFileSync(join(dist, "index.html"), "utf8");
    expect(about).toContain("Editorial principles");
    expect(about).toContain("Sources and verification");
    expect(about).toContain("Corrections and updates");
    expect(about).toContain("Maintained by the LoL Chroma Art Editorial Team");
    expect(about).toContain(
      'href="mailto:lolchromaart@outlook.com?subject=LoL%20Chroma%20Art%20correction"',
    );
    expect(about).not.toContain("data-ad-boundary=");
    expect(about).not.toContain("pagead2.googlesyndication.com");
    expect(chineseAbout).toContain("编辑原则");
    expect(chineseAbout).toContain("资料来源与核验方式");
    expect(chineseAbout).toContain("纠错与更新");
    expect(chineseAbout).toContain("维护主体：LoL Chroma Art 编辑团队");
    expect(chineseAbout).not.toContain("data-ad-boundary=");
    expect(article).toContain('href="/about/"');
    expect(chineseArticle).toContain('href="/zh-cn/about/"');
    expect(article).toContain("min-height:var(--control-height)");
    expect(home).toContain('href="/about/"');
    expect(home).not.toContain('href="/editorial-policy/"');
  });

  it("keeps the 404 page out of the localized canonical index", () => {
    const notFound = readFileSync(join(dist, "404.html"), "utf8");
    expect(notFound).toContain(
      "googletagmanager.com/gtm.js?id=GTM-N2XNGMV2",
    );
    expect(notFound).toContain(
      '<meta name="robots" content="noindex, nofollow">',
    );
    expect(notFound).not.toContain('rel="canonical"');
    expect(notFound).not.toContain("hreflang=");
    expect(notFound).toContain('Page not found / <span lang="zh-CN">页面未找到</span>');
    expect(notFound).toContain('href="/">Back to English home</a>');
    expect(notFound).toContain('href="/zh-cn/" lang="zh-CN">返回中文首页</a>');
  });

  it("emits one image sitemap entry per canonical catalog page", () => {
    const sitemap = readFileSync(join(dist, "sitemap.xml"), "utf8");
    const expectedImageCount = blogArticles.length * 2;
    expect(sitemap.match(/<image:image>/g)).toHaveLength(expectedImageCount);
    expect(sitemap.match(/<image:loc>/g)).toHaveLength(expectedImageCount);
    expect(sitemap).not.toContain(
      `<loc>https://chromaart.lol/chromas/${catalog[0].slug}/</loc>`,
    );
    expect(sitemap).not.toContain(
      `<loc>https://chromaart.lol/zh-cn/chromas/${catalog[0].slug}/</loc>`,
    );
    expect(sitemap).not.toContain(
      `<loc>https://chromaart.lol/chromas/${catalog[0].skinId}/</loc>`,
    );
  });

  it("does not publish source data or source maps", () => {
    const files = readdirSync(dist, { recursive: true }).map(String);
    expect(files.some((file) => file.endsWith(".map"))).toBe(false);
    expect(files.some((file) => file.includes("prestige-chromas.json"))).toBe(
      false,
    );
  });

  it("does not publish API routes or database artifacts", () => {
    const files = readdirSync(dist, { recursive: true }).map(String);
    const deployedCode = files
      .filter((file) => /\.(?:html|js)$/i.test(file))
      .map((file) => readFileSync(join(dist, file), "utf8"))
      .join("\n");

    expect(files.some((file) => /(^|[\\/])api([\\/]|$)/i.test(file))).toBe(
      false,
    );
    expect(
      files.some((file) =>
        isSensitiveDeploymentArtifact(file.replaceAll("\\", "/")),
      ),
    ).toBe(false);
    expect(deployedCode).not.toContain("/api/");
  }, 20_000);

  it("bundles browser scripts instead of publishing the legacy app script", () => {
    const files = readdirSync(dist, { recursive: true }).map(String);
    const html = files
      .filter((file) => file.endsWith(".html"))
      .map((file) => readFileSync(join(dist, file), "utf8"))
      .join("\n");

    expect(existsSync(join(dist, "app.js"))).toBe(false);
    expect(html).not.toContain('src="/app.js"');
    expect(files.some((file) => /^_astro[\\/].+\.js$/.test(file))).toBe(true);
  });
});
