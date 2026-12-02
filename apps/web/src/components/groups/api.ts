import { useCallback, useEffect, useState } from "react";
import type { ModelRef } from "@bambao/protocol";
import { onPluginChange, pluginCall } from "../../lib/store.ts";

/** Mirrors plugins/groups/src/types.ts; the plugin is the source of truth. */
export interface Bot {
	id: string;
	name: string;
	avatar: string;
	intro: string;
	persona: string;
	model?: ModelRef;
	runtime?: BotRuntime;
	preset?: string;
	createdAt: number;
}

export type BotRuntime = "pi" | "claude-code" | "codex";
export type GroupMode = "host" | "all";
export type GroupAccess = "readonly" | "edits" | "full";
export type Speaker = { kind: "user" } | { kind: "bot"; botId: string } | { kind: "system" };

export interface Group {
	id: string;
	name: string;
	topic: string;
	members: string[];
	mode: GroupMode;
	access: GroupAccess;
	network?: boolean;
	mcp?: boolean;
	maxHops: number;
	archived?: boolean;
	sessions: Record<string, string>;
	createdAt: number;
	updatedAt: number;
}

export interface GroupSummary extends Group {
	last: { from: Speaker; text: string; at: number } | null;
	running: boolean;
}

export interface GroupMessage {
	id: string;
	seq: number;
	at: number;
	from: Speaker;
	text: string;
	mentions?: string[];
	sessionId?: string;
	status?: "error" | "aborted";
}

export interface RunningState {
	botId: string;
	startedAt: number;
	queue: string[];
	draft?: { text: string; tool?: string };
}

export interface GroupTemplate {
	id: string;
	name: string;
	topic: string;
	presets: string[];
	mode: GroupMode;
}

export interface GroupsList {
	groups: GroupSummary[];
	bots: Bot[];
	templates: GroupTemplate[];
}

export interface GroupDetail {
	group: Group;
	messages: GroupMessage[];
	running: RunningState | null;
	dir: string;
}

export const PLUGIN = "groups";

export const groupsApi = {
	list: () => pluginCall<GroupsList>(PLUGIN, "list"),
	get: (id: string) => pluginCall<GroupDetail>(PLUGIN, "get", { id }),
	create: (input: { name?: string; topic?: string; members?: string[]; mode?: GroupMode; template?: string }) => pluginCall<{ group: Group }>(PLUGIN, "create", { ...input }),
	update: (id: string, patch: Partial<Pick<Group, "name" | "topic" | "members" | "mode" | "access" | "network" | "mcp" | "maxHops" | "archived">>) => pluginCall<{ group: Group }>(PLUGIN, "update", { id, ...patch }),
	remove: (id: string) => pluginCall<{ ok: boolean }>(PLUGIN, "remove", { id }),
	send: (id: string, text: string) => pluginCall<{ message: GroupMessage }>(PLUGIN, "send", { id, text }),
	stop: (id: string) => pluginCall<{ ok: boolean }>(PLUGIN, "stop", { id }),
	clear: (id: string) => pluginCall<{ ok: boolean }>(PLUGIN, "clear", { id }),
	exportGroup: (id: string, format: "json" | "markdown") => pluginCall<{ filename: string; content: string }>(PLUGIN, "export", { id, format }),
	importGroup: (data: string) => pluginCall<{ group: Group }>(PLUGIN, "import", { data }),
	forward: (from: string, seq: number, to: string, respond: boolean) => pluginCall<{ message: GroupMessage }>(PLUGIN, "forward", { from, seq, to, respond }),
	saveBot: (bot: Partial<Bot>) => pluginCall<{ bot: Bot }>(PLUGIN, "bot.save", { bot }),
	removeBot: (id: string) => pluginCall<{ ok: boolean }>(PLUGIN, "bot.remove", { id }),
};

/** Fetches with `load` now and every time the groups plugin reports a change. */
export function useGroupsData<T>(load: () => Promise<T | undefined>, deps: readonly unknown[]): { data: T | undefined; reload: () => void } {
	const [data, setData] = useState<T | undefined>(undefined);
	// eslint-disable-next-line react-hooks/exhaustive-deps
	const run = useCallback(load, deps);
	const reload = useCallback(() => {
		void run().then((d) => d !== undefined && setData(d));
	}, [run]);
	useEffect(() => {
		let live = true;
		const fetch = () => void run().then((d) => live && d !== undefined && setData(d));
		fetch();
		const off = onPluginChange(PLUGIN, fetch);
		return () => {
			live = false;
			off();
		};
	}, [run]);
	return { data, reload };
}

export const botById = (bots: readonly Bot[], id: string): Bot | undefined => bots.find((b) => b.id === id);

/** Offers `content` to the user as a file download. */
export function downloadText(filename: string, content: string, type = "text/plain"): void {
	const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
	const a = document.createElement("a");
	a.href = url;
	a.download = filename.replace(/[\/:*?"<>|]/g, "_");
	a.click();
	URL.revokeObjectURL(url);
}
