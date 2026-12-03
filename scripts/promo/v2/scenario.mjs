// Scripted model replies for the README v2 scenes. demo-env.mjs asks `scenario(body)` first and falls back to the
// FizzBuzz script when it returns null. Each scene is keyed on text only that scene's prompts contain.
//   step = { text, tool?: { name, args }, delayMs? }

const EN = process.env.PROMO_LANG === "en";

/** User-facing texts, also imported by seed.mjs and shots-v2.mjs so prompts and keys never drift apart. */
export const S = EN
	? {
			groupName: "Launch copy",
			groupAsk: "We ship v1.0 next week. Write ~80 words of launch copy, focus on phone hand-off and group chats.",
			bots: { host: "Host", writer: "Writer", critic: "Reviewer" },
			readmeAsk: "Check whether the demo project's README is missing install instructions",
			readmeTask: "Check README.md for install, run and test instructions and list what is missing",
			readmeTitle: "Check README",
			testsAsk: "Fill in the tests for the demo project and tell me when it's done",
			testsTask: "Add pytest unit tests for fizzbuzz.py covering 3, 5, 15 and plain numbers, then run them",
			testsTitle: "Add unit tests",
			testsQuestion: "Should the tests use pytest or unittest?",
			depsAsk: "Also see whether any dependencies need upgrading",
			depsTask: "List outdated dependencies in the demo project and the risk of upgrading each",
			depsTitle: "Check dependency updates",
			imAsk: "Did today's tests in the demo project pass?",
			btwAsk: "Why did it add type hints to fizzbuzz()?",
			flowName: "Fix until tests pass",
			flowCode: "Implement the change described in the input",
			flowTest: "Run the test suite and report the result",
			briefingTitle: "Daily briefing",
			mateName: "Sam",
			mateAsk: "I'll write the missing install section in the README. Which parts should it cover?",
		}
	: {
			groupName: "新品发布文案",
			groupAsk: "下周发 v1.0，帮我写一段 120 字左右的发布文案，重点讲手机接续和群聊",
			bots: { host: "主持人", writer: "写手", critic: "评审" },
			readmeAsk: "看看 demo 项目的 README 有没有缺安装说明",
			readmeTask: "检查 README.md 是否包含安装、运行和测试说明，列出缺的部分",
			readmeTitle: "检查 README",
			testsAsk: "帮我把 demo 项目的测试补齐，做完告诉我",
			testsTask: "为 fizzbuzz.py 补齐 pytest 单元测试，覆盖 3、5、15 和普通数字，然后运行",
			testsTitle: "补齐单元测试",
			testsQuestion: "测试用 pytest 还是 unittest？",
			depsAsk: "再看下依赖有没有需要升级的",
			depsTask: "列出 demo 项目里过期的依赖，以及每个升级的风险",
			depsTitle: "检查依赖更新",
			imAsk: "demo 项目今天的测试过了吗？",
			btwAsk: "刚才为什么给 fizzbuzz() 加了类型标注？",
			flowName: "改到测试通过为止",
			flowCode: "按输入里的描述修改代码",
			flowTest: "运行测试并汇报结果",
			briefingTitle: "每日简报",
			mateName: "小王",
			mateAsk: "README 缺的安装说明我来补，先帮我列一下要写哪几块",
		};

