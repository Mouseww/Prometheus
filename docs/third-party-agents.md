# 把 Prometheus 的能力开放给第三方 Agent

> 问题：内置的**连接器、MCP 服务器、技能、SSH、记忆、知识库**能不能给 Claude Code 这类第三方 agent 用？
> 结论：**能，但方向反过来更简单** —— 不是把 Prometheus 的资源塞进外部 agent，而是让 Prometheus 对外开一个 MCP 端点。
> 落地实现：`~/.prometheus/plugins/agent-bridge`（普通文件夹插件，可在「Prometheus 插件」页启停）。

## 1. 现状盘点

| 资源 | 存在哪里 | 外部 agent 能不能直接用 | 为什么 |
| --- | --- | --- | --- |
| 连接器（GitHub / Jira / Bitbucket / M365 / 飞书 / WebDAV / 数据库） | `plugin-data/connectors/vault.json`（AES-256-GCM 加密，主密钥 `vault.key`） | ❌ | 它是一套「Provider + Operation + 保险库」的 Prometheus 私有实现，不是 MCP；要消费只能通过它的 3 个工具，且凭据永不进模型上下文，外部客户端没有解密密钥 |
| MCP 服务器 | `plugin-data/mcp/servers.json` | ✅ 机制上可行 | 本来就是标准 MCP。Prometheus 自己已经在对 Claude Code/Codex 这么做了（`packages/core/src/agent/user-mcp.ts`），但从没开放给**外部**进程 |
| 技能 | `plugin-data/skills/{builtin,library}/<name>/SKILL.md`、`~/.pi/agent/skills`、`<cwd>/.pi/skills` | ⚠️ 需导出 | 是标准 SKILL.md，但 Claude Code 只扫 `~/.claude/skills` 和 `.claude/skills`；Prometheus 走自己的 `resources_discover`，`docs/agent-runtime.md §5.4` 明确决定「不往 .claude/skills 写文件」 |
| SSH 主机 | `plugin-data/ssh/hosts.json`（`secret` 明文存储） | ❌ | 只是插件内的数据结构 + 4 个工具，没有对外协议；密码/私钥路径不应交给外部进程 |
| 记忆 / 知识库 / todo / subagent / automations | 各自 `plugin-data/*` | ❌ | 同样是插件私有状态，只能通过工具访问 |

**关键发现**：Prometheus 其实已经有一台完整的「工具总线」——MCP Streamable HTTP，`packages/core/src/agent/bus/tool-bus.ts`，每个会话一个端点 `/mcp/<sessionId>`，一次性 bearer token。Claude Code、Codex、OpenCode、ACP 四种 runtime 都在用它。只是它**按会话**签发、只在会话存活期间存在，第三方 agent 拿不到。

## 2. 方案对比

| 方案 | 做法 | 优点 | 缺点 |
| --- | --- | --- | --- |
| A. 桥接 MCP 端点（已实现） | 插件开一个常驻 MCP HTTP 端点，把全部运行时无关工具 + `pluginHost.externalView().mcpServers` 透传出去 | 一个配置搞定；零改动核心；连接器/SSH/记忆/知识库/技能索引全部可用 | 有 UI 依赖的工具（连接器「写前确认」）在外部调用时只能拒绝；无会话上下文（`sessionId` 为空、`hasUI=false`） |
| B. 复用会话总线 | 让用户在 Prometheus 里开一个「对外会话」，把 `/mcp/<sessionId>` 的 URL+token 交给外部 agent | 复用了已有的会话上下文、UI 确认、权限闸门 | 会话一关就断；用户在 UI 里点确认才能写；不适合长期给 CLI 用 |
| C. 直接把各插件的数据目录暴露成文件 | 例如把 connectors 的 token 交给 GH CLI | 简单 | 破坏保险库设计（凭据进模型/磁盘明文），不做 |
| D. 技能副作用导出 | 软链进 `~/.claude/skills` | Claude Code 原生发现，零上下文成本 | 只解决技能，不解决工具 |

已实现 **A + D**。

## 3. 已落地：agent-bridge

```
~/.prometheus/plugins/agent-bridge/
├─ package.json
├─ index.js        # 单文件插件，只用 node 内置模块
└─ README.md
```

