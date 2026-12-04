<div align="center">

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/logo.svg" width="96" alt="Bambao" />

# Bambao

**Your personal AI agent. Hand it a task and it sees it through, while you check in from your computer, your phone or a chat app.**

Open source and self-hostable. One assistant that stays with you and answers on Telegram or Feishu too, a group of specialist bots that split the work, and live sharing when a teammate needs to step in. For code, switch between Claude Code, Codex and OpenCode at any time. It asks before writing files and masks secrets before anything reaches the model.

<sub>Pandas eat bamboo half the day. This one eats tokens. Built on <a href="https://github.com/earendil-works/pi">PI</a>; formerly <b>Prometheus</b>.</sub>

[![Release](https://img.shields.io/github/v/release/Mouseww/Bambao?style=flat-square&color=ffc061)](https://github.com/Mouseww/Bambao/releases)
[![License](https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A5%2022.19-339933?style=flat-square&logo=node.js&logoColor=white)](#quick-start)
[![LINUX DO](https://img.shields.io/badge/LINUX%20DO-community-1f1f1f?style=flat-square)](https://linux.do)

[Download](https://github.com/Mouseww/Bambao/releases) · [Quick start](#quick-start) · [Features](#personal-assistant) · [Phone](#connect-your-phone-to-the-computer-at-home) · [Work with your team](#work-with-your-team) · [Plugins](#plugins) · [Docs](#docs) · [中文](README.md)

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/hero.gif" alt="Hand off a task in one sentence, follow it on your phone, get the report back" width="760" />

<sub>▶ [Watch the 75-second intro](https://github.com/Mouseww/Bambao/releases/latest)</sub>

</div>

## Four scenes

<table>
<tr>
<td width="50%" align="center"><img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/scene-desktop.png" alt="Hand off work on the computer" /><br/><b>Hand off work at your desk</b><br/><sub>Say what you want; it reads the code, runs commands and edits files</sub></td>
<td width="50%" align="center"><img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/scene-im.png" alt="Messaging the assistant on Telegram" /><br/><b>Message it from Telegram or Feishu</b><br/><sub>Send one line from your phone; the assistant checks on your computer and replies</sub></td>
</tr>
<tr>
<td width="50%" align="center"><img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/scene-group.png" alt="A group of bots working together" /><br/><b>Let a group of bots split the work</b><br/><sub>A writer drafts, a reviewer critiques, a host sums up</sub></td>
<td width="50%" align="center"><img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/scene-team.png" alt="A teammate joins your chat" /><br/><b>Bring a teammate in</b><br/><sub>Share a chat; they continue it from their own computer</sub></td>
</tr>
</table>

## Personal assistant

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/assistant-delegate.png" alt="The assistant delegates a task to a project and brings back the report" width="820" />

- **One long conversation with a home of its own.** The assistant remembers what you told it and keeps its own notes and persona, so you do not repeat the background every time.
- **Delegates work into projects.** When code needs changing, it starts a run inside the right project and brings the report back. A delegated run never gets more permission than the chat that sent it.
- **Comes back to ask when stuck.** If a run needs your decision, the question lands in the assistant chat and the home page shows "waiting for you". Answer it and the run carries on.
- **Daily briefing.** At a set time each day it reads your notes and running tasks and writes up what is open and what is next.

See [Personal assistant](docs/personal-assistant.md).

## Reach it from chat apps

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/im-bots.png" alt="A Telegram message to the assistant and the matching chat on the computer" width="820" />

- **Bots on four platforms.** Telegram, Feishu, QQ and WeCom. Messages go straight to your personal assistant and the reply comes back in the same chat, split into parts when long.
- **One conversation per person.** Each sender gets their own chat in the personal space, labelled with where it came from, so you can see the full run back at your computer.
- **Safe by default.** Only senders on the allow list get through; strangers only learn their own ID. Everything coming in from a chat app runs read-only and is rate limited.
- **No public address needed for some.** Telegram and QQ are reached by Bambao calling out, so a computer at home works. Feishu and WeCom need a callback URL. Anything else (a WeChat bridge, a phone shortcut) can post to `POST /plugins/assistant/inbound`.

Set it up under **Settings → IM channels**.

## Connect your phone to the computer at home

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/phone-connect.png" alt="Turning on LAN access shows a QR code; the phone scans it and hands off a task" width="820" />

- **Scan and you're in.** On the computer, open **Settings → Network access**, set a login password and turn on LAN access, and a QR code appears. On the phone, tap **Scan** on the connect page and enter the password.
- **The agent stays on your computer.** The phone is just another screen. Code, files and model keys stay on the computer; from the phone you hand off tasks, follow progress and tap **Allow** for file writes and commands. Back at your desk, the chat is where you left it.
- **Away from home too.** Not on the same Wi-Fi? Turn on a public address on the same page (a Cloudflare quick tunnel): no domain, reverse proxy or DDNS, and it has a QR code too.
- **Android app, or any phone's browser.** Android users get the APK from [Releases](https://github.com/Mouseww/Bambao/releases); on an iPhone, scan with the camera and the web app opens in the browser.
- **It tells you when it's done.** A system notification at the end of each turn, optionally only when the app is in the background.
- **Password at the door.** LAN and public access both need the login password, with rate limiting on wrong guesses; changing it or **Sign out all devices** cuts off signed-in phones at once.

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/demo-phone.gif" alt="Turn on LAN access, scan with the phone, sign in, hand off a task and approve it" width="720" />

More in [Deployment](docs/en/deployment.md).

## No computer needed: the agent runs on the phone itself <sup>a first for the PI ecosystem</sup>

- **One Android phone is enough.** Pick **Local mode** when the APK starts: Node, the Bambao server and the PI agent ship inside the APK and unpack into the app's private folder on first launch. Chats, files and keys stay on the phone.
- **Real command-line tools.** `node`, `npm`, `npx`, `git`, `bash` and `rg` are built in, so the agent reads code, edits files, runs commands and commits with git right on the phone.
- **Bring the browser along.** One tap in the browser panel installs Chromium into the app's own Linux environment (about 125 MB), and the agent can open pages, tap and fill in forms on the phone.
- **Same features as the desktop.** Model gateways, the personal assistant, group chats, flows and IM bots all work; only vector search in knowledge bases is unavailable on Android for now.

More in [Deployment](docs/en/deployment.md#android).

## Group chats: bots working together <sup>new</sup>

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/groups.png" alt="A host, a writer and a reviewer collaborating in one group" width="820" />

- **You say one thing; the right bots answer in turn.** By default the host replies first and @-mentions whoever should take over. Round-table mode lets every member speak in order instead.
- **Bots @-mention each other.** The writer hands the draft to the reviewer, the reviewer sends it back with notes. Each round has a turn limit so it always stops.
- **Presets or your own bots.** Host, writer, reviewer, researcher, illustrator and director come built in; name, avatar, persona and model are all editable.
- **A shared folder.** Everything the group produces lands in one place where any member can pick it up.

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/demo-group.gif" alt="Three bots relaying in a group" width="720" />

## Work with your team

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/team-share.png" alt="Sharing a chat with a teammate at a chosen level" width="820" />

- **No accounts, no server.** Pick "Share" from the "..." menu of a workspace or chat and send the credential to a teammate. They paste it into their own Bambao and see your workspace; the agent and the files stay on your computer.
- **Three levels.** View can only look. Chat can send messages, interrupt and start new chats, but permission prompts still come to you. Operate can also approve for you, up to a mode cap; auto mode is never shared.
- **Take it back any time.** Changing the level, pausing or revoking takes effect at once, even on connections already open, and grants can expire. Every message from a teammate is tagged with their name and kept in a local audit log.
- **Hand it over.** If you do not want to keep your computer on, export a chat snapshot; they continue on their own machine with the full context.
- **Across networks.** Works on the LAN directly; otherwise open a public address in one click, no domain or reverse proxy.

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/demo-share.gif" alt="A teammate joins and speaks; revoking cuts them off at once" width="720" />

## Code, with confidence

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/agent-switch.png" alt="One chat, switch agents any time" width="760" />

- **One chat, any agent.** PI, Claude Code, Codex, OpenCode, Qwen Code and any ACP agent (Goose, Kimi CLI, Antigravity, ...) share one interface, toolset and permission model. Switch mid-conversation and the history comes along.
- **Worktree mode.** Every chat edits its own checkout and leaves your project folder alone. Review file by file, merge back in one click.
- **Ask on the side (`/btw`).** While the main task runs, ask "why did you change that?" in a small side panel without interrupting it.
- **Plan mode and `/goal`.** Get a plan before any edit, or give it a goal and let it work turn after turn until done, blocked or out of turns.

<details>
<summary>Screenshots: worktree review and merge, side panel</summary>

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/worktree-review.png" alt="Review file by file, merge in one click" width="820" />

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/btw.png" alt="The /btw side panel" width="820" />

</details>

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/demo-switch.gif" alt="Switching from Claude Code to Codex mid-conversation" width="720" />

See [Agent runtimes](docs/agent-runtime.md) and [Worktree mode](docs/worktree-mode.md).

## Asks before it writes, masks before it sends

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/permission-veil.png" alt="Write confirmation and the privacy mask" width="820" />

- **Asks first.** Before writing a file or running a command it shows the full content and waits for your OK, with "always allow" per command. Read-only and auto modes are there too.
- **Privacy mask.** Connection strings, phone numbers and keys become aliases before the request leaves your machine and are swapped back in the answer. If masking fails, the request is blocked.
- **Computer Use with a deny list.** When it drives desktop apps, password managers and Bambao's own windows are off limits.

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/demo-veil.gif" alt="The privacy mask replaces secrets before they leave" width="720" />

## Let it keep going

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/flows.png" alt="A flow with a loop" width="820" />

- **Flows.** Draw "write code, run tests, go back if they fail" as a flow, with loops, per-step retries, timeouts and resume after failure.
- **Automations.** Run tasks in the background daily, on an interval or once at a set time.
- **Parallel subagents.** Split a big task across several subagents, with limits on concurrency and budget.
- **Task list.** Progress on multi-step work shows live next to the chat.

See [Flows](docs/flows.md).

## Everywhere

- **Four clients, one session.** Desktop (Windows, macOS, Linux), web, Android and TUI share one server; a session continues on any device.
- **Phone to computer.** Scan a QR code to reach the computer at home, over LAN or a public address; see [Connect your phone](#connect-your-phone-to-the-computer-at-home).
- **Voice input.** A live draft while you speak; it stops after two seconds of silence.

## Connect everything

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/v2/en/integrations.png" alt="Model gateway presets and connectors" width="820" />

- **Any model.** Presets for DeepSeek, Zhipu, OpenAI, Claude, Gemini, Moonshot, OpenRouter and more, or any endpoint speaking OpenAI Chat / Responses, Anthropic or Gemini. Every answer shows tokens, cache hits and speed.
- **Sign in with your plan.** Claude Pro/Max, ChatGPT / Codex, GitHub Copilot, SuperGrok, Kimi Code, Gemini CLI, Antigravity and more: sign in on the vendor's own OAuth page, no API key to paste, and their models show up in the model picker. Sign out any time in Settings.
- **Connectors.** GitHub, Jira / Confluence, Bitbucket, Feishu, Microsoft 365, cloud drives over WebDAV and databases, some with one-click sign-in. Databases are read-only by default.
- **MCP, SSH, knowledge bases, memory.** Use external MCP servers directly; Bambao's plugin tools are also exposed over MCP to external agents.
- **Built-in browser and terminal.** You and the agent share one browser, so you can watch what it clicks. Terminal, file tree and file viewer open when needed.

See [Connectors](docs/en/connectors.md), [Built-in browser](docs/browser.md) and [Computer Use](docs/computer-use.md).

## Quick start

**Just use it:** download the desktop installer or Android APK from [Releases](https://github.com/Mouseww/Bambao/releases). On first launch, open **Settings → AI gateways**, pick a preset and paste your key.

**From source:** Node ≥ 22.19 (24 recommended) and pnpm 10. The desktop app also needs Rust ≥ 1.77 and the [Tauri 2 prerequisites](https://tauri.app/start/prerequisites/).

```bash
git clone https://github.com/Mouseww/Bambao.git
cd Bambao
pnpm install
```

| Mode | Command | Notes |
| --- | --- | --- |
| Desktop | `pnpm dev:desktop` | Starts a local server automatically |
| Web | `pnpm --filter @bambao/web build && pnpm dev:server` | Open http://127.0.0.1:7420 |
| TUI | `pnpm tui` | Terminal interface |

### Docker

```bash
docker build -t bambao .
docker run -p 7420:7420 -e BAMBAO_TOKEN=<random string, 16+ chars> \
  -v bambao-data:/data -v $PWD:/workspace bambao
```

> [!IMPORTANT]
> `BAMBAO_TOKEN` is required when listening on a non-loopback address. Put public deployments behind an HTTPS reverse proxy.

## Plugins

Gateways, knowledge bases, tools, commands, HTTP routes and UI panels are all contributed through `definePlugin`. Built-in features are plugins too (groups, assistant, flows, browser, privacy mask, ...) and each can be turned off under **Settings → Bambao plugins**.

```ts
import { definePlugin } from "@bambao/plugin-sdk";

export default definePlugin({
  name: "hello",
  setup(ctx) {
    // register tools, commands, routes or UI panels
  },
});
```

For the real `ctx` API see `packages/plugin-sdk` and [Architecture](docs/en/architecture.md).

<details>
<summary>Architecture</summary>

```mermaid
flowchart TB
  subgraph Clients["Clients: one session"]
    TUI["TUI"]
    Desktop["Desktop (Tauri 2)"]
    Android["Android"]
    Browser["Browser"]
    IM["Telegram / Feishu / QQ / WeCom"]
  end
  subgraph Host["Bambao Host"]
    WS["HTTP + WebSocket"]
    Core["core: sessions / plugins / permissions / UI bridge"]
    Plugins["plugins: assistant / groups / flows / browser ..."]
    GW["gateway: model gateways and local relay"]
    Veil["veil: privacy mask"]
  end
  Model["Model providers"]
  subgraph Runtimes["Agent runtimes (switchable in a chat)"]
    PI["PI"]
    CC["Claude Code"]
    CX["Codex"]
    OC["OpenCode"]
    ACP["ACP agents: Qwen Code, Goose..."]
  end
  Desktop & Android & Browser & IM --> WS --> Core
  TUI --> Core
  Core <--> Plugins
  Core <-->|"history travels with the chat"| Runtimes
  Runtimes -->|"model requests"| Veil -->|"masked"| GW -->|"egress"| Model
```

| Directory | Contents |
| --- | --- |
| `apps/` | `cli`, `desktop`, `server`, `web` |
| `packages/` | `core`, `protocol`, `gateway`, `knowledge`, `plugin-sdk`, `subagents` |
| `plugins/` | Built-in plugins: assistant, groups, flows, veil, browser, computer-use, connectors, git, ... |

</details>

## Docs

[Personal assistant](docs/personal-assistant.md) · [Agent runtimes](docs/agent-runtime.md) · [Worktree mode](docs/worktree-mode.md) · [Flows](docs/flows.md) · [Connectors](docs/en/connectors.md) · [Built-in browser](docs/browser.md) · [Computer Use](docs/computer-use.md) · [Architecture](docs/en/architecture.md) · [Deployment](docs/en/deployment.md)

<sub>Docs without an English version are in Chinese.</sub>

## Friends

- [LINUX DO](https://linux.do): a sincere, friendly, united and professional community. Much of Bambao's feedback comes from there; thanks to everyone in it.

## License

[AGPL-3.0](LICENSE)
