# 问一下（/btw）：主对话旁的问答 bot 设计

- 日期：2026-12-01
- 状态：已实现（分支 `feat/ask-side-panel`）。实现与本文不同之处见 §10
- Mockup：`docs/mockups/side-question.html`

## 1. 要解决的问题

主对话常常在跑一个长任务，或者已经积累了很长的上下文。用户这时想问一句“刚才那个报错是什么意思”“它为什么选了方案 B”“第 3 步改了哪些文件”，但不想：

1. 打断正在运行的任务；
2. 把这个问题和回答写进主对话，污染后续上下文、多花 token；
3. 让模型顺手去改文件、跑命令。

## 2. 一句话方案

在主对话右侧开一个 **只读的问答侧栏**。每次提问时，把主对话当前的消息拍一个快照，作为上下文交给模型做一次 **不带任何工具** 的纯文本回答。问答只存在侧栏里，不进入主对话的消息、会话文件和模型上下文。

## 3. 不变量（验收的底线）

| # | 不变量 | 怎么保证 |
|---|--------|----------|
| I1 | 主对话的消息列表、会话文件（PI jsonl / Claude Code / Codex 原生会话）不变 | bot 不调用 `RuntimeSession.prompt/run`，只读 `messages()` |
| I2 | 主对话的模型上下文不变 | 同上；bot 走独立的 `completeSimple/streamSimple` 调用 |
| I3 | 不读写文件、不执行命令 | 请求里不带 tools；不经过 permission gate，也不需要它 |
| I4 | 主对话运行中也能问，且不阻塞、不中断它 | 独立调用，不占会话队列；快照包含正在流式输出的半截回复 |
| I5 | 唯一回流主对话的路径是用户手动操作 | “放进输入框”只填草稿，发不发由用户决定 |

## 4. 交互

入口（三选一都能打开同一个侧栏）：

- 输入框里输入 `/btw 问题`，回车后问题发往侧栏，不发给主对话；
- 标题栏右侧图标“问一下”；
- 快捷键 `Ctrl/⌘ + J`。

侧栏（宽 360px，占用现有右侧面板位置，与“会话信息”面板互斥）：

- 顶部：标题“问一下”+ 一行灰字“基于当前对话回答 · 不会写入对话、不会改文件”+ 清空 / 关闭；
- 中部：问答列表。每轮回答下方有一行小字标明快照位置，例如“基于第 1–42 条消息”，主对话之后有新消息时显示“对话已更新，下次提问会用最新内容”；
- 回答操作：复制、放进输入框（填入主对话输入框草稿，不自动发送）；
- 底部：单行输入框，灰色，发送按钮是唯一的强调色（遵守 `.rsp/REPORULES.md`）；
- 运行中可点“停止”，只停 bot 这一轮。

侧栏里的多轮追问共享同一个线程：第二问能引用第一问的回答。

## 5. 架构

```mermaid
flowchart LR
  W["Web: SideAskPanel"] -- "rpc side.ask {sessionId, question}" --> H["Host: SideAsk service"]
  H -- "live.session.messages()（只读）" --> S["RuntimeSession（PI / CC / Codex / ...）"]
  H -- "streamSimple(model, ctx, no tools)" --> M["ModelRuntime"]
  H -- "event side.delta / side.done / side.error" --> W
```

### 5.1 上下文组装

```
system:  你是旁观助手。只根据 <conversation> 回答用户关于这段对话的问题；
         没有工具，不能读写文件或执行命令；信息不在对话里就直说不知道。
user:    <conversation>{transcript}</conversation>     ← 稳定前缀，追问时命中 prompt cache
         {第 1 问}
assistant: {第 1 答}
user:    {第 2 问}
...
```

