<div align="center">

<img src="docs/images/logo.svg" width="96" alt="Bambao" />

# Bambao

**你的个人 AI Agent：交代一句，它去做完；电脑、手机、聊天软件里都能接着管。**

开源、可自托管。一个长期陪着你的助理，在 Telegram、飞书里也能找到它；一群各有专长的 bot 分工干活；需要同事搭把手时，把会话直接共享过去。写代码时随时换 Claude Code、Codex 或 OpenCode，写文件前先问你，发给模型前先脱敏。

<sub>熊猫一天吃十几个小时竹子，这只只吃 token。基于 <a href="https://github.com/earendil-works/pi">PI</a> 构建，原名 <b>Prometheus</b>。</sub>

[![Release](https://img.shields.io/github/v/release/Mouseww/Bambao?style=flat-square&color=ffc061)](https://github.com/Mouseww/Bambao/releases)
[![License](https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A5%2022.19-339933?style=flat-square&logo=node.js&logoColor=white)](#快速开始)
[![LINUX DO](https://img.shields.io/badge/LINUX%20DO-community-1f1f1f?style=flat-square)](https://linux.do)

[下载](https://github.com/Mouseww/Bambao/releases) · [快速开始](#快速开始) · [功能](#个人助理) · [手机连电脑](#用手机连上家里的电脑) · [和同事一起用](#和同事一起用) · [插件](#插件) · [文档](#文档) · [English](README.en.md)

<img src="docs/images/v2/zh/hero.gif" alt="一句话派活，换到手机上接着管，做完拿回报告" width="760" />

<sub>▶ [观看 75 秒介绍](https://github.com/Mouseww/Bambao/releases/latest)</sub>

</div>

## 四个场景

<table>
<tr>
<td width="50%" align="center"><img src="docs/images/v2/zh/scene-desktop.png" alt="电脑上派活" /><br/><b>在电脑上派活</b><br/><sub>说清楚要什么，它自己读代码、跑命令、改文件</sub></td>
<td width="50%" align="center"><img src="docs/images/v2/zh/scene-im.png" alt="在飞书里给它发消息" /><br/><b>出门在飞书、Telegram 里找它</b><br/><sub>手机上发一句话，助理在电脑上查完回你</sub></td>
</tr>
<tr>
<td width="50%" align="center"><img src="docs/images/v2/zh/scene-group.png" alt="一群 bot 一起干" /><br/><b>让一群 bot 分工干活</b><br/><sub>写手出稿、评审挑刺、主持人汇总</sub></td>
<td width="50%" align="center"><img src="docs/images/v2/zh/scene-team.png" alt="同事接进你的会话" /><br/><b>拉同事进来一起看</b><br/><sub>共享一个会话，对方在自己电脑上接着聊</sub></td>
</tr>
</table>

## 个人助理

<img src="docs/images/v2/zh/assistant-delegate.png" alt="助理把任务派到项目，拿回报告" width="820" />

- **一条长期对话，有自己的家**：助理记得你说过的话，有自己的笔记和性格设定，不用每次重新交代背景。
- **把活派到项目里**：需要动代码时，助理在对应项目里另起一次运行，做完把报告带回来；派出去的任务权限不会高于当前对话。
- **卡住了会回来问你**：运行中遇到需要你拍板的地方，问题回到助理对话里，首页显示"等你回答"，答完它接着干。
- **每日简报**：每天定时翻一遍笔记和进行中的任务，把待办和安排写成一份简报。

详见 [个人助理](docs/personal-assistant.md)。

## 在聊天软件里找它

<img src="docs/images/v2/zh/im-bots.png" alt="飞书里给助理发消息，电脑上出现对应的会话" width="820" />

- **四个平台的机器人**：Telegram、飞书、QQ、企业微信。消息直达个人助理，回复发回原聊天窗口，长回复自动分段。
- **每个人一条会话**：每个发消息的人在个人空间里有自己的对话，标着来源（例如"飞书 · 3f9a1c2e"），回到电脑上能看到完整过程。
- **默认安全**：只有白名单里的人能用，陌生人只会收到自己的 ID；聊天软件进来的消息一律只读运行，并且限速。
- **不一定要公网**：Telegram 和 QQ 由 Bambao 主动连平台，家里的电脑也能用；飞书、企业微信填回调地址即可。个人微信没有官方接口，可以用第三方桥接工具转到 `POST /plugins/assistant/inbound`，手机快捷指令也能直接调这个接口。

在 **设置 → IM 通道** 里配置。

## 用手机连上家里的电脑

<img src="docs/images/v2/zh/phone-connect.png" alt="电脑上打开局域网访问出现二维码，手机扫码连上后派活" width="820" />

- **扫一下就连上**：电脑上打开 **设置 → 网络访问**，设好登录密码、打开局域网访问，页面上会出现二维码；手机在连接页点「扫码」，输入密码就进来了。
- **Agent 还在电脑上跑**：手机只是多了一块屏幕。代码、文件和模型密钥都留在电脑上；在手机上派活、看进度、点「允许」确认写文件和执行命令，回到电脑前会话还在原处。
- **出门也能连**：不在同一个 Wi-Fi 时，在同一页一键开启公网地址（Cloudflare 临时隧道），不用域名、反向代理和 DDNS，同样扫码就行。
- **安卓用 APK，其他手机用浏览器**：安卓到 [Releases](https://github.com/Mouseww/Bambao/releases) 下载 APK；iPhone 用相机扫码，在浏览器里打开的就是网页版。
- **做完会提醒**：每轮对话结束发系统通知，可以设成只在后台时提醒。
- **有密码把门**：局域网和公网访问都要登录密码，连续输错会限速；改密码或点「登出所有设备」，已登录的手机立即失效。

<img src="docs/images/v2/zh/demo-phone.gif" alt="电脑上打开局域网访问，手机扫码、输入密码，派活并确认" width="720" />

详见 [部署：局域网与公网访问](docs/deployment.md#局域网与域名访问桌面--本机模式)。

## 不带电脑也行：Agent 直接跑在手机上 <sup>PI 生态首创</sup>

- **一部安卓手机就够了**：APK 启动时选「本机模式」，Node、Bambao 服务端和 PI Agent 都打包在安装包里，首次启动解压到应用私有目录；对话、文件和密钥都只在手机上。
- **命令行工具齐全**：内置 `node`、`npm`、`npx`、`git`、`bash`、`rg`，Agent 在手机上照样读代码、改文件、跑命令、提交 git。
- **浏览器也能带上**：在浏览器面板一键安装组件，Chromium 装进应用自带的 Linux 环境（约 125 MB），Agent 能在手机上打开网页、点按、填表。
- **和电脑版同一套功能**：模型网关、个人助理、群聊、流程编排、IM 机器人都能用；目前只有知识库的向量检索在安卓上不可用。

详见 [部署：安卓](docs/deployment.md#安卓)。

## 群聊：一群 bot 一起干 <sup>新</sup>

<img src="docs/images/v2/zh/groups.png" alt="主持人、写手、评审在一个群里协作" width="820" />

- **用户说一句，相关的 bot 依次接话**：默认由主持人先回，再 @ 合适的成员接手；也可以切成圆桌模式，每人轮流发言。
- **bot 之间互相 @**：写手出稿后 @ 评审，评审挑完问题 @ 回写手，一轮有发言上限，不会停不下来。
- **预设和自建 bot**：内置主持人、写手、评审、研究员、画师、导演，名字、头像、人设、模型都能改。
- **共享文件夹**：群里的产物落在同一个目录，谁写的都能接着改。

<img src="docs/images/v2/zh/demo-group.gif" alt="三个 bot 在群里接力" width="720" />

详见 [群组](docs/groups.md)。

## 和同事一起用

<img src="docs/images/v2/zh/team-share.png" alt="把会话共享给同事，按级别授权" width="820" />

- **不用账号，不用服务器**：在工作区或会话的"…"菜单里点"分享"，生成一份凭据发给同事。对方粘贴进自己的 Bambao，就能看到你这边的工作区；Agent 和文件都还在你的电脑上。
- **三级权限**：旁观只能看；对话可以发消息、中断、新建会话，但权限请求仍只弹给你；操作还能替你确认，权限模式有上限，自动模式永远不对外开放。
- **随时收回**：改级别、暂停、撤销立即生效，连对方已经打开的连接也一起断开；可以设过期时间。同事发的每句话都带"来自 小王"的标记，记在本机审计里。
- **交接给别人**：不想一直开着电脑，就导出会话快照发过去，对方在自己电脑上接着做，带着完整的上下文。
- **隔着网也行**：局域网直接用；不在一个网络时，一键开公网地址，不用域名和反向代理。

<img src="docs/images/v2/zh/demo-share.gif" alt="同事接入会话并发言，撤销后立即断开" width="720" />

## 写代码，放心交给它

<img src="docs/images/v2/zh/agent-switch.png" alt="一个会话，随时换 Agent" width="760" />

- **一个会话，随时换 Agent**：PI、Claude Code、Codex、OpenCode、Qwen Code，以及任何支持 ACP 的 Agent（Goose、Kimi CLI、Antigravity……）共用一套界面、工具和权限。中途换，已有记录会带过去。
- **Worktree 模式**：每个对话在自己的检出里改，不动你的项目目录；改完逐文件审阅，一键合并回主分支。
- **问一下（`/btw`）**：主任务在跑时，在侧边小面板里问它"刚才为什么这么改"，不打断主对话。
- **计划模式和 `/goal`**：先出方案再动手；或者给一个目标，让它一轮接一轮干到完成、受阻或用完轮数。

<details>
<summary>看截图：Worktree 审阅与合并、侧问面板</summary>

<img src="docs/images/v2/zh/worktree-review.png" alt="逐文件审阅，一键合并" width="820" />

<img src="docs/images/v2/zh/btw.png" alt="问一下侧问面板" width="820" />

</details>

<img src="docs/images/v2/zh/demo-switch.gif" alt="对话中途从 Claude Code 换到 Codex" width="720" />

详见 [Agent 运行时](docs/agent-runtime.md)、[Worktree 模式](docs/worktree-mode.md)。

## 写文件先问你，发出去先脱敏

<img src="docs/images/v2/zh/permission-veil.png" alt="写文件确认与隐私面罩" width="820" />

- **先问再做**：写文件、执行命令前展示完整内容等你确认，可按命令"始终允许"；也有只读、自动等权限模式。
- **隐私面罩**：连接串、手机号、密钥在出网前换成化名，回答回来再换回；脱敏失败直接拦截。
- **Computer Use 有黑名单**：操作桌面应用时，密码管理器和 Bambao 自己的窗口碰不到。

<img src="docs/images/v2/zh/demo-veil.gif" alt="隐私面罩在出网前替换机密" width="720" />

## 交给它自己推进

<img src="docs/images/v2/zh/flows.png" alt="带回环的流程编排" width="820" />

- **流程编排**：把"写代码 → 跑测试 → 不通过就回去改"画成流程，支持循环、单步重试、超时和失败续跑。
- **自动化**：按每天定时、固定间隔或一次性时间在后台跑任务。
- **子代理并行**：大任务拆给多个子代理同时做，并行数和额度可以限制。
- **任务清单**：多步任务的进度实时显示在对话旁边。

详见 [流程编排](docs/flows.md)。

## 到处都能用

- **四个客户端，一套会话**：桌面（Windows / macOS / Linux）、Web、安卓、TUI 共用同一个服务端，同一个会话在任意设备上续接。
- **手机连电脑**：扫码连上家里的电脑，局域网和公网都行，见 [用手机连上家里的电脑](#用手机连上家里的电脑)。
- **语音输入**：边说边出草稿，停顿 2 秒自动结束。

## 接入你的一切

<img src="docs/images/v2/zh/integrations.png" alt="模型网关预设与连接器" width="820" />

- **任何模型**：内置 DeepSeek、智谱、OpenAI、Claude、Gemini、Moonshot、OpenRouter 等预设；也支持 OpenAI Chat / Responses、Anthropic、Gemini 四种协议自定义接入。每次回答下方显示 token、缓存命中和速度。
- **订阅直接登录**：Claude Pro/Max、ChatGPT / Codex、GitHub Copilot、SuperGrok、Kimi Code、Gemini CLI、Antigravity 等，用厂商自己的 OAuth 登录页登录即可，不用再贴 API Key，登录后它们的模型直接出现在模型选择器里。设置里随时可以退出登录。
- **连接器**：GitHub、Jira / Confluence、Bitbucket、飞书、Microsoft 365、网盘（WebDAV）、数据库，部分一键授权；数据库默认只读。
- **MCP、SSH、知识库、记忆**：外部 MCP 服务器直接用；Bambao 的插件工具也会以 MCP 形式提供给外部 Agent。
- **内置浏览器与终端**：Agent 和你共用一个浏览器，你看得到它在点什么；终端、文件树、文件查看器按需打开。

详见 [连接器](docs/connectors.md)、[内置浏览器](docs/browser.md)、[Computer Use](docs/computer-use.md)。

## 快速开始

**直接用**：到 [Releases](https://github.com/Mouseww/Bambao/releases) 下载桌面安装包或安卓 APK，首次启动后到 **设置 → AI 网关** 选一个预设填上密钥即可。

**从源码运行**：Node ≥ 22.19（推荐 24）、pnpm 10。桌面版另需 Rust ≥ 1.77 和 [Tauri 2 依赖](https://tauri.app/start/prerequisites/)。

```bash
git clone https://github.com/Mouseww/Bambao.git
cd Bambao
pnpm install
```

| 方式 | 命令 | 说明 |
| --- | --- | --- |
| 桌面 | `pnpm dev:desktop` | 自动拉起本地服务端 |
| Web | `pnpm --filter @bambao/web build && pnpm dev:server` | 访问 http://127.0.0.1:7420 |
| TUI | `pnpm tui` | 终端交互界面 |

### Docker

```bash
docker build -t bambao .
docker run -p 7420:7420 -e BAMBAO_TOKEN=<至少16位随机串> \
  -v bambao-data:/data -v $PWD:/workspace bambao
```

> [!IMPORTANT]
> 监听非回环地址必须设置 `BAMBAO_TOKEN`。公网部署请放在 HTTPS 反向代理之后。

## 插件

网关、知识库、工具、命令、HTTP 路由、UI 面板都通过 `definePlugin` 贡献。内置功能也是插件（群聊、助理、流程、浏览器、隐私面罩……），可以在 **设置 → Bambao 插件** 里单独停用。

```ts
import { definePlugin } from "@bambao/plugin-sdk";

export default definePlugin({
  name: "hello",
  setup(ctx) {
    // 注册工具、命令、路由或 UI 面板
  },
});
```

实际可用的 `ctx` 接口见 `packages/plugin-sdk` 和 [架构](docs/architecture.md)。

<details>
<summary>架构图</summary>

```mermaid
flowchart TB
  subgraph Clients["客户端：同一个会话"]
    TUI["TUI 终端"]
    Desktop["桌面 (Tauri 2)"]
    Android["安卓"]
    Browser["浏览器"]
    IM["Telegram / 飞书 / QQ / 企业微信"]
  end
  subgraph Host["Bambao Host"]
    WS["HTTP + WebSocket"]
    Core["core：会话 / 插件 / 权限 / UI 桥"]
    Plugins["插件：助理 / 群聊 / 流程 / 浏览器 …"]
    GW["gateway：模型网关与本机中继"]
    Veil["veil：隐私面罩"]
  end
  Model["模型服务"]
  subgraph Runtimes["Agent 运行时（会话内可切换）"]
    PI["PI"]
    CC["Claude Code"]
    CX["Codex"]
    OC["OpenCode"]
    ACP["ACP Agent：Qwen Code、Goose…"]
  end
  Desktop & Android & Browser & IM --> WS --> Core
  TUI --> Core
  Core <--> Plugins
  Core <-->|"切换时记录随会话带过去"| Runtimes
  Runtimes -->|"模型请求"| Veil -->|"脱敏后"| GW -->|"出网"| Model
```

| 目录 | 内容 |
| --- | --- |
| `apps/` | `cli`、`desktop`、`server`、`web` |
| `packages/` | `core`、`protocol`、`gateway`、`knowledge`、`plugin-sdk`、`subagents` |
| `plugins/` | 内置插件：assistant、groups、flows、veil、browser、computer-use、connectors、git 等 |

</details>

## 文档

[个人助理](docs/personal-assistant.md) · [群组](docs/groups.md) · [Agent 运行时](docs/agent-runtime.md) · [Worktree 模式](docs/worktree-mode.md) · [流程编排](docs/flows.md) · [连接器](docs/connectors.md) · [内置浏览器](docs/browser.md) · [Computer Use](docs/computer-use.md) · [架构](docs/architecture.md) · [部署](docs/deployment.md)

## 友情链接

- [LINUX DO](https://linux.do)：真诚、友善、团结、专业，共建你我引以为荣之社区。Bambao 的很多反馈和建议都来自这里，感谢佬友们。

## 许可证

[AGPL-3.0](LICENSE)
