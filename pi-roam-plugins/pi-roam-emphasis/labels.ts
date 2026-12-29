import type { Glyph } from "./icons.ts";

export type Tone = "ok" | "bad" | "ask" | "mode" | "owner" | "danger" | "note";
type Status = { tone: Tone; icon?: Glyph };
const statuses = new Map<string, Status>();
function add(tone: Tone, words: string, icon?: Glyph) {
	for (const word of words.toLowerCase().split("|")) statuses.set(word, { tone, icon });
}

add(
	"ok",
	"已完成|完成|通过|已通过|已验证|验证通过|测试通过|已测试通过|已保存|成功|已成功|就绪|已就绪|已合并|完整|已归档|已迁移|已同步|已安装|已启用|已更新|已提交|已推送|已恢复|已解决|已发布|已上线|已加载|已生效|已批准|安全|正常|Done|Completed|Complete|Finished|OK|Passed|Pass|Verified|Ready|Live|Merged|Safe|Shipped|Approved|Healthy",
);
add("ok", "已观察|已观察到|已确认|已核对|已检查|已查证|已实测|实测|Observed", "eye");
add("ok", "保留|已保留|保持不变|未改动|未修改|无改动|未变更|Keep", "pin");
add("ok", "已修复|Fixed", "fix");
add("ok", "推荐|建议采用|Recommended", "star");
add(
	"bad",
	"失败|已失败|异常|出错|错误|故障|已损坏|不安全|缺失|已拒绝|不可用|Failed|Error|Fail|Failing|Unsafe|Broken|Rejected|Down",
);
add("bad", "阻塞|受阻|已阻塞|被阻塞|Blocked", "ban");
add("ask", "需要确认|待确认|需确认|需要你|需要你确认|需要决策|需决策|待决定|决策|Needs you|Decision", "user");
add(
	"ask",
	"未验证|未核实|待验证|待核对|待处理|待审核|待审阅|待办|等待中|未执行|未测试|待测试|已跳过|跳过|部分完成|部分通过|不完整|未归档|未迁移|未完成|有风险|存在风险|已过期|草稿|Unverified|Partial|Skipped|Pending|Waiting|At risk|Review|Needs review|Todo|Stale|Draft",
);
add("ask", "进行中|排查中|调研中|执行中|验证中|运行中|处理中|检查中|测试中|In progress", "progress");
add(
	"mode",
	"抽检|分析|调研|调查|排查|预览|实现|方案讨论|头脑风暴|严格验证|对比|Investigate|Preview|Implement|Brainstorm|Qualify",
);
add("owner", "共享资源|共享|当前任务|外部资源|自有|外部|Shared|Owned|Foreign");
add("danger", "不可逆|破坏性操作|产生费用|需付费|Irreversible|Destructive|Costs money");
add("note", "可选|已更改|已修改|变更|推断|推测|新增|新建|已变更|Optional|Changed|New|Inferred");

export function statusOf(label: string): Status | undefined {
	const word = label.trim();
	if (word.length > 32) return undefined;
	const key = word.toLowerCase().replace(/(?:\s*[:：]\s*(?=\d|$)|\s+\d).*$/u, "");
	const entry = statuses.get(key);
	if (entry) return entry;
	if (
		/^(?:(?:离线|断网|单元|集成|回归|浏览器|冒烟)?测试已?通过|已通过(?:离线|断网|单元|集成|回归|浏览器|冒烟)测试|[\d,]+\s*(?:个文件|份标注|张图像)全部匹配)$/u.test(
			key,
		)
	)
		return { tone: "ok" };
	return undefined;
}

// A clear state at the beginning of a sentence, not a mention anywhere in the prose.
export function leadingStatus(text: string) {
	const word = /^\s*([^，,。；;：:！!\n]{1,18})(?=[，,。；;：:！!])/u.exec(text)?.[1].trim();
	if (
		!word ||
		!/^(?:已|未|待|需|进行中|部分完成|测试通过|验证通过|保持不变|失败|受阻|Done|Failed|Passed|Blocked|Unverified|In progress|Needs you)/i.test(
			word,
		)
	)
		return undefined;
	const status = statusOf(word);
	return status && { word, status };
}

const headings = new Map<string, Glyph>();
function heading(icon: Glyph, words: string) {
	for (const word of words.toLowerCase().split("|")) headings.set(word, icon);
}
heading("flag", "结果|结论|核对结果|文件核对结果|最终结论|结论摘要|判断|Result|Results|Verdict");
heading("result", "评测结果|实验结果|状态|当前状态|进度|统计|汇总|概览|Status|Scoreboard");
heading("arrow", "下一步|接下来|行动|影响|执行|操作|运行|处理方式|Next|Next steps|Effect|Run|Do");
heading("danger", "风险|注意事项|注意|限制|局限|已知问题|费用|成本|保护措施|Risk|Risks|Limits|Cost|Guard");
heading("fix", "修复内容|修复|解决方案|修复方案|做法|如何处理|解除阻塞|Fix|How|Unblock");
heading("ok", "核对|已核查|验证|验证结果|测试|测试结果|检查|检查结果|Checked|Check");
heading("mode", "原因|根因|分析|发现|问题|问题定位|调查结果|为什么|Finding|Findings|Cause|Why");
heading("eye", "证据|依据|审阅|查看|Evidence|Review|See");
heading("star", "建议|推荐方案|思路|选项|方案|决策|Ideas|Options|Decision");
heading("list", "计划|规则|步骤|剩余|待办事项|Plan|Rule|Left");
heading("file", "文件|目录|路径|分支|输出文件|File|Folder|Branch");
heading("terminal", "命令|终端|示例|用法|Terminal|Example");
heading("pin", "回滚|撤销|Rollback|Undo");
heading("note", "说明|背景|示意|标签|图标|配色|Pills|Icons|Colors");

export function headingIcon(title: string) {
	const key = title
		.trim()
		.replace(/^(?:\d+[.、)．]|[一二三四五六七八九十]+、)\s*/u, "")
		.split(/[:：]/u, 1)[0]
		.trim()
		.toLowerCase();
	return headings.get(key);
}
