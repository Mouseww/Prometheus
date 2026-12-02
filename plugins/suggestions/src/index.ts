import { definePlugin } from "@bambao/plugin-sdk";

/**
 * Suggested replies under the composer. The host does the work (`session.suggestReplies`: one tool-less model call per
 * finished turn, outside the conversation); this plugin is the switch. Its on/off state lives in the server config, so
 * every client agrees, and turning it off stops the calls the user would otherwise pay for on every turn.
 */
export default definePlugin({
	name: "suggestions",
	version: "0.1.0",
	optional: true,
	setup(ctx) {
		ctx.log.info("suggested replies are on");
	},
});
