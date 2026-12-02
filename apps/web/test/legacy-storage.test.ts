import { describe, expect, it } from "vitest";
import { moveLegacyKeys } from "../src/lib/legacy-storage.ts";

function fakeStore(initial: Record<string, string>) {
	const map = new Map(Object.entries(initial));
	return {
		map,
		get length() {
			return map.size;
		},
		key: (i: number) => [...map.keys()][i] ?? null,
		getItem: (k: string) => map.get(k) ?? null,
		setItem: (k: string, v: string) => void map.set(k, v),
		removeItem: (k: string) => void map.delete(k),
	};
}

describe("moveLegacyKeys", () => {
	it("moves every prometheus.* key to bambao.* and leaves the rest", () => {
		const s = fakeStore({ "prometheus.prefs": "{}", "prometheus.token": "t", other: "x" });
		expect(moveLegacyKeys(s)).toBe(2);
		expect(Object.fromEntries(s.map)).toEqual({ "bambao.prefs": "{}", "bambao.token": "t", other: "x" });
	});
	it("keeps the new value when both exist, and is a no-op the second time", () => {
		const s = fakeStore({ "prometheus.prefs": "old", "bambao.prefs": "new" });
		moveLegacyKeys(s);
		expect(s.map.get("bambao.prefs")).toBe("new");
		expect(s.map.has("prometheus.prefs")).toBe(false);
		expect(moveLegacyKeys(s)).toBe(0);
	});
});
