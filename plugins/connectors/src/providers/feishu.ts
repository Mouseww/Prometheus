import { Type } from "typebox";
import { request } from "../http.ts";
import type { ConnectorProvider, OperationContext } from "../types.ts";

const API = "https://open.feishu.cn/open-apis";

/** Every scope here must also be enabled on the Feishu app, or sign-in fails with error 20027. */
export const FEISHU_SCOPES = [
	"offline_access",
	"im:chat:readonly",
	"im:message.group_msg:get_as_user",
	"im:message.p2p_msg:get_as_user",
	"im:message.send_as_user",
	"docx:document:readonly",
	"drive:drive:readonly",
];

interface Envelope<T> {
	code: number;
	msg?: string;
	data?: T;
}

/** Feishu answers HTTP 200 with a non-zero `code` on failure; turn that into an error. */
export function unwrap<T>(r: Envelope<T>): T {
	if (r.code !== 0) throw new Error(`飞书接口错误 ${r.code}：${r.msg ?? "未知错误"}`);
	return r.data as T;
}

async function fs<T>(c: OperationContext, path: string, opts: Parameters<typeof request>[1] = {}): Promise<T> {
	const r = await request<Envelope<T>>(`${API}${path}`, { ...opts, signal: c.signal, headers: { authorization: `Bearer ${c.credentials.token}`, ...opts.headers } });
	return unwrap(r);
}

const token = Type.String({ pattern: "^[\\w-]+$", description: "飞书对象 token / id" });
const limit = Type.Optional(Type.Integer({ minimum: 1, maximum: 50 }));

interface Message {
	message_id: string;
	msg_type: string;
	create_time: string;
	sender?: { id: string; sender_type: string };
	body?: { content: string };
	deleted?: boolean;
}

/** Text of a message body; non-text messages keep their raw JSON so nothing is silently lost. */
export function messageText(m: Message): string {
	const raw = m.body?.content ?? "";
	if (m.msg_type !== "text") return raw;
	try {
		return String((JSON.parse(raw) as { text?: unknown }).text ?? "");
	} catch {
		return raw;
	}
}

export const feishu: ConnectorProvider = {
	id: "feishu",
	name: "飞书 (Feishu)",
	category: "chat",
	description: "飞书群聊与消息、云文档阅读、云空间文件",
	auth: [
		{
			kind: "oauth-code",
			authorizeUrl: "https://accounts.feishu.cn/open-apis/authen/v1/authorize",
			tokenUrl: "https://open.feishu.cn/open-apis/authen/v2/oauth/token",
			scopes: FEISHU_SCOPES,
			tokenStyle: "json",
			help: "在飞书开放平台创建企业自建应用：权限管理里开通上述权限，安全设置里把下方回调地址加入重定向 URL，然后发布版本",
		},
	],
	fields: {
		"oauth-app": [
			{ key: "clientId", label: "App ID", required: true, placeholder: "cli_..." },
			{ key: "clientSecret", label: "App Secret", secret: true, required: true },
		],
	},
	async test(c) {
		const me = await fs<{ name?: string; email?: string; en_name?: string }>(c, "/authen/v1/user_info");
		return me.email || me.name || me.en_name || "飞书用户";
	},
	operations: [
		{
			name: "list_chats",
			description: "列出我所在的群聊",
			access: "read",
			params: Type.Object({ limit }),
			async run(p, c) {
				const d = await fs<{ items?: { chat_id: string; name: string; description?: string }[] }>(c, "/im/v1/chats", { query: { page_size: Number(p.limit ?? 20) } });
				return (d.items ?? []).map((i) => ({ chat_id: i.chat_id, name: i.name, description: i.description }));
			},
		},
		{
			name: "list_messages",
			description: "读取某个群聊或单聊最近的消息（新的在前）",
			access: "read",
			params: Type.Object({ chat_id: token, limit }),
			async run(p, c) {
				const d = await fs<{ items?: Message[] }>(c, "/im/v1/messages", { query: { container_id_type: "chat", container_id: String(p.chat_id), sort_type: "ByCreateTimeDesc", page_size: Number(p.limit ?? 20) } });
				return (d.items ?? [])
					.filter((m) => !m.deleted)
					.map((m) => ({ id: m.message_id, type: m.msg_type, sender: m.sender?.id, time: new Date(Number(m.create_time)).toISOString(), text: messageText(m) }));
			},
		},
		{
			name: "send_text",
			description: "以我的身份向群聊发送一条文本消息",
			access: "write",
			params: Type.Object({ chat_id: token, text: Type.String({ minLength: 1, maxLength: 4000 }) }),
			async run(p, c) {
				const d = await fs<{ message_id: string }>(c, "/im/v1/messages", { query: { receive_id_type: "chat_id" }, json: { receive_id: String(p.chat_id), msg_type: "text", content: JSON.stringify({ text: String(p.text) }) } });
				return { sent: true, message_id: d.message_id };
			},
		},
		{
			name: "list_files",
			description: "列出云空间文件夹里的文件；不填 folder_token 为根目录",
			access: "read",
			params: Type.Object({ folder_token: Type.Optional(token), limit }),
			async run(p, c) {
				const d = await fs<{ files?: { token: string; name: string; type: string; url?: string; modified_time?: string }[] }>(c, "/drive/v1/files", { query: { folder_token: p.folder_token ? String(p.folder_token) : undefined, page_size: Number(p.limit ?? 50) } });
				return (d.files ?? []).map((f) => ({ token: f.token, name: f.name, type: f.type, url: f.url, modified: f.modified_time ? new Date(Number(f.modified_time) * 1000).toISOString() : undefined }));
			},
		},
		{
			name: "read_doc",
			description: "读取新版云文档（docx）的纯文本内容；document_id 即文档链接 /docx/ 后面的部分",
			access: "read",
			params: Type.Object({ document_id: token }),
			async run(p, c) {
				return (await fs<{ content: string }>(c, `/docx/v1/documents/${encodeURIComponent(String(p.document_id))}/raw_content`)).content;
			},
		},
	],
};
