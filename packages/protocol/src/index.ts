// Wire protocol shared by the Bambao host and every client (web, desktop, android).
// Zero runtime dependencies: types mirror the subset of PI shapes that cross the wire.

export * from "./binary.ts";
export * from "./errors.ts";
export * from "./goal.ts";
export * from "./flow.ts";
export * from "./ask.ts";
export * from "./subscription.ts";
import type { GoalState } from "./goal.ts";
import type { AskState } from "./ask.ts";
import type { SubscriptionInfo, SubscriptionLoginState } from "./subscription.ts";

export const PROTOCOL_VERSION = 1;

export type ThinkingLevel = "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
/** Every level, in increasing order of effort. A model offers a subset; the default is unchecked against this list. */
/** Auto-compaction threshold range, in percent of the context window. */
export const MIN_COMPACT_PERCENT = 50;
export const MAX_COMPACT_PERCENT = 95;
/** The threshold used when the user has not chosen one. */
export const DEFAULT_COMPACT_PERCENT = 80;

export const THINKING_LEVELS: readonly ThinkingLevel[] = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];
export type GatewayFormat = "openai-completions" | "openai-responses" | "anthropic-messages" | "google-generative-ai";
export const GATEWAY_FORMATS: readonly GatewayFormat[] = [
	"openai-completions",
	"openai-responses",
	"anthropic-messages",
	"google-generative-ai",
];

// ---------- Content & messages (mirrors pi-ai) ----------

export interface TextContent { type: "text"; text: string }
export interface ThinkingContent { type: "thinking"; thinking: string; redacted?: boolean }
export interface ImageContent {
	type: "image";
	data: string;
	mimeType: string;
	/** A large picture left out of a snapshot or history page: `data` is empty and this is its length. `session.toolResult` returns it whole. */
	omittedChars?: number;
}
export interface ToolCallContent { type: "toolCall"; id: string; name: string; arguments: Record<string, unknown> }

export interface Usage {
	input: number;
	output: number;
	/** Thinking tokens. Counted outside `output` by providers that report it here, so display code adds it to `output` rather than assuming it is included. */
	reasoning?: number;
	cacheRead: number;
	cacheWrite: number;
	totalTokens: number;
	cost: { input: number; output: number; cacheRead: number; cacheWrite: number; total: number };
}

export type StopReason = "pending" | "stop" | "length" | "toolUse" | "error" | "aborted" | "deferred";

export interface UserMessage { role: "user"; content: string | (TextContent | ImageContent)[]; timestamp: number }
export interface AssistantMessage {
	role: "assistant";
	content: (TextContent | ThinkingContent | ToolCallContent)[];
	provider: string;
	model: string;
	usage: Usage;
	stopReason: StopReason;
	errorMessage?: string;
	timestamp: number;
}
export interface ToolResultMessage {
	role: "toolResult";
	toolCallId: string;
	toolName: string;
	content: (TextContent | ImageContent)[];
	isError: boolean;
	timestamp: number;
	/** The text was cut to its start; this is the length of the full result. `session.toolResult` returns all of it. */
	truncatedChars?: number;
	/** Structured data a tool attached for UIs (not shown to the model), e.g. a delegation card. */
	details?: unknown;
}
export interface OtherMessage { role: "bashExecution" | "custom" | "branchSummary" | "compactionSummary"; timestamp: number; [key: string]: unknown }
export type ChatMessage = UserMessage | AssistantMessage | ToolResultMessage | OtherMessage;

/** A suggested next message. `long` ones (several lines, or a plan) are shown as cards and are never taken by Tab. */
export interface ReplySuggestion { text: string; long: boolean }

// ---------- Session events (PI AgentSessionEvent, with heavy `partial` stripped) ----------

export type AssistantDelta =
	| { type: "start" }
	| { type: "text_start" | "thinking_start"; contentIndex: number }
	| { type: "toolcall_start"; contentIndex: number; id?: string; name?: string }
	| { type: "text_delta" | "thinking_delta" | "toolcall_delta"; contentIndex: number; delta: string }
	| { type: "text_end" | "thinking_end"; contentIndex: number }
	| { type: "toolcall_end"; contentIndex: number; toolCall: ToolCallContent }
	| { type: "done"; reason: string }
	| { type: "error"; reason: "aborted" | "error" };

export type SessionEvent =
	| { type: "agent_start" }
	| { type: "agent_end"; willRetry: boolean }
	| { type: "agent_settled"; aborted: boolean }
	| { type: "turn_start" }
	| { type: "turn_end" }
	| { type: "message_start"; message: ChatMessage }
	| { type: "message_update"; delta: AssistantDelta }
	| { type: "message_end"; message: ChatMessage }
	| { type: "tool_execution_start"; toolCallId: string; toolName: string; args: unknown; parentToolCallId?: string }
	| { type: "tool_execution_update"; toolCallId: string; toolName: string; partialResult: unknown; parentToolCallId?: string }
	| { type: "tool_execution_end"; toolCallId: string; toolName: string; result: unknown; isError: boolean; durationMs?: number; parentToolCallId?: string }
	| { type: "queue_update"; steering: string[]; followUp: string[] }
	| { type: "compaction_start"; reason: string }
	| { type: "compaction_end"; reason: string; aborted: boolean; errorMessage?: string }
	| { type: "auto_retry_start"; attempt: number; maxAttempts: number; delayMs: number; errorMessage: string }
	| { type: "auto_retry_end"; success: boolean; attempt: number; finalError?: string }
	| { type: "session_info_changed"; name?: string }
	| { type: "thinking_level_changed"; level: ThinkingLevel }
	| { type: "model_changed"; model: ModelRef | null }
	| { type: "permission_mode_changed"; mode: PermissionMode }
	/** The full subagent list of this conversation changed (a child started, progressed or finished). */
	| { type: "subagents_update"; runs: SubagentRun[] }
	/** History rewritten (delete / retry / tree navigation): replace the client's message list. */
	/** The latest turns after the history changed; `offset` is the index of `messages[0]` in the whole conversation (absent: 0). */
	| { type: "messages_reset"; messages: ChatMessage[]; offset?: number }
	/** The conversation's goal (/goal) was set, progressed, finished or cleared; `null` means there is none. */
	| { type: "goal_update"; goal: GoalState | null }
	/** 问一下: the side thread changed (question asked, answer finished or failed, cleared, restored, model picked). */
	| { type: "ask_update"; ask: AskState }
	/** 问一下: more of the answer to turn `turnId`. */
	| { type: "ask_delta"; turnId: string; delta: string }
	| { type: "bash_execution_update"; delta: string };

// ---------- Extension UI bridge (mirrors PI ExtensionUIContext) ----------

export type UIRequest =
	| { id: string; method: "select"; title: string; options: string[] }
	/** Tool-permission or plan approval; answered with `{ value }` (see PermissionPrompt for the values). */
	| ({ id: string; method: "permission" } & PermissionPrompt)
	| { id: string; method: "confirm"; title: string; message: string }
	| { id: string; method: "input"; title: string; placeholder?: string }
	| { id: string; method: "editor"; title: string; prefill?: string }
	| { id: string; method: "notify"; message: string; level: "info" | "warning" | "error" }
	| { id: string; method: "setStatus"; key: string; text?: string }
	| { id: string; method: "setWidget"; key: string; lines?: string[]; placement?: "aboveEditor" | "belowEditor" }
	| { id: string; method: "setTitle"; title: string }
	| { id: string; method: "setEditorText"; text: string };

export type UIResponse = { value: string } | { confirmed: boolean } | { cancelled: true };
export const BLOCKING_UI_METHODS = new Set<UIRequest["method"]>(["select", "confirm", "input", "editor", "permission"]);

/**
 * How tool calls are gated, after Claude Code:
 * default (ask before edits and commands), acceptEdits (file edits pass, commands still ask),
 * plan (read-only until the plan is approved), bypassPermissions (nothing is asked),
 * auto (bypassPermissions, and choice questions are answered by the agent / first option instead of the user).
 */
export type PermissionMode = "default" | "acceptEdits" | "plan" | "bypassPermissions" | "auto";
export const PERMISSION_MODES: readonly PermissionMode[] = ["default", "acceptEdits", "plan", "bypassPermissions", "auto"];

/**
 * Asked of the user before a tool runs (`kind: "tool"`) or when the model proposes a plan (`kind: "plan"`).
 * Answers: tool -> "allow" | "always" | "deny"; plan -> "acceptEdits" | "default" | "keep".
 * `always` is only offered when `alwaysLabel` is set (the remembered rule, e.g. "git").
 */
export type PermissionPrompt =
	| { kind: "tool"; toolName: string; summary: string; detail?: string; alwaysLabel?: string }
	| { kind: "plan"; plan: string };

// ---------- Domain DTOs ----------

export interface ModelRef { provider: string; id: string }
export interface ModelInfo extends ModelRef {
	name: string;
	reasoning: boolean;
	vision: boolean;
	contextWindow: number;
	thinkingLevels?: ThinkingLevel[];
}

// ---------- Agent runtimes (docs/agent-runtime.md) ----------

/** Which agent drives a session. */
export type RuntimeKind = "pi" | "claude-code" | "codex" | "opencode" | "acp";
export const RUNTIME_KINDS: readonly RuntimeKind[] = ["pi", "claude-code", "codex", "opencode", "acp"];

/** Normalized kinds for runtime-native tools, so existing renderers (diff, bash, todo) apply to every runtime. */
export type CanonicalToolKind = "exec" | "read" | "edit" | "write" | "search" | "fetch" | "todo" | "task" | "plan_exit" | "mcp" | "other";

/** What a runtime can do; unsupported features are greyed out in the UI rather than failing silently. */
export interface RuntimeCapabilities {
	steering: boolean;
	followUpQueue: boolean;
	compaction: "manual+auto" | "auto" | "none";
	fork: boolean;
	treeNavigation: boolean;
	/** Regenerate a reply, or edit a message and send it again (the chat goes back to just before it). */
	rewind: boolean;
	/** Remove one message from the chat and its context. */
	deleteMessage: boolean;
	thinkingLevels: ThinkingLevel[];
	images: boolean;
	liveToolListChange: boolean;
	systemPromptReplace: "live" | "restart" | "none";
	contextBreakdown: boolean;
	permissionModes: PermissionMode[];
	nativeTools: CanonicalToolKind[];
}

/** Whether a runtime can be offered on this host, and why not. */
export interface RuntimeHealth {
	available: boolean;
	version?: string;
	/** The CLI is not installed at all (as opposed to installed but failing to start). */
	missing?: boolean;
	/** Bambao can install it here in one click (npm is available). */
	installable?: boolean;
	/** The CLI Bambao itself installed, if any. */
	installed?: string;
	/** Only meaningful for native-gateway mode. */
	loggedIn?: boolean;
	reason?: string;
}

/** Where model traffic goes: the runtime's own login/config, or a Bambao gateway through the local relay. */
export type GatewayChoice = { mode: "native" } | { mode: "bambao"; gatewayId: string; model: ModelRef };