- `transcript` 复用 `packages/core/src/agent/handoff.ts` 的渲染逻辑，抽出一个带预算参数的 `renderTranscript(messages, { totalChars, toolResultChars })`。bot 的预算大于 handoff：默认总量取模型上下文窗口的 50%（按 `approxTokens` 估算），工具结果单条截 2,000 字符；超出时保留最近部分并标注“[更早的消息已省略]”。压缩摘要（`compactionSummary`）照常保留。
- 快照时机：**每次提问** 都取最新快照（用户期望问的是“现在”）。线程内的前缀会因此变化；为了让缓存仍然有效，快照只在主对话有新消息时才重建，否则复用上一轮的 transcript 字符串。
- 图片：v1 不带图片，只保留 `[image]` 占位。

### 5.2 模型选择

复用 `host.ts` 里 `titleModel()` 的策略并改名为通用的 `directModel(live)`：

1. 主对话自己的模型，若能经 PI `ModelRuntime` 直接调用；
2. 否则第一个已配置网关的第一个模型；
3. 都没有（例如只用 Claude Code 订阅、没配网关）：侧栏显示“需要先配置一个 AI 网关”并给出跳转，入口不隐藏。

侧栏标题旁显示当前使用的模型名（灰色 chip，可点开切换，仅影响 bot）。

### 5.3 线程存储（落盘，可清空）

- 每个会话一个旁路文件：`{dataDir}/sessions/ask/{sessionId}.json`，与 `index.json`、`permissions.json` 同目录体系；**不写入原生会话文件**（PI jsonl / Claude Code / Codex），所以不影响 I1/I2。
- 内容：`SideThread = { version: 1, turns: { id, question, answer, snapshotUpTo, model, at, error? }[] }`。transcript 不落盘，每次提问时从主对话重新生成。
- 写入：每轮 `side.done` / `side.error` 后整体写一次，先写临时文件再 rename（沿用 `goal.ts` 的做法）；流式过程中只在内存里，异常退出最多丢掉正在回答的这一轮。
- 读取：Host 首次 `side.get` 时懒加载并缓存在内存；文件损坏或版本不认识时当作空线程，并把原文件改名为 `.bad` 保留，不报错打断用户。
- 生命周期：会话关闭只释放内存，文件保留，重开 app 后还在；会话被删除（`host.ts` 的 `deleteSession`）时一并删除该文件。
- 清空：侧栏的“清空”删除文件和内存线程。为防误点，清空后 5 秒内显示“已清空 · 撤销”提示，撤销则恢复；不弹确认框（遵守 calm 方向，少打断）。

### 5.4 快照取最新内容

每次提问都用主对话 **此刻** 的消息（包括正在流式输出的半截回复）。线程里的旧回答不重写，只在其下标注当时依据的消息范围；之后主对话有新消息时，侧栏显示一行“对话有 N 条新消息，下次提问会用最新内容”。

### 5.5 协议（`packages/protocol`）

| 方向 | 名称 | 负载 |
|------|------|------|
| rpc | `side.ask` | `{ sessionId, question }` → `{ turnId }` |
| rpc | `side.abort` | `{ sessionId }` |
| rpc | `side.get` | `{ sessionId }` → `SideThread` |
| rpc | `side.clear` | `{ sessionId }` → `{ undoToken }` |
| rpc | `side.restore` | `{ sessionId, undoToken }`（5 秒内有效） |
| event | `side.delta` | `{ sessionId, turnId, text }` |
| event | `side.done` | `{ sessionId, turnId, snapshotUpTo, usage }` |
| event | `side.error` | `{ sessionId, turnId, message }` |

共享会话（p2p share）的访客：v1 不开放 `side.*`，避免访客用主人的网关额度。

### 5.6 代码落点

| 位置 | 变更 |
|------|------|
| `packages/core/src/agent/handoff.ts` | 抽出 `renderTranscript`，`buildHandoff` 改为调用它（行为不变） |
| `packages/core/src/side-ask/store.ts`（新） | `SideThreadStore`：按会话读写 `sessions/ask/*.json`、原子写、清空与撤销 |
| `packages/core/src/side-ask/service.ts`（新） | `SideAsk` 服务：快照、组装上下文、流式调用、abort |
| `packages/core/src/host.ts` | `titleModel` → `directModel`；注册 `side.*` rpc；`deleteSession` 时删旁路文件 |
| `packages/protocol/src/index.ts` | 上表的类型 |
| `apps/web/src/components/SideAskPanel.tsx`（新） | 侧栏 UI |
| `apps/web/src/components/Composer.tsx` | `/btw` 前缀拦截；“放进输入框”的草稿注入 |
| `apps/web/src/components/TitleBar.tsx` | 入口图标 + 快捷键 |
| `apps/web/src/lib/store.ts` | `side` 切片：线程、流式状态、面板开关 |

