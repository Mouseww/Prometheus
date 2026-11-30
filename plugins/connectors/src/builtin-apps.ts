import type { AuthMethod, ConnectorProvider } from "./types.ts";

/** An OAuth app the user does not have to register themselves. */
export interface OAuthApp {
	clientId: string;
	/** Only for confidential clients (Atlassian, Bitbucket); comes from the environment, never from source. */
	clientSecret?: string;
}

type Env = Readonly<Record<string, string | undefined>>;

const isOAuth = (kind: AuthMethod["kind"]): boolean => kind === "oauth-code" || kind === "oauth-device";

/** e.g. PROMETHEUS_OAUTH_ATLASSIAN_CLIENT_ID */
export const envKey = (providerId: string, part: "CLIENT_ID" | "CLIENT_SECRET"): string => `PROMETHEUS_OAUTH_${providerId.toUpperCase()}_${part}`;

/**
 * The app used when the user leaves Client ID empty. An app registered by the
 * operator (environment) wins over the public client id shipped in source.
 */
export function builtinApp(provider: ConnectorProvider, kind: AuthMethod["kind"], env: Env = process.env): OAuthApp | undefined {
	if (!isOAuth(kind) || !provider.auth.some((a) => a.kind === kind)) return undefined;
	const clientId = env[envKey(provider.id, "CLIENT_ID")]?.trim();
	if (clientId) {
		const clientSecret = env[envKey(provider.id, "CLIENT_SECRET")]?.trim();
		return clientSecret ? { clientId, clientSecret } : { clientId };
	}
	const shipped = provider.builtinClientIds?.[kind];
	return shipped ? { clientId: shipped } : undefined;
}

/** Auth kinds of this provider that work with one click, in the provider's order. */
export function builtinKinds(provider: ConnectorProvider, env: Env = process.env): AuthMethod["kind"][] {
	return provider.auth.map((a) => a.kind).filter((kind) => builtinApp(provider, kind, env) !== undefined);
}