/**
 * A long-lived agent server to use instead of one process per chat (OpenCode's `opencode serve`).
 * `url` attaches to a server that is already running; without it, `port` makes Bambao start one server on that
 * port and share it between all chats of the agent (so other clients, e.g. `opencode attach`, can join it).
 */
export interface AgentServer {
	/** e.g. `http://127.0.0.1:4096`. */
	url?: string;
	/** Port of the server Bambao starts when there is no `url`. */
	port?: number;
	/** HTTP Basic credentials (`OPENCODE_SERVER_USERNAME` / `OPENCODE_SERVER_PASSWORD` of the server). */
	username?: string;
	password?: string;
}

/**
 * An agent the user can start chats with: one of the built-ins (`BUILTIN_AGENTS`) or a custom profile built on
 * Claude Code, Codex, OpenCode or any ACP agent (own executable, arguments, environment, server).
 */
export interface AgentProfile {
	id: string;
	name: string;
	kind: Exclude<RuntimeKind, "pi">;
	/** Path of the CLI to run; empty means the one found on PATH. */
	executable?: string;
	/** Command-line arguments (ACP agents: the switch that starts ACP mode, e.g. `--acp`). */
	args?: string[];
	/** OpenCode: use a running server, or one shared server on a fixed port (see `AgentServer`). */
	server?: AgentServer;
	/** Extra environment for the CLI process (e.g. CLAUDE_CONFIG_DIR, proxy, a different API key). */
	env?: Record<string, string>;
	/** Hidden from the chat menu when false. */
	enabled?: boolean;
	/** Built-in entries can be configured but not deleted. */
	builtin?: boolean;
}

/** A ready-made agent: what to run and, when it comes from npm, which package provides it. */
export interface AgentPreset {
	id: string;
	name: string;
	kind: Exclude<RuntimeKind, "pi">;
	/** Command on PATH (ACP agents). */
	command?: string;
	args?: string[];
	/** npm package and the command it installs, for one-click installs. */
	npm?: { pkg: string; bin: string };
	homepage?: string;
	/** Oldest CLI version that works well; an older one is reported as unavailable with an upgrade hint. */
	minVersion?: string;
	/** Shell command that upgrades the CLI, shown in the hint. */
	updateHint?: string;
}

/** Agents every host offers; the user can configure them but not delete them. */
export const BUILTIN_AGENTS: readonly AgentPreset[] = [
	{ id: "claude-code", name: "Claude Code", kind: "claude-code", npm: { pkg: "@anthropic-ai/claude-code", bin: "claude" } },
	{ id: "codex", name: "Codex", kind: "codex", npm: { pkg: "@openai/codex", bin: "codex" } },
	{ id: "opencode", name: "OpenCode", kind: "opencode", npm: { pkg: "opencode-ai", bin: "opencode" } },
	{ id: "qwen", name: "Qwen Code", kind: "acp", command: "qwen", args: ["--acp"], npm: { pkg: "@qwen-code/qwen-code", bin: "qwen" }, homepage: "https://github.com/QwenLM/qwen-code" },
];

/**
 * Starting points for custom agents that speak the Agent Client Protocol (https://agentclientprotocol.com) over stdio.
 * Any other ACP agent works too: pick "ACP" and enter its command and arguments.
 */
export const ACP_PRESETS: readonly AgentPreset[] = [
	...BUILTIN_AGENTS.filter((a) => a.kind === "acp"),
	{ id: "goose", name: "Goose", kind: "acp", command: "goose", args: ["acp"], homepage: "https://block.github.io/goose" },
	{ id: "antigravity", name: "Antigravity", kind: "acp", command: "agy", args: ["acp"], minVersion: "1.5.1", updateHint: "agy update", homepage: "https://antigravity.google" },
	{ id: "kimi", name: "Kimi CLI", kind: "acp", command: "kimi", args: ["--acp"], homepage: "https://github.com/MoonshotAI/kimi-cli" },
	{ id: "auggie", name: "Auggie (Augment)", kind: "acp", command: "auggie", args: ["--acp"], npm: { pkg: "@augmentcode/auggie", bin: "auggie" } },
	{ id: "claude-code-acp", name: "Claude Code (ACP adapter)", kind: "acp", command: "claude-code-acp", args: [], npm: { pkg: "@zed-industries/claude-code-acp", bin: "claude-code-acp" } },
	{ id: "codex-acp", name: "Codex (ACP adapter)", kind: "acp", command: "codex-acp", args: [], npm: { pkg: "@zed-industries/codex-acp", bin: "codex-acp" } },
];

/** The preset an agent id stands for: a built-in, or an ACP preset of the same id. */
export function agentPreset(id: string): AgentPreset | undefined {
	return BUILTIN_AGENTS.find((a) => a.id === id) ?? ACP_PRESETS.find((a) => a.id === id);
}

/** An npm package installed on demand into Bambao's own folder instead of shipping in the installer. */
export interface OptionalPackageInfo {
	id: "lancedb" | "claude-agent-sdk";
	name: string;
	version: string;
	sizeMb: number;
	/** Usable now: installed by Bambao, or shipped with this build. */
	installed: boolean;
	/** Installed by Bambao (so removable from here). */
	managed: boolean;
	/** This machine can install it (npm is available and a native library exists for it). */
	installable: boolean;
}

/** Whether a newer version of an agent's CLI is published, and whether Bambao can install it. */
/** The PI agent's version and whether a newer release of the line this Bambao runs on is published. */
export interface PiUpdateInfo {
	/** The PI major line this Bambao is built for; releases of another major need a new Bambao. */
	major: number;
	/** The version loaded now; absent when PI is not installed. */
	current?: string;
	/** Newest published release of `major`, when it could be looked up. */
	latest?: string;
	updateAvailable: boolean;
	/** Installed by the desktop app into its own folder, so it can be updated from the app (reinstall + backend restart). */
	managed: boolean;
	/** Why `latest` is missing (offline, npm not found...). */
	error?: string;
}

export interface AgentUpdateInfo {
	/** Agent id. */
	id: string;
	/** Version that runs now, when known. */
	current?: string;
	/** Newest published version, when it could be looked up. */
	latest?: string;
	/** A newer version is published. */
	updateAvailable: boolean;
	/**
	 * Bambao can install it: the CLI is in its own folder or was installed with npm (it is then updated in place).
	 * False for a CLI from a standalone installer, Homebrew and the like; it has to be updated the way it was installed.
	 */
	canUpdate?: boolean;
	/**
	 * Where the CLI that runs now comes from: a copy Bambao installed, one found on PATH, the one bundled with
	 * Bambao (Claude Code's SDK), an executable the profile names, a server the agent connects to, or none.
	 * Updating a `path` or `bundled` CLI installs a copy into Bambao's folder, which is used from then on.
	 */
	source: "bambao" | "path" | "bundled" | "custom" | "server" | "missing";
	/** Why there is nothing Bambao can update: `noPackage` (not on npm), `custom`, `server`, `missing`. */
	reason?: "noPackage" | "custom" | "server" | "missing";
	/** The lookup of the latest version failed. */
	error?: string;
}

export interface RuntimeInfo {
	/** Agent id: the kind for built-ins, the profile id for custom agents. */
	id: string;
	name: string;
	kind: RuntimeKind;
	health: RuntimeHealth;
	capabilities: RuntimeCapabilities;
}

/** Who is calling. Absent means the machine's own user. Only a point-to-point share guest carries an identity here. */
export interface Identity {
	userId: string;
	name?: string;
	/** Present when the caller came in with a point-to-point share credential; the grant decides everything it may do. */
	share?: { grantId: string };
}

// ---------- Point-to-point sharing (docs/superpowers/specs/2026-11-25-p2p-share-design.md) ----------

/** view: read only. chat: also send, abort, start chats in a shared workspace. operate: also answer permission requests and switch modes up to the ceiling. */
export type ShareLevel = "view" | "chat" | "operate";
export type ShareScope = { kind: "workspace"; workspaceId: string } | { kind: "session"; sessionId: string };
/** The highest permission mode a guest may drive the agent in (bypassPermissions allows no asking at all; auto also lets the agent answer its own questions). Only an owner who picks them hands them out. */
export type ShareMaxMode = "default" | "acceptEdits" | "bypassPermissions" | "auto";
export type ShareStatus = "active" | "paused" | "revoked";

/** A grant as the owner (and the guest it belongs to) sees it: never the secret or its hash. */
export interface ShareGrantView {
	id: string;
	label: string;
	scope: ShareScope;
	level: ShareLevel;
	maxMode: ShareMaxMode;
	status: ShareStatus;
	/** Milliseconds since the epoch. */
	expiresAt?: number;
	createdAt: number;
	lastSeenAt?: number;
}

export interface ShareCreateInput {
	label: string;
	scope: ShareScope;
	level: ShareLevel;
	maxMode: ShareMaxMode;
	expiresAt?: number;
}

// ---------- Snapshot sharing: a copy the other person continues on their own machine ----------

export interface SnapshotFile {
	/** Relative to the working folder, forward slashes. */
	path: string;
	/** File bytes, base64. */
	data: string;
}

/** What a snapshot file holds once unpacked. */
export interface SnapshotBundle {
	v: 1;
	name?: string;
	createdAt: number;
	/** Who made it, as the exporter's machine names itself. */
	from?: string;
	messages: ChatMessage[];
	files: SnapshotFile[];
}

export interface SnapshotExported {
	/** The saved `.psnap` file, in the Downloads folder of the machine running this server. */
	path: string;
	messages: number;
	files: number;
	/** Files left out (credentials, too large, over the limit). */
	skipped: number;
}

export interface ShareUpdateInput {
	id: string;
	label?: string;
	level?: ShareLevel;
	maxMode?: ShareMaxMode;
	/** revoked is final: use share.revoke, and a revoked grant cannot be changed back. */
	status?: "active" | "paused";
	/** null removes the expiry. */
	expiresAt?: number | null;
}

/** Who made an RPC call. No identity means the machine's own user (token, password or loopback). */
export interface Caller {
	identity?: Identity;
}

export interface SessionSummary {
	id: string;
	name?: string;
	cwd: string;
	created: string;
	modified: string;
	messageCount: number;
	firstMessage: string;
	live: boolean;
	/** A run is in progress right now. */
	running: boolean;
	archived: boolean;
	/** Workspace (project directory) this session belongs to. */
	workspaceId: string;
	/** Which agent runtime drives it; absent means PI. */
	runtime?: RuntimeKind;
	/** Set when the chat works in its own git worktree instead of the project folder. */
	worktree?: SessionWorktree;
}

/** How a chat is isolated from the real project folder (see docs/worktree-mode.md). */
export interface SessionWorktree {
	/** The project folder the chat belongs to; it is never touched until the user merges. */
	root: string;
	/** Top of the chat's own checkout. */
	path: string;
	/** Where the agent works: `path`, plus the project's sub-folder when the project is not the repository root. */
	cwd: string;
	/** Top of the repository that owns `root`. */
	repo: string;
	branch: string;
	baseBranch: string;
	baseCommit: string;
	/** `active` is usable; `discarded` and `orphaned` (checkout and branch both gone) are read-only history. */
	state: "active" | "discarded" | "orphaned";
	createdAt: string;
	/** Paths (relative to `path`) that are linked or copied in from the project and never committed. */
	skip?: string[];
	/** Project-folder versions set aside by the last merge that replaced uncommitted edits; they can be put back. */
	backup?: { commit: string; files: string[] };
}