- 端点：`http://127.0.0.1:7422/<secret>/mcp`，`<secret> = sha256("agent-bridge:" + token)[0..32]`，token 默认 `prometheus-bridge-2026`（`config.json → pluginSettings["agent-bridge"].token` 可改，默认端口 7422）。回环地址之外一律 403；secret 不匹配 401。
- `tools/list` = 全部 `PluginTool`（去掉 PI 专属的 `codemode` / `tool_search` / `pi_settings`）+ 用户 MCP 服务器，后者命名为 `mcp__<server>__<tool>`（与 Claude Code 的命名一致）。
- `tools/call` 直接执行插件工具，`ctx = { cwd, sessionId: undefined, hasUI: false, ui: 拒绝式 }`。
- `tools/call` 到 `mcp__*` 时，用短连接代理到那条 HTTP MCP 服务器（支持 JSON 与 SSE 应答、`mcp-session-id`）。
- RPC：`status` / `setEnabled` / `writeConfigs`（写 `.mcp.json`、`~/.claude.json`、`~/.config/opencode/opencode.json`、`~/.codex/config.toml`、通用 `mcp.json`，覆盖前备份 `*.bak`）。

### 验证过的行为

```
initialize  → {"protocolVersion":"2025-06-18","capabilities":{"tools":{}},"serverInfo":{"name":"prometheus"}}
tools/list  → 插件工具 + mcp__echo__say（上游 MCP 透传）
tools/call  → 正常返回 content/structuredContent；未知工具返回 isError
notification → 202（只回 status，不回 body）
batch / SSE → 按 MCP 规范返回
错误 secret → 401，缺 secret 路径 → 404
官方 @modelcontextprotocol/sdk 客户端 connect / listTools 成功
```

### 技能导出（`plugins/skills` 新增 rpc）

```js
plugin.call({ plugin: "skills", method: "exportTo", params: { target: "claude" } })
// → { target: "C:\\Users\\…\\.claude\\skills", linked: [...], skipped: [...], count: 42 }
```

把启用中的技能软链（Windows 用 junction，失败则复制）进 `~/.claude/skills`，只处理本插件创建的链接，用户自己的同名目录记入 `skipped` 不覆盖。

## 4. 已知边界（如实）

1. **连接器的「写前确认」策略在外部调用时一律拒绝**：没有 UI 可弹窗。要外部 agent 能写，需要把该连接的策略改成 `allow`（这是用户的显式决定）。
2. **没有会话**：总线上的 `sessionId` 为空，`todo_write` 之类的工具不会驱动 Prometheus 界面的面板；subagent 也不会出现在子智能体面板里。
3. **stdio MCP 服务器不透明**：只代理 HTTP 型；stdio 型需要先在外面包一层 HTTP 代理。
4. **每次都新建到上游 MCP 的短连接**：`tools/list` 一次、`tools/call` 一次，服务器多时明显变慢。
5. **模型网关不在端点内**：外部 agent 用自己的模型与鉴权。想复用 Prometheus 网关需要单独的 relay 授权（现按会话签发，`packages/core/src/agent/relay/gateway-relay.ts`）。
6. **权限闸门不参与**：外部 agent 自己的 `canUseTool`/审批只管它自己的原生工具；Prometheus 工具只受各插件自身的策略约束。

## 5. 后续可做（如果要继续推进）

| 优先级 | 事项 |
| --- | --- |
| P1 | 把 `registerMcpServer` / `before_agent_start` 这类仅 PI 的钩子也在 bridge 里补上：目前 `pi-facade` capture 出来的 legacy 工具已经导出，但只在 `externalView().tools` 里，行为与外部 runtime 一致 |
| P1 | bridge 加上 SSE 长连接与 `tools/list_changed`，让热装插件对已连的第三方 agent 即时可见 |
| P2 | stdio MCP 服务器代理（复用 `plugins/mcp/src/client.ts` 的 `StdioTransport`） |
| P2 | 让 bridge 支持「命名 profile」：给不同项目开不同 token + 不同工具白名单，避免把 connectors 全量给所有 agent |
| P3 | 一套 `settings` 面板（`ctx.panel`）替代纯 RPC：显示端点、一键写配置、按 agent 勾选工具 |
| P3 | 把 capabilities 也开放为 MCP resource：技能列表、连接器清单（脱敏）供外部 agent 浏览 |