const R = EN
	? {
			hostOpen: `On it. @${S.bots.writer} please draft ~80 words first, leading with phone hand-off and group chats. ${S.bots.critic} will review once it's in.`,
			writer: `**Bambao 1.0 is here.** Hand off a task at your desk and keep an eye on it from your phone. For big jobs, bring in a group of bots: a writer drafts, a reviewer critiques, a host sums up. It asks before writing files and masks secrets before anything is sent. Open source and self-hostable.\n\n@${S.bots.critic} could you take a look?`,
			critic: `Two suggestions:\n\n1. "is here" is flat. Lead with what people get, e.g. "Hand it a task, it sees it through."\n2. "masks secrets" reads as jargon. Try "your secrets never leave your computer."\n\nThe rest works. @${S.bots.host}`,
			hostFinal: `Final copy:\n\n> **Hand it a task, Bambao sees it through.** Start at your desk, follow along from your phone. For big jobs, a group of bots splits the work: a writer drafts, a reviewer critiques, a host sums up. It asks before writing files, and your secrets never leave your computer. Open source and self-hostable.\n\nTwo changes from the draft: a stronger opening and plainer wording on privacy.`,
			readmeRead: "Reading the README first.",
			readmeReport: "README.md has only a title and one line of description. Missing: how to install dependencies, how to run it, and how to run the tests.",
			readmeDone: "Done: the README has only a title and is missing install, run and test instructions. Want me to fill them in?",
			testsWaiting: `Handed to the demo project. It has a question: **${S.testsQuestion}** Answer here, or pick on the card on the home page.`,
			depsStart: "Checking the dependency manifests now.",
			imRead: "Let me check the project.",
			imReply: "Checked the demo project: fizzbuzz.py runs cleanly. The unit-test task is waiting on one choice from you (pytest or unittest). Reply \"pytest\" and I'll let it continue.",
			btw: "Because the project's memory says you prefer strict typing, and a typed `fizzbuzz(n: int) -> str` lets the editor and type checker catch a wrong argument early. It doesn't change behaviour; I can drop it if you'd rather keep the script minimal.",
			flowCode: "Updated `fizzbuzz.py` as described.",
			flowFail: "Ran the tests: 4 passed, **1 failed** (`test_zero`: expected \"FizzBuzz\" for 0).",
			flowPass: "Ran the tests: 5 passed, all green.",
			mate: "Three parts would cover it:\n\n1. **Install**: `pip install -r requirements.txt`\n2. **Run**: `python fizzbuzz.py`\n3. **Test**: `pytest -q`\n\nWant me to write them into the README?",
		}
	: {
			hostOpen: `收到。@${S.bots.writer} 先出一版 120 字左右的初稿，开头就讲手机接续和群聊；出来后请${S.bots.critic}把关。`,
			writer: `**Bambao 1.0 来了。** 在电脑上交代一句，出门用手机接着管；遇到大活，拉上一群 bot 分工：写手出稿、评审挑刺、主持人汇总。写文件前先问你，发给模型前先脱敏。开源，可自托管。\n\n@${S.bots.critic} 帮忙看看。`,
			critic: `两处建议：\n\n1. 开头"来了"太平，换成用户能得到的好处，比如"一句话派活，它干到做完"。\n2. "脱敏"对普通用户偏术语，改成"机密不出你的电脑"。\n\n其余没问题。@${S.bots.host}`,
			hostFinal: `终稿如下：\n\n> **一句话派活，Bambao 干到做完。** 在电脑上交代，出门用手机接着管；大活拉上一群 bot 分工，写手出稿、评审挑刺、主持人汇总。写文件前先问你，机密不出你的电脑。开源，可自托管。\n\n相比初稿改了两处：开头换成用户收益，隐私那句换成大白话。`,
			readmeRead: "先看一下 README。",
			readmeReport: "README.md 只有标题和一句介绍，缺少：安装依赖、运行方式、测试命令。",
			readmeDone: "看完了：README 只有一行标题，缺安装、运行和测试说明。要我直接补上吗？",
			testsWaiting: `已经派到 demo 项目。它在问：**${S.testsQuestion}** 你在这里回我，或者在主页的卡片上直接选。`,
			depsStart: "先看一下依赖清单。",
			imRead: "我看一下项目。",
			imReply: "看了一下 demo 项目：fizzbuzz.py 运行正常。补单元测试的任务在等你定一件事（pytest 还是 unittest），回复\"pytest\"我就让它继续。",
			btw: "因为记忆里写着你偏好严格类型，带类型的 `fizzbuzz(n: int) -> str` 能让编辑器和类型检查提前发现传错参数。行为不变；如果你想让脚本更精简，我可以去掉。",
			flowCode: "已按描述修改 `fizzbuzz.py`。",
			flowFail: "测试跑完：4 个通过，**1 个失败**（`test_zero`：0 应该返回 \"FizzBuzz\"）。",
			flowPass: "测试跑完：5 个全部通过。",
			mate: "建议分三块：\n\n1. **安装**：`pip install -r requirements.txt`\n2. **运行**：`python fizzbuzz.py`\n3. **测试**：`pytest -q`\n\n要我直接写进 README 吗？",
		};