export type WorktreeSetting = "off" | "ask" | "on";
export type WorktreeOverride = "inherit" | "off" | "on";
export type WorktreeStrategy = "squash" | "merge" | "apply";
/**
 * How to get past what blocks a merge, chosen by the user in one click:
 * `overwrite` backs up the project folder's uncommitted copies of the chat's files, then replaces them;
 * `keepMain` leaves those files as they are in the project folder and merges the rest;
 * `switchBase` checks the base branch out in the project folder first.
 */
export type WorktreeResolve = "overwrite" | "keepMain" | "switchBase";

export interface WorktreeFile {
	path: string;
	/** Single-letter git status: A, M, D, R or ? for untracked. */
	status: string;
	/** Line counts against where the chat started; absent in lightweight listings. */
	added?: number;
	deleted?: number;
	binary?: boolean;
}

/** Where the base branch stands against its upstream; the project folder may not know yet that the remote moved on. */
export interface WorktreeRemote {
	/** Upstream ref, e.g. origin/main. */
	ref: string;
	/** Commits the upstream has that the local base branch lacks. */
	behind: number;
	/** The upstream already holds every change of the chat (merged there, e.g. by a pull request): merging locally would diverge. */
	landed: boolean;
	/** Changed files the upstream also changed since; merging locally would fork from the remote. */
	overlap: string[];
}

/** What the review panel shows and the merge button depends on. */
export interface WorktreeStatus {
	worktree: SessionWorktree;
	files: WorktreeFile[];
	/** Commits on the chat's branch since it was created (checkpoints included). */
	ahead: number;
	/** Commits the base branch gained since; merging first folds them into the chat's checkout. */
	behind: number;
	/** Files the base merge left conflicted inside the checkout; the project folder is untouched. */
	conflicts: string[];
	/** Changed files the project folder also has uncommitted edits in; merging is blocked while this is not empty. */
	mainDirty: string[];
	/** Other chats of the same project that changed the same files. */
	overlaps: { sessionId: string; files: string[] }[];
	/** The base branch's upstream (after a quiet fetch); absent when it has none or is unreachable. */
	remote?: WorktreeRemote;
	/** Error code of what blocks merging right now, if anything. */
	blocked?: "worktreeLanded" | "worktreeRemoteMoved" | "worktreeBaseMoved" | "worktreeMainDirty" | "worktreeConflict" | "worktreeBusy" | "worktreeGone" | "worktreeEmpty";
	/** Parameter of the blocking error (branch name, file list). */
	blockedDetail?: string;
}

/** A project directory; every session whose cwd resolves to `path` is grouped under it. */
export interface WorkspaceInfo {
	id: string;
	path: string;
	name: string;
	createdAt: string;
	lastUsedAt: string;
	/** Per-project override of the worktree setting; absent means inherit. */
	worktree?: WorktreeOverride;
	/** Additional folders the agent may also work in; `path` stays the primary one. */
	extraPaths?: string[];
}

export interface DirListing {
	path: string;
	parent: string | null;
	dirs: { name: string; path: string }[];
	/** Filesystem roots (drive letters on Windows). */
	roots: string[];
	home: string;
	/** The configured default workspace root, when it exists on this machine. */
	workspaceRoot?: string;
}

/** Identifies a message by its position in the session snapshot; role + timestamp guard against stale lists. */
export interface MessageRef {
	index: number;
	role: string;
	timestamp: number;
}

/** What PI did with a submitted prompt: ran it, queued it behind the current run, or consumed it (e.g. an extension command). */
export type PromptDisposition = "started" | "queued" | "handled";

export interface HostSettings {
	/** PI auto-compaction (shared with the TUI through PI's settings.json). */
	autoCompaction: boolean;
	/** Where the folder picker starts and where new workspaces are created; empty means the server's home directory. */
	workspaceRoot: string;
	/** Agent id (a `RuntimeInfo.id`) new chats start with; "pi" when unset. Older servers omit it. */
	defaultAgent?: string;
	/** Permission mode new chats start in; "default" when unset. Older servers omit it. */
	defaultPermission?: PermissionMode;
	/** Thinking level new chats start in; empty means the model's own default. Older servers omit it. */
	defaultThinking?: ThinkingLevel | "";
	/** Turns a /goal may run when the user gives no limit; 30 when unset. Older servers omit it. */
	goalTurns?: number;
	/** Context fill, in percent, at which a long conversation is compacted; unset means the built-in 80. Older servers omit it. */
	compactPercent?: number;
	/** Whether new chats get their own git worktree: `off`, `ask` (the new-chat switch decides) or `on` (always). `ask` when unset. Older servers omit it. */
	worktreeMode?: WorktreeSetting;
	/** With `ask`: whether the new-chat switch starts on. True when unset. */
	worktreeDefault?: boolean;
	/** How a merge lands in the project folder. `squash` when unset. */
	worktreeStrategy?: WorktreeStrategy;
	/** Pull the base branch to the latest before creating a chat worktree. False when unset. */
	worktreeAutoPull?: boolean;
	/** Chats idle for more than this many days are recycled out of the session list; 0 or unset keeps all. */
	recycleDays?: number;
}

// ---------- Subagents ----------

export type SubagentState = "queued" | "running" | "completed" | "failed" | "stopped";

export type SubagentSortKey = "status" | "started" | "ended";

const STATE_RANK: Record<SubagentState, number> = { running: 0, queued: 1, failed: 2, stopped: 3, completed: 4 };

/**
 * Order the panel list. `status` puts live agents first (then problems, then successes), `started`
 * is newest launch first, `ended` is most recently finished first with live agents on top.
 * Ties fall back to launch order so the list does not jump around between updates.
 */
export function sortSubagents(runs: readonly SubagentRun[], by: SubagentSortKey): SubagentRun[] {
	const live = (r: SubagentRun) => r.state === "running" || r.state === "queued";
	const byStart = (a: SubagentRun, b: SubagentRun) => b.startedAt - a.startedAt || a.id.localeCompare(b.id);
	return [...runs].sort((a, b) => {
		if (by === "started") return byStart(a, b);
		if (by === "ended") {
			if (live(a) !== live(b)) return live(a) ? -1 : 1;
			return (b.endedAt ?? 0) - (a.endedAt ?? 0) || byStart(a, b);
		}
		return STATE_RANK[a.state] - STATE_RANK[b.state] || byStart(a, b);
	});
}

/** One delegated agent of a conversation, whether it ran in the foreground or the background. */
export interface SubagentRun {
	id: string;
	/** Tool call that launched it; links the chat card to the panel. */
	callId: string;
	agent: string;
	task: string;
	state: SubagentState;
	background: boolean;
	/** Epoch ms. */
	startedAt: number;
	endedAt?: number;
	model?: string;
	tokens?: number;
	toolCount?: number;
	currentTool?: string;
	error?: string;
	/** Whether a stop request can still reach it. */
	stoppable: boolean;
}

/** One entry of a subagent's transcript, in order. */
export interface SubagentStep {
	kind: "thinking" | "text" | "tool";
	text: string;
	tool?: string;
	args?: string;
	result?: string;
	isError?: boolean;
}

export interface SubagentDetail {
	run: SubagentRun;
	/** The brief the parent gave it. */
	task: string;
	steps: SubagentStep[];
	/** Final report once finished. */
	output?: string;
	/** Steps are rebuilt from the child's own session file (complete) rather than from live progress (recent tools only). */
	complete: boolean;
}

export interface SessionSnapshot {
	id: string;
	name?: string;
	cwd: string;
	workspaceId: string;
	messages: ChatMessage[];
	/** Index of `messages[0]` in the whole conversation; messages before it were left out (see `session.open` `tail`). Absent means 0. */
	messageOffset?: number;
	model: ModelRef | null;
	thinkingLevel: ThinkingLevel;
	availableThinkingLevels: ThinkingLevel[];
	permissionMode: PermissionMode;
	isStreaming: boolean;
	queue: { steering: string[]; followUp: string[] };
	pendingUI: UIRequest[];
	statuses: Record<string, string>;
	widgets: Record<string, { lines: string[]; placement: string }>;
	subagents: SubagentRun[];
	runtime: RuntimeKind;
	capabilities: RuntimeCapabilities;
	/** Where a non-PI session sends model traffic; absent for PI. */
	gateway?: GatewayChoice;
	/** Custom agent profile id; absent for PI and the built-in agents. */
	agent?: string;
	/** The goal the agent is working toward on its own (/goal); absent when there is none. */
	goal?: GoalState;
	/** Set when the chat works in its own git worktree. */
	worktree?: SessionWorktree;
}

/** Estimated tokens (chars/4) per context component; the sum approximates, not equals, `contextTokens`. */
export interface ContextBreakdown {
	system: number;
	tools: number;
	user: number;
	assistant: number;
	toolResults: number;
	other: number;
}

/** One row of the runtime's own context report (Claude Code's /context). `id` is stable; `name` is the runtime's English label. */
export interface ContextCategory {
	id?: string;
	name: string;
	tokens: number;
	/** `used` fills the window, `free` is what is left, `buffer` is the compaction reserve, `deferred` sits outside the window. */
	kind: "used" | "free" | "buffer" | "deferred";
}

/** One line of an expandable context group (an MCP tool, a memory file, a custom agent). */
export interface ContextItem {
	name: string;
	tokens: number;
	/** Longer text for a tooltip, such as a file's full path. */
	title?: string;
}

/** The runtime's itemised context, when it reports one. */
export interface ContextDetail {
	categories: ContextCategory[];
	/** What is behind the three counts below, when the runtime lists it. */
	items?: { mcpTools: ContextItem[]; memoryFiles: ContextItem[]; agents: ContextItem[] };
	mcpTools: number;
	memoryFiles: number;
	agents: number;
	skills?: number;
	/** Context size at which the runtime compacts by itself; absent when auto-compaction is off or unknown. */
	autoCompactAt?: number;
}

/** A tool server (MCP) the session's runtime is connected to, as the runtime reports it. */
export interface McpServerState {
	name: string;
	status: "connected" | "failed" | "needs-auth" | "pending" | "disabled";
}

export interface SessionStats {
	/** Provider-reported when available, otherwise a local estimate (see `contextEstimated`). */
	contextTokens: number;
	contextEstimated: boolean;
	contextWindow: number;
	contextPercent: number | null;
	breakdown: ContextBreakdown;
	totalCost: number;
	inputTokens: number;
	outputTokens: number;
	cacheReadTokens: number;
	cacheWriteTokens: number;
	/** Itemised context from the runtime itself (Claude Code); absent elsewhere. */
	detail?: ContextDetail;
	/** Tool servers of the runtime (Claude Code); absent when it does not report them. */
	mcp?: McpServerState[];
}

