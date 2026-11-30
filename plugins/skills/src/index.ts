import { existsSync } from "node:fs";
import { cp, mkdir, readFile, readlink, rm, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { createJsonStore, definePlugin } from "@prometheus/plugin-sdk";
import type { SkillDocument, SkillInfo } from "@prometheus/protocol";
import { loadSkillsFromDir, type Skill } from "./loader.ts";
import { checkSkillDocument, renderSkill, requireSkillName } from "./skill-file.ts";
import { BUILTIN_SKILLS, installBuiltinSkills } from "./builtin-skills.ts";

interface State {
	disabled: string[];
}

/** One card the personal home page shows: what this capability is and how to ask for it. */
export interface SkillCard {
	name: string;
	title: string;
	tagline: string;
	category: "office" | "creative" | "utility";
	examples: string[];
}

export default definePlugin({
	name: "skills",
	version: "0.1.0",
	async setup(ctx) {
		const library = join(ctx.dataDir, "library");
		await mkdir(library, { recursive: true });
		// Shipped skills live apart from the user's library and are rewritten on every start.
		const builtinDir = join(ctx.dataDir, "builtin");
		await installBuiltinSkills(builtinDir).catch((err: unknown) => ctx.log.warn(`内置技能写入失败：${err instanceof Error ? err.message : err}`));
		const builtinNames = new Set(BUILTIN_SKILLS.map((s) => s.name));
		const builtinMeta = new Map(BUILTIN_SKILLS.map((s) => [s.name, s]));
		const state = createJsonStore<State>(join(ctx.dataDir, "state.json"), () => ({ disabled: [] }));

		const ownSkills = (): Skill[] => loadSkillsFromDir({ dir: library }).skills.filter((s) => !builtinNames.has(s.name));
		const shippedSkills = (): Skill[] => loadSkillsFromDir({ dir: builtinDir }).skills.filter((s) => builtinNames.has(s.name));
		const skillDir = (name: string) => join(library, requireSkillName(name));

		// Enabled library skills join PI's own discovery (~/.pi/agent/skills, <project>/.pi/skills).
		ctx.extension((pi) => {
			pi.on("resources_discover", async () => {
				const disabled = new Set((await state.read()).disabled);
				return { skillPaths: [...shippedSkills(), ...ownSkills()].filter((s) => !disabled.has(s.name)).map((s) => s.baseDir) };
			});
		});

		// PI loads skills itself (above). The other agents get the same list as a short index in their system prompt and read
		// the SKILL.md they need with their own file tools, so skills work without the PI agent.
		ctx.context.provide(async (req) => {
			if (req.runtime === "pi") return undefined;
			const disabled = new Set((await state.read()).disabled);
			const all = [
				...[...shippedSkills(), ...ownSkills()].filter((s) => !disabled.has(s.name)),
				...loadSkillsFromDir({ dir: join(ctx.agentDir, "skills") }).skills,
				...loadSkillsFromDir({ dir: resolve(req.cwd, ".pi", "skills") }).skills,
			].filter((s) => !s.disableModelInvocation);
			const seen = new Set<string>();
			const lines = all.filter((s) => !seen.has(s.name) && seen.add(s.name)).map((s) => `- ${s.name}: ${s.description.replace(/\s+/g, " ").slice(0, 300)} (${s.filePath})`);
			if (!lines.length) return undefined;
			return { static: { sections: { prometheus_skills: ["# Skills", "When a task matches one of these skills, read its SKILL.md first and follow it. Paths are absolute.", ...lines].join("\n") } } };
		});

		ctx.rpc("list", async (): Promise<SkillInfo[]> => {
			const disabled = new Set((await state.read()).disabled);
			const toInfo = (s: Skill, scope: SkillInfo["scope"]): SkillInfo => ({
				name: s.name,
				description: s.description,
				title: builtinMeta.get(s.name)?.title,
				path: s.filePath,
				scope,
				enabled: scope !== "prometheus" && scope !== "builtin" ? true : !disabled.has(s.name),
				editable: scope === "prometheus",
				modelInvocation: !s.disableModelInvocation,
			});
			return [
				...shippedSkills().map((s) => toInfo(s, "builtin")),
				...ownSkills().map((s) => toInfo(s, "prometheus")),
				...loadSkillsFromDir({ dir: join(ctx.agentDir, "skills") }).skills.map((s) => toInfo(s, "user")),
				...loadSkillsFromDir({ dir: resolve(ctx.cwd, ".pi", "skills") }).skills.map((s) => toInfo(s, "project")),
			];
		});

		// What the personal home page offers: the shipped capabilities a newcomer would never guess are there.
		// Only the cards' own text; the SKILL.md bodies stay on disk until the model actually needs one.
		ctx.rpc("catalog", async (): Promise<SkillCard[]> => {
			const disabled = new Set((await state.read()).disabled);
			return BUILTIN_SKILLS.filter((s) => s.offered && s.category && !disabled.has(s.name)).map((s) => ({
				name: s.name,
				title: s.title ?? s.name,
				tagline: s.tagline ?? "",
				category: s.category as SkillCard["category"],
				examples: s.examples ?? [],
			}));
		});

		ctx.rpc("get", async (params): Promise<SkillDocument> => {
			const name = requireSkillName(params.name);
			return { name, content: await readFile(join(skillDir(name), "SKILL.md"), "utf8") };
		});

		ctx.rpc("create", async (params) => {
			const name = requireSkillName(params.name);
			if (builtinNames.has(name)) throw new Error(`${name} 是内置技能名，请换一个名称`);
			const description = typeof params.description === "string" ? params.description.trim() : "";
			if (!description) throw new Error("请填写技能描述：模型依据它决定何时使用该技能");
			const dir = skillDir(name);
			if (existsSync(dir)) throw new Error(`技能已存在：${name}`);
			const body = typeof params.body === "string" && params.body.trim() ? params.body : `# ${name}\n\n在此描述步骤与约束。`;
			const content = renderSkill(name, description, body, params.modelInvocation !== false);
			checkSkillDocument(name, content);
			await mkdir(dir, { recursive: true });
			await writeFile(join(dir, "SKILL.md"), content, "utf8");
			await ctx.reloadSessions();
			return null;
		});

		ctx.rpc("save", async (params) => {
			const name = requireSkillName(params.name);
			if (typeof params.content !== "string") throw new Error("缺少 content");
			checkSkillDocument(name, params.content);
			const file = join(skillDir(name), "SKILL.md");
			if (!existsSync(file)) throw new Error(`技能不存在：${name}`);
			await writeFile(file, params.content, "utf8");
			await ctx.reloadSessions();
			return null;
		});

		ctx.rpc("toggle", async (params) => {
			const name = requireSkillName(params.name);
			await state.update((s) => {
				const disabled = new Set(s.disabled);
				if (params.enabled === false) disabled.add(name);
				else disabled.delete(name);
				return { disabled: [...disabled] };
			});
			await ctx.reloadSessions();
			return null;
		});

		/**
		 * Links the enabled skills into another agent's skill directory (Claude Code: ~/.claude/skills), so agents that
		 * discover skills by themselves get Prometheus' library without copying it. Only links this plugin creates are
		 * removed again; files the user put there are never touched.
		 */
		ctx.rpc("exportTo", async (params) => {
			const target = params.target === "claude" ? join(homedir(), ".claude", "skills") : typeof params.targetDir === "string" && params.targetDir ? params.targetDir : undefined;
			if (!target) throw new Error("请选择导出目标（claude 或 targetDir）");
			await mkdir(target, { recursive: true });
			const disabled = new Set((await state.read()).disabled);
			const skills = [...shippedSkills(), ...ownSkills()].filter((s) => !disabled.has(s.name));
			const wanted = new Map(skills.map((s) => [s.name, s.baseDir]));
			const linked: string[] = [];
			const skipped: string[] = [];
			for (const [name, baseDir] of wanted) {
				const link = join(target, name);
				let existing: string | undefined;
				try {
					existing = await readlink(link);
				} catch {
					existing = existsSync(link) ? "file" : undefined;
				}
				if (existing === resolve(baseDir)) {
					linked.push(name);
					continue;
				}
				if (existing !== undefined) {
					skipped.push(name);
					continue;
				}
				try {
					await symlink(resolve(baseDir), link, process.platform === "win32" ? "junction" : "dir");
					linked.push(name);
				} catch {
					// Windows without developer mode cannot create symlinks; fall back to a copy of the folder.
					await cp(resolve(baseDir), link, { recursive: true }).catch(() => undefined);
					if (existsSync(link)) linked.push(name);
					else skipped.push(name);
				}
			}
			return { target, linked, skipped, count: linked.length };
		});

		ctx.rpc("delete", async (params) => {
			const name = requireSkillName(params.name);
			if (builtinNames.has(name)) throw new Error("内置技能不能删除，可以在列表中停用");
			await rm(skillDir(name), { recursive: true, force: true });
			await state.update((s) => ({ disabled: s.disabled.filter((n) => n !== name) }));
			await ctx.reloadSessions();
			return null;
		});
	},
});
