import { defineFacet } from "@earendil-works/pi-roam/v1";
import { defineExtension, section } from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins } from "@earendil-works/pi-roam/v1/worker/harness";
import { emphasis } from "./plugin.ts";

const guidance =
	"In user-facing progress and result reports, when useful, put a short bold status next to its item, in the reply language. Examples: **已完成**, **通过 12/12**, **失败**, **未验证**, **需要确认** or **Done**, **Passed 12/12**, **Failed**, **Unverified**, **Needs you**. State the next action after a problem or question. The UI supplies icons. Skip labels for ordinary conversation, code, literal output, deliverables and requested formats.";

export default defineFacet((_host, self) => {
	self.contribute(HarnessPlugins, [
		defineExtension({ name: emphasis.id("reply-style"), sections: [section("emphasis", () => guidance)] }),
	]);
});