export interface CommandInfo { name: string; description?: string; source: "extension" | "prompt" | "skill" | "builtin" }
export interface ToolInfo { name: string; description: string; active: boolean }

export type GatewayAuth =
	| { type: "native" }
	| { type: "bearer" }
	| { type: "header"; header: string; prefix?: string }
	| { type: "none" };

/** USD per 1M tokens. */
export interface ModelPricing {
	input: number;
	output: number;
	cacheRead: number;
	cacheWrite: number;
}

export interface GatewayModel {
	id: string;
	name?: string;
	contextWindow?: number;
	maxTokens?: number;
	reasoning?: boolean;
	vision?: boolean;
	/** Opt in to the "xhigh" thinking level (default: levels stop at high). */
	xhigh?: boolean;
	/** Opt in to the "max" thinking level. */
	max?: boolean;
	/** Price per 1M tokens; unset means free (cost shows 0). */
	cost?: ModelPricing;
}

export interface PiGatewayInfo {
	id: string;
	name: string;
	baseUrl: string;
	format: GatewayFormat;
	models: number;
	/** A gateway with this id already exists in Bambao. */
	exists: boolean;
	/** The API key is a shell command or unset variable and must be entered by hand. */
	missingKey: boolean;
}

/** What a platform-to-platform sync moves. Every part is optional and off unless asked for. */
export type SyncScope = "gateways" | "settings" | "projects" | "sessions";
export const SYNC_SCOPES: readonly SyncScope[] = ["gateways", "settings", "projects", "sessions"];

/** Settings that are the same on any machine; paths and executables stay where they are. */
export type SyncSettings = Pick<HostSettings, "autoCompaction" | "defaultAgent" | "defaultPermission" | "defaultThinking" | "goalTurns" | "compactPercent" | "worktreeMode" | "worktreeDefault" | "worktreeStrategy" | "worktreeAutoPull" | "recycleDays">;

/** One conversation on its way between platforms. `id` is the id on the platform it came from and is how repeats are recognised. */
export interface SyncSession {
	id: string;
	name?: string;
	cwd: string;
	created: string;
	modified: string;
	messages: ChatMessage[];
}

export interface SyncBundle {
	/** Gateways with their keys: the whole point is that the other side can use them. */
	gateways?: GatewayConfig[];
	settings?: SyncSettings;
	projects?: { path: string; name: string; extraPaths?: string[] }[];
	sessions?: SyncSession[];
}

/** What the receiving side did with a bundle, per scope. `skipped` entries say why. */
export interface SyncReport {
	gateways: { added: number; updated: number; skipped: { id: string; reason: string }[] };
	settings: boolean;
	projects: { added: number; skipped: { id: string; reason: string }[] };
	sessions: { added: number; skipped: { id: string; reason: string }[] };
}

export interface GatewayConfig {
	id: string;
	name: string;
	format: GatewayFormat;
	baseUrl: string;
	auth: GatewayAuth;
	/** Write-only. Returned to clients masked (e.g. "sk-…a1b2") or empty. */
	apiKey?: string;
	headers?: Record<string, string>;
	models: GatewayModel[];
	enabled?: boolean;
	/**
	 * Further wire protocols the same key and models are served over, each with its own base URL.
	 * `format`/`baseUrl` stay the primary one (used by PI and as the fallback).
	 */
	alternates?: Partial<Record<GatewayFormat, string>>;
	/** Managed by Bambao itself (the default Bambao gateway): clients may not edit or delete it, and sync leaves it out. */
	readOnly?: boolean;
}

/** Id of the default gateway registered after signing in to BamBao.Center. */
export const BAMBAO_GATEWAY_ID = "bambao";

export interface CenterAnnouncement {
	id: string;
	title: string;
	body?: string;
}

export interface CenterVersionInfo {
	latest?: string;
	minimum?: string;
	downloadUrl?: string;
	updateAvailable: boolean;
	mustUpdate: boolean;
}

/** The account side of BamBao.Center. Signing in is optional; everything local works without it. */
export interface CenterStatus {
	baseUrl: string;
	/** Account page of the web portal (recharge, orders). */
	portalUrl: string;
	loggedIn: boolean;
	user?: { id: string; nickname?: string };
	points?: number;
	/** null: check-in is switched off on the server. */
	checkin?: { today: boolean; streak: number; nextReward: number } | null;
	/** True when the server could not be reached; the cached login is kept. */
	offline?: boolean;
	/** Whether the default gateway is registered locally. */
	gatewayReady: boolean;
	/** The user hid the default gateway. */
	gatewayHidden: boolean;
	announcements: CenterAnnouncement[];
	version?: CenterVersionInfo;
}

export interface CenterLoginStart {
	userCode: string;
	verifyUrl: string;
	/** Seconds between polls. */
	interval: number;
	expiresIn: number;
}

/** Every protocol a gateway can be reached over, primary first. */
export function gatewayFormats(g: Pick<GatewayConfig, "format" | "alternates">): GatewayFormat[] {
	const extra = (Object.keys(g.alternates ?? {}) as GatewayFormat[]).filter((f) => f !== g.format && g.alternates?.[f]?.trim());
	return [g.format, ...extra];
}

/** The gateway as seen over one protocol (format and base URL swapped in), or undefined when it does not speak it. */
export function gatewayAs<T extends Pick<GatewayConfig, "format" | "baseUrl" | "alternates">>(g: T, format: GatewayFormat): T | undefined {
	if (g.format === format) return g;
	const url = g.alternates?.[format]?.trim();
	return url ? { ...g, format, baseUrl: url } : undefined;
}

/** First of `preferred` the gateway speaks; the order expresses what the caller handles best. */
export function pickGatewayFormat(g: Pick<GatewayConfig, "format" | "alternates">, preferred: readonly GatewayFormat[]): GatewayFormat | undefined {
	const have = gatewayFormats(g);
	return preferred.find((f) => have.includes(f));
}

export interface KnowledgeBaseInfo {
	id: string;
	name: string;
	description?: string;
	store: string;
	embedding: { gatewayId: string; model: string };
	documentCount: number;
	chunkCount: number;
}

export interface UsageTotals {
	input: number;
	output: number;
	/** Thinking tokens, kept apart from `output` because providers report them separately. */
	reasoning?: number;
	cacheRead: number;
	cacheWrite: number;
	cost: number;
	requests: number;
}

/** Token and cost totals across all sessions on disk. `days` of 0 means all time. */
export interface UsageStats {
	days: number;
	sessions: number;
	totals: UsageTotals;
	byModel: (UsageTotals & { provider: string; model: string })[];
	/** Local-time calendar days, ascending. */
	byDay: (UsageTotals & { date: string })[];
}

export interface KnowledgeDocumentInfo { id: string; title: string; chunks: number; addedAt: string }
export interface KnowledgeHit { documentId: string; title: string; text: string; score: number }

export interface PluginInfo {
	/** Stable key: the name for built-ins, the folder name for folder plugins, the specifier for config ones. */
	id: string;
	name: string;
	version?: string;
	source: "builtin" | "config" | "directory";
	status: "loaded" | "error" | "disabled";
	error?: string;
	panels: PanelInfo[];
	/** Can be switched off and on without a restart. */
	toggleable: boolean;
	/** Folder plugins can be deleted from inside the app. */
	removable: boolean;
	/** Manual steps still needed for this plugin to be fully in effect (e.g. restart the app); empty when none. */
	notes: string[];
}
export interface PanelInfo { plugin: string; id: string; title: string; icon?: string; url: string }

export interface HostInfo {
	version: string;
	piVersion: string;
	protocol: number;
	cwd: string;
	platform: string;
}

// ---------- Built-in management plugins (called through plugin.call) ----------

export type McpExposure = "codemode" | "deferred" | "direct" | "hidden";

export interface McpServerSpec {
	type: "stdio" | "http";
	command?: string;
	args?: string[];
	env?: Record<string, string>;
	cwd?: string;
	url?: string;
	headers?: Record<string, string>;
	description?: string;
	exposure?: McpExposure;
	enabled?: boolean;
	timeout?: number;
}

export interface McpServerInfo {
	name: string;
	spec: McpServerSpec;
	/** "bambao" entries are editable here; "pi" ones come from PI's own mcp.json (read-only). */
	source: "bambao" | "pi";
}

export interface McpProbeResult {
	ok: boolean;
	latencyMs: number;
	server?: string;
	tools: { name: string; description?: string }[];
	error?: string;
}

export interface SkillInfo {
	name: string;
	description: string;
	/** Shipped skills add a short human title; a user's own skill is shown by its folder name. */
	title?: string;
	path: string;
	scope: "builtin" | "bambao" | "user" | "project";
	enabled: boolean;
	editable: boolean;
	modelInvocation: boolean;
}

export interface SkillDocument {
	name: string;
	content: string;
}

/** A saved agent mode, owned by the `modes` plugin: a system prompt plus the tools it may use. */
export interface ModeSummary {
	id: string;
	title: string;
	description: string;
	/** Bundled file name; absent once the user edits the text. */
	file?: string;
	enabled: boolean;
	/**
	 * How the text meets the host prompt: `append` keeps all of it under the text, `replace` cuts the
	 * host identity line and docs, `strict` sends the text alone.
	 */
	compose: "append" | "replace" | "strict";
	/** Tools the mode may use; empty means every tool the host offers. Never grants. */
	tools: string[];
	updatedAt: number;
	bodyLength: number;
}

/** Which mode a chat is actually running, and where that choice came from. */
export interface ModeInEffect {
	id: string | null;
	title: string | null;
	compose: ModeSummary["compose"] | null;
	/** `session` when the chat picked its own mode, `workspace` when it inherits the default, `none` when it runs on the host prompt. */
	source: "session" | "workspace" | "none";
	/** What the mode removed on the last turn, so a status read can answer "did it take effect". */
	applied: { identity: boolean; docs: boolean; at: number } | null;
}

export type PackageKind = "extensions" | "skills" | "prompts" | "themes";

/** A PI package declared in settings.json (`pi install` equivalent). */
export interface PackageInfo {
	/** Settings source string, e.g. `npm:pkg@1.0.0` or `git:github.com/o/r`. */
	source: string;
	scope: "user" | "project";
	name: string;
	version?: string;
	description?: string;
	kinds: PackageKind[];
	/** False when declared but not present on disk yet. */
	installed: boolean;
	/** The settings entry narrows which resources load. */
	filtered: boolean;
}

/** One marketplace search hit (npm packages tagged `pi-package`). */
export interface PackageListing {
	name: string;
	version: string;
	description?: string;
	author?: string;
	date?: string;
	keywords: string[];
	source: string;
	links: { npm?: string; homepage?: string; repository?: string };
}

export interface PackageSearchPage {
	total: number;
	items: PackageListing[];
	page: number;
	size: number;
}

export interface PackageUpdateInfo {
	source: string;
	name: string;
	scope: "user" | "project";
	type: "npm" | "git";
}

