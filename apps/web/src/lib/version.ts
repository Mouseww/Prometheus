/** Splits `1.2.3-preview.4+build` into its numeric core and its pre-release identifiers. */
function parse(v: string): { core: number[]; pre: string[] } {
	const [main = "", ...rest] = v.replace(/^v/, "").split("+")[0]!.split("-");
	return { core: main.split(".").map((n) => Number.parseInt(n, 10) || 0), pre: rest.length ? rest.join("-").split(".") : [] };
}

/** True for `1.2.3-preview.1` style versions: published to the preview channel only. */
export function isPrerelease(v: string): boolean {
	return parse(v).pre.length > 0;
}

/** semver order: `1.2.3` is newer than `1.2.0`, and a release is newer than its own pre-releases (`1.2.0` > `1.2.0-preview.3`). */
export function isNewer(candidate: string, current: string): boolean {
	const a = parse(candidate);
	const b = parse(current);
	for (let i = 0; i < Math.max(a.core.length, b.core.length); i++) {
		const d = (a.core[i] ?? 0) - (b.core[i] ?? 0);
		if (d !== 0) return d > 0;
	}
	if (!a.pre.length || !b.pre.length) return !a.pre.length && b.pre.length > 0;
	for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
		const x = a.pre[i];
		const y = b.pre[i];
		if (x === undefined) return false;
		if (y === undefined) return true;
		const nx = /^\d+$/.test(x);
		const ny = /^\d+$/.test(y);
		if (nx && ny) {
			if (Number(x) !== Number(y)) return Number(x) > Number(y);
		} else if (nx !== ny) return ny;
		else if (x !== y) return x > y;
	}
	return false;
}
