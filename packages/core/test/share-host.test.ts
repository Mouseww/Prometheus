import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Caller } from "@prometheus/protocol";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrometheusHost } from "../src/host.ts";

const AGENT_DIR_ENV = "PI_CODING_AGENT_DIR";
type Live = Map<string, { gate: { mode: string } }>;

describe("a share guest through the host", () => {
	let root: string;
	let proj: string;
	let other: string;
	let host: PrometheusHost;
	let previous: string | undefined;

	beforeAll(async () => {
		root = await mkdtemp(join(tmpdir(), "prometheus-share-"));
		proj = join(root, "proj");
		other = join(root, "other");
		await mkdir(proj);
		await mkdir(other);
		await mkdir(join(root, "data"));
		await writeFile(join(proj, "notes.txt"), "hello");
		await writeFile(join(root, "secret.txt"), "nope");
		previous = process.env[AGENT_DIR_ENV];
		process.env[AGENT_DIR_ENV] = join(root, "agent");
		host = await PrometheusHost.create({
			dataDir: join(root, "data"),
			cwd: proj,
			listener: { event: () => {}, uiRequest: () => {}, uiResolved: () => {}, sessionsChanged: () => {}, gatewaysChanged: () => {}, pluginsChanged: () => {}, pluginNotify: () => {} },
		});
	}, 60_000);

	afterAll(async () => {
		await host?.dispose();
		if (previous === undefined) delete process.env[AGENT_DIR_ENV];
		else process.env[AGENT_DIR_ENV] = previous;
		if (root) await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	});

	async function guestFor(level: "view" | "chat" | "operate"): Promise<{ guest: Caller; grantId: string; mine: string; theirs: string }> {
		const mine = (await host.call("session.create", { cwd: proj })).id;
		const theirs = (await host.call("session.create", { cwd: other })).id;
		const workspace = (await host.call("workspace.list", {})).find((w) => w.path === proj);
		if (!workspace) throw new Error("workspace missing");
		const { grant, token } = await host.call("share.create", { label: "小王", scope: { kind: "workspace", workspaceId: workspace.id }, level, maxMode: "acceptEdits" });
		const identity = host.shares.identityFor(token);
		if (!identity) throw new Error("token did not verify");
		return { guest: { identity }, grantId: grant.id, mine, theirs };
	}

	it("refuses a share for something that does not exist", async () => {
		await expect(host.call("share.create", { label: "a", scope: { kind: "workspace", workspaceId: "nope" }, level: "view", maxMode: "default" })).rejects.toMatchObject({ code: "shareInvalid" });
		await expect(host.call("share.create", { label: "a", scope: { kind: "session", sessionId: "nope" }, level: "view", maxMode: "default" })).rejects.toMatchObject({ code: "shareInvalid" });
	});

	it("shows the guest only its workspace, its sessions and its files", async () => {
		const { guest, grantId, mine, theirs } = await guestFor("view");
		// Chats without a message are not listed yet, so the filter is checked on a list that holds both.
		expect(host.shares.filterResult(grantId, "session.list", [{ id: mine }, { id: theirs }])).toEqual([{ id: mine }]);
		expect((await host.call("session.list", {}, guest)).map((s) => s.id)).not.toContain(theirs);
		expect((await host.call("workspace.list", {}, guest)).map((w) => w.path)).toEqual([proj]);
		await expect(host.call("session.open", { sessionId: theirs }, guest)).rejects.toMatchObject({ code: "shareOutOfScope" });
		await expect(host.call("file.read", { sessionId: mine, path: "notes.txt", offset: 0, length: 10 }, guest)).resolves.toMatchObject({ size: 5 });
		await expect(host.call("file.read", { sessionId: mine, path: "../secret.txt", offset: 0, length: 10 }, guest)).rejects.toMatchObject({ code: "fileNotFound" });
		await expect(host.call("chat.abort", { sessionId: mine }, guest)).rejects.toMatchObject({ code: "shareForbidden" });
		await expect(host.call("settings.set", {} as never, guest)).rejects.toMatchObject({ code: "shareForbidden" });
		await expect(host.call("message.fork", { sessionId: mine } as never, guest)).rejects.toMatchObject({ code: "shareForbidden" });
	});

	it("lets a chat guest start a chat in the workspace, owned by nobody and capped at its ceiling", async () => {
		const { guest } = await guestFor("chat");
		await expect(host.call("session.create", { cwd: other }, guest)).rejects.toMatchObject({ code: "shareOutOfScope" });
		const snap = await host.call("session.create", { cwd: proj }, guest);
		const live = (host as unknown as { live: Live }).live.get(snap.id);
		expect(["default", "acceptEdits", "plan"]).toContain(live?.gate.mode);
	});

	it("will not let a guest drive a session the owner runs in auto mode", async () => {
		const { guest, mine } = await guestFor("chat");
		await host.call("permission.set", { sessionId: mine, mode: "auto" });
		await expect(host.call("chat.prompt", { sessionId: mine, text: "rm -rf" }, guest)).rejects.toMatchObject({ code: "shareModeTooHigh" });
	});

	it("applies a downgrade and a revoke to the very next call", async () => {
		const { guest, grantId, mine } = await guestFor("operate");
		await expect(host.call("permission.set", { sessionId: mine, mode: "acceptEdits" }, guest)).resolves.toBeDefined();
		await host.call("share.update", { id: grantId, level: "view" });
		await expect(host.call("permission.set", { sessionId: mine, mode: "default" }, guest)).rejects.toMatchObject({ code: "shareForbidden" });
		await host.call("share.update", { id: grantId, status: "paused" });
		await expect(host.call("session.list", {}, guest)).rejects.toMatchObject({ code: "shareRevoked" });
		await host.call("share.update", { id: grantId, status: "active" });
		await expect(host.call("session.list", {}, guest)).resolves.toBeDefined();
		await host.call("share.revoke", { id: grantId });
		await expect(host.call("session.list", {}, guest)).rejects.toMatchObject({ code: "shareRevoked" });
		expect(host.shares.maySee(grantId, mine)).toBe(false);
	});

	it("tells a guest its own grant, and nobody else", async () => {
		const { guest, grantId } = await guestFor("chat");
		await expect(host.call("share.whoami", {}, guest)).resolves.toMatchObject({ id: grantId, level: "chat", label: "小王" });
		await expect(host.call("share.whoami", {})).rejects.toMatchObject({ code: "shareForbidden" });
		await host.call("share.revoke", { id: grantId });
		await expect(host.call("share.whoami", {}, guest)).rejects.toMatchObject({ code: "shareRevoked" });
	});

	it("answers the server's questions about what a guest may see and answer", async () => {
		const { grantId, mine, theirs } = await guestFor("chat");
		expect(host.shares.maySee(grantId, mine)).toBe(true);
		expect(host.shares.maySee(grantId, theirs)).toBe(false);
		expect(host.shares.mayRespond(grantId, mine)).toBe(false);
		await host.call("share.update", { id: grantId, level: "operate" });
		expect(host.shares.mayRespond(grantId, mine)).toBe(true);
	});
});
