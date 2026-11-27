import { describe, expect, it } from "vitest";
import { actors, mayReceive } from "../src/auth.ts";

const guest = (grantId: string) => ({ userId: `share:${grantId}`, share: { grantId } });

describe("actors", () => {
	const clients = [
		{ name: "machine", authed: true },
		{ name: "guest-op", authed: true, identity: guest("a") },
		{ name: "guest-view", authed: true, identity: guest("b") },
		{ name: "pending", authed: false },
	];
	it("sends permission requests to local clients and to guests whose grant may answer", () => {
		expect(actors(clients, (id) => id === "a").map((c) => c.name)).toEqual(["machine", "guest-op"]);
	});
	it("never admits a guest without a grant check", () => {
		expect(actors(clients).map((c) => c.name)).toEqual(["machine"]);
	});
});

describe("mayReceive", () => {
	it("lets the machine's own user see every frame", () => {
		expect(mayReceive(undefined, "s1", "event", () => false)).toBe(true);
	});
	it("limits a guest to its scope, and to session-list changes for frames about no session", () => {
		const id = guest("a");
		expect(mayReceive(id, "s1", "event", (g, s) => g === "a" && s === "s1")).toBe(true);
		expect(mayReceive(id, "s2", "event", (g, s) => g === "a" && s === "s1")).toBe(false);
		expect(mayReceive(id, undefined, "sessions.changed", () => false)).toBe(true);
		expect(mayReceive(id, undefined, "plugins.changed", () => false)).toBe(false);
	});
});
