// ClaudeCodeSession: one Claude Agent SDK `query` (streaming input) behind the runtime-neutral RuntimeSession.
// Model traffic goes through the gateway relay, Bambao tools through the tool bus, permissions through
// the single PermissionGate (docs/agent-runtime.md §4, §6, §7, §12.1).
import { randomUUID } from "node:crypto";
import { withLoopbackNoProxy } from "../loopback-env.ts";
import type { Options, Query, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import type { GatewayChoice } from "../types.ts";
import { AppError, gatewayAs, type ChatMessage, type ImageContent, type MessageRef, type CommandInfo, type ModelRef, type PermissionMode, type PromptDisposition, type SessionEvent, type ContextDetail, type McpServerState, type SessionStats, type ThinkingLevel, type ToolInfo } from "@bambao/protocol";
import type { PluginTool, PluginToolContext } from "@bambao/plugin-sdk";
import type { PermissionGate } from "../../permission-gate.ts";
import { applyPermissionPrompt } from "../../permission-gate.ts";
import type { BusSession } from "../bus/tool-bus.ts";
import type { RelayGrant } from "../relay/gateway-relay.ts";
import type { PromptDelivery, RuntimeCapabilities, RuntimeServices, RuntimeSession, RuntimeSnapshot, SessionHooks, SessionInit, SessionRef, UserInput } from "../types.ts";
import { CcMapper } from "./event-map.ts";
import { bodyText, chainOf, locatePrompt, type Located } from "./rewind.ts";
import { userMcpServers } from "../user-mcp.ts";
import { gatewayWindowEnv } from "./cc-window.ts";
import { windowMemory } from "../context-windows.ts";
import { canonicalTool, BAMBAO_MCP_SERVER } from "./tool-map.ts";

export const CC_CAPABILITIES: RuntimeCapabilities = {
	steering: true,
	followUpQueue: false,
	compaction: "manual+auto",
	fork: true,
	treeNavigation: false,
	rewind: true,
	deleteMessage: false,
	thinkingLevels: ["low", "medium", "high", "xhigh", "max"],
	images: true,
	liveToolListChange: true,
	systemPromptReplace: "restart",
	contextBreakdown: false,
	permissionModes: ["default", "acceptEdits", "plan", "bypassPermissions", "auto"],
	nativeTools: ["exec", "read", "edit", "write", "search", "fetch", "plan_exit"],
};

/** Tools Claude Code ships that Bambao does not want (docs §4.4); the rest of the default set is allow-listed explicitly. */
const NATIVE_TOOLS = ["Bash", "Read", "Edit", "MultiEdit", "Write", "Grep", "Glob", "WebFetch", "WebSearch", "ExitPlanMode", "NotebookEdit"];
/**
 * Bambao tools that Claude Code covers natively and that are therefore not exported on the bus. Empty on
 * purpose: Claude Code 2.1.310 disables TodoWrite (it moved to task tools), so the todo panel is fed by
 * Bambao's own todo_write instead.
 */
const NATIVE_COVERED = new Set<string>();

export interface CcSessionOptions {
	id: string;
	/** Claude Code's session id (equal to `id`: it accepts a caller-chosen UUID). */
	nativeId: string;
	cwd: string;
	resume: boolean;
	init: SessionInit;
	services: RuntimeServices;
	model: ModelRef;
	history: ChatMessage[];
	name?: string;
	/** Absolute path of a specific Claude Code install; otherwise the SDK's bundled one. */
	executable?: string;
	/** Extra environment from the agent profile. */
	env?: Record<string, string>;
}

export class ClaudeCodeSession implements RuntimeSession {
	readonly capabilities = CC_CAPABILITIES;
	readonly id: string;
	/** Claude Code's session id. It changes only when a rewind goes back to before the first message: that starts a transcript of its own. */
	private native: string;
	readonly cwd: string;

	private readonly services: RuntimeServices;
	private readonly gate: PermissionGate;
	private readonly hooks: SessionHooks | undefined;
	private readonly mapper: CcMapper;
	private readonly listeners = new Set<(e: SessionEvent) => void>();
	private model: ModelRef;
	private name: string | undefined;
	private resume: boolean;
	/** Claude Code has stored a transcript for this session; before that there is nothing to resume. */
	private persisted: boolean;
	private q: Query | undefined;
	private pump: Promise<void> | undefined;
	private busSession: BusSession | undefined;
	private grant: RelayGrant | undefined;
	private readonly inbox: SDKUserMessage[] = [];
	private wake: (() => void) | undefined;
	private closed = false;
	private abortRequested = false;
	private idleWaiters: (() => void)[] = [];
	private busTools: PluginTool[] = [];
	private readonly mode: () => PermissionMode;
	private pendingError: string | undefined;
	/** Settles when the `/compact` turn started by `compact()` ends; `undefined` while no manual compaction runs. */
	/** Context fill reported by Claude Code itself after the latest turn. */
	/** Messages sent "after the current task": held here, not given to Claude Code until the run has finished. */
	private followUps: UserInput[] = [];
	private contextUsage: { tokens: number; max: number } | undefined;
	private contextDetail: ContextDetail | undefined;
	private contextAsk: Promise<void> | undefined;
	private mcpStates: McpServerState[] | undefined;
	private compactDone: ((error?: string) => void) | undefined;
	private pendingContext: string | undefined;
	private readonly initOpts: SessionInit;
	private readonly executable: string | undefined;
	private readonly extraEnv: Record<string, string>;
	/** Where model traffic goes; changes when the user picks a model of another gateway. */
	private gatewayChoice: GatewayChoice | undefined;
	/** Reasoning effort chosen for this chat; undefined leaves it to the model's default. */
	private effort: "low" | "medium" | "high" | "xhigh" | "max" | undefined;
	/** Where the next process picks the transcript up: set by a rewind, used (and cleared) when that process starts. */
	private resumeAt: string | undefined;
	/** What a rewind changed in memory, so a refused resend can put it back (nothing is written to the transcript before the resend starts). */
	private rewound: { messages: ChatMessage[]; native: string; resume: boolean; persisted: boolean; resumeAt: string | undefined } | undefined;

	constructor(opts: CcSessionOptions) {
		this.id = opts.id;
		this.native = opts.nativeId;
		this.cwd = opts.cwd;
		this.services = opts.services;
		this.initOpts = opts.init;
		this.executable = opts.executable;
		this.extraEnv = opts.env ?? {};
		this.gatewayChoice = opts.init.gateway;
		this.gate = opts.init.permission;
		this.hooks = opts.init.hooks;
		this.model = opts.model;
		this.name = opts.name;
		this.resume = opts.resume;
		this.persisted = opts.resume;
		this.mode = () => this.gate.mode;
		this.mapper = new CcMapper({ provider: opts.model.provider, emit: (e) => this.emit(e) });
		this.mapper.setMessages(opts.history);
		this.mapper.model = opts.model.id;
	}

	private emit(e: SessionEvent): void {
		this.hooks?.event?.(e);
		for (const l of this.listeners) {
			try {
				l(e);
			} catch {
				/* a listener must not break the stream */
			}
		}
		if (e.type === "agent_settled") {
			const waiters = this.idleWaiters.splice(0);
			for (const w of waiters) w();
			this.hooks?.settled?.();
			this.hooks?.sessionsChanged?.();
		}
		if (e.type === "agent_start") this.hooks?.sessionsChanged?.();
	}

	get isStreaming(): boolean {
		return this.mapper.running;
	}

	get nativeId(): string {
		return this.native;
	}

	ref(): SessionRef {
		return { runtime: "claude-code", id: this.id, nativeId: this.native };
	}

	// ---------- start ----------

	private async externalTools(): Promise<PluginTool[]> {
		const view = await this.services.plugins.externalView();
		return view.tools.map((t) => t.tool).filter((t) => !NATIVE_COVERED.has(t.name));
	}

	private async staticContext(): Promise<string> {
		const ctx = await this.services.plugins.collectContextExternal({ prompt: "", cwd: this.cwd, sessionId: this.id, runtime: "claude-code", permissionMode: this.mode() });
		const parts: string[] = [];
		for (const [key, value] of Object.entries(ctx.static.sections)) parts.push(`# ${key}\n${value}`);
		if (ctx.static.guidelines.length) parts.push(`# Guidelines\n${ctx.static.guidelines.map((g) => `- ${g}`).join("\n")}`);
		return parts.join("\n\n");
	}

	/** Context that changes per message: plugin hits plus the permission-mode reminders. */
	private async turnContext(prompt: string): Promise<string> {
		const ctx = await this.services.plugins.collectContextExternal({ prompt, cwd: this.cwd, sessionId: this.id, runtime: "claude-code", permissionMode: this.mode() });
		const draft = { systemPromptOptions: { promptGuidelines: [] as string[], sections: {} as Record<string, string> } };
		applyPermissionPrompt(draft, this.mode(), this.gate.unattended);
		const mode = Object.values(draft.systemPromptOptions.sections);
		return [...ctx.turn, ...mode].filter(Boolean).join("\n\n");
	}

	private async start(): Promise<Query> {
		if (this.q) return this.q;
		const { services } = this;
		this.busTools = await this.externalTools();
		this.busSession = services.bus.open({
			sessionId: this.id,
			cwd: () => this.cwd,
			ui: this.toolUi(),
			hasUI: () => !this.gate.unattended,
			tools: () => this.externalTools(),
			beforeCall: async (call) => {
				const verdict = await this.gate.evaluate({ toolName: call.name, input: asObject(call.args), readOnly: toolReadOnly(this.busTools, call.name), cwd: this.cwd });
				return verdict ? { allow: false, reason: verdict.reason } : { allow: true };
			},
			onEvent: (e) => this.mapper.bus(e),
		});

		const env: Record<string, string | undefined> = { ...process.env, ...this.extraEnv, CLAUDE_AGENT_SDK_CLIENT_APP: "bambao", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" };
		const options: Options = {
			cwd: this.cwd,
			model: this.model.id,
			includePartialMessages: true,
			// Newer models return their thinking only as a signature unless asked for a summary, which left the thinking block empty in the chat.
			...(!/haiku/i.test(this.model.id) ? { thinking: { type: "adaptive", display: "summarized" } as const } : {}),
			permissionMode: this.gate.mode === "plan" ? "plan" : "default",
			tools: NATIVE_TOOLS,
			disallowedTools: ["Task", "Agent"],
			strictMcpConfig: true,
			...(this.effort ? { effort: this.effort } : {}),
			mcpServers: {
				[BAMBAO_MCP_SERVER]: { type: "http", url: this.busSession.url, headers: { Authorization: `Bearer ${this.busSession.token}` }, alwaysLoad: true } as never,
				// The servers from Settings -> MCP, so they work without the PI agent too.
				...Object.fromEntries((await userMcpServers(this.services.plugins)).map((s) => [s.name, (s.type === "http" ? { type: "http", url: s.url, headers: s.headers } : { type: "stdio", command: s.command, args: s.args, env: s.env }) as never])),
			},
			systemPrompt: { type: "preset", preset: "claude_code", append: await this.staticContext(), snapshot: false } as never,
			// After a rewind the process resumes the transcript only up to the entry before the message that is sent again.
			...(this.resume ? { resume: this.native, ...(this.resumeAt ? { resumeSessionAt: this.resumeAt } : {}) } : { sessionId: this.native }),
			canUseTool: async (toolName, input, o) => this.canUseTool(toolName, input, o.signal),
			hooks: {
				PreToolUse: [{ hooks: [async (input: any) => this.preToolUse(input)] }],
				UserPromptSubmit: [{ hooks: [async (input: any) => this.userPromptSubmit(input)] }],
			},
			stderr: (data: string) => this.services.log.warn(`[claude-code ${this.id}] ${data.trimEnd()}`),
		};
		if (this.executable) options.pathToClaudeCodeExecutable = this.executable;

		const gateway = this.gatewayChoice;
		if (gateway?.mode === "bambao") {
			this.grant = services.relay.grant(this.id, gateway.gatewayId, () => {
				const g = services.gateway(gateway.gatewayId);
				return g && gatewayAs(g, "anthropic-messages");
			});
			env.ANTHROPIC_BASE_URL = this.grant.baseUrl;
			env.ANTHROPIC_AUTH_TOKEN = this.grant.token;
			delete env.ANTHROPIC_API_KEY;
			env.ANTHROPIC_MODEL = this.model.id;
			env.ANTHROPIC_SMALL_FAST_MODEL = this.model.id;
			// The user's ~/.claude/settings.json `env` would override the relay (docs §12.1).
			options.settingSources = ["project", "local"];
			// Claude Code assumes 200k for model names it does not know, and the skipped user settings held the auto-compact window.
			const window = services.gateway(gateway.gatewayId)?.models.find((m) => m.id === this.model.id)?.contextWindow;
			Object.assign(env, gatewayWindowEnv(window, env));
		}
		options.env = withLoopbackNoProxy(env);

		// Imported here: the installer does not carry the Agent SDK (it is installed on demand).
		const { query } = await import("@anthropic-ai/claude-agent-sdk");
		const q = query({ prompt: this.input(), options });
		this.q = q;
		this.resumeAt = undefined;
		this.pump = this.consume(q);
		// The window and fill are known as soon as Claude Code is up: show them before the first turn ends.
		void this.refreshContext();
		return q;
	}

	private async *input(): AsyncGenerator<SDKUserMessage> {
		while (!this.closed) {
			while (this.inbox.length) yield this.inbox.shift()!;
			await new Promise<void>((resolve) => (this.wake = resolve));
			this.wake = undefined;
		}
	}

	private async consume(q: Query): Promise<void> {
		try {
			for await (const msg of q) {
				this.mapper.handle(msg);
				const m = msg as any;
				if (m.type === "system" && m.subtype === "init" && typeof m.model === "string") this.mapper.model = m.model;
				if (m.type === "assistant" || m.type === "result") this.persisted = true;
				if (m.type === "result") await this.onResult(m);
			}
		} catch (err) {
			if (!this.closed) {
				const message = err instanceof Error ? err.message : String(err);
				this.services.log.warn(`[claude-code ${this.id}] ${message}`);
				this.pendingError = message;
				this.mapper.finish(this.abortRequested, message);
			}
		} finally {
			this.q = undefined;
			const compactDone = this.compactDone;
			this.compactDone = undefined;
			compactDone?.(this.pendingError ?? "Claude Code stopped during compaction");
			// A later prompt starts a fresh process that resumes the same session.
			this.resume = this.persisted;
			if (this.mapper.running) this.mapper.finish(this.abortRequested);
		}
	}

	/** Waits for Claude Code's own context figure before reporting the turn as finished, so the usage the UI reads at that moment already has the real window. */
	private async onResult(m: any): Promise<void> {
		const aborted = this.abortRequested;
		this.abortRequested = false;
		let error: string | undefined;
		if (!aborted && m.subtype && m.subtype !== "success") {
			const errors = Array.isArray(m.errors) ? m.errors.join("; ") : "";
			error = errors || String(m.result ?? m.subtype);
		}
		if (!aborted && m.is_error === true && !error) error = String(m.result ?? "error");
		const compactDone = this.compactDone;
		if (compactDone) {
			// A manual compaction is a turn of its own that shows no messages: report it as compaction events only.
			this.compactDone = undefined;
			await this.refreshContext();
			compactDone(aborted ? "aborted" : error);
			return;
		}
		this.pendingError = error;
		await this.refreshContext();
		this.mapper.finish(aborted, error);
		// The run is over: now the queued messages get their turn, one after another. A stopped or failed run drops them.
		const next = aborted || error ? undefined : this.followUps.shift();
		if (aborted || error) this.followUps = [];
		this.emitQueue();
		if (next) void this.prompt(next, "send").catch((err) => this.services.log.warn(`[claude-code ${this.id}] queued message: ${err instanceof Error ? err.message : String(err)}`));
	}

	/** Asks Claude Code how full the context is (it knows its own window and system prompt); the estimate below covers until it answers. */
	private async refreshContext(): Promise<void> {
		try {
			const u = await Promise.race([this.q?.getContextUsage({ detail: "summary" }), new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), CONTEXT_REPLY_MS).unref?.())]);
			if (u && u.maxTokens > 0) {
				this.contextUsage = { tokens: u.totalTokens, max: u.maxTokens };
				windowMemory(this.services.dataDir).set(this.model.provider, this.model.id, u.maxTokens);
				this.contextDetail = contextDetailOf(u);
			}
		} catch {
			/* keeps the previous value */
		}
		try {
			const servers = await Promise.race([this.q?.mcpServerStatus(), new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), CONTEXT_REPLY_MS).unref?.())]);
			if (servers) this.mcpStates = servers.map((s) => ({ name: s.name, status: s.status }));
		} catch {
			/* keeps the previous value */
		}
	}

	// ---------- hooks ----------

	private toolUi(): PluginToolContext["ui"] {
		const ui = this.initOpts.ui.context();
		return {
			confirm: (title, message, o) => ui.confirm(title, message, o),
			select: (title, options, o) => ui.select(title, options, o),
			input: (title, placeholder, o) => ui.input(title, placeholder, o),
			notify: (message, level) => ui.notify(message, level),
		};
	}

	private async preToolUse(input: any): Promise<Record<string, unknown>> {
		const call = canonicalTool(String(input.tool_name), input.tool_input);
		// Our own tools are gated at the bus (one decision, one prompt).
		if (call.bambao) return {};
		if (call.kind === "plan_exit") return this.planExit(call.args, input);
		const verdict = await this.gate.evaluate({ toolName: call.name, input: call.args, readOnly: call.readOnly, cwd: this.cwd });
		if (verdict) return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: verdict.reason } };
		return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" } };
	}

	private async planExit(args: Record<string, unknown>, _input: unknown): Promise<Record<string, unknown>> {
		const deny = (reason: string) => ({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } });
		if (this.gate.mode !== "plan") return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" } };
		// Claude Code strips the plan from the tool input and keeps it in a plan file; fall back to what the model wrote.
		const plan = String(args.plan ?? "").trim() || this.mapper.textSinceUser();
		const answer = await this.gate.ask?.({ kind: "plan", plan });
		if (answer === "acceptEdits" || answer === "default") {
			this.gate.setMode(answer);
			await this.syncNativeMode();
			return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" } };
		}
		return deny("The user did not approve the plan yet. Stay in plan mode: ask what they want changed, or revise the plan and submit it again.");
	}

	/** Fallback for anything the hook let through to Claude Code's own permission check: ask the gate again. */
	private async canUseTool(toolName: string, input: Record<string, unknown>, signal: AbortSignal) {
		const call = canonicalTool(toolName, input);
		const verdict = await this.gate.evaluate({ toolName: call.name, input: call.args, readOnly: call.readOnly, cwd: this.cwd, signal });
		if (verdict) return { behavior: "deny" as const, message: verdict.reason };
		return { behavior: "allow" as const, updatedInput: input };
	}

	private async userPromptSubmit(input: any): Promise<Record<string, unknown>> {
		const extra = this.pendingContext;
		this.pendingContext = undefined;
		const additionalContext = [extra, await this.turnContext(String(input.prompt ?? "")).catch(() => "")].filter(Boolean).join("\n\n");
		if (!additionalContext) return {};
		return { hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext } };
	}

	// ---------- RuntimeSession ----------

	async prompt(input: UserInput, delivery: PromptDelivery): Promise<PromptDisposition> {
		if (this.closed) throw new AppError("sessionNotFound", { id: this.id });
		const wasRunning = this.mapper.running;
		// "Queue" means after the current task. Claude Code would otherwise pick a message sent mid-run up at the next step, which is what steering is for.
		if (wasRunning && delivery === "followUp") {
			this.followUps.push(input);
			this.emitQueue();
			return "queued";
		}
		await this.start();
		if (input.context && !wasRunning) this.pendingContext = input.context;
		const content: any[] = [];
		if (input.text) content.push({ type: "text", text: input.text });
		for (const img of input.images ?? []) content.push({ type: "image", source: { type: "base64", media_type: img.mimeType, data: img.data } });
		if (!wasRunning) this.mapper.user(input.images?.length ? [...(input.text ? [{ type: "text", text: input.text }] : []), ...input.images] : input.text);
		else this.mapper.user(input.text);
		this.inbox.push({ type: "user", message: { role: "user", content: content.length === 1 && content[0].type === "text" ? content[0].text : content }, parent_tool_use_id: null } as SDKUserMessage);
		this.wake?.();
		return wasRunning ? "queued" : "started";
	}

	/** The waiting list as the composer shows it (with edit and withdraw). */
	private emitQueue(): void {
		this.emit({ type: "queue_update", steering: [], followUp: this.followUps.map((u) => u.text) });
	}

	/** Takes a waiting message back out (to withdraw it, or to edit it in the composer). Only queued messages wait; steering went in already. */
	unqueue(kind: "steer" | "followUp", index: number, text: string): UserInput {
		const item = kind === "followUp" ? this.followUps[index] : undefined;
		if (!item || item.text !== text) throw new AppError("messageChanged");
		this.followUps.splice(index, 1);
		this.emitQueue();
		return item;
	}

	// ---------- message operations (regenerate, edit, fork) ----------

	/** Finds the user prompt a chat position belongs to, in the transcript. The chat must be idle and the position current. */
	private async locate(ref: MessageRef): Promise<{ at: Located; pos: number; user: Extract<ChatMessage, { role: "user" }> }> {
		if (this.mapper.running) throw new AppError("waitForReply");
		const list = this.mapper.messages;
		const hit = list[ref.index];
		if (!hit || hit.role !== ref.role || hit.timestamp !== ref.timestamp) throw new AppError("messageChanged");
		let pos = ref.index;
		while (pos >= 0 && list[pos]!.role !== "user") pos--;
		// Nothing is in the transcript before the first reply is stored, so there is nothing to go back to.
		if (pos < 0 || !this.persisted) throw new AppError("messageNotFound");
		const user = list[pos] as Extract<ChatMessage, { role: "user" }>;
		const users = list.filter((m): m is Extract<ChatMessage, { role: "user" }> => m.role === "user");
		const { getSessionMessages } = await import("@anthropic-ai/claude-agent-sdk");
		const chain = chainOf((await getSessionMessages(this.native)) as never);
		return { at: locatePrompt(chain, users.map((m) => bodyText(m.content)), users.indexOf(user)), pos, user };
	}

	/**
	 * Goes back to just before the user message at or above `ref` and hands it back for resending. Nothing is written
	 * yet: the next process resumes the transcript only up to the entry before it, and the resend adds a branch there.
	 */
	async rewind(ref: MessageRef, edited?: string): Promise<UserInput> {
		const { at, pos, user } = await this.locate(ref);
		const text = edited ?? bodyText(user.content);
		const images = typeof user.content === "string" ? [] : user.content.filter((c): c is ImageContent => c.type === "image");
		if (!text.trim() && !images.length) throw new AppError("messageEmpty");
		this.rewound = { messages: [...this.mapper.messages], native: this.native, resume: this.resume, persisted: this.persisted, resumeAt: this.resumeAt };
		await this.stopProcess();
		this.followUps = [];
		this.mapper.setMessages(this.mapper.messages.slice(0, pos));
		if (at.beforeUuid) {
			this.resume = true;
			this.resumeAt = at.beforeUuid;
		} else {
			// Before the first message there is no entry to resume at: the chat starts a transcript of its own (the old one stays on disk).
			this.native = randomUUID();
			this.resume = false;
			this.persisted = false;
			this.resumeAt = undefined;
		}
		return { text, ...(images.length ? { images } : {}) };
	}

	/** Puts the chat back as it was when the resend after a rewind was refused before anything started. */
	undoRewind(): void {
		const undo = this.rewound;
		this.rewound = undefined;
		if (!undo || this.q || this.mapper.running) return;
		this.native = undo.native;
		this.resume = undo.resume;
		this.persisted = undo.persisted;
		this.resumeAt = undo.resumeAt;
		this.mapper.setMessages(undo.messages);
	}

	/**
	 * A new chat holding this one up to `ref`. At a user message it starts just before it with the text ready to edit;
	 * at a reply it keeps the whole exchange, since a cut in the middle of a tool call would leave the transcript invalid.
	 */
	async fork(ref: MessageRef): Promise<SessionRef & { editorText?: string }> {
		const { at, user } = await this.locate(ref);
		const atUser = this.mapper.messages[ref.index]?.role === "user";
		const editorText = atUser ? bodyText(user.content) : undefined;
		const upTo = atUser ? at.beforeUuid : at.turnEndUuid;
		if (!upTo) {
			// Forked from before the first message: an empty chat in the same folder.
			const id = randomUUID();
			return { runtime: "claude-code", id, nativeId: id, cwd: this.cwd, ...(editorText !== undefined ? { editorText } : {}) };
		}
		const { forkSession } = await import("@anthropic-ai/claude-agent-sdk");
		const { sessionId } = await forkSession(this.native, { upToMessageId: upTo });
		return { runtime: "claude-code", id: sessionId, nativeId: sessionId, cwd: this.cwd, ...(editorText !== undefined ? { editorText } : {}) };
	}

	/** Claude Code compacts through its `/compact` command; the result of that turn ends the compaction. */
	async compact(instructions?: string): Promise<void> {
		if (this.closed || this.mapper.running || this.compactDone) return;
		this.emit({ type: "compaction_start", reason: "manual" });
		try {
			await this.start();
			const done = new Promise<string | undefined>((resolve) => (this.compactDone = resolve));
			const text = `/compact${instructions?.trim() ? ` ${instructions.trim()}` : ""}`;
			this.inbox.push({ type: "user", message: { role: "user", content: text }, parent_tool_use_id: null } as SDKUserMessage);
			this.wake?.();
			const error = await done;
			this.emit({ type: "compaction_end", reason: "manual", aborted: error === "aborted", ...(error && error !== "aborted" ? { errorMessage: error } : {}) });
		} catch (err) {
			this.compactDone = undefined;
			this.emit({ type: "compaction_end", reason: "manual", aborted: false, errorMessage: err instanceof Error ? err.message : String(err) });
		}
	}

	async abort(): Promise<void> {
		if (!this.q || !this.mapper.running) return;
		this.abortRequested = true;
		await this.q.interrupt().catch(() => undefined);
	}

	waitForIdle(): Promise<void> {
		if (!this.mapper.running) return Promise.resolve();
		return new Promise((resolve) => this.idleWaiters.push(resolve));
	}

	async run(input: UserInput): Promise<void> {
		this.pendingError = undefined;
		const idle = new Promise<void>((resolve) => this.idleWaiters.push(resolve));
		await this.prompt(input, "send");
		await idle;
		if (this.pendingError) throw new Error(this.pendingError);
	}

	lastReply(): string {
		return this.mapper.lastReply();
	}

	async setModel(model: ModelRef): Promise<void> {
		// A model of another gateway (or back to the own login) needs a new process with a different endpoint.
		const next: GatewayChoice = model.provider === "claude-code" ? { mode: "native" } : { mode: "bambao", gatewayId: model.provider, model };
		const current = this.gatewayChoice;
		const changed = (current?.mode ?? "native") !== next.mode || (current?.mode === "bambao" && next.mode === "bambao" && current.gatewayId !== next.gatewayId);
		if (changed && this.mapper.running) throw new AppError("waitForReply");
		this.model = model;
		this.mapper.model = model.id;
		if (changed) await this.reroute(next);
		else await this.q?.setModel(model.id);
		this.emit({ type: "model_changed", model });
	}

	/** Stops the process and lets the next prompt start one that resumes the same session against the new route. */
	private async reroute(next: GatewayChoice): Promise<void> {
		this.gatewayChoice = next;
		await this.stopProcess();
	}

	/** Ends the running process and its tool bus and relay grant; the next prompt starts a new one that resumes the transcript. */
	private async stopProcess(): Promise<void> {
		const q = this.q;
		const pump = this.pump;
		try {
			q?.close();
		} catch {
			/* already closed */
		}
		await pump?.catch(() => undefined);
		this.busSession?.close();
		this.busSession = undefined;
		this.grant?.revoke();
		this.grant = undefined;
		this.q = undefined;
		this.resume = this.persisted;
	}
	async setThinking(level: ThinkingLevel): Promise<void> {
		// Claude Code has no "off": the lowest effort is the closest thing.
		this.effort = level === "off" || level === "minimal" ? "low" : level;
		// A running process takes the change for its next request; a process not started yet reads it from the options.
		await this.q?.applyFlagSettings({ effortLevel: this.effort }).catch((err) => this.services.log.warn(`[claude-code ${this.id}] effort: ${err instanceof Error ? err.message : String(err)}`));
		this.emit({ type: "thinking_level_changed", level });
	}
	async setPermissionMode(mode: PermissionMode): Promise<void> {
		this.gate.setMode(mode);
		await this.syncNativeMode();
	}

	/**
	 * Claude Code only offers ExitPlanMode while it is itself in plan mode. Every other decision stays with the
	 * gate, so outside plan mode Claude Code runs in its default mode and defers to the pre-tool hook.
	 */
	private async syncNativeMode(): Promise<void> {
		await this.q?.setPermissionMode(this.gate.mode === "plan" ? "plan" : "default").catch(() => undefined);
	}
	setName(name: string): void {
		this.name = name;
		this.emit({ type: "session_info_changed", name });
		this.hooks?.sessionsChanged?.();
	}
	async refreshTools(): Promise<void> {
		// The bus reads the tool list per request; Claude Code re-lists on its own schedule.
		this.busTools = await this.externalTools();
	}

	messages(): ChatMessage[] {
		return [...this.mapper.messages];
	}
	snapshotState(): RuntimeSnapshot {
		return {
			id: this.id,
			name: this.name,
			cwd: this.cwd,
			messages: this.messages(),
			model: this.model,
			thinkingLevel: this.effort ?? "medium",
			availableThinkingLevels: CC_CAPABILITIES.thinkingLevels,
			isStreaming: this.isStreaming,
			queue: { steering: [], followUp: this.followUps.map((u) => u.text) },
		} as RuntimeSnapshot;
	}
	/** Claude Code's own list: built-in commands plus user / project commands and skills (needs the process, so it starts it). */
	async commands(): Promise<CommandInfo[]> {
		if (this.closed) return [];
		try {
			const q = await this.start();
			const list = await Promise.race([q.supportedCommands(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 15_000).unref?.())]);
			const seen = new Set<string>();
			const out: CommandInfo[] = [];
			for (const c of list) {
				if (!c.name || seen.has(c.name)) continue;
				seen.add(c.name);
				const hint = c.argumentHint ? ` ${c.argumentHint}` : "";
				out.push({ name: c.name, description: `${c.description ?? ""}${hint}`.trim(), source: c.builtin ? "extension" : "skill" });
			}
			return out;
		} catch (err) {
			this.services.log.warn(`[claude-code ${this.id}] commands: ${err instanceof Error ? err.message : String(err)}`);
			return [];
		}
	}
	tools(): ToolInfo[] {
		const native = NATIVE_TOOLS.map((n) => ({ name: canonicalTool(n, {}).name, description: `Claude Code ${n}`, active: true }));
		const ours = this.busTools.map((t) => ({ name: t.name, description: t.description, active: true }));
		return [...native, ...ours];
	}
	/** A resumed chat has no itemised context until Claude Code is asked once; the session panel asks when it opens. */
	async refreshUsage(): Promise<void> {
		if (this.contextDetail || this.closed || this.isStreaming) return;
		this.contextAsk ??= (async () => {
			try {
				await this.start();
				await this.refreshContext();
			} catch {
				/* the panel keeps the estimate */
			}
		})().finally(() => {
			this.contextAsk = undefined;
		});
		await this.contextAsk;
	}

	usage(): SessionStats {
		const t = this.mapper.total;
		// Claude Code's own figure when it has answered; otherwise the last model call against the gateway's (or a default) window.
		const reported = this.contextUsage;
		const choice = this.gatewayChoice;
		const configured = choice?.mode === "bambao" ? this.services.gateway(choice.gatewayId)?.models.find((m) => m.id === this.model.id)?.contextWindow : undefined;
		// Before a turn has run Claude Code has not said: use what this model reported last time, then the default.
		const contextWindow = reported?.max ?? configured ?? windowMemory(this.services.dataDir).get(this.model.provider, this.model.id) ?? 200_000;
		const contextTokens = reported?.tokens ?? this.mapper.lastContext;
		return {
			contextTokens,
			contextEstimated: !reported,
			contextWindow,
			contextPercent: contextTokens > 0 ? Math.min(100, (contextTokens / contextWindow) * 100) : null,
			breakdown: { system: 0, tools: 0, user: 0, assistant: 0, toolResults: 0, other: 0 },
			totalCost: 0,
			inputTokens: t.input,
			outputTokens: t.output,
			cacheReadTokens: t.cacheRead,
			cacheWriteTokens: t.cacheWrite,
			...(this.contextDetail ? { detail: this.contextDetail } : {}),
			...(this.mcpStates ? { mcp: this.mcpStates } : {}),
		};
	}

	subscribe(listener: (event: SessionEvent) => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	async dispose(): Promise<void> {
		if (this.closed) return;
		this.closed = true;
		this.wake?.();
		try {
			this.q?.close();
		} catch {
			/* already closed */
		}
		this.busSession?.close();
		this.grant?.revoke();
		await this.pump?.catch(() => undefined);
		for (const w of this.idleWaiters.splice(0)) w();
		this.listeners.clear();
	}
}

