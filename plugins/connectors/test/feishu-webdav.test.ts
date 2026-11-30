import { afterEach, describe, expect, it, vi } from "vitest";
import { feishu, messageText, unwrap } from "../src/providers/feishu.ts";
import { parseMultistatus, resolvePath, webdav } from "../src/providers/webdav.ts";
import type { OperationContext } from "../src/types.ts";

afterEach(() => vi.restoreAllMocks());

const ctx = (config: Record<string, string>, token = "t"): OperationContext => ({ credentials: { config, token, secrets: {} }, policy: "allow" });

describe("feishu", () => {
	it("turns a non-zero code into a readable error", () => {
		expect(unwrap({ code: 0, data: { a: 1 } })).toEqual({ a: 1 });
		expect(() => unwrap({ code: 99991663, msg: "token invalid" })).toThrow(/99991663.*token invalid/);
	});

	it("extracts text messages and keeps other types raw", () => {
		expect(messageText({ message_id: "1", msg_type: "text", create_time: "0", body: { content: '{"text":"你好"}' } })).toBe("你好");
		expect(messageText({ message_id: "2", msg_type: "image", create_time: "0", body: { content: '{"image_key":"k"}' } })).toBe('{"image_key":"k"}');
	});

	it("asks for a refresh token and uses PKCE-capable v2 endpoints", () => {
		const m = feishu.auth[0];
		expect(m?.kind).toBe("oauth-code");
		if (m?.kind !== "oauth-code") return;
		expect(m.scopes).toContain("offline_access");
		expect(m.tokenUrl).toContain("/authen/v2/oauth/token");
		expect(m.tokenStyle).toBe("json");
	});

	it("sends text as the user with the JSON-encoded content Feishu expects", async () => {
		const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response('{"code":0,"data":{"message_id":"om_1"}}'));
		const op = feishu.operations.find((o) => o.name === "send_text")!;
		expect(await op.run({ chat_id: "oc_1", text: "hi" }, ctx({}))).toEqual({ sent: true, message_id: "om_1" });
		const [url, init] = spy.mock.calls[0]!;
		expect(String(url)).toContain("receive_id_type=chat_id");
		expect(JSON.parse(String(init?.body))).toEqual({ receive_id: "oc_1", msg_type: "text", content: '{"text":"hi"}' });
	});
});

describe("webdav", () => {
	const base = new URL("https://dav.example.com/dav/");

	it("keeps paths inside the root", () => {
		expect(resolvePath(base, "文档/周报.md").href).toBe("https://dav.example.com/dav/%E6%96%87%E6%A1%A3/%E5%91%A8%E6%8A%A5.md");
		expect(resolvePath(base, "").href).toBe(base.href);
		expect(() => resolvePath(base, "a/../../etc")).toThrow(/\.\./);
	});

	it("parses a multistatus with any namespace prefix and drops the folder itself", () => {
		const xml = `<?xml version="1.0"?><D:multistatus xmlns:D="DAV:">
<D:response><D:href>/dav/docs/</D:href><D:propstat><D:prop><D:resourcetype><D:collection/></D:resourcetype></D:prop></D:propstat></D:response>
<D:response><D:href>/dav/docs/a%20b.md</D:href><D:propstat><D:prop><D:resourcetype/><D:getcontentlength>12</D:getcontentlength><D:getlastmodified>Mon, 30 Nov 2026 08:00:00 GMT</D:getlastmodified></D:prop></D:propstat></D:response>
<D:response><D:href>/dav/docs/sub/</D:href><D:propstat><D:prop><D:resourcetype><D:collection/></D:resourcetype></D:prop></D:propstat></D:response>
</D:multistatus>`;
		expect(parseMultistatus(xml, base, new URL("https://dav.example.com/dav/docs/"))).toEqual([
			{ path: "docs/a b.md", dir: false, size: 12, modified: "2026-11-30T08:00:00.000Z" },
			{ path: "docs/sub", dir: true },
		]);
	});

	it("refuses plain http to a remote host", async () => {
		const op = webdav.operations.find((o) => o.name === "list")!;
		await expect(op.run({}, ctx({ url: "http://nas.example.com/dav", username: "u" }))).rejects.toThrow(/https/);
	});

	it("lists with PROPFIND depth 1 and basic auth", async () => {
		const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("<multistatus/>", { status: 207 }));
		await webdav.operations.find((o) => o.name === "list")!.run({ path: "docs" }, ctx({ url: "https://dav.example.com/dav", username: "u" }, "p"));
		const [url, init] = spy.mock.calls[0]!;
		expect(String(url)).toBe("https://dav.example.com/dav/docs/");
		expect(init?.method).toBe("PROPFIND");
		const headers = init?.headers as Record<string, string>;
		expect(headers.depth).toBe("1");
		expect(headers.authorization).toBe(`Basic ${Buffer.from("u:p").toString("base64")}`);
	});
});
