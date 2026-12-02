import lancedb from "@bambao/knowledge-lancedb";
import assistant from "@bambao/plugin-assistant";
import automations from "@bambao/plugin-automations";
import browser from "@bambao/plugin-browser";
import computerUse from "@bambao/plugin-computer-use";
import connectors from "@bambao/plugin-connectors";
import flows from "@bambao/plugin-flows";
import folder from "@bambao/plugin-folder";
import git from "@bambao/plugin-git";
import groups from "@bambao/plugin-groups";
import logs from "@bambao/plugin-logs";
import mcp from "@bambao/plugin-mcp";
import memory from "@bambao/plugin-memory";
import packages from "@bambao/plugin-packages";
import modes from "@bambao/plugin-modes";
import type { BambaoPlugin } from "@bambao/plugin-sdk";
import skills from "@bambao/plugin-skills";
import ssh from "@bambao/plugin-ssh";
import subagents from "@bambao/plugin-subagents";
import suggestions from "@bambao/plugin-suggestions";
import terminal from "@bambao/plugin-terminal";
import todos from "@bambao/plugin-todos";
import veil from "@bambao/plugin-veil";
import voice from "@bambao/plugin-voice";
import workbench from "@bambao/plugin-workbench";

/**
 * Plugins every Bambao host ships with; each is an ordinary plugin and can serve as a template.
 *
 * The order is the order Settings → Bambao Plugins lists them, so it is grouped by purpose:
 * knowledge and tools the agent can reach, then how a chat behaves, then workspace tooling.
 * `modes` stays last on purpose: it rewrites the whole system prompt from `before_agent_start`, so
 * every extension that adds a prompt section (memory, connectors, workbench) has to run before it.
 */
export const builtinPlugins: BambaoPlugin[] = [
	// Knowledge and capabilities
	lancedb,
	memory,
	skills,
	mcp,
	connectors,
	ssh,
	computerUse,
	browser,
	packages,
	// Chat behaviour
	todos,
	suggestions,
	subagents,
	voice,
	veil,
	logs,
	// Personal assistant: its own home folder, delegation into projects
	assistant,
	// Group chats: several bots talking in one conversation
	groups,
	// Workspace tools
	git,
	automations,
	flows,
	terminal,
	folder,
	workbench,
	// Rewrites the final system prompt: keep it after everything above.
	modes,
];