/** A background install/remove/update; finished jobs stay listed (with the npm output) until dismissed. */
export interface PackageJob {
	id: string;
	action: "install" | "remove" | "update";
	/** Normalised package source; `*` for "update everything". */
	source: string;
	label: string;
	status: "queued" | "running" | "success" | "error";
	startedAt: number;
	finishedAt?: number;
	/** Human-readable reason when `status` is `error`. */
	error?: string;
	/** Captured npm/git output, most recent lines last. */
	log: string[];
}

export type MemoryScope = "user" | "project";
export interface MemoryEntry {
	id: string;
	content: string;
	tags: string[];
	scope: MemoryScope;
	/** Absolute project path for project-scoped entries. */
	project?: string;
	pinned: boolean;
	source: "user" | "agent";
	createdAt: string;
	updatedAt: string;
}

// ---------- RPC surface ----------

/** What an unattended run (automation) may do; anything beyond it is refused rather than asked. */
export type RunAccess = "readonly" | "edits" | "full";

/** A tool call an unattended run was refused because its access level did not cover it. */
export interface BlockedCall {
	tool: string;
	reason: string;
}

export interface PluginFile {
	/** Relative path inside the plugin folder, forward slashes. */
	path: string;
	content: string;
}

export interface PluginInstallResult {
	plugin: PluginInfo;
	/** An older version was replaced. */
	updated: boolean;
	/** Live in the running app: open chats pick up its tools once they finish the current turn. */
	hot: boolean;
	/** Why part of the change still needs an app restart; empty when none. */
	restartReasons: string[];
}

// ---------- Workbench plugin (file viewer; hidden until used) ----------

export const OPEN_FILE_TOOL = "open_file";

export interface WorkbenchFile {
	path: string;
	name: string;
	size: number;
	kind: "text" | "image" | "binary" | "tooLarge";
	language: string;
	text?: string;
	/** `data:` URL for images. */
	dataUrl?: string;
	truncated?: boolean;
}

// ---------- Folder plugin (file tree in the side viewer) ----------

export interface FolderEntry {
	name: string;
	path: string;
	dir: boolean;
	size?: number;
}

export interface FolderListing {
	path: string;
	entries: FolderEntry[];
	truncated?: boolean;
}

// ---------- Task tracking (todos plugin) ----------

export const TODO_TOOL = "todo_write";
export type TodoStatus = "pending" | "in_progress" | "completed";
export interface TodoItem {
	content: string;
	status: TodoStatus;
	/** Present-tense wording shown while the item is in progress. */
	activeForm?: string;
}

/** Lenient reader for `todo_write` arguments, shared by the tool and the chat panel. */
export function parseTodos(input: unknown): TodoItem[] {
	const list = Array.isArray(input) ? input : input && typeof input === "object" ? (input as { todos?: unknown }).todos : undefined;
	if (!Array.isArray(list)) return [];
	const out: TodoItem[] = [];
	for (const raw of list) {
		if (!raw || typeof raw !== "object") continue;
		const r = raw as Record<string, unknown>;
		const content = typeof r.content === "string" ? r.content.trim() : "";
		if (!content) continue;
		const status: TodoStatus = r.status === "in_progress" || r.status === "completed" ? r.status : "pending";
		const active = typeof r.activeForm === "string" ? r.activeForm.trim() : "";
		out.push({ content: content.slice(0, 300), status, ...(active ? { activeForm: active.slice(0, 300) } : {}) });
		if (out.length >= 50) break;
	}
	return out;
}

/**
 * The current task list of a conversation: the newest `todo_write` call that the tool accepted.
 * A call still waiting for its result counts, so a new list shows the moment the model sends it.
 */
export function latestTodos(messages: readonly ChatMessage[]): TodoItem[] {
	const failed = new Set<string>();
	for (const m of messages) if (m.role === "toolResult" && m.isError) failed.add(m.toolCallId);
	for (let i = messages.length - 1; i >= 0; i--) {
		const m = messages[i];
		if (m?.role !== "assistant") continue;
		for (let j = m.content.length - 1; j >= 0; j--) {
			const block = m.content[j];
			if (block?.type !== "toolCall" || block.name !== TODO_TOOL || failed.has(block.id)) continue;
			const todos = parseTodos(block.arguments);
			if (todos.length) return todos;
		}
	}
	return [];
}

// ---------- Git plugin ----------

/** One-letter porcelain codes: M modified, A added, D deleted, R renamed, C copied, U unmerged, ? untracked, space unchanged. */
export interface GitFileChange {
	path: string;
	origPath?: string;
	index: string;
	worktree: string;
}

export interface GitStatus {
	isRepo: boolean;
	root?: string;
	branch?: string;
	detached?: boolean;
	upstream?: string;
	ahead: number;
	behind: number;
	files: GitFileChange[];
}

export interface GitCommit {
	hash: string;
	short: string;
	author: string;
	date: string;
	refs: string;
	subject: string;
}

export interface GitBranch {
	name: string;
	current: boolean;
	remote: boolean;
	upstream?: string;
}

/** One file in a change set (a commit, a branch range, or the working tree). `status` is M/A/D/T. */
export interface GitChangedFile {
	path: string;
	status: string;
	added: number;
	deleted: number;
	binary: boolean;
}

export interface GitRange {
	base: string;
	files: GitChangedFile[];
}

export interface GitDiff {
	text: string;
	truncated: boolean;
}

// ---------- Automations plugin ----------

export type AutomationSchedule =
	| { type: "interval"; minutes: number }
	/** `time` is local "HH:MM"; `days` are weekdays 0 (Sunday) to 6, every day when omitted. */
	| { type: "daily"; time: string; days?: number[] }
	| { type: "once"; at: string };

export interface AutomationTask {
	id: string;
	name: string;
	prompt: string;
	workspaceId: string;
	schedule: AutomationSchedule;
	access: RunAccess;
	enabled: boolean;
	model?: ModelRef;
	/** Run this flow instead of a prompt (its steps use their own permissions); `flowInput` is its {{input}}. */
	flowId?: string;
	flowInput?: string;
	createdAt: string;
	nextRunAt?: string;
	lastRunAt?: string;
}

export type AutomationInput = Pick<AutomationTask, "name" | "prompt" | "workspaceId" | "schedule" | "access" | "enabled" | "model" | "flowId" | "flowInput">;

export interface AutomationRun {
	id: string;
	taskId: string;
	taskName: string;
	startedAt: string;
	finishedAt?: string;
	status: "running" | "success" | "error" | "skipped";
	sessionId?: string;
	summary?: string;
	error?: string;
}

// ---------- Flows plugin (agent orchestration / custom SOPs) ----------

export type FlowNodeKind = "start" | "agent" | "condition" | "end" | "subflow";

/** How a condition node picks a branch: text checks on the upstream output, or a yes/no question put to the agent. */
export type FlowConditionMode = "contains" | "regex" | "ai";

export interface FlowNode {
	id: string;
	kind: FlowNodeKind;
	/** Canvas position in px. */
	x: number;
	y: number;
	title: string;
	/** agent: the instruction. condition (mode ai): the question. Supports {{input}}, {{prev}} and {{<nodeId>}}. */
	prompt?: string;
	/** agent: what the step may do (default readonly). */
	access?: RunAccess;
	/** agent: model override. */
	model?: ModelRef;
	/** subflow: the flow to run in this step. Its final output becomes this node's output; `prompt` is the input template (default {{prev}}). */
	flowId?: string;
	/** condition only. */
	mode?: FlowConditionMode;
	/** condition (contains/regex): the text or pattern to look for in the upstream output. */
	match?: string;
	/** agent / subflow / ai condition: automatic retries on failure (0..MAX_FLOW_RETRIES). Default: agent and ai condition 1, subflow 0. An agent retry continues in the same chat. */
	retries?: number;
	/** agent / ai condition: give up on one attempt after this many minutes (default 30). */
	timeoutMin?: number;
	/** What a failure does once retries are used up: stop the flow (default), or record it and let the flow go on. */
	onError?: "stop" | "continue";
}

export interface FlowEdge {
	id: string;
	from: string;
	to: string;
	/** Edges leaving a condition node say which answer takes them. */
	branch?: "true" | "false";
}

export interface Flow {
	id: string;
	name: string;
	description: string;
	/** The project this flow belongs to; empty for a general flow that runs wherever it is called from. */
	workspaceId: string;
	nodes: FlowNode[];
	edges: FlowEdge[];
	/** Run it automatically on this schedule (same shapes as automations). */
	schedule?: AutomationSchedule;
	/** Text handed to the flow as {{input}} on a scheduled run. */
	scheduleInput?: string;
	scheduleEnabled?: boolean;
	/** Where a scheduled run of a general flow works: a workspace id, empty for the personal space. */
	scheduleWorkspaceId?: string;
	nextRunAt?: string;
	createdAt: string;
	updatedAt: string;
	lastRunAt?: string;
}

export type FlowInput = Pick<Flow, "name" | "description" | "workspaceId" | "nodes" | "edges" | "schedule" | "scheduleInput" | "scheduleEnabled" | "scheduleWorkspaceId">;

export type FlowNodeStatus = "pending" | "running" | "success" | "error" | "skipped";

/** One past execution of a node, kept when a loop or a resume runs it again. */
export interface FlowNodeVisit {
	status: "success" | "error";
	startedAt?: string;
	finishedAt?: string;
	sessionId?: string;
	output?: string;
	error?: string;
	/** condition: which branch this visit took. */
	branch?: boolean;
}

export interface FlowNodeRun {
	status: FlowNodeStatus;
	startedAt?: string;
	finishedAt?: string;
	sessionId?: string;
	/** subflow: the run of the called flow (listed in the run history under `parentRunId`). */
	childRunId?: string;
	output?: string;
	error?: string;
	/** Calls this step was refused for lack of permission: the step's access is too low for what its prompt asks. */
	blocked?: BlockedCall[];
	/** condition: which branch was taken on the latest visit. */
	branch?: boolean;
	/** How many times this node has finished (loops and retries count). */
	visits?: number;
	/** Attempts used on the latest visit (more than 1 means it retried by itself). */
	attempts?: number;
	/** It failed, but its onError setting let the flow go on. */
	tolerated?: boolean;
	/** Earlier visits, newest last. The latest result lives on the fields above. */
	history?: FlowNodeVisit[];
}

export interface FlowRunLocation {
	name: string;
	path: string;
	/** Absent for the personal space. */
	workspaceId?: string;
	personal?: boolean;
}

export type FlowResumeAction = "retry" | "skip";

export interface FlowRun {
	id: string;
	flowId: string;
	flowName: string;
	input: string;
	startedAt: string;
	finishedAt?: string;
	status: "running" | "success" | "error" | "cancelled";
	/** Who started it. */
	trigger?: "manual" | "schedule" | "agent" | "automation" | "subflow";
	/** Where the run worked (its steps' chats live there). */
	location?: FlowRunLocation;
	/** Set on a run started by a subflow node of another run. */
	parentRunId?: string;
	nodes: Record<string, FlowNodeRun>;
	output?: string;
	error?: string;
	/** The run finished, but some steps were refused actions for lack of permission: they did less than their prompt asked. */
	warning?: string;
	/** Graph at the moment this instance started, so it can still be inspected after the flow is edited. */
	graph?: { nodes: FlowNode[]; edges: FlowEdge[] };
	/** How many times a condition took a back-edge (a loop). */
	loopCount?: number;
	/** One access level applied to every step of this instance. */
	accessOverride?: RunAccess;
}

