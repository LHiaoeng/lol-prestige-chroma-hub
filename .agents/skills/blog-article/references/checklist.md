# 博客文章交付检查清单

## 元数据与路由

- [ ] `src/blog/articles.ts` 在头部新增条目，slug 全小写连字符，href 为 `/blog/{slug}/`
- [ ] 中英文标题、摘要、封面 alt、阅读时长和 `adEligible` 已填写；`publishedAt` 为 `YYYY-MM-DD`
- [ ] `category` 按文章类型填写；标题、正文和来源明确对应游戏，跨游戏内容分别核对
- [ ] `src/pages/blog/{slug}.astro` 与 `src/pages/zh-cn/blog/{slug}.astro` 均已创建
- [ ] 中文页只有 Article 导入和 `<Article locale="zh-cn" />`
- [ ] 新文章在博客列表中的发布时间排序正确

## 页面与 SEO

- [ ] 英文和中文均为独立完整内容，包含标题、导语和正文
- [ ] BaseLayout 接收当前 locale，页面查找正确 article，设置 `title`、`description`、`canonical`、面包屑和 `BlogAdjacentNavigation`
- [ ] BaseLayout props 已传 `image`、`ogType="article"`、`publishedTime`、`modifiedTime`、`jsonLd`，自动获得 canonical、hreflang(en/zh-CN/x-default)、Open Graph、article:published/modified_time、Twitter summary_large_image
- [ ] JSON-LD 至少包含 `BlogPosting` 与 `BreadcrumbList`；`datePublished`、`dateModified` 与页面内容一致
- [ ] 如有 FAQ，同一份本地化 `faqEntries` 驱动正文 `<details>` 和 `FAQPage`；无 FAQ 时不输出对应结构化数据
- [ ] 可选追加 `ItemList`（臻彩奖励列表）、`HowTo`、`WebPage` 等业务结构化数据
- [ ] 首图 eager，其余图片 lazy；图片有 `alt`、`data-alt-en`、`data-alt-zh`、`data-fallback`、`data-placeholder`、宽高
- [ ] 外部链接使用 `target="_blank" rel="noreferrer"`

## 内容与领域

- [ ] 已读取 `GLOSSARY.md`，使用领域主称呼并排除相关 `_Avoid_` 表述
- [ ] 官网新闻/活动只写公告确认的事实；概率、结束时间、可用性等不确定信息已明确标注并链接官方页
- [ ] 常青指南才登记 `src/blog/evergreen-guides.ts`；新闻/活动文章不强行加入维护数据
- [ ] 常青指南渲染 `ArticleMaintenance`，双语可见作者、来源、最后核验日期、纠错入口和两条相关指南
- [ ] 正文、FAQ 和旧文回链仅在直接相关时添加；非臻彩主题未套用臻彩内链
- [ ] 正文提到的、站内已有详情页的游戏物品（臻彩/皮肤/英雄/皮肤系列/宇宙）均已内链；查不到 ID 的不臆造，FAQ 保持纯文本

## 测试与验证

- [ ] `src/blog/articles.test.ts` 的数量/顺序断言已更新（如受影响）
- [ ] `scripts/blog-feature.test.ts` 覆盖页面结构、共享臻彩组件和官方来源（如适用）
- [ ] `scripts/site-build.test.ts` 覆盖新英文/中文路由；使用共享臻彩网格时检查 padding 回归
- [ ] 按改动运行相关测试，例如 `pnpm test src/blog/articles.test.ts scripts/blog-feature.test.ts`，并验证受影响的静态路由
- [ ] 按[全局验收规则](../../../../AGENTS.md)完成对应检查。

## 完成前内容自查

- [ ] 重新拉取官方原文/活动配置，核对期号、起止时间、首抽价格与每项奖励的完整名称和品质
- [ ] 用目录数据核对臻彩卡片的名称、英雄、游戏版本与档位（钻石臻彩/普通臻彩）
- [ ] 不写无依据的「首款」「新英雄」「首次登场」等表述（如芸阿娜并非新英雄、雪落并非其首款臻彩）
- [ ] 非臻彩奖励的英文名与官方中文名对应正确（如黑夜使者=Nightbringer），详情页皮肤/英雄 ID 正确
- [ ] 活动并行的判断经过核对：结束时间早于本期开始的不算重叠
- [ ] 活动开始时间用官方新闻上线日、结束时间用 actInfo.eTime；期号按 season=期序+202594 换算并交叉核对
- [ ] 小节标题为信息型，不是日期罗列或占位式标题
- [ ] 标题、摘要、正文、FAQ 与 JSON-LD 的关键事实（日期、版本、奖励、链接）一致
- [ ] 修正后已重新构建，中英文页面同步更新
