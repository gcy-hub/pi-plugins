import { defineFacet } from "@earendil-works/pi-roam/v1";
import { defineExtension, section } from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins } from "@earendil-works/pi-roam/v1/worker/harness";
import { emphasis } from "./plugin.ts";

const guidance = `Format substantive user-facing replies in the user's language. This includes explanations, comparisons, checks and short progress updates, not just completed work. Start with a short bold lead label and a separate, accurate bold status, then give the answer on that same line. For example:
**结果：** **已核对** 输出尺寸与原图一致。
**结论：** **部分完成** 文件已齐，归档还没结束。
**建议：** **推荐** 先用小样本比较两种方法。
**状态：** **保持不变** 本次只读检查，未修改配置。
**Result:** **Observed** The job is still running.
Use short headings or bold leads for findings, evidence, cause, risk, options and next steps. In lists and tables label each distinct outcome next to its item. When there are multiple outcomes, make outstanding work easy to find. Do not repeat the same badge on every sentence or add a redundant summary.
Use **已完成** (Done), **通过 12/12** (Passed), **已修复** (Fixed), **进行中** (In progress), **失败** (Failed), **阻塞** (Blocked), **未验证** (Unverified), **需要确认** (Needs you) or **不可逆** (Irreversible) as appropriate. Follow issues and requests with the action needed. Use **已核对** (Observed) only for direct evidence; use **推断** (Inferred) for inference. If no status applies, use only the lead label. Never invent work, evidence or risks to fill the format.
Keep punctuation and prose outside status markers. Bold short anchor terms, not whole paragraphs. The UI supplies icons. Skip formatting for greetings, simple acknowledgments, literal output, code, document content and any conflicting requested format.`;

export default defineFacet((_host, self) => {
	self.contribute(HarnessPlugins, [
		defineExtension({ name: emphasis.id("reply-style"), sections: [section("emphasis", () => guidance)] }),
	]);
});
