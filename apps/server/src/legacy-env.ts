// Imported before anything else in main.ts. Environment variables used to start with PROMETHEUS_; they start with BAMBAO_ now.
// Scripts, service files and compose files written for the old names keep working: each old variable that is set without
// its new counterpart is copied across before any other module reads the environment.
for (const [name, value] of Object.entries(process.env)) {
	if (!name.startsWith("PROMETHEUS_") || value === undefined) continue;
	const next = `BAMBAO_${name.slice("PROMETHEUS_".length)}`;
	if (process.env[next] === undefined) process.env[next] = value;
}
