#!/usr/bin/env node
// Bambao TUI: PI's native interactive mode with Bambao gateways, knowledge and plugins injected.
import { carryOverPiEnv, ensureBambaoShell } from "./brand.ts";

// PI reads its name from its package.json when first imported, so the shell has to be in place before any import of it.
try {
	process.env.PI_PACKAGE_DIR ||= await ensureBambaoShell();
	carryOverPiEnv();
} catch (err) {
	// Not fatal: the TUI then runs under PI's own name.
	console.error("[bambao] could not apply the Bambao name to the TUI:", err instanceof Error ? err.message : err);
}

const { main } = await import("@earendil-works/pi-coding-agent");
const { bootstrap, gatewayExtension } = await import("@bambao/core");
const { builtinPlugins } = await import("@bambao/builtin-plugins");

const runtime = await bootstrap({ host: "tui", builtinPlugins });

try {
	await main(process.argv.slice(2), {
		extensionFactories: [{ name: "bambao:gateway", factory: gatewayExtension(runtime.config) }, ...runtime.extensions()],
	});
} finally {
	await runtime.dispose();
}
