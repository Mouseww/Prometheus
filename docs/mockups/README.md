# Prometheus UI Refresh - 全功能 mockup

打开 `app.html`。左下角「目录」列出所有屏幕；`Ctrl+K` 搜索；`Alt+←/→` 上一屏 / 下一屏；底部工具条切暗色、高对比。
纯静态 HTML/CSS/JS，无构建、无依赖。设计语言：Apple（毛玻璃侧栏、发丝线、连续圆角、系统字体）+ OpenAI（中性画布、内容优先、胶囊输入框），火焰橙是唯一强调色。

## 文件

| 文件 | 作用 |
| --- | --- |
| `ui-refresh.css` | 令牌（颜色、字号 12/13.5/15/24、明暗、高对比）+ 侧栏、对话、输入框、检查器、命令面板 |
| `ui-kit.css` | 页面级组件：页头、分组列表、表单、表格、徽章、弹窗、菜单、设置布局、手机壳……**只读，不要改** |
| `shell.css` / `shell.js` | 外壳、路由、侧栏、图标集、目录、命令面板 |
| `screens-*.js` | 各功能区的屏幕，每个文件由一个人负责 |

## 注册一个屏幕

```js
SCREEN({
  id: 'knowledge',            // 全局唯一，也是 app.html#knowledge 的锚点
  group: '知识与记忆',          // 目录分组，必须取自：对话 / 个人空间 / 输入框与菜单 / 弹窗与提示 / 工作台 / Git 与变更 / 内置浏览器 / 知识与记忆 / 工具与连接 / 自动化与流程 / 设置 / 启动与连接 / 移动端与托盘
  title: '知识库',             // 目录与面包屑标题
  desc: '一句话说明',           // 目录副标题
  space: 'work',              // 'work' | 'personal'，决定左侧栏是哪种
  layout: 'page',             // 见下
  wide: false,                // page 布局：true 时内容最宽 1120px
  insp: '<html>',             // 可选：右侧检查器内容（340px）
  css: `.k-x{...}`,           // 可选：本屏专用样式。类名必须带本屏前缀，如 .k-，避免冲突
  html: () => `...`,          // 内容
  after: (el) => {},          // 可选：渲染后的钩子
});
```

### layout

- `page`：外壳给你顶栏（返回箭头 + 分组 / 标题）和一个滚动容器 `.page-in`（最宽 880px）。你写 `.page-h` 页头 + 内容。
- `settings`：设置布局，左侧设置导航由外壳生成，你只写右侧内容（同 `page`）。**id 必须是下面的 `set-*`**。
- `split`：左列表 + 右详情。你写 `<div class="lst">…</div><div class="det">…</div>`。
- `stage`：灰点画布，用来静态陈列弹出层、菜单、弹窗、各种状态。用 `<h2>` 分节，`.specs` 里放若干 `<figure class="spec"><figcaption>名称<em>说明</em></figcaption>…</figure>`。弹窗用 `.modal`（直接静态放，不用遮罩），弹出菜单用 `.pop`。
- `chat`：你写整个 `.main` 内部：`UI.top(...)`、`.scroll>.col`（消息流）、`.dock`（批准条 / 输入框 / 提示）。参考 `screens-core.js`。
- `full`：整个窗口无侧栏，内容居中（启动页、手机壳、托盘）。`grid:true` 时内容靠上排布。

## 辅助函数（`UI`）

- `UI.top({crumb:['prometheus','任务'], branch:'main', model:'Claude Sonnet', tools:['subagent','term','browser','folder','open','*panel'], extra:''})` 对话顶栏。`tools` 前缀 `*` 表示高亮。
- `UI.composer({ph, chips:[['shield','请求批准']], meter:38, area:'work'|'personal', voice:true, queue:'<html>', extra:'<html>'})` 胶囊输入框。
- `UI.row(icon, title, desc, rightHtml)` 分组列表的一行；`UI.toggle(on)`；`UI.badge(text, 'ok|warn|bad|acc|info|line')`；`UI.status('run|ask|new')`。
- 图标：`<i data-i="名字"></i>`（渲染后变成 svg，可加 class / style），或 `UI.icon('名字')` 取 svg 字符串。可用名字：
  plus minus x check chev chevr chevl chevu up down right left search book clock grid folder folderopen panel sidebar share mic micoff shield shieldcheck file filetext branch merge commit diff term terminal settings gear spark eye eyeoff moon sun bolt pen edit undo redo cmd trash copy refresh download upload link globe lock key user users bell star play pause stop flag tag filter more menu archive pin save image paperclip send code database server cpu plug puzzle package store wrench bot brain layers list checklist calendar qr camera wifi cloud info warn alert help history home zoomin zoomout fit autolayout monitor phone minimize maximize external message messages palette volume tree hash at slash zap target scan swap fork bookmark sidebarr rocket beaker chart bug mail drag circle dot typing pc android
  需要别的图标就在你的 `css`/`html` 里内联 `<svg viewBox="0 0 24 24">…</svg>`（描边 1.7、圆角端点）。

