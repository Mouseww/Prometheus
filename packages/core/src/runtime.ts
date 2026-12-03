import { join } from "node:path";
import type { ExtensionFactory, InlineExtension } from "@earendil-works/pi-coding-agent";
import { piAgentDir } from "./pi-paths.ts";
import { toProviderConfig } from "@bambao/gateway";
import { KnowledgeService, registerKnowledge } from "@bambao/knowledge";
import type { HostKind, BambaoPlugin } from "@bambao/plugin-sdk";
import { ConfigStore } from "./config.ts";
import { migrateLegacyData, resolveDataDir } from "./legacy-migration.ts";
import { PluginHost } from "./plugin-host.ts";

export interface BootstrapOptions {
	host: HostKind;
	dataDir?: string;
	cwd?: string;
	/** Plugins bundled by the app (e.g. knowledge-lancedb), loaded before user plugins. */
	builtinPlugins?: BambaoPlugin[];
}

export interface Runtime {
	dataDir: string;
	config: ConfigStore;
	plugins: PluginHost;
	knowledge: KnowledgeService;
	/** PI extensions contributed by built-ins and plugins, ready for DefaultResourceLoader or main(). */
	extensions(): InlineExtension[];
	/** One extension that replays whichever plugins are active when a session (re)loads; lets installs reach live chats. */
	dynamicExtension(): InlineExtension;
	dispose(): Promise<void>;
}

/** Shared by the server and the TUI so both hosts see the same plugins, gateways and knowledge bases. */
/** One line the desktop shell turns into the launch screen's status text (ignored when nobody reads stdout). */
export function progress(stage: string): void {
	console.log(`BAMBAO_PROGRESS ${stage}`);
}

export async function bootstrap(options: BootstrapOptions): Promise<Runtime> {
	// An update from the Prometheus era brings its old data directory across (and rewrites the stored names) before anything reads it.
	progress("data");
	const migration = await migrateLegacyData({ ...(options.dataDir ? { dataDir: options.dataDir } : resolveDataDir()), log: (m) => console.warn(`[bambao] ${m}`) });
	const dataDir = migration.dataDir;
	const config = new ConfigStore(dataDir);
	await config.load();

	const plugins = new PluginHost({
		host: options.host,
		dataDir,
		agentDir: piAgentDir(),
		cwd: options.cwd ?? process.cwd(),
		settings: (name) => config.get().pluginSettings[name] ?? {},
		gateways: () => config.gateways(),
		isDisabled: (id) => config.get().disabledPlugins.includes(id),
		setDisabled: (id, disabled) => config.setPluginDisabled(id, disabled),
	});

	const knowledge = new KnowledgeService({
		dataDir: join(dataDir, "knowledge"),
		stores: () => plugins.stores,
		gateways: () => config.gateways(),
	});
	progress("knowledge");
	await knowledge.load();
	progress("plugins");

	await plugins.load(
		{ name: "knowledge", version: "0.1.0", setup: (ctx) => registerKnowledge(ctx, knowledge) },
		"builtin",
	);
	for (const plugin of options.builtinPlugins ?? []) await plugins.load(plugin, "builtin");
	for (const spec of config.get().plugins) await plugins.loadSpecifier(spec, "config");
	await plugins.loadDirectory();

	for (const p of plugins.list()) {
		if (p.status === "error") console.warn(`[prometheus] 插件加载失败 ${p.name}: ${p.error}`);
	}

	return {
		dataDir,
		config,
		plugins,
		knowledge,
		extensions: () => plugins.extensions,
		dynamicExtension: () => plugins.dynamicExtension(),
		dispose: () => plugins.dispose(),
	};
}

/** TUI path: gateways are injected through a PI extension because main() owns its ModelRuntime. */
export function gatewayExtension(config: ConfigStore): ExtensionFactory {
	return (pi) => {
		for (const g of config.gateways()) {
			if (g.enabled === false) continue;
			pi.registerProvider(g.id, toProviderConfig(g) as Parameters<typeof pi.registerProvider>[1]);
		}
	};
}
