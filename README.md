<div align="center">

<img src="docs/images/logo.svg" width="96" alt="Bambao" />

# Bambao

**你的个人 AI Agent：电脑、手机、浏览器、终端、IM，同一个会话。**

开源、可自托管的 AI Agent 工作台。出门用手机接着电脑里的任务，在飞书、Telegram 里给它派活，中途换 Agent 也不用另开会话；写文件前先问你，发给模型前先脱敏。

<sub>Bambao = bamboo + 宝。熊猫抱住竹子就不撒手，Bambao 接下你交代的事，也会一直干到做完。基于 <a href="https://github.com/earendil-works/pi">PI</a> 构建，原名 <b>Prometheus</b>。</sub>

[![Release](https://img.shields.io/github/v/release/Mouseww/Bambao?style=flat-square&color=ffc061)](https://github.com/Mouseww/Bambao/releases)
[![License](https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A5%2022.19-339933?style=flat-square&logo=node.js&logoColor=white)](#快速开始)

[快速开始](#快速开始) · [特性](#特性) · [Agent 运行时](#agent-运行时) · [架构](#架构) · [插件](#插件) · [文档](#文档) · [English](README.en.md)

<img src="docs/images/demo-phone.gif" alt="手机连上电脑里的 Agent" width="720" />

</div>

## 特性

**个人助理，随叫随到**
- **一条长期对话，有自己的家**：个人空间里的助理记得你说过的话，有自己的笔记和性格设定；需要动项目时，把明确的任务派到项目里另起一次运行，拿回报告。派出去的活权限由宿主限定，不会高于当前对话。详见 [个人助理](docs/personal-assistant.md)。
- **在聊天软件里派活**：Telegram、飞书、QQ、企业微信都能接入，发送者白名单、只读运行；每日简报按时送到。
- **子代理并行**：把大任务拆给多个子代理同时做，并行数和额度可在设置里限制。

**写代码，放心交给它**
- **会话内无缝切换 Agent**：PI、Claude Code、Codex、OpenCode、Qwen Code 以及任何支持 ACP 的 Agent（Goose、Kimi CLI……）共用同一套界面、工具和权限，对话中途可换，已有记录会带过去。
- **Worktree 模式**：每个对话在自己的检出里改，不动你的项目目录；改完逐文件审阅，一键合并回主分支，冲突不会污染工作区。详见 [Worktree 模式](docs/worktree-mode.md)。
- **先问再做**：写文件、执行命令前展示完整内容并等你确认，可按命令“始终允许”。
- **隐私面罩**：连接串、手机号、密钥在出网前换成化名，回答回来再换回；脱敏失败直接拦截。
- **交给它自己推进**：`/goal <目标>` 让 Agent 一轮接一轮干到完成、受阻或用完轮数；[流程编排](docs/flows.md) 支持循环、重试、失败续跑；自动化按计划在后台跑。

**到处都能用，也能一起用**
- **跨客户端**：TUI、桌面（Tauri）、Web、安卓共用同一套服务端与协议，同一个会话在任意设备上续接。局域网带密码和限速，也可一键开启公网地址。
- **共享与协作**：把工作区或对话点对点共享给别人，或发一份快照，对方在自己的电脑上接着做；团队工作区只需一个仓库地址。
- **接入你的服务**：[连接器](docs/connectors.md)（GitHub、飞书、WebDAV 等，部分一键授权）、MCP、SSH、知识库与记忆。
- **内置浏览器与 Computer Use**：Agent 和你共用一个浏览器；也可以操作桌面应用，并自带黑名单保护密码管理器和自身窗口。
- **接入任何模型**：OpenAI Chat / Responses、Anthropic、Gemini 四种协议，自定义地址、鉴权头和密钥。
- **万物皆插件**：网关、知识库、工具、命令、HTTP 路由、UI 面板都通过 `definePlugin` 贡献，内置功能也是插件，可单独停用。

## 预览

<img src="docs/images/chat.png" alt="对话与工具调用" width="860" />

写文件和执行命令前先确认（Claude Sonnet 给函数加类型标注，写入与运行各确认一次）：

<img src="docs/images/demo-chat.gif" alt="权限确认" width="720" />

隐私面罩在出网前把机密换成化名：

<img src="docs/images/demo-veil.gif" alt="隐私面罩" width="720" />

## 快速开始

环境：Node ≥ 22.19（推荐 24）、pnpm 10。桌面版另需 Rust ≥ 1.77 和 [Tauri 2 依赖](https://tauri.app/start/prerequisites/)。

```bash
git clone https://github.com/Mouseww/Bambao.git
cd Bambao
pnpm install
```

| 方式 | 命令 | 说明 |
| --- | --- | --- |
| TUI | `pnpm tui` | 终端交互界面 |
| Web | `pnpm --filter @prometheus/web build && pnpm dev:server` | 访问 http://127.0.0.1:7420 |
| 桌面 | `pnpm dev:desktop` | 自动拉起本地服务端 |

首次启动后到 **设置 → AI 网关** 添加一个模型端点，即可开始对话。

### Docker

```bash
docker build -t prometheus .
docker run -p 7420:7420 -e PROMETHEUS_TOKEN=<至少16位随机串> \
  -v prometheus-data:/data -v $PWD:/workspace prometheus
```

> [!IMPORTANT]
> 监听非回环地址必须设置 `PROMETHEUS_TOKEN`。公网部署请放在 HTTPS 反向代理之后。

## Agent 运行时

会话不绑定某个 Agent。输入框下方随时可以换：会话在原位置继续，已有记录作为背景交给新的 Agent，列表里只保留这一个会话。

<img src="docs/images/agent-switch.png" alt="一个会话，随时换 Agent" width="760" />

- 模型选择器列出当前 Agent 能用的全部模型：自带登录的模型，加上每个兼容网关的模型。
- 选自带登录的模型走 Agent 自己的账号，选网关里的模型则经本机中继走该网关。网关密钥只留在 Bambao。
- 设置 → Agent 可以指定新会话的默认 Agent，也能基于 Claude Code、Codex、OpenCode 或任意 ACP Agent 添加自定义 Agent（自带 Goose、Kimi CLI 等预设）。未安装的可在设置里一键安装。
- OpenCode 可以不再每个会话起一个进程，而是连接你已经在跑的 `opencode serve`（填地址和密码），或让 Bambao 在固定端口起一个共享服务，你自己的 `opencode attach` 也能接入同一个服务。

## 架构

```mermaid
flowchart TB
  subgraph Clients["客户端：同一个会话"]
    TUI["TUI 终端"]
    Desktop["桌面 (Tauri 2)"]
    Android["安卓"]
    Browser["浏览器"]
  end
  subgraph Host["Bambao Host"]
    WS["HTTP + WebSocket"]
    Core["core：会话 / 插件 / 权限 / UI 桥"]
    GW["gateway：模型网关与本机中继"]
    KB["knowledge"]
    Veil["veil：隐私面罩"]
  end
  Model["模型服务"]
  subgraph Runtimes["Agent 运行时（会话内可切换）"]
    PI["PI"]
    CC["Claude Code"]
    CX["Codex"]
    OC["OpenCode（进程或常驻服务）"]
    ACP["ACP Agent：Qwen Code、Goose…"]
  end
  Desktop & Android & Browser --> WS --> Core
  TUI --> Core
  Core <-->|"switchRuntime：记录随会话带过去"| Runtimes
  Runtimes -->|"模型请求"| Veil
  Veil -->|"脱敏后"| GW
  GW -->|"出网"| Model
  KB --> Core
```

| 目录 | 内容 |
| --- | --- |
| `apps/` | `cli`、`desktop`、`server`、`web` |
| `packages/` | `core`、`protocol`、`gateway`、`knowledge`、`plugin-sdk`、`subagents` |
| `plugins/` | 内置插件：veil、ssh、mcp、git、computer-use、browser 等 |

## 插件

```ts
import { definePlugin } from "@prometheus/plugin-sdk";

export default definePlugin({
  name: "hello",
  setup(ctx) {
    // 注册工具、命令、路由或 UI 面板
  },
});
```

> [!NOTE]
> 上面只是骨架，实际可用的 `ctx` 接口见 `packages/plugin-sdk` 和 [docs/architecture.md](docs/architecture.md)。

## 文档

- [架构](docs/architecture.md)
- [部署](docs/deployment.md)
- [Agent 运行时](docs/agent-runtime.md)
- [连接器](docs/connectors.md)
- [Computer Use](docs/computer-use.md)
- [内置浏览器](docs/browser.md)
