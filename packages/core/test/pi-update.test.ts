import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newestInMajor, PI_MAJOR, PI_PACKAGE, piUpdateInfo } from "../src/agent/pi/pi-update.ts";

describe("PI update check", () => {
	it("follows the major line of the dependency range", () => {
		const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { dependencies: Record<string, string> };
		const range = pkg.dependencies[PI_PACKAGE] ?? "";
		expect(range).toMatch(/^\^\d+\.\d+\.\d+$/);
		expect(Number(range.slice(1).split(".")[0])).toBe(PI_MAJOR);
	});

	it("picks the newest release of the major, skipping pre-releases and other majors", () => {
		expect(newestInMajor(["1.2.0", "1.10.0", "1.9.3", "1.11.0-beta.1", "2.0.0"], 1)).toBe("1.10.0");
		expect(newestInMajor(["2.0.0"], 1)).toBeUndefined();
	});

	it("reports an update when a newer compatible release exists", async () => {
		const versions = async () => ["1.7.0", "1.8.2", "2.1.0"];
		expect(await piUpdateInfo({ current: "1.7.0", managed: true, versions })).toEqual({ major: 1, managed: true, current: "1.7.0", latest: "1.8.2", updateAvailable: true });
		expect(await piUpdateInfo({ current: "1.8.2", managed: false, versions })).toMatchObject({ latest: "1.8.2", updateAvailable: false });
		expect(await piUpdateInfo({ current: undefined, managed: true, versions })).toMatchObject({ latest: "1.8.2", updateAvailable: true });
	});

	it("keeps the current version when the registry cannot be reached", async () => {
		const info = await piUpdateInfo({ current: "1.7.0", managed: true, versions: async () => Promise.reject(new Error("offline")) });
		expect(info).toEqual({ major: 1, managed: true, current: "1.7.0", updateAvailable: false, error: "offline" });
	});
});
