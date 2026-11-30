<div align="center">

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/logo.svg" width="96" alt="Bambao" />

# Bambao

**Bambao Agent: your personal AI agent, one session across your computer, phone, browser, terminal and chat apps.**
An open-source, self-hostable AI agent workbench. Pick up a task from your phone, hand it work from Telegram, switch agents mid-conversation without starting over, and keep control: it asks before writing files and masks secrets before they reach the model.

<sub>Bambao = bamboo + bao (宝, "treasure", a fond name in Chinese). A panda does not let go of its bamboo, and Bambao does not let go of a task until it is done. Built on <a href="https://github.com/earendil-works/pi">PI</a>. Formerly <b>Prometheus</b>.</sub>

[![Stars](https://img.shields.io/github/stars/Mouseww/Bambao?style=for-the-badge&logo=github&color=ff5a1f)](https://github.com/Mouseww/Bambao/stargazers)
[![Release](https://img.shields.io/github/v/release/Mouseww/Bambao?style=for-the-badge&color=ffc061)](https://github.com/Mouseww/Bambao/releases)
[![Issues](https://img.shields.io/github/issues/Mouseww/Bambao?style=for-the-badge)](https://github.com/Mouseww/Bambao/issues)
[![License](https://img.shields.io/badge/license-AGPL--3.0-blue?style=for-the-badge)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A5%2022.19-339933?style=for-the-badge&logo=node.js&logoColor=white)](#quick-start)

[Quick start](#quick-start) · [Features](#features) · [Architecture](#architecture) · [Write a plugin](#write-a-plugin) · [Deployment](docs/en/deployment.md) · [Architecture doc](docs/en/architecture.md) · [中文](README.md)

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/en/demo-phone.gif" alt="Phone connected to the agent on the computer" width="760" />

</div>

---

## Three scenes

**1. Away from your desk, your phone picks up the task on your computer.** Set a login password and turn on LAN access on the computer (or open a Cloudflare public address in one click, no domain, reverse proxy or DDNS needed). On the phone, tap "Scan" on the connect page or type the address, and continue the same session.

**2. It asks first, then acts.** Before writing a file or running a command it shows the full content and waits for your OK; you can "always allow" per command. The recording below is real: Claude Sonnet adds type hints to a function, with one confirmation for the write and one for the run.

<div align="center"><img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/en/demo-chat.gif" alt="Permission prompts" width="760" /></div>

**3. Secrets stay on your machine.** Connection strings, phone numbers and keys are swapped for aliases before the request goes to the model, and swapped back in the answer; if masking fails the request is blocked.

<div align="center"><img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/en/demo-veil.gif" alt="Privacy mask" width="760" /></div>

---

## Why Bambao

Built on the [PI Agent](https://github.com/earendil-works/pi) runtime by default, and a chat can also be driven by Claude Code, Codex, OpenCode, Qwen Code or any other ACP agent behind the same interface. We do not rewrite the agent loop — we spend the effort on being pleasant to use and easy to extend.

| | |
| --- | --- |
| **One kernel, four entry points** | TUI, desktop GUI (Tauri), web and Android share the same server and the same wire protocol, so a session continues anywhere. |
| **Any model you like** | Custom AI gateways: OpenAI Chat / Responses, Anthropic and Gemini protocols, with your own base URL, auth header and key. One gateway can declare several protocols; each agent uses the one it speaks. |
| **Several agent runtimes** | PI, Claude Code, Codex, OpenCode and every agent that speaks ACP (Qwen Code, Goose, Kimi CLI, ...) share the same interface, tools, permissions and privacy shield. Add your own agents (another executable, arguments, config directory, environment or server) and switch mid-conversation. |
| **Everything is a plugin** | Gateways, knowledge bases, tools, commands, HTTP routes and UI panels are all contributed through `definePlugin` — even the built-in features are plugins. |
| **Permissions you control** | Writing files and running commands ask for confirmation first, with “always allow” per command; third-party credentials are encrypted at rest and never enter the model context. |
| **Anywhere** | One-command deployment to a server, reachable from a browser or phone; LAN / domain access is protected by a password and rate limiting. |

## Beyond coding

- **A personal assistant that stays around.** One long conversation in the personal space, with its own notes and persona. When a project needs touching it delegates a clearly described task into the project, with permissions capped by the host so a delegated run never exceeds the chat that sent it. See [Personal assistant](docs/personal-assistant.md).
- **Give it work from chat apps.** Telegram, Feishu, QQ and WeCom channels with sender allow-lists and read-only runs, plus a daily briefing.
- **Worktree mode.** Every chat edits its own checkout and leaves your project folder alone; review file by file, merge back in one click, and conflicts never reach your working tree. See [Worktree mode](docs/worktree-mode.md).
- **Flows and automations.** Loops, step retries, resume after failure; scheduled background runs. See [Flows](docs/flows.md).
- **Share and collaborate.** Share a workspace or chat point to point, or hand over a snapshot the other person continues on their own machine. Team workspaces need only a repository URL.
- **Connectors, browser, Computer Use.** [Connectors](docs/connectors.md) for GitHub, Feishu, WebDAV and more (some with one-click sign-in), a browser shared by you and the agent, and desktop control with a deny list that protects password managers and Bambao itself.

## Features

### Chat and tool calls

Streaming output, Markdown / tables / syntax highlighting, expandable tool-call traces, image input, voice input, a context-usage gauge, plus session branching and rollback.

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/en/chat.png" alt="Chat and tool calls" width="900" />

### Ask before writing or running

In the default mode, writing files and running commands request your confirmation, showing exactly what will be written or executed.

<div align="center">
<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/en/permission.png" alt="Permission confirmation" width="620" />
</div>

### AI gateways: plug in any compatible endpoint

Add a gateway in settings to use your own proxy, a relay, or an official endpoint. Model lists, context windows and pricing are all configurable.

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/en/gateways.png" alt="AI gateways" width="900" />

### Agent runtimes: PI, Claude Code, Codex, OpenCode, ACP agents

Pick which agent does the work when you start a chat; the model picker then lists everything it can use: the models of its own login plus those of every compatible gateway.

- **One experience**: Bambao tools (memory, knowledge, SSH, connectors, subagents, ...), permission prompts, plan mode and the privacy shield behave the same in every runtime; the built-in tools of Claude Code, Codex and OpenCode reuse the same diff, command-output and todo views.
- **The model decides the route**: a model of the agent's own login uses its account, a gateway model goes through a local relay to that gateway, and you can change it inside a chat. Gateway keys stay in Bambao and are never handed to the command-line process.
- **Switch agents mid-conversation**: continue an existing chat with another agent; the chat continues in place, with the transcript handed over as background, and no extra chat is left behind.
- **Custom agents**: under Settings → Agents, add your own agent on top of Claude Code, Codex, OpenCode or any ACP agent (presets for Qwen Code, Goose, Kimi CLI, Auggie and the Claude Code / Codex ACP adapters) with its own executable, arguments and environment, and pick the default agent for new chats. Missing CLIs can be installed in one click.
- **OpenCode as a server**: instead of a process per chat, connect to an `opencode serve` you already run (URL and password), or let Bambao start one shared server on a fixed port that your own `opencode attach` can join.
- **`/goal <objective>`**: the agent keeps working turn after turn until it reports done, gets blocked or runs out of turns (30 by default, `--max N`); pause, resume or clear it from the goal bar. Works with every runtime.

Claude Code, Codex, OpenCode and ACP agents must be installed and signed in on the machine; they are not available in Android local mode (connect to a server instead). See [docs/agent-runtime.md](docs/agent-runtime.md).

### Skills and plugins

- **Skills**: `SKILL.md`-compatible. The model loads them on demand based on the description, or you can invoke one manually with `/skill:name`. A built-in `prometheus` skill teaches the model about this app.
- **Bambao plugins**: knowledge base (LanceDB vector search), MCP management, memory, todo, Git, automation, voice, terminal, workbench, SSH, Veil, modes, subagents, connectors and more are all delivered as plugins and can be disabled individually.
- **PI plugin marketplace**: install community PI extension packages directly.

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/en/skills.png" alt="Skills" width="900" />

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/en/plugins.png" alt="Bambao plugins" width="900" />

### Chat experience

- **Edit and resend**: modify a sent message and resend it; edit or withdraw queued / steered messages.
- **Auto-folded steps**: once a turn finishes, intermediate tool calls fold away and only the final reply stays visible.
- **`@` file mentions**: search and reference workspace files from the composer.
- Adjustable chat width; links open in your default browser, with a context menu to copy.
- **Subagents**: Settings → Subagents edits the description, prompt mode, prompt, model, tools and context limits of built-in and custom subagents ; the app ships its own subagent runtime with parallel and background runs, and each subagent can run on PI, the Claude Code CLI or the Codex CLI. The "Subagent boost" mode makes the main agent delegate to them first.
- **Modes**: Default / Subagent boost / Operator / White hat / Purge / Research, each with its own system prompt and tool set; switching does not reload the session.

### Veil: privacy shield

Before a request leaves your machine, secrets (keys, phone numbers, connection strings, ID numbers) are swapped for `{{TYPE_ULID}}` aliases and restored in the reply. If masking fails, the request is blocked rather than sent in clear text. Optional **locale neutralization** and an **egress proxy** (HTTP / HTTPS / SOCKS5) route model traffic through an IP of your choice. See [plugins/veil/README.md](plugins/veil/README.md).

### Git review and branches

Review changes, stage, commit and sync. **Git review** walks through the agent's edits, and the **branch picker** switches branches in place.

<img src="https://raw.githubusercontent.com/Mouseww/Bambao/main/docs/images/git.png" alt="Git panel" width="900" />

### SSH and workbench

- **SSH plugin**: configure remote servers and the agent can run commands and transfer files via `ssh_exec` / `ssh_upload` / `ssh_download`.
- **Workbench**: a side file viewer; the agent can show you a file at a given line with `open_file`.
- **Folder picker**: Explorer-style, can create folders, native dialog on desktop; a default root folder can be set.

### Platforms: one client, many servers

Save several Bambao servers (this machine, a company server, a home NAS...) and switch between them in one click from Settings or the sidebar, without retyping addresses. Access token or login password are supported (a session token is kept after sign-in; tick "Remember password" when adding a platform to sign in automatically when switching — the password is stored in plain text on this device, on by default, can be unticked), and the list lives on the current device only. Desktop and Android can switch between local mode and remote servers.

### Desktop and Android

- **Desktop**: closing the window can minimize to the tray so sessions keep running; the tray lists running sessions; in-app update checks also update the local server.
- **Network access**: let LAN devices or a domain (e.g. behind nginx) reach this machine's Bambao, with password and rate limiting.
- **One-click public address**: no domain, reverse proxy or DDNS needed. In **Settings → Network access** turn on a Cloudflare quick tunnel to get an `https://xxxx.trycloudflare.com` address (cloudflared is downloaded on first use; a login password must be set first; the address is random and changes after a restart; on network failures you are asked to check the network or proxy).
- **Scan to connect**: the network page shows QR codes for the LAN / public address; tap "Scan" on the phone's connect page to fill in the address (Android asks for camera permission).
- **Completion notifications**: turn on **Settings → General → Notifications** to get a system notification when a turn finishes (Windows / macOS / Android / browser), optionally only while in the background.
- **Android local mode**: the APK bundles Node, npm/npx, git, bash and rg, keeping data on the phone; it can also connect to a remote server.

### And more

| Capability | Description |
| --- | --- |
| Knowledge base | Document chunking and embedding; the agent retrieves autonomously via `knowledge_search`. The vector store is swappable |
| Long-term memory | Remembers preferences, conventions and decisions across sessions; review and delete them in the UI |
| MCP | Manage MCP servers from the UI |
| Connectors | GitHub, Jira / Confluence, Bitbucket, Microsoft 365, databases; OAuth / token auth, with per-connection “read-only / confirm writes / allow writes”. See [connector design](docs/en/connectors.md) |
| Automation | Run agent tasks on a schedule in the background; every run produces a viewable session |
| Sub-agents | Delegate tasks to sub-agents and run them in parallel |
| Agent runtimes | PI, Claude Code, Codex, OpenCode (per chat or as a server), ACP agents (Qwen Code, ...); custom agents; switch mid-conversation |
| System notifications | Native notification when a task finishes; permission is requested on first enable and it can be turned off any time |
| Themes | Light and dark plus five skins (Ember / Deep Sea / Forest / Nebula / Rose), with Chinese and English UI |
| Usage stats | Token and cost accounting |

## Quick start

Requirements: Node ≥ 22.19 (24 recommended), pnpm 10. The desktop build additionally needs Rust ≥ 1.77 and the [Tauri 2 prerequisites](https://tauri.app/start/prerequisites/).

```bash
git clone https://github.com/Mouseww/Bambao.git
cd Bambao
pnpm install
```

| Mode | Command | Notes |
| --- | --- | --- |
| TUI terminal | `pnpm tui` | PI's native interactive UI; loads gateways and plugins automatically |
| Web | `pnpm --filter @prometheus/web build && pnpm dev:server` | Open http://127.0.0.1:7420 |
| Desktop GUI | `pnpm dev:desktop` | Tauri window; starts the local server for you |

On first launch, go to **Settings → AI gateways**, add a model endpoint, and you can start chatting.

### Docker

```bash
docker build -t prometheus .
docker run -p 7420:7420 -e PROMETHEUS_TOKEN=<random string, 16+ chars> \
  -v prometheus-data:/data -v $PWD:/workspace prometheus
```

A token is mandatory when listening on a non-loopback address; for public deployments put it behind an HTTPS reverse proxy. Full details on environment variables, LAN / domain access and the Android build are in [docs/en/deployment.md](docs/en/deployment.md).

## Architecture

```mermaid
flowchart TB
  subgraph Clients["Clients"]
    TUI["TUI terminal"]
    Desktop["Desktop GUI (Tauri 2)"]
    Android["Android"]
    Browser["Browser"]
  end
  subgraph Server["Bambao Host"]
    WS["HTTP + WebSocket"]
    Core["core: sessions / plugins / UI bridge"]
    GW["gateway"]
    KB["knowledge"]
  end
  PI["PI Runtime: AgentSession / Extensions / Skills"]
  Desktop & Android & Browser --> WS --> Core
  TUI --> Core
  Core --> PI
  GW --> PI
  KB --> PI
```

```
packages/protocol     wire protocol types
packages/plugin-sdk   plugin SDK (definePlugin)
packages/gateway      AI gateways: OpenAI Chat/Responses, Anthropic, Gemini
packages/knowledge    knowledge service and the knowledge_search tool
packages/core         runtime host (sessions, plugins, UI bridge)
plugins/*             built-in plugins: knowledge, MCP, skills, memory, Git, automation, terminal, connectors…
apps/server           HTTP + WebSocket server
apps/web              React web UI (shared by desktop / Android)
apps/desktop          Tauri desktop shell
apps/cli              TUI entry point
```

See [docs/en/architecture.md](docs/en/architecture.md) for the full design.

## Write a plugin

```ts
import { definePlugin } from "@prometheus/plugin-sdk";

export default definePlugin({
	name: "hello",
	version: "0.1.0",
	setup(ctx) {
		ctx.extension((pi) => {
			pi.registerCommand("hello", { description: "Say hello", handler: async (_args, c) => c.ui.notify("Hello", "info") });
		});
	},
});
```

Drop it into `~/.prometheus/plugins/` or declare the package name in your config. See §11 of the architecture doc.

## Development and verification

```bash
pnpm typecheck
pnpm test
```

Issues and pull requests are welcome.

## License

This project is licensed under the [GNU AGPL-3.0](LICENSE):

- Individuals, organizations and companies may use, modify and self-host it.
- Derivative works must keep the copyright and license notices and mark changes; if you distribute a modified version or offer it to others over a network, you must publish its complete corresponding source under AGPL-3.0.

## Star History

<a href="https://star-history.com/#Mouseww/Bambao&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=Mouseww/Bambao&type=Date&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=Mouseww/Bambao&type=Date" />
    <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=Mouseww/Bambao&type=Date" width="720" />
  </picture>
</a>

<div align="center">

If Bambao helps you, a star means a lot to us.

**Thanks and kudos to the [LINUX DO](https://linux.do/) community**

</div>
