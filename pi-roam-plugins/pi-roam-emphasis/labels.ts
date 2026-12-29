const groups = {
	ok: "已完成|完成|通过|已通过|已验证|已修复|已保存|成功|推荐|已上线|就绪|已合并|Done|Completed|Complete|Finished|OK|Passed|Pass|Observed|Fixed|Live|Recommended|Verified|Ready|Keep|Merged|Safe|Shipped|Approved|Healthy",
	bad: "失败|异常|出错|阻塞|受阻|已阻塞|不安全|Failed|Error|Fail|Failing|Blocked|Unsafe|Broken|Rejected|Down",
	ask: "需要确认|待确认|需确认|需要你|需要决策|决策|未验证|待验证|待处理|待审核|等待中|进行中|已跳过|部分完成|有风险|Needs you|Decision|Unverified|Partial|Skipped|In progress|Pending|Waiting|At risk|Review|Needs review|Todo|Stale|Draft",
	mode: "抽检|分析|调研|排查|预览|实现|Investigate|Preview|Implement|Brainstorm|Qualify",
	owner: "共享资源|共享|当前任务|外部资源|Shared|Owned|Foreign",
	danger: "不可逆|破坏性操作|产生费用|Irreversible|Destructive|Costs money",
	note: "可选|已更改|已修改|变更|推断|新增|Optional|Changed|New|Inferred",
};
export type Tone = keyof typeof groups;
const terms = (Object.keys(groups) as Tone[]).map((tone) => ({
	tone,
	pattern: new RegExp(`^(?:${groups[tone]})(?=$|\\s*[:：]|\\s+\\d)`, "i"),
}));

export function toneOf(label: string) {
	const word = label.trim();
	if (word.length > 32) return undefined;
	return terms.find(({ pattern }) => pattern.test(word))?.tone;
}

export function headingIcon(title: string) {
	switch (
		title
			.trim()
			.replace(/[:：]$/u, "")
			.toLowerCase()
	) {
		case "结果":
		case "评测结果":
		case "实验结果":
		case "结论":
		case "result":
		case "results":
			return "result";
		case "下一步":
		case "接下来":
		case "next":
		case "next steps":
			return "arrow";
		case "风险":
		case "注意事项":
		case "risk":
			return "danger";
		case "修复内容":
		case "修复":
		case "fix":
			return "fix";
		case "验证":
		case "测试":
		case "checked":
			return "ok";
		case "原因":
		case "分析":
		case "证据":
		case "cause":
		case "evidence":
			return "mode";
		default:
			return undefined;
	}
}
