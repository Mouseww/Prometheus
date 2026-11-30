export type DiffRow = { kind: "hunk"; label: string } | { kind: "add" | "del" | "ctx"; old?: number; now?: number; text: string };

/** The diff without git's own header lines: hunks (with the function they sit in), and numbered lines. */
export function parseDiff(text: string): { rows: DiffRow[]; created: boolean; removed: boolean } {
	const rows: DiffRow[] = [];
	let old = 0;
	let now = 0;
	let inHunk = false;
	const created = /^new file mode/m.test(text) || /^--- \/dev\/null/m.test(text);
	const removed = /^deleted file mode/m.test(text) || /^\+\+\+ \/dev\/null/m.test(text);
	const lines = text.split("\n");
	// The text ends with a newline, so the last element is empty and is not a line of the file.
	if (lines.at(-1) === "") lines.pop();
	for (const line of lines) {
		const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?(.*)$/.exec(line);
		if (hunk) {
			old = Number(hunk[1]);
			now = Number(hunk[2]);
			inHunk = true;
			rows.push({ kind: "hunk", label: hunk[3] ?? "" });
			continue;
		}
		if (!inHunk || line.startsWith("\\")) continue;
		if (line.startsWith("+")) rows.push({ kind: "add", now: now++, text: line.slice(1) });
		else if (line.startsWith("-")) rows.push({ kind: "del", old: old++, text: line.slice(1) });
		else rows.push({ kind: "ctx", old: old++, now: now++, text: line.slice(1) });
	}
	return { rows, created, removed };
}

