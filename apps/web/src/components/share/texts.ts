// Wording shared by the share dialog and the Sharing settings page, so a level reads the same everywhere.
import type { ShareLevel } from "@bambao/protocol";
import { defineMessages } from "../../lib/i18n.ts";

export const LEVELS: readonly ShareLevel[] = ["view", "chat", "operate"];

export const ShareTexts = defineMessages({
	zh: {
		level_view: "旁观",
		level_view_desc: "只能看会话、消息和文件，不能做任何改动。",
		level_chat: "对话",
		level_chat_desc: "还能发消息、中断、在工作区里新建会话。权限请求仍只弹给你。",
		level_operate: "操作",
		level_operate_desc: "还能替你回应权限请求、在上限内切换权限模式。",
		mode_default: "每次询问",
		mode_acceptEdits: "自动接受编辑",
		mode_bypassPermissions: "完全放行",
		mode_auto: "自动",
		expiry_never: "长期有效",
		expiry_1d: "1 天",
		expiry_7d: "7 天",
		expiry_30d: "30 天",
		state_active: "有效",
		state_paused: "已暂停",
		state_revoked: "已撤销",
		state_expired: "已过期",
	},
	en: {
		level_view: "View",
		level_view_desc: "Read chats, messages and files; change nothing.",
		level_chat: "Chat",
		level_chat_desc: "Also send messages, stop runs and start chats in the workspace. Permission requests still go to you only.",
		level_operate: "Operate",
		level_operate_desc: "Also answer permission requests and switch modes up to the ceiling.",
		mode_default: "Ask every time",
		mode_acceptEdits: "Accept edits",
		mode_bypassPermissions: "Bypass permissions",
		mode_auto: "Auto",
		expiry_never: "No expiry",
		expiry_1d: "1 day",
		expiry_7d: "7 days",
		expiry_30d: "30 days",
		state_active: "Active",
		state_paused: "Paused",
		state_revoked: "Revoked",
		state_expired: "Expired",
	},
});
