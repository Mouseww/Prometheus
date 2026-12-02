#!/usr/bin/env node
// Bambao TUI: PI's native interactive mode with Bambao gateways, knowledge and plugins injected.
import { main } from "@earendil-works/pi-coding-agent";
import { bootstrap, gatewayExtension } from "@bambao/core";
import { builtinPlugins } from "@bambao/builtin-plugins";

const runtime = await bootstrap({ host: "tui", builtinPlugins });

try {
	await main(process.argv.slice(2), {
		extensionFactories: [{ name: "bambao:gateway", factory: gatewayExtension(runtime.config) }, ...runtime.extensions()],
	});
} finally {
	await runtime.dispose();
}
