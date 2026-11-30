import { describe, expect, it } from "vitest";
import { parseDiff } from "../src/lib/diffParse.ts";

const modified = ["diff --git a/x.ts b/x.ts", "index 1..2 100644", "--- a/x.ts", "+++ b/x.ts", "@@ -10,3 +10,4 @@ function go()", " keep", "-old", "+new", "+more", " tail", ""].join("\n");
const created = ["diff --git a/n.txt b/n.txt", "new file mode 100644", "index 0000000..ab", "--- /dev/null", "+++ b/n.txt", "@@ -0,0 +1,2 @@", "+one", "+two", ""].join("\n");

describe("parseDiff", () => {
	it("drops git's header and numbers both sides", () => {
		const { rows, created: isNew } = parseDiff(modified);
		expect(isNew).toBe(false);
		expect(rows[0]).toEqual({ kind: "hunk", label: "function go()" });
		expect(rows.slice(1)).toEqual([
			{ kind: "ctx", old: 10, now: 10, text: "keep" },
			{ kind: "del", old: 11, text: "old" },
			{ kind: "add", now: 11, text: "new" },
			{ kind: "add", now: 12, text: "more" },
			{ kind: "ctx", old: 12, now: 13, text: "tail" },
		]);
	});
	it("recognises a new file and does not count the trailing newline as a line", () => {
		const { rows, created: isNew } = parseDiff(created);
		expect(isNew).toBe(true);
		expect(rows.filter((r) => r.kind === "add")).toHaveLength(2);
	});
});