## 6. 错误处理

- 模型报错 / 超时（默认 120s）：该轮显示错误和“重试”，线程保留；
- 主对话被删除：侧栏关闭，线程文件一并删除；
- 线程文件写失败（磁盘满、权限）：本轮回答照常显示，侧栏底部提示“没能保存，重开后会丢失”，不阻塞继续提问；
- transcript 为空（新对话）：仍可提问，系统提示改为“对话还没有内容”；
- 并发：同一会话的 bot 同时只跑一轮，新提问前需等待或停止上一轮。

## 7. 测试

- 单元：`renderTranscript` 预算与截断；`buildHandoff` 输出与改动前一致（回归）；`SideAsk` 组装出的请求 **不含 tools**；同一快照下追问的 transcript 字符串完全一致（缓存前缀稳定）。
- 集成（`host.test.ts` 风格，假 ModelRuntime）：提问前后主会话 `messages()` 与会话文件字节一致（I1/I2）；主会话 streaming 时提问不改变其队列（I4）；重建 Host 后 `side.get` 返回之前的线程（落盘）；`side.clear` 删除文件，`side.restore` 在时限内恢复、超时后失效；`deleteSession` 后旁路文件不存在；损坏文件被当作空线程并保留为 `.bad`。
- E2E：`/btw` 不产生主对话消息；“放进输入框”只改草稿。

## 8. 不做（v1）

- bot 不带工具，包括只读的 read/grep：要看文件请在主对话里问。（后续可评估“只读工具”模式，但会打破 I3 的简单性。）
- 不跨会话、不进入记忆系统、不参与全局搜索。
- 不支持在团队/群组会话里使用（groups 插件已有自己的 bot 机制）。

## 9. 已定决定（2026-12-01）

1. 名字：**问一下**。命令暂保留 `/btw`，补全菜单里显示“问一下”；若想改成 `/ask` 只是一行常量。
2. 线程 **落盘保存**，支持清空（带 5 秒撤销），见 §5.3。
3. 每次提问都用 **最新内容**，见 §5.4。

## 10. 实现说明（与上文的差异）

- 接口名用 `ask.*`（`ask.get / ask.send / ask.abort / ask.model / ask.clear / ask.restore`），事件为 `ask_update`、`ask_delta`（SessionEvent），类型在 `packages/protocol/src/ask.ts`。
- 后端：`packages/core/src/ask/store.ts`（`AskStore`）与 `packages/core/src/ask/service.ts`（`AskService`）；host 里 `titleModel` 改为基于新的 `directModel(live, preferred)`。
- 侧栏是右侧查看器（workbench）里的一个标签页 `kind: "ask"`，跟随对话切换；workbench 插件关闭时它仍可用。前端状态在 `apps/web/src/lib/ask.ts`，组件 `AskPanel.tsx`。
- 清空：立即写入空线程，5 秒内可撤销（撤销把旧问答放回到清空后新问的前面）；进程在这 5 秒内退出则清空生效。
- 每条回答显示“基于前 N 条消息”，N 只数用户和助手消息（不含工具结果）。
- `/btw` 在前端和 host 两处都会拦截：任何客户端发出的 `/btw …` 都不会进入主对话；共享访客发的不拦截（其消息带前缀，按普通消息处理），且 `ask.*` 不对访客开放。
- 侧栏多轮追问：之前的问答（最多 10 轮，每条回答截 4,000 字）以 `<earlier_questions>` 块放在对话之后、新问题之前，整个请求只有一条 user 消息。