## 组件速查（都在 `ui-kit.css` / `ui-refresh.css`，用法见各类名）

- 按钮：`.btn`（主，黑底）`.btn.ghost` `.btn.plain` `.btn.accent` `.btn.danger` + `.sm/.lg`；图标按钮 `.icon`（32px）。
- 输入：`.input` `.select` `.textarea` `.search>i+.input`；表单行 `.field>label+控件+.hint`，横排 `.field.row`；`.grid2/.grid3`。
- 开关/选择：`.toggle(.on)` `.seg2>button(.on)` `.check(.on)` `.radio(.on)` `.slider>i+b`（行内 style 设宽度/位置）`.progress>i`。
- 分组列表（苹果设置风）：`.group>.row`，行内 `.ic`（图标块）`.l>.t+.d` `.r`；`.row.stack` 纵向；`.row.link` 可点。
- 徽章：`.badge`（`ok warn bad acc info line`）`.tag`（等宽）`.pill`（侧栏计数）`.fchips>.fchip(.on)` 筛选。
- 标签页：`.utabs` 配 `data-tabs` 容器、`<button data-tab="x">` 与 `<div data-pane="x" class="on">`，外壳自动切换。
- 卡片/列表：`.card2` `.cards` `.stats>.stat` `.empty`（空状态：`.ico` + `<b>` + `<p>` + 按钮）`.banner(.warn/.bad/.acc/.bar)` `.tblwrap>.tbl` `.kv`。
- 弹出：`.pop`（`.ph` 小标题 `.pd` 说明 `.mi` 菜单项（`.k` 快捷键 `.ck` 对勾 `.l>small`）`.msep`）`.modal`（`>header>h3+.x`、`>.body`、`>footer`，`.sm/.lg/.xl`）`.toast` `.tip`。
- 对话片段：`.me` `.ai` `.step` `.shimmer` `.card`（代码）`.fcard`（文件变更）`.think` `.msgact` `.stats-line` `.queue` `.goal` `.todo` `.approve` `.composer` `.dock`。
- 交互：`data-goto="屏幕id"` 跳转；`data-toggle="选择器"` 显隐元素；`.toggle/.check/.seg2/.fchip/.split .li` 自带点击态。
- 明暗：只用令牌（`var(--bg) --surface --surface-2 --text --text-2 --text-3 --hair --hair-2 --accent --accent-soft --good --bad --pop --sel --hov`），不要写死颜色。例外：终端、代码高亮等天生深色或彩色的块。

## 设计与内容规则

1. **不阉割功能**：每个屏幕要覆盖对应组件里所有用户可见的控件、状态（空、加载、错误、禁用、进行中）、确认文案。先读真实组件的 `defineMessages({ zh })` 取中文原文，再画。
2. **做减法的是视觉，不是功能**：把信息层级理清（主操作突出，次要折叠进「更多」或高级区），但每个入口仍要在图上。
3. 文案用组件里的中文原文；示例数据要像真的（项目名 prometheus、metro-agent、novelbot；模型 Claude Sonnet 等）。
4. 一屏放不下的状态，用 `stage` 陈列，或拆成多个屏幕（变体 id 用 `主id-变体`）。
5. 明暗两套都要好看；别硬编码颜色。
6. 不依赖外部资源（无 CDN、无图片文件），图标用内置集合。
7. 屏幕之间用 `data-goto` 串起来（例如列表里的「新建」跳到弹窗屏）。
8. 写完用 `node --check 你的文件.js` 检查语法；若能开浏览器，打开 `app.html#你的id` 看渲染。