// ---------- Voice plugin ----------

export interface VoiceSettings {
	gatewayId: string;
	model: string;
	/** ISO-639-1 hint such as "zh" or "en"; empty lets the model detect it. */
	language: string;
}

export interface VoiceState extends VoiceSettings {
	configured: boolean;
}

// ---------- Network access ----------

/** Server RPCs that never reach the PI host. */
export type ServerRpcMethod = "network.get" | "network.set" | "runtime.env";

/** Environment for on-demand runtimes (Python, Go, ...) the desktop shell installed; applied to the running server. */
export interface RuntimeEnv {
	/** Directories put at the front of PATH, replacing the ones applied last time. */
	bins: string[];
	/** Extra variables (GOROOT, CARGO_HOME, ...), replacing the ones applied last time. */
	env: Record<string, string>;
}

/** Cloudflare quick tunnel: a public https address without a domain, reverse proxy or DDNS. */
export interface TunnelStatus {
	state: "off" | "downloading" | "starting" | "on" | "error";
	url?: string;
	error?: string;
	/** The failure looks like a network problem (cannot reach GitHub/Cloudflare): retry once the connection is back. */
	network?: boolean;
}

export interface NetworkStatus {
	tunnel: TunnelStatus;
	/** The listen address comes from BAMBAO_HOST, so the settings below do not apply. */
	managed: boolean;
	lan: boolean;
	port: number;
	allowedHosts: string[];
	passwordSet: boolean;
	listening: boolean;
	error?: string;
	/** Addresses this machine can be reached at while listening. */
	addresses: string[];
	/** Port of the always-on local listener. */
	localPort: number;
	/** This client may change the settings (only from the machine itself). */
	canEdit: boolean;
}

export interface NetworkPatch {
	lan?: boolean;
	port?: number;
	/** Hostnames or `*.example.com`; replaces the whole list. */
	allowedHosts?: string[];
	/** Sets or changes the login password; every signed-in device is signed out. */
	password?: string;
	/** Signs every device out without changing the password. */
	revokeSessions?: boolean;
	/** Opens or closes the Cloudflare quick tunnel (needs a login password). */
	tunnel?: boolean;
}

export interface RpcMethods {
	"host.info": { params: Record<string, never>; result: HostInfo };

	/** Server-level, answered by the listener itself and only on the local port. */
	"network.get": { params: Record<string, never>; result: NetworkStatus };
	"network.set": { params: NetworkPatch; result: NetworkStatus };
	"runtime.env": { params: RuntimeEnv; result: null };

	/** Point-to-point sharing; the server lets only the machine's own user call these. `token` is shown once. */
	"share.create": { params: ShareCreateInput; result: { grant: ShareGrantView; token: string } };
	"share.list": { params: Record<string, never>; result: ShareGrantView[] };
	/** Packs a chat (and, when asked, its working folder's files) into a snapshot the other person imports. Local user only. */
	"snapshot.export": { params: { sessionId: string; includeFiles: boolean }; result: SnapshotExported };
	/** Continues a snapshot here as a new chat. `dir` is where its files unpack; absent means a new folder under Documents. Local user only. */
	"snapshot.import": { params: { data: string; dir?: string }; result: SessionSnapshot };
	"share.update": { params: ShareUpdateInput; result: ShareGrantView };
	"share.revoke": { params: { id: string }; result: ShareGrantView };
	/** For a share guest: its own grant (level, ceiling, scope), so the guest's screens can hide what it may not do. */
	"share.whoami": { params: Record<string, never>; result: ShareGrantView };

	"session.list": { params: { /** Only these workspaces (and chats that are open); absent lists every chat. */ workspaceIds?: string[] }; result: SessionSummary[] };
	"session.create": { params: { cwd?: string; name?: string; runtime?: RuntimeKind; agent?: string; /** Chosen model; its provider decides where traffic goes. */ model?: ModelRef; gateway?: GatewayChoice; /** Isolate the chat in its own worktree; absent follows the settings. */ worktree?: boolean }; result: SessionSnapshot };
	"runtime.list": { params: Record<string, never>; result: RuntimeInfo[] };
	/** Continue a conversation in another runtime: a new session in the same folder that receives the transcript as context on its first turn. The original session is kept. */
	"session.switchRuntime": { params: { sessionId: string; runtime: RuntimeKind; agent?: string; model?: ModelRef; gateway?: GatewayChoice }; result: SessionSnapshot };
	/** Every model the agent can use: its own login's models plus the models of each compatible gateway (provider = gateway id). */
	"runtime.models": { params: { runtime: RuntimeKind; agent?: string }; result: ModelInfo[] };
	"agent.list": { params: Record<string, never>; result: AgentProfile[] };
	"agent.save": { params: { agent: AgentProfile }; result: AgentProfile };
	"agent.delete": { params: { id: string }; result: null };
	/** Installs or upgrades the CLI of a third-party runtime into the server's own folder. */
	/** Brings the workspaces and conversations kept in an agent's own store (Claude Code, Codex, OpenCode) into Bambao. */
	"agent.syncSessions": { params: { id: string }; result: { found: number; added: number; workspaces: number } };
	/** `agent` names the agent (built-in or preset id) whose npm package to install; `kind` is the older form (built-in id). */
	"agent.install": { params: { kind?: RuntimeKind; agent?: string }; result: { command: string } };
	"agent.uninstall": { params: { kind?: RuntimeKind; agent?: string }; result: null };
	/** Big npm packages the installer leaves out (the LanceDB vector store, the Claude Agent SDK) and whether they are usable. */
	"package.optionalList": { params: Record<string, never>; result: OptionalPackageInfo[] };
	"package.optionalInstall": { params: { id: string }; result: OptionalPackageInfo };
	"package.optionalUninstall": { params: { id: string }; result: OptionalPackageInfo };
	/** Compares each agent's CLI with the newest published version (cached for an hour; `refresh` asks npm again). `id` limits it to one agent. */
	/** The PI agent's version and the newest compatible release (looked up on npm, cached for an hour unless `refresh`). */
	"pi.updateInfo": { params: { refresh?: boolean }; result: PiUpdateInfo };
	"agent.checkUpdates": { params: { id?: string; refresh?: boolean }; result: AgentUpdateInfo[] };
	/**
	 * Sends only the latest turns; earlier ones come from `session.messages`. How many is the server's limit (a few turns,
	 * fewer when they are large); `tail` can ask for fewer, not more.
	 */
	"session.open": { params: { sessionId: string; tail?: number }; result: SessionSnapshot };
	/** The `turns` turns that precede message index `before`, for scrolling back through a long conversation. */
	/** The untruncated content of one tool result of a conversation (see `ToolResultMessage.truncatedChars`). */
	"session.toolResult": { params: { sessionId: string; toolCallId: string }; result: { content: ToolResultMessage["content"] } };
	/** Open a PI conversation on the server ahead of time (the user is about to click it). No subscription; a few such are kept. */
	"session.warm": { params: { sessionId: string }; result: null };
	/** Whether `path` (absolute, or relative to the session's folder) is a file the user may download, and how big it is. */
	"file.stat": { params: { sessionId: string; path: string }; result: { exists: boolean; name?: string; size?: number } };
	/** Up to 4 MB of the file from `offset`, base64; call again from `offset + length` until `eof`. */
	"file.read": { params: { sessionId: string; path: string; offset: number; length: number }; result: { data: string; size: number; eof: boolean } };
	/** A one-time address (valid for a minute) at `/api/download/<id>` that streams the file; for shells that cannot save a blob. */
	"file.link": { params: { sessionId: string; path: string }; result: { id: string; name: string } };
	/** Turns before index `before`, as many as the server's page limit allows; `turns` can ask for fewer. */
	"session.messages": { params: { sessionId: string; before: number; turns?: number }; result: { messages: ChatMessage[]; offset: number } };
	/**
	 * What the user may send next, from a separate tool-less model call that leaves the session untouched. Empty when
	 * the "suggestions" plugin is off, the last message is not a finished reply, or the model had nothing useful.
	 */
	"session.suggestReplies": { params: { sessionId: string }; result: { replies: ReplySuggestion[] } };
	"session.rename": { params: { sessionId: string; name: string }; result: null };
	"session.close": { params: { sessionId: string }; result: null };
	"session.archive": { params: { sessionId: string; archived: boolean }; result: null };
	"session.delete": { params: { sessionId: string }; result: null };
	"session.stats": { params: { sessionId: string }; result: SessionStats };
	"usage.stats": { params: { days?: number }; result: UsageStats };

	"message.delete": { params: { sessionId: string; ref: MessageRef }; result: null };
	"message.retry": { params: { sessionId: string; ref: MessageRef }; result: null };
	"message.edit": { params: { sessionId: string; ref: MessageRef; text: string }; result: null };
	"chat.unqueue": { params: { sessionId: string; kind: "steer" | "followUp"; index: number; text: string }; result: { text: string; images?: ImageContent[] } };
	"message.fork": { params: { sessionId: string; ref: MessageRef }; result: { snapshot: SessionSnapshot; editorText?: string } };

	"workspace.list": { params: Record<string, never>; result: WorkspaceInfo[] };
	"workspace.add": { params: { path: string; name?: string; extraPaths?: string[] }; result: WorkspaceInfo };
	"workspace.setFolders": { params: { id: string; extraPaths: string[] }; result: WorkspaceInfo };
	"workspace.rename": { params: { id: string; name: string }; result: WorkspaceInfo };
	"workspace.remove": { params: { id: string }; result: null };
	/** Sets the project's worktree override. */
	"workspace.setWorktree": { params: { id: string; mode: WorktreeOverride }; result: WorkspaceInfo };
	"worktree.status": { params: { sessionId: string }; result: WorktreeStatus };
	/** Folds the base branch into the chat's checkout; conflicts stay there. */
	"worktree.sync": { params: { sessionId: string }; result: WorktreeStatus };
	/** Fast-forwards the project folder's base branch to its remote, for changes that already landed there. */
	"worktree.pullBase": { params: { sessionId: string }; result: WorktreeStatus };
	/** Lands the chat's changes in the project folder, then starts the chat over from the new base. */
	"worktree.merge": { params: { sessionId: string; strategy?: WorktreeStrategy; message?: string; resolve?: WorktreeResolve }; result: WorktreeStatus };
	/** Puts back (or, with `drop`, just forgets) the project-folder versions a merge set aside. */
	"worktree.restoreBackup": { params: { sessionId: string; drop?: boolean }; result: WorktreeStatus };
	/** Deletes the checkout and the branch; the chat stays as read-only history. */
	"worktree.discard": { params: { sessionId: string }; result: null };
	/** Unmerged worktree chats of a project. */
	/** Diff of one file of the chat against where it started. */
	"worktree.diff": { params: { sessionId: string; path: string }; result: GitDiff };
	"worktree.pending": { params: { workspaceId: string }; result: { sessionId: string; branch: string; files: number }[] };
	/** Reveal the workspace folder in the OS file manager of the machine running the server. */
	"workspace.open": { params: { id: string }; result: null };
	"fs.dirs": { params: { path?: string }; result: DirListing };
	/** Open the operating system's native folder chooser on the machine running the server; path is null when cancelled. */
	"system.apps": { params: Record<string, never>; result: { id: string; label: string }[] };
	"system.openIn": { params: { app: string; path: string }; result: { ok: true } };
	"system.open": { params: { url: string }; result: { ok: true } };
	"fs.pick": { params: { start?: string; /** Localized dialog title; the client supplies it because the server has no UI language. */ title?: string }; result: { path: string | null } };
	/** Create a folder for a new workspace; the returned listing is the parent, refreshed. */
	"fs.mkdir": { params: { parent: string; name: string }; result: DirListing };

