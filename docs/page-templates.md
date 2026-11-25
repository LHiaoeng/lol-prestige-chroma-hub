# 页面模板

新增页面时，先按用户要完成的任务选骨架，再从 `src/pages/` 中找同类页面，对照它实际使用的布局、组件和样式。优先沿用对照页面的版心、页头层级、区块顺序、控件位置和窄屏排列；标题、字段、筛选条件与操作由新页面的内容决定。中英文路由共用页面实现，文案及 SEO 按 [国际化与多语言 SEO](国际化与多语言SEO.md) 接入。

## 通用骨架

```text
BaseLayout
├─ Header
├─ main
│  ├─ Breadcrumb（有上级时）
│  └─ 页面版心
│     ├─ 页头（h1、可选简介和摘要）
│     └─ 主体（按需使用 h2 分节）
└─ Footer
```

- [BaseLayout](../src/layouts/BaseLayout.astro) 负责站点 Header、`main`、Footer、语言切换和返回顶部。页面传入本语言的标题、描述、canonical、locale 和适用的结构化数据。
- [Breadcrumb](../src/components/Breadcrumb.astro) 放在页面版心外，与内容容器同级。首项链接到本语言首页，中间项链接到上级，末项显示当前页名称。文章使用 `article` 变体，首页及无确定上级的错误页可省略。面包屑与内容间隔沿用共享样式的 `--space-3`。
- 页面内容与面包屑使用同一版心。媒体有比例或限宽需求时，在对应区块内处理。
- 每页有一个 `h1`。需要动态解析实体名称时，沿用共享详情的页头占位，资料就绪后填充标题和面包屑末项。业务数据的加载、空结果、错误与重试就地呈现。

### 页面布局必须使用项目 Token

- 版心最大宽度使用 `--content-width`，两侧留白使用 `--page-gutter`，窄屏沿用项目对这些变量的适配。
- 页面级的外边距、内边距与区块间距使用 `--space-1` 至 `--space-5`，并按同类页面选用相同档位。由区块容器统一控制间距，避免和子元素的默认外边距叠加。新增页面样式直接引用变量，禁止硬编码对应的像素值或定义页面自己的间距尺度。
- 字号、行高、颜色、圆角和阴影使用相应的语义 Token。同类控件使用共享组件及其公开尺寸，按组件规范保留内部尺寸。依据见 [设计规范](../DESIGN.md#layout) 和 [样式 Token](../src/styles/tokens.css)。

## 按页面任务选骨架

| 页面任务 | 版心内的区块顺序 | 共享实现入口 |
| --- | --- | --- |
| 浏览或查找一组条目 | 标题 → 可选摘要（如版本、总数）→ Divider → 按需筛选与排序 → 结果区 → 可选的继续加载入口 | 资料列表沿用 `.runtime-page--compact-list-header` 和 [RuntimeListSummary](../src/components/RuntimeListSummary.astro)。有筛选时查[筛选栏接入](frontend-design.md#目录筛选栏)。 |
| 查看一个实体 | 标题 → 可选简介 → 可选摘要（如版本、所属关系、数量）→ Divider → 主媒体或核心资料 → 关联内容 | 资料摘要复用 [RuntimeDetailSummary](../src/components/RuntimeDetailSummary.astro)。有媒体时查[预览和背景接入](frontend-design.md#媒体预览与背景)。 |
| 阅读文章或站点说明 | 标题 → 可选导语和元信息 → 分节正文 → 按需补充来源或后续阅读 | 文章用 [article.css](../src/styles/article.css) 的阅读版心，发布字段沿用 [博客文章规范](../.agents/skills/blog-article/SKILL.md)。 |
| 从多个主题或入口开始浏览 | 页面标题 → 按主题划分的 `h2` 区块 → 每组的导航或卡片 | 外层沿用 BaseLayout，卡片沿用共享样式。首页可用视觉隐藏的 `h1`。 |
| 填写和提交 | 标题与任务说明 → 带标签的字段 → 提交操作与反馈 | 复用共享 Input、Select、Button。字段错误放在对应字段旁，提交结果放在操作区附近。 |
| 从错误中恢复 | 标题 → 原因和用户可采取的下一步 → 返回或重试 | 沿用站点布局和共享按钮，404 设置 `noindex`。 |

摘要用于交代当前页面或实体的总量与关系，筛选后的命中数跟随结果区。缺省的简介、摘要字段和操作直接省略。首次加载的 [Skeleton](../src/components/Skeleton.astro) 沿用真实内容的区块尺寸、列数和间距；刷新可保留已有内容并在对应区域显示加载反馈。结果为空用 [Empty](../src/components/Empty.astro)，失败用 [Alert](../src/components/Alert.astro)，可恢复时提供重试。

英雄联盟资料页的展示字段与业务规则见[资料页面信息规范](英雄联盟资料页面信息规范.md)。列表和详情的共享装配可从 [RuntimeReferenceRoot](../src/components/RuntimeReferenceRoot.astro) 查看。

## 与现有页面对照验收

- 对照同类页面检查面包屑、标题、摘要、分隔线、版心左右缘、控件位置，以及卡片或正文在窄屏的排列。以现有共享断点和容器行为为准。
- 检查新增或修改的页面样式是否复用共享布局和语义 Token，重点核对 `margin`、`padding`、`gap`、版心与控件尺寸。
- 实页检查中英文、桌面和手机。320 CSS px 下页面无横向溢出，长标签、排序和筛选、媒体操作、空与错误状态按需可用。检查键盘、触控、关闭浮层后的焦点，以及减少动态效果。
- 共享组件用法查 [前端规范](frontend-design.md)。改动共享组件契约时按 [组件复刻与验收](antdv-next-component-replication.md#3-先验收组件再验收页面) 执行。