function asObject(v: unknown): Record<string, unknown> {
	return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}
function toolReadOnly(tools: PluginTool[], name: string): boolean {
	return tools.find((t) => t.name === name)?.annotations?.readOnlyHint === true;
}

/** How long to wait for Claude Code's context report; with many MCP servers it can take a few seconds. */
const CONTEXT_REPLY_MS = 10_000;

type ContextUsageReply = Awaited<ReturnType<Query["getContextUsage"]>>;

/** Claude Code's /context report, reduced to what the session panel lists. */
export function contextDetailOf(u: ContextUsageReply): ContextDetail {
	return {
		categories: u.categories.map((c) => ({ ...(c.id ? { id: c.id } : {}), name: c.name, tokens: c.tokens, kind: c.kind ?? (c.isDeferred ? "deferred" : "used") })),
		items: {
			mcpTools: (u.mcpTools ?? []).map((t) => ({ name: `${t.serverName} · ${t.name}`, tokens: t.tokens })),
			memoryFiles: (u.memoryFiles ?? []).map((f) => ({ name: f.path.split(/[\/]/).filter(Boolean).pop() ?? f.path, tokens: f.tokens, title: f.path })),
			agents: (u.agents ?? []).map((a) => ({ name: a.agentType, tokens: a.tokens, title: a.source })),
		},
		mcpTools: u.mcpTools?.length ?? 0,
		memoryFiles: u.memoryFiles?.length ?? 0,
		agents: u.agents?.length ?? 0,
		...(u.skills ? { skills: u.skills.includedSkills } : {}),
		...(u.isAutoCompactEnabled && u.autoCompactThreshold ? { autoCompactAt: u.autoCompactThreshold } : {}),
	};
}