	"settings.get": { params: Record<string, never>; result: HostSettings };
	"settings.set": { params: Partial<HostSettings>; result: HostSettings };

	"chat.prompt": { params: { sessionId: string; text: string; images?: ImageContent[]; /** Documents and other files; the server stores them in a temporary folder and tells the model their paths. */ files?: AttachedFile[]; delivery?: "steer" | "followUp" }; result: { disposition: PromptDisposition } };
	"chat.abort": { params: { sessionId: string }; result: null };
	"chat.compact": { params: { sessionId: string; instructions?: string }; result: null };
	/** Give the conversation a goal and start working toward it (replaces any previous goal). */
	"goal.set": { params: { sessionId: string; objective: string; maxTurns?: number }; result: GoalState };
	/** Pause, resume or drop the conversation's goal; the result is the goal afterwards (null once cleared). */
	"goal.control": { params: { sessionId: string; action: "pause" | "resume" | "clear" }; result: GoalState | null };
	/** Change how many turns the open goal may run in total (at least the turns already used). */
	"goal.setTurns": { params: { sessionId: string; maxTurns: number }; result: GoalState | null };
	/** 问一下: the side thread of a conversation (loaded from disk on first use). */
	"ask.get": { params: { sessionId: string }; result: AskState };
	/** Ask about the conversation; the answer streams as ask_delta, then ask_update. Never touches the conversation. */
	"ask.send": { params: { sessionId: string; question: string }; result: { turnId: string } };
	/** Stop the answer being written, if any. */
	"ask.abort": { params: { sessionId: string }; result: null };
	/** Pick the model for the side thread; null goes back to the default. */
	"ask.model": { params: { sessionId: string; model: ModelRef | null }; result: AskState };
	/** Empty the side thread; it can be restored with the token for ASK_UNDO_MS. */
	"ask.clear": { params: { sessionId: string }; result: { undoToken: string } };
	"ask.restore": { params: { sessionId: string; undoToken: string }; result: AskState };

	"model.list": { params: Record<string, never>; result: ModelInfo[] };
	"model.set": { params: { sessionId: string; model: ModelRef }; result: null };
	"thinking.set": { params: { sessionId: string; level: ThinkingLevel }; result: null };
	"permission.set": { params: { sessionId: string; mode: PermissionMode }; result: null };

	"subagent.detail": { params: { sessionId: string; id: string }; result: SubagentDetail };
	/** Ask a running subagent to stop; the parent conversation keeps going. */
	"subagent.stop": { params: { sessionId: string; id: string }; result: null };

	"commands.list": { params: { sessionId: string }; result: CommandInfo[] };
	"tools.list": { params: { sessionId: string }; result: ToolInfo[] };

	"ui.respond": { params: { sessionId: string; requestId: string; response: UIResponse }; result: null };

	"gateway.list": { params: Record<string, never>; result: GatewayConfig[] };
	"gateway.save": { params: { gateway: GatewayConfig }; result: GatewayConfig };
	"gateway.delete": { params: { id: string }; result: null };
	"gateway.test": { params: { id: string; model?: string }; result: { ok: boolean; latencyMs: number; message: string } };
	/** Fetch the provider's model catalogue using an (unsaved) draft; a masked apiKey falls back to the stored one. */
	"gateway.models": { params: { gateway: GatewayConfig }; result: GatewayModel[] };
	/** Look up official list prices (PI's built-in catalogue) by model id; ids without a match are omitted. */
	"gateway.pricing": { params: { models: string[] }; result: Record<string, ModelPricing> };
	/** Fetch a models.dev style catalogue (default https://models.opencode.ai/api.json) and return default settings for the given model ids; unmatched ids are omitted. */
	"gateway.defaults": { params: { models: string[]; url?: string }; result: { source: string; defaults: Record<string, Omit<GatewayModel, "id" | "xhigh" | "max">> } };
	/** Gateways found in the installed PI agent's models.json, for a one-click import. */
	"gateway.piList": { params: Record<string, never>; result: PiGatewayInfo[] };
	/** Import the named PI providers (all importable ones when `ids` is omitted); returns the ids imported. */
	"gateway.piImport": { params: { ids?: string[] }; result: { imported: string[]; skipped: { id: string; reason: string }[] } };

	/** Account state of BamBao.Center. Works without a login (announcements, version); `refresh` forces a reload from the server. */
	"center.status": { params: { refresh?: boolean }; result: CenterStatus };
	/** Begin the device-code login; open `verifyUrl`, then poll `center.loginPoll`. */
	"center.loginStart": { params: Record<string, never>; result: CenterLoginStart };
	"center.loginPoll": { params: Record<string, never>; result: { state: "pending" | "done" | "expired" | "denied" } };
	/** Show or hide the default Bambao gateway in the model list. Shown by default, also when signed out. */
	"center.setGatewayHidden": { params: { hidden: boolean }; result: null };
	"center.logout": { params: Record<string, never>; result: null };
	"center.checkin": { params: Record<string, never>; result: { reward: number; streak: number; balance: number } };
	"center.redeem": { params: { code: string }; result: { points: number; balance: number } };

	/** AI vendors that can be signed in to with OAuth (subscription plans), and whether each one is. */
	"subscription.list": { params: Record<string, never>; result: SubscriptionInfo[] };
	/** Start the vendor's sign-in; a newer one for the same vendor cancels the older. Poll `subscription.status`. */
	"subscription.login": { params: { provider: string }; result: SubscriptionLoginState };
	"subscription.status": { params: { id: string }; result: SubscriptionLoginState };
	/** Answer the sign-in's open prompt (`prompt.id`): a pasted code or callback address, text, or a picked option id. */
	"subscription.answer": { params: { id: string; promptId: string; value: string }; result: SubscriptionLoginState };
	"subscription.cancel": { params: { id: string }; result: SubscriptionLoginState };
	/** Forget the vendor's OAuth credentials. */
	"subscription.logout": { params: { provider: string }; result: null };

	/** The syncable settings, gateways and projects of this platform, plus a light list of its sessions (no messages). */
	"sync.export": { params: { scopes: SyncScope[] }; result: SyncBundle & { sessionList?: SessionSummary[] } };
	/** One session with its messages, for `sync.import` on the other platform. */
	"sync.exportSession": { params: { sessionId: string }; result: SyncSession };
	/** Applies a bundle from another platform. With `overwrite` false, gateways that already exist are left alone. */
	"sync.import": { params: { bundle: SyncBundle; overwrite?: boolean }; result: SyncReport };

	"kb.list": { params: Record<string, never>; result: KnowledgeBaseInfo[] };
	"kb.create": { params: { name: string; description?: string; store?: string; embedding: { gatewayId: string; model: string } }; result: KnowledgeBaseInfo };
	/** Only allowed while the base has no documents, since vectors from different models are incompatible. */
	"kb.update": { params: { id: string; name?: string; description?: string; embedding?: { gatewayId: string; model: string } }; result: KnowledgeBaseInfo };
	"kb.delete": { params: { id: string }; result: null };
	"kb.documents": { params: { id: string }; result: KnowledgeDocumentInfo[] };
	"kb.ingest": { params: { id: string; title: string; text: string }; result: KnowledgeDocumentInfo };
	"kb.removeDocument": { params: { id: string; documentId: string }; result: null };
	"kb.search": { params: { id: string; query: string; topK?: number }; result: KnowledgeHit[] };
	"kb.stores": { params: Record<string, never>; result: string[] };

	"plugin.list": { params: Record<string, never>; result: PluginInfo[] };
	/** What does not work under Claude Code or Codex, per plugin; plugins without findings are left out. */
	"plugin.compatibility": { params: Record<string, never>; result: { plugin: string; warnings: string[] }[] };
	"plugin.call": { params: { plugin: string; method: string; params?: Record<string, unknown> }; result: unknown };
	/** Write a folder plugin (single-file ESM, no imports needed) under the data dir and load it without a restart. */
	"plugin.install": { params: { name: string; files: PluginFile[]; version?: string }; result: PluginInstallResult };
	/** Pick up plugin folders that appeared under the data dir since startup. */
	"plugin.scan": { params: Record<string, never>; result: PluginInfo[] };
	/** A pass (valid for a minute) to put in a plugin panel iframe address as `pt=`, for shells whose origin differs from the server's and so cannot carry the login cookie. */
	"panel.link": { params: Record<string, never>; result: { id: string } };
	"plugin.setEnabled": { params: { id: string; enabled: boolean }; result: PluginInfo };
	"plugin.reload": { params: { id: string }; result: PluginInfo };
	"plugin.remove": { params: { id: string }; result: null };
}

export type RpcMethod = keyof RpcMethods;
export type RpcParams<M extends RpcMethod> = RpcMethods[M]["params"];
export type RpcResult<M extends RpcMethod> = RpcMethods[M]["result"];

// ---------- Frames ----------

export type ClientFrame =
	| { type: "auth"; token: string }
	/** Network listeners only: exchange the login password for a session token. */
	| { type: "login"; password: string }
	| { type: "subscribe"; sessionId: string }
	| { type: "unsubscribe"; sessionId: string }
	/** Liveness probe: the server answers with `pong`, so a connection that silently died is noticed. */
	| { type: "ping" }
	/** Start receiving `plugin.event` frames for one topic of one plugin (see PluginContext.stream). */
	| { type: "plugin.watch"; plugin: string; topic: string }
	| { type: "plugin.unwatch"; plugin: string; topic: string }
	| { [M in RpcMethod]: { type: "rpc"; id: string; method: M; params: RpcParams<M> } }[RpcMethod];

