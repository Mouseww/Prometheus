import type { ServerFrame } from "@prometheus/protocol";
import { describe, expect, it, vi } from "vitest";
import type { ShareGrantView } from "@prometheus/protocol";
import { decodeCredential, encodeCredential, modesFor, normalizeAddress, settingsLocked } from "../src/lib/share.ts";

const noop = () => undefined;
vi.stubGlobal("window", { matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop }), addEventListener: noop, removeEventListener: noop, innerWidth: 1200 });
vi.stubGlobal("localStorage", { getItem: () => null, setItem: noop, removeItem: noop });
vi.stubGlobal("document", {
	documentElement: { classList: { add: noop, remove: noop, toggle: noop }, style: { setProperty: noop }, dataset: {} },
	querySelector: () => ({ setAttribute: noop }),
	createElement: () => ({ setAttribute: noop }),
	head: { append: noop },
	addEventListener: noop,
	removeEventListener: noop,
	visibilityState: "visible",
});
// i18n reads browser globals while loading, so these are imported after the stubs exist.
const { PrometheusClient, sessionOf } = await import("../src/lib/client.ts");
const { parseSaved, withShare } = await import("../src/lib/remotes.ts");
const { nextPermissionMode } = await import("../src/components/PermissionPicker.tsx");

/** Same string as apps/web/test/share.test.ts and the core decoder test. */
const REFERENCE_CREDENTIAL =
	"prometheus-share:eyJ2IjoxLCJ1cmwiOiJodHRwczovL-a1i-ivlS5leGFtcGxlLmNvbSIsInQiOiJwc2hhcmUuMDEyMzQ1Njc4OWFiY2RlZi5BQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBIn0";

const token = `pshare.0123456789abcdef.${"A".repeat(43)}`;
const target = (host: string) => ({ wsUrl: `ws://${host}/ws`, httpBase: `http://${host}`, label: host });

describe("guest credential handling", () => {
	it("decodes what the owner's dialog writes, keyed by grant id", () => {
		expect(decodeCredential(encodeCredential("http://10.0.0.5:7421/", token))).toEqual({ url: "http://10.0.0.5:7421", token, grantId: "0123456789abcdef" });
		expect(decodeCredential(REFERENCE_CREDENTIAL)).toEqual({ url: "https://xn--0zwm56d.example.com", token, grantId: "0123456789abcdef" });
	});

	it("rejects junk, foreign schemes and malformed tokens", () => {
		for (const bad of ["", "hello", "prometheus-share:%%%", encodeCredential("file:///x", token), encodeCredential("https://x", "pshare.nothex.abc")]) {
			expect(decodeCredential(bad), bad).toBeUndefined();
		}
	});

	it("normalizes a new address to its origin", () => {
		expect(normalizeAddress(" https://abc.trycloudflare.com/path ")).toBe("https://abc.trycloudflare.com");
		expect(normalizeAddress("javascript:alert(1)")).toBeUndefined();
		expect(normalizeAddress("not a url")).toBeUndefined();
	});

	it("keeps one saved entry per grant and drops malformed storage", () => {
		const a = { id: "g1", name: "A", url: "http://a", token: "t1" };
		expect(withShare([a], { ...a, url: "http://b" })).toEqual([{ ...a, url: "http://b" }]);
		expect(parseSaved("not json")).toEqual([]);
		expect(parseSaved(JSON.stringify([a, { id: 1 }, null]))).toEqual([a]);
	});
});

describe("session routing on the main client", () => {
	it("finds the session a request is about", () => {
		expect(sessionOf({ sessionId: "s1", text: "x" })).toBe("s1");
		expect(sessionOf({})).toBeUndefined();
		expect(sessionOf(undefined)).toBeUndefined();
		expect(sessionOf({ sessionId: 5 })).toBeUndefined();
	});

	it("sends a shared session's requests and subscriptions to the owning client, everything else stays", async () => {
		const main = new PrometheusClient(target("home"));
		const remote = new PrometheusClient(target("owner"));
		const calls: string[] = [];
		remote.rpc = (async (method: string, params: unknown) => {
			calls.push(`${method}:${sessionOf(params)}`);
			return "from-remote";
		}) as PrometheusClient["rpc"];
		remote.subscribe = (id: string) => void calls.push(`subscribe:${id}`);
		main.router = { clientFor: (id) => (id === "shared" ? remote : undefined) };

		expect(main.clientFor("shared")).toBe(remote);
		expect(main.clientFor("mine")).toBe(main);
		expect(main.clientFor(undefined)).toBe(main);
		await expect(main.rpc("session.open", { sessionId: "shared" })).resolves.toBe("from-remote");
		main.subscribe("shared");
		expect(calls).toEqual(["session.open:shared", "subscribe:shared"]);
	});

	it("relays another backend's frames to the main client's listeners", () => {
		const main = new PrometheusClient(target("home"));
		const seen: ServerFrame[] = [];
		main.onFrame((f) => seen.push(f));
		const frame: ServerFrame = { type: "ui.resolved", sessionId: "shared", requestId: "r1" };
		main.relay(frame);
		expect(seen).toEqual([frame]);
	});
});

describe("settings of a shared chat", () => {
	const grant = (level: ShareGrantView["level"], maxMode: ShareGrantView["maxMode"] = "default") =>
		({ id: "g", label: "x", scope: { kind: "workspace", workspaceId: "w" }, level, maxMode, status: "active", createdAt: 0 }) as ShareGrantView;

	it("locks model, thinking and mode below the operate level, never for our own chats", () => {
		expect(settingsLocked(undefined)).toBe(false);
		expect(settingsLocked(grant("view"))).toBe(true);
		expect(settingsLocked(grant("chat"))).toBe(true);
		expect(settingsLocked(grant("operate"))).toBe(false);
	});

	it("offers only the modes within the owner's ceiling", () => {
		expect(modesFor(undefined)).toContain("bypassPermissions");
		expect(modesFor(grant("chat", "acceptEdits"))).toEqual([]);
		expect([...modesFor(grant("operate"))].sort()).toEqual(["default", "plan"]);
		expect([...modesFor(grant("operate", "acceptEdits"))].sort()).toEqual(["acceptEdits", "default", "plan"]);
	});

	it("cycles Shift+Tab within the allowed modes and stays put when none are", () => {
		const allowed = modesFor(grant("operate", "acceptEdits"));
		const seen = new Set<string>();
		let mode = nextPermissionMode("default", allowed);
		for (let i = 0; i < 6; i++, mode = nextPermissionMode(mode, allowed)) seen.add(mode);
		expect([...seen].sort()).toEqual(["acceptEdits", "default", "plan"]);
		expect(nextPermissionMode("auto", allowed)).toBe(allowed[0]);
		expect(nextPermissionMode("default", [])).toBe("default");
	});
});
