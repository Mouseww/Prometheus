// A tool's JSON Schema in the plain form Antigravity's `parameters` takes (Google's OpenAPI-style Schema): local $refs
// inlined, allOf merged, a union cut to its first non-null member, `const` as a one-value enum, type arrays as nullable,
// and only the keywords Google's Schema has. Antigravity turns a request away over anything else; magpie does the same.
type Json = Record<string, unknown>;

const KEPT = new Set(["description", "nullable", "pattern", "format", "minimum", "maximum", "minLength", "maxLength", "minItems", "maxItems", "minProperties", "maxProperties", "propertyOrdering", "title", "default"]);
const MAX_DEPTH = 32;

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

function pointer(root: Json, ref: string): unknown {
	if (ref === "#") return root;
	if (!ref.startsWith("#/")) return undefined;
	let cur: unknown = root;
	for (const raw of ref.slice(2).split("/")) {
		const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
		cur = Array.isArray(cur) ? cur[Number(key)] : isObject(cur) ? cur[key] : undefined;
		if (cur === undefined) return undefined;
	}
	return cur;
}

function typeOf(s: Json): string {
	if (typeof s.type === "string") return s.type;
	if (s.properties) return "object";
	if (s.items) return "array";
	return "object";
}

export function plainSchema(schema: unknown): Json {
	const root = isObject(schema) ? schema : {};
	// The root is being expanded from the start, so `#` inside it is a self-reference.
	const expanding = new Set<string>(["#"]);

	const walk = (v: unknown, depth: number): Json | undefined => {
		if (v === true) return {};
		if (!isObject(v)) return undefined;
		if (depth > MAX_DEPTH) return { type: "object" };
		if (typeof v.$ref === "string") {
			const ref = v.$ref;
			const target = pointer(root, ref);
			if (!isObject(target)) return { type: "object" };
			// A reference back into itself stops at the target's type.
			if (expanding.has(ref)) return { type: typeOf(target) };
			expanding.add(ref);
			const out = walk(target, depth + 1);
			expanding.delete(ref);
			return out;
		}
		if (Array.isArray(v.allOf)) {
			const { allOf, ...rest } = v;
			const merged: Json = { ...rest };
			const required = new Set<string>(Array.isArray(rest.required) ? (rest.required as string[]) : []);
			for (const part of allOf as unknown[]) {
				const p = walk(part, depth + 1);
				if (!p) continue;
				for (const r of Array.isArray(p.required) ? (p.required as string[]) : []) required.add(r);
				merged.properties = { ...(isObject(merged.properties) ? merged.properties : {}), ...(isObject(p.properties) ? p.properties : {}) };
				for (const [k, val] of Object.entries(p)) if (k !== "properties" && k !== "required" && !(k in merged)) merged[k] = val;
			}
			if (required.size) merged.required = [...required];
			return walk(merged, depth + 1);
		}
		for (const key of ["anyOf", "oneOf"] as const) {
			const alts = v[key];
			if (!Array.isArray(alts)) continue;
			const nullable = alts.some((a) => isObject(a) && a.type === "null");
			const pick = alts.find((a) => isObject(a) && a.type !== "null");
			const out: Json = { ...(walk(pick, depth + 1) ?? {}) };
			if (typeof v.description === "string" && out.description === undefined) out.description = v.description;
			if (nullable) out.nullable = true;
			if (out.type === undefined) out.type = "string";
			return out;
		}

		const out: Json = {};
		for (const [k, val] of Object.entries(v)) if (KEPT.has(k)) out[k] = val;
		if (Array.isArray(v.type)) {
			const types = v.type.filter((t) => t !== "null");
			if (types.length !== v.type.length) out.nullable = true;
			out.type = (types.includes("array") && v.items ? "array" : types.includes("object") && v.properties ? "object" : types[0]) ?? "string";
		} else if (typeof v.type === "string") out.type = v.type;
		if (Array.isArray(v.enum)) out.enum = v.enum.map(String);
		else if (typeof v.const === "string" || typeof v.const === "number") out.enum = [String(v.const)];
		if (out.enum && out.type === undefined) out.type = "string";
		if (isObject(v.properties)) {
			const props: Json = {};
			for (const [name, sub] of Object.entries(v.properties)) {
				const w = walk(sub, depth + 1);
				if (name && w) props[name] = w;
			}
			out.properties = props;
			if (Array.isArray(v.required)) out.required = (v.required as unknown[]).filter((r): r is string => typeof r === "string" && r in props);
			out.type ??= "object";
		}
		if (v.items !== undefined) {
			const first = Array.isArray(v.items) ? v.items[0] : v.items;
			out.items = walk(first, depth + 1) ?? {};
			out.type ??= "array";
		}
		if (out.type === undefined && Object.keys(out).length === 0) out.type = "object";
		return out;
	};
	return walk(root, 0) ?? { type: "object" };
}