export type ServerFrame =
	| { type: "hello"; protocol: number; authRequired: boolean; /** How this listener signs clients in. */ login?: "password" | "token"; /** The request came from this machine itself (network settings may be changed). */ local?: boolean }
	| { type: "auth_ok"; /** Session token, present after a password login. */ token?: string }
	| { type: "login_failed"; message: string; retryAfter?: number }
	| { type: "response"; id: string; ok: true; data: unknown }
	| { type: "response"; id: string; ok: false; error: string }
	| { type: "event"; sessionId: string; event: SessionEvent }
	| { type: "ui.request"; sessionId: string; request: UIRequest }
	| { type: "ui.resolved"; sessionId: string; requestId: string }
	| { type: "sessions.changed" }
	| { type: "plugins.changed" }
	/** One plugin's data changed (see PluginContext.notifyChanged). */
	| { type: "plugin.notify"; plugin: string }
	/**
	 * Live data from a plugin topic the client watches. When the plugin attached bytes, the frame arrives as a binary
	 * WebSocket message instead of text (see encodeBinaryFrame) and `binary` holds them on the client.
	 */
	| { type: "plugin.event"; plugin: string; topic: string; data: unknown; binary?: Uint8Array }
	| { type: "gateways.changed" }
	/** Sent to a share guest when the owner changed its grant (level, mode ceiling, label) while it stays usable. */
	| { type: "share.changed"; grant: ShareGrantView }
	| { type: "pong" }
	| { type: "error"; message: string };

// ---------- Built-in gateway presets ----------

/** A ready-made gateway: the user only supplies credentials. Model lists are a starting point; "load models" refreshes them. */
export interface GatewayPreset {
	/** Becomes the gateway id (provider name). */
	id: string;
	name: string;
	/** Short description shown on the picker card, per UI language. */
	description: { zh: string; en: string };
	format: GatewayFormat;
	baseUrl: string;
	auth: GatewayAuth;
	models: GatewayModel[];
	/** Page where the user creates an API key. */
	keyUrl: string;
	/** Sponsored provider: listed first and badged in the picker; keyUrl is its registration page. */
	sponsored?: boolean;
}

export const GATEWAY_PRESETS: readonly GatewayPreset[] = [
	{
		id: "infistar",
		name: "无限星河AI",
		description: { zh: "赞助合作 · 无限星河AI（Infistar）OpenAI 兼容网关，注册即用", en: "Sponsored · Infistar OpenAI-compatible gateway, sign up and go" },
		format: "openai-completions",
		baseUrl: "https://infistar.cc/v1",
		auth: { type: "bearer" },
		keyUrl: "https://www.infistar.cc/register?aff=5NAGNQX3&ref_source=link",
		sponsored: true,
		// A starting point only; use "load models" in the editor to sync the live list.
		models: [
			{ id: "gpt-5.5", name: "GPT-5.5", contextWindow: 1_000_000, maxTokens: 128_000, reasoning: true },
			{ id: "gpt-5.4", name: "GPT-5.4", contextWindow: 1_000_000, maxTokens: 128_000, reasoning: true, vision: true },
		],
	},
	{
		id: "deepseek",
		name: "DeepSeek",
		description: { zh: "深度求索 DeepSeek 官方 API", en: "DeepSeek official API" },
		format: "openai-completions",
		baseUrl: "https://api.deepseek.com/v1",
		auth: { type: "native" },
		keyUrl: "https://platform.deepseek.com/api_keys",
		models: [
			{ id: "deepseek-chat", name: "DeepSeek Chat", contextWindow: 128_000, maxTokens: 8_192 },
			{ id: "deepseek-reasoner", name: "DeepSeek Reasoner", contextWindow: 128_000, maxTokens: 64_000, reasoning: true },
		],
	},
	{
		id: "zhipu",
		name: "智谱 GLM",
		description: { zh: "智谱 AI 开放平台（GLM 系列）", en: "Zhipu AI open platform (GLM)" },
		format: "openai-completions",
		baseUrl: "https://open.bigmodel.cn/api/paas/v4",
		auth: { type: "native" },
		keyUrl: "https://open.bigmodel.cn/usercenter/apikeys",
		models: [
			{ id: "glm-4.6", name: "GLM-4.6", contextWindow: 200_000, maxTokens: 128_000, reasoning: true },
			{ id: "glm-4.5", name: "GLM-4.5", contextWindow: 128_000, maxTokens: 96_000, reasoning: true },
			{ id: "glm-4.5-air", name: "GLM-4.5 Air", contextWindow: 128_000, maxTokens: 96_000, reasoning: true },
			{ id: "glm-4.5v", name: "GLM-4.5V", contextWindow: 64_000, maxTokens: 16_000, vision: true, reasoning: true },
		],
	},
	{
		id: "openai",
		name: "OpenAI",
		description: { zh: "OpenAI 官方 API（Responses 接口）", en: "OpenAI official API (Responses)" },
		format: "openai-responses",
		baseUrl: "https://api.openai.com/v1",
		auth: { type: "native" },
		keyUrl: "https://platform.openai.com/api-keys",
		models: [
			{ id: "gpt-5", name: "GPT-5", contextWindow: 400_000, maxTokens: 128_000, reasoning: true, vision: true },
			{ id: "gpt-5-mini", name: "GPT-5 mini", contextWindow: 400_000, maxTokens: 128_000, reasoning: true, vision: true },
			{ id: "gpt-4.1", name: "GPT-4.1", contextWindow: 1_047_576, maxTokens: 32_768, vision: true },
			{ id: "gpt-4o", name: "GPT-4o", contextWindow: 128_000, maxTokens: 16_384, vision: true },
		],
	},
	{
		id: "claude",
		name: "Claude",
		description: { zh: "Anthropic 官方 API", en: "Anthropic official API" },
		format: "anthropic-messages",
		baseUrl: "https://api.anthropic.com",
		auth: { type: "native" },
		keyUrl: "https://console.anthropic.com/settings/keys",
		models: [
			{ id: "claude-sonnet-4-5", name: "Claude Sonnet 4.5", contextWindow: 200_000, maxTokens: 64_000, reasoning: true, vision: true },
			{ id: "claude-opus-4-1", name: "Claude Opus 4.1", contextWindow: 200_000, maxTokens: 32_000, reasoning: true, vision: true },
			{ id: "claude-haiku-4-5", name: "Claude Haiku 4.5", contextWindow: 200_000, maxTokens: 64_000, reasoning: true, vision: true },
		],
	},
	{
		id: "gemini",
		name: "Gemini",
		description: { zh: "Google AI Studio（Gemini API）", en: "Google AI Studio (Gemini API)" },
		format: "google-generative-ai",
		baseUrl: "https://generativelanguage.googleapis.com/v1beta",
		auth: { type: "native" },
		keyUrl: "https://aistudio.google.com/apikey",
		models: [
			{ id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", contextWindow: 1_048_576, maxTokens: 65_536, reasoning: true, vision: true },
			{ id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", contextWindow: 1_048_576, maxTokens: 65_536, reasoning: true, vision: true },
		],
	},
	{
		id: "moonshot",
		name: "月之暗面 Kimi",
		description: { zh: "Moonshot AI 开放平台（Kimi）", en: "Moonshot AI platform (Kimi)" },
		format: "openai-completions",
		baseUrl: "https://api.moonshot.cn/v1",
		auth: { type: "native" },
		keyUrl: "https://platform.moonshot.cn/console/api-keys",
		models: [
			{ id: "kimi-k2-0905-preview", name: "Kimi K2 0905", contextWindow: 262_144, maxTokens: 32_768 },
			{ id: "kimi-k2-turbo-preview", name: "Kimi K2 Turbo", contextWindow: 262_144, maxTokens: 32_768 },
			{ id: "kimi-k2-thinking", name: "Kimi K2 Thinking", contextWindow: 262_144, maxTokens: 32_768, reasoning: true },
		],
	},
	{
		id: "openrouter",
		name: "OpenRouter",
		description: { zh: "一个 Key 访问数百个模型", en: "One key for hundreds of models" },
		format: "openai-completions",
		baseUrl: "https://openrouter.ai/api/v1",
		auth: { type: "native" },
		keyUrl: "https://openrouter.ai/keys",
		models: [
			{ id: "anthropic/claude-sonnet-4.5", name: "Claude Sonnet 4.5", contextWindow: 200_000, maxTokens: 64_000, reasoning: true, vision: true },
			{ id: "openai/gpt-5", name: "GPT-5", contextWindow: 400_000, maxTokens: 128_000, reasoning: true, vision: true },
			{ id: "google/gemini-2.5-pro", name: "Gemini 2.5 Pro", contextWindow: 1_048_576, maxTokens: 65_536, reasoning: true, vision: true },
			{ id: "deepseek/deepseek-chat", name: "DeepSeek Chat", contextWindow: 128_000, maxTokens: 8_192 },
		],
	},
	{
		id: "opencode",
		name: "OpenCode Zen",
		description: { zh: "OpenCode Zen 精选编程模型网关", en: "OpenCode Zen curated coding models" },
		format: "openai-completions",
		baseUrl: "https://opencode.ai/zen/v1",
		auth: { type: "native" },
		keyUrl: "https://opencode.ai/auth",
		// Zen's lineup changes often; use "load models" in the editor to sync the live list.
		models: [
			{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 262_144, maxTokens: 65_536 },
			{ id: "kimi-k2", name: "Kimi K2", contextWindow: 262_144, maxTokens: 32_768 },
		],
	},
];

// ---------- attached files ----------

/** A file the user attached that the model cannot read directly (Word, Excel, PDF, ...); `data` is base64. */
export interface AttachedFile {
	name: string;
	mimeType?: string;
	data: string;
}

/** An attached file after the server stored it. */
export interface SavedAttachment {
	name: string;
	size: number;
	path: string;
}

/** Opens the note that tells the model where attached files are; the UI recognises it to show them as chips. */
export const ATTACHMENT_HEADER = "Attached files (uploaded to a temporary folder; open them by path with your tools):";

/** The text appended to a prompt so the model can find the files. */
export function formatAttachmentNote(files: readonly SavedAttachment[]): string {
	return [ATTACHMENT_HEADER, ...files.map((f) => `- ${f.name} (${f.size} bytes): ${f.path}`)].join("\n");
}

/** Splits a sent message back into what the user typed and the files it carried. */
export function splitAttachmentNote(text: string): { text: string; files: SavedAttachment[] } {
	let start = -1;
	if (text.startsWith(ATTACHMENT_HEADER)) start = 0;
	else {
		const at = text.lastIndexOf(`\n\n${ATTACHMENT_HEADER}`);
		if (at >= 0) start = at + 2;
	}
	if (start < 0) return { text, files: [] };
	const lines = text.slice(start + ATTACHMENT_HEADER.length).split("\n").slice(1);
	const files: SavedAttachment[] = [];
	for (const line of lines) {
		const m = /^- (.*) \((\d+) bytes\): (.+)$/.exec(line);
		if (!m) return { text, files: [] };
		files.push({ name: m[1]!, size: Number(m[2]), path: m[3]! });
	}
	if (!files.length) return { text, files: [] };
	return { text: start === 0 ? "" : text.slice(0, start - 2), files };
}

/** The prompt the model receives: what the user typed, then the note listing where their files are. */
export function withAttachmentNote(text: string, files: readonly SavedAttachment[]): string {
	if (!files.length) return text;
	return text.trim() ? `${text}\n\n${formatAttachmentNote(files)}` : formatAttachmentNote(files);
}