const TITLES = [
	[S.readmeAsk, S.readmeTitle], [S.testsAsk, S.testsTitle], [S.depsAsk, S.depsTitle],
	[S.readmeTask, S.readmeTitle], [S.testsTask, S.testsTitle], [S.depsTask, S.depsTitle],
	[S.imAsk, EN ? "Today's test status" : "今天的测试情况"],
	[S.flowCode, S.flowName], [S.flowTest, S.flowName],
	[S.mateAsk, EN ? "README install section" : "补 README 安装说明"],
];

const textOf = (m) => (typeof m?.content === "string" ? m.content : Array.isArray(m?.content) ? m.content.map((c) => c.text ?? "").join("") : "");
let flowTestRuns = 0;

export function scenario(body) {
	const msgs = body.messages ?? [];
	const all = msgs.map(textOf).join("\n");
	const lastUserIdx = msgs.map((m, i) => [m, i]).filter(([m]) => m.role === "user").pop()?.[1] ?? 0;
	const lastUser = textOf(msgs[lastUserIdx]);
	const toolResults = msgs.slice(lastUserIdx).filter((m) => m.role === "tool").length;

	// Title / summary requests carry no tools.
	if (!body.tools?.length) {
		if (all.includes(S.btwAsk)) return { text: R.btw };
		const hit = TITLES.find(([key]) => all.includes(key));
		return hit ? { text: hit[1] } : null;
	}

	// Group chat: the turn prompt ends with "现在轮到你（<name>）发言".
	const turn = lastUser.match(/现在轮到你（(.+?)）发言/);
	if (turn) {
		const who = turn[1];
		if (who === S.bots.writer) return { text: R.writer, delayMs: 1500 };
		if (who === S.bots.critic) return { text: R.critic, delayMs: 1500 };
		if (who === S.bots.host) return { text: new RegExp(`^${S.bots.critic}[:：]`, "m").test(lastUser) ? R.hostFinal : R.hostOpen, delayMs: 1200 };
		return { text: "[PASS]" };
	}

	// Personal assistant main chat: delegations.
	const delegate = (task, title, access) => ({ name: "assistant_delegate", args: { project: "demo", task, title, access } });
	if (lastUser.includes(S.readmeAsk)) return toolResults === 0 ? { text: "", tool: delegate(S.readmeTask, S.readmeTitle, "readonly") } : { text: R.readmeDone };
	if (lastUser.includes(S.testsAsk)) return toolResults === 0 ? { text: "", tool: delegate(S.testsTask, S.testsTitle, "edits") } : { text: R.testsWaiting };
	if (lastUser.includes(S.depsAsk)) return toolResults === 0 ? { text: "", tool: delegate(S.depsTask, S.depsTitle, "readonly") } : { text: "" };

	// The delegated runs inside the demo project.
	if (lastUser.includes(S.readmeTask)) return toolResults === 0 ? { text: R.readmeRead, tool: { name: "read", args: { path: "README.md" } } } : { text: R.readmeReport };
	if (lastUser.includes(S.testsTask)) return toolResults === 0 ? { text: "", tool: { name: "assistant_ask", args: { question: S.testsQuestion, options: ["pytest", "unittest"] } } } : { text: R.readmeReport };
	if (lastUser.includes(S.depsTask)) return toolResults === 0 ? { text: R.depsStart, tool: { name: "read", args: { path: "README.md" } } } : { text: "", delayMs: 3_600_000 };

	// A message from the Telegram bot.
	if (lastUser.includes(S.imAsk)) return toolResults === 0 ? { text: R.imRead, tool: { name: "read", args: { path: "README.md" } } } : { text: R.imReply };

	// The teammate's message in the shared workspace.
	if (lastUser.includes(S.mateAsk)) return { text: R.mate, delayMs: 600 };

	// Flow steps: the test step fails once, then passes.
	if (lastUser.includes(S.flowTest)) return { text: ++flowTestRuns === 1 ? R.flowFail : R.flowPass, delayMs: 800 };
	if (lastUser.includes(S.flowCode)) return { text: R.flowCode, delayMs: 800 };

	return null;
}
