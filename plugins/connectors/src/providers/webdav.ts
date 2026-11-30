import { Type } from "typebox";
import { assertSafeUrl, request } from "../http.ts";
import type { ConnectorProvider, OperationContext } from "../types.ts";

const MAX_WRITE_CHARS = 1_000_000;

export interface DavEntry {
	path: string;
	dir: boolean;
	size?: number;
	modified?: string;
}

/** Server root as configured, always ending in "/". */
function root(c: OperationContext): URL {
	const raw = c.credentials.config.url ?? "";
	const url = assertSafeUrl(raw.endsWith("/") ? raw : `${raw}/`);
	if (url.search || url.hash) throw new Error("WebDAV 地址不能带查询参数");
	return url;
}

/** Resolve a user path under the root; refuses anything that climbs out of it. */
export function resolvePath(base: URL, path: string): URL {
	const parts = path.split("/").filter((s) => s && s !== ".");
	if (parts.some((s) => s === "..")) throw new Error("路径不能包含 ..");
	return new URL(parts.map(encodeURIComponent).join("/"), base);
}

const tag = (block: string, name: string): string | undefined => new RegExp(`<(?:[\\w-]+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, "i").exec(block)?.[1]?.trim();
const unxml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Parse a PROPFIND multistatus into entries relative to `base`, dropping the folder itself. */
export function parseMultistatus(xml: string, base: URL, folder: URL): DavEntry[] {
	const blocks = xml.match(/<(?:[\w-]+:)?response\b[\s\S]*?<\/(?:[\w-]+:)?response>/gi) ?? [];
	const out: DavEntry[] = [];
	for (const b of blocks) {
		const href = tag(b, "href");
		if (!href) continue;
		const abs = new URL(unxml(href), base);
		if (abs.pathname.replace(/\/$/, "") === folder.pathname.replace(/\/$/, "")) continue;
		const rel = decodeURIComponent(abs.pathname.slice(base.pathname.length));
		const size = Number(tag(b, "getcontentlength"));
		const modified = tag(b, "getlastmodified");
		out.push({ path: rel.replace(/\/$/, ""), dir: /<(?:[\w-]+:)?collection\b/i.test(b), ...(Number.isFinite(size) && size >= 0 && tag(b, "getcontentlength") ? { size } : {}), ...(modified ? { modified: new Date(modified).toISOString() } : {}) });
	}
	return out;
}

function auth(c: OperationContext): Record<string, string> {
	const user = c.credentials.config.username ?? "";
	return { authorization: `Basic ${Buffer.from(`${user}:${c.credentials.token ?? ""}`).toString("base64")}` };
}

const PROPFIND = '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:getcontentlength/><d:getlastmodified/></d:prop></d:propfind>';

async function list(c: OperationContext, path: string): Promise<DavEntry[]> {
	const base = root(c);
	const folder = resolvePath(base, path);
	const target = folder.pathname.endsWith("/") ? folder : new URL(`${folder.href}/`);
	const xml = await request<string>(target.href, { method: "PROPFIND", body: PROPFIND, signal: c.signal, headers: { ...auth(c), depth: "1", "content-type": "application/xml; charset=utf-8", accept: "application/xml" } });
	return parseMultistatus(String(xml ?? ""), base, target);
}

const pathParam = Type.String({ maxLength: 1000, description: "相对 WebDAV 根目录的路径，如 文档/周报.md" });

export const webdav: ConnectorProvider = {
	id: "webdav",
	name: "网盘 (WebDAV)",
	category: "files",
	description: "通过 WebDAV 访问网盘与 NAS：坚果云、Nextcloud、群晖、Alist（可挂载阿里云盘、百度网盘等）",
	auth: [{ kind: "basic", help: "坚果云：账户信息 → 安全选项 → 添加应用，得到应用密码；地址 https://dav.jianguoyun.com/dav/。Nextcloud/群晖/Alist 填各自的 WebDAV 地址（需 https）" }],
	fields: {
		basic: [
			{ key: "url", label: "WebDAV 地址", required: true, placeholder: "https://dav.jianguoyun.com/dav/" },
			{ key: "username", label: "账号", required: true },
			{ key: "token", label: "密码 / 应用密码", secret: true, required: true },
		],
	},
	async test(c) {
		await list(c, "");
		return `${c.credentials.config.username} @ ${root(c).host}`;
	},
	operations: [
		{
			name: "list",
			description: "列出文件夹内容；path 为空表示根目录",
			access: "read",
			params: Type.Object({ path: Type.Optional(pathParam) }),
			async run(p, c) {
				return list(c, String(p.path ?? ""));
			},
		},
		{
			name: "read_file",
			description: "读取文本文件内容（最大 4MB）",
			access: "read",
			params: Type.Object({ path: pathParam }),
			async run(p, c) {
				const text = await request<unknown>(resolvePath(root(c), String(p.path)).href, { signal: c.signal, headers: { ...auth(c), accept: "*/*" } });
				return typeof text === "string" ? text : JSON.stringify(text, null, 2);
			},
		},
		{
			name: "write_file",
			description: "写入文本文件（已存在则覆盖），所在文件夹必须已存在",
			access: "write",
			params: Type.Object({ path: pathParam, content: Type.String({ maxLength: MAX_WRITE_CHARS }) }),
			async run(p, c) {
				const target = resolvePath(root(c), String(p.path));
				await request(target.href, { method: "PUT", body: String(p.content), signal: c.signal, headers: { ...auth(c), "content-type": "text/plain; charset=utf-8" } });
				return { written: String(p.path) };
			},
		},
		{
			name: "make_folder",
			description: "新建文件夹",
			access: "write",
			params: Type.Object({ path: pathParam }),
			async run(p, c) {
				await request(`${resolvePath(root(c), String(p.path)).href}/`, { method: "MKCOL", signal: c.signal, headers: auth(c) });
				return { created: String(p.path) };
			},
		},
	],
};
