import assert from "node:assert/strict";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { BACKGROUND_CONTEXT as ctx, sessionOf } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	BROWSER_SKIP,
	DESKTOP,
	ids,
	openPage,
	owner,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";
import { headingIcon, leadingStatus, statusOf } from "../labels.ts";

test("match only whole status words and their details", () => {
	for (const [label, tone] of Object.entries({
		"通过 12/12": "ok",
		"抽检 12/12": "mode",
		"Failed: 3 tests": "bad",
		"Needs you": "ask",
		共享资源: "owner",
		已测试通过: "ok",
		"离线测试已通过：": "ok",
		"66,575 个文件全部匹配": "ok",
		未迁移: "ask",
		已核对: "ok",
		完整: "ok",
		已通过断网测试: "ok",
		不可逆: "danger",
		可选: "note",
	}))
		assert.equal(statusOf(label)?.tone, tone);
	for (const word of ["Donegal", "通过率", "完成任务", "Failed tests", "调查结果"])
		assert.equal(statusOf(word), undefined);
});

test("lead labels and word-specific icons", () => {
	for (const [lead, icon] of Object.entries({
		"1. 文件核对结果": "flag",
		"4. 建议": "star",
		"结论：还有两组待归档": "flag",
		Status: "result",
		"Next:": "arrow",
		证据: "eye",
	}))
		assert.equal(headingIcon(lead), icon);
	assert.equal(leadingStatus("已完成，文件大小减少了 90%。")?.word, "已完成");
	for (const text of [
		"这个操作已完成，",
		"已完成率，",
		"已完成的项目：",
		"未验证是否完整。",
		"通过率：",
		"是否已完成？",
	])
		assert.equal(leadingStatus(text), undefined);
	for (const [label, icon] of Object.entries({
		Observed: "eye",
		Keep: "pin",
		已核对: "eye",
		保持不变: "pin",
		"In progress": "progress",
	}))
		assert.equal(statusOf(label)?.icon, icon);
});

test("solid on first open, live switches, persistence and literal code", { skip: BROWSER_SKIP }, async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "pi-emphasis-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	for (const file of [
		"plugin.json",
		"plugin.ts",
		"server.ts",
		"web.tsx",
		"worker.ts",
		"decorate.ts",
		"icons.ts",
		"labels.ts",
		"settings.module.css",
		"emphasis.css",
	])
		await copyFile(join(import.meta.dirname, "..", file), join(dir, file));
	const page = await openPage(
		{
			plugins: [TEST_MODEL_PROVIDER, dir],
			viewport: DESKTOP,
			as: owner,
			allowWarnings: "test provider",
			colorScheme: "light",
		},
		ctx,
	);
	t.after(() => page.close(ctx));
	const b = page.browser;
	const reply =
		"## 评测结果\n\n**已完成** 1,200 张 **RGBA** 图像。\n\n**失败** 显存不足。\n\n[[Needs you]] 重试吗？\n\n`[[Done]]`\n\n```text\n**失败** [[Done]]\n```";
	const extra =
		"\n\n**Result** **Observed** 文件核对完成。\n\n**状态：** **保持不变** 未移动文件。\n\n**已完成，离线 HTML 已保存到本地。**\n\n**已通过断网测试**，可以离线使用。\n\n**结论：** 文件存在，但仍有两组未迁移。\n\n### 1. 文件核对结果\n\n| 项目 | 状态 |\n|---|---|\n| 训练 | **完整** |\n| 评测 | **未迁移** |\n\n**In progress** [[Keep]] **通过率** **未验证是否完整**\n\n[**已完成**](https://example.org)\n\n## 4. 建议\n\n**结论：多个文件仍在旧目录 `a/b` 中。**\n\n**已完成** 将结果交给 **审核人**。";
	const url = await page.server.host.root(async (c) => {
		const things = await c.get(Things, {});
		const workspace = await things.pi({}, c);
		const provider = await testModelProvider(page.server, { workspace, by: page.as, script: [reply + extra] }, ctx);
		const session = sessionOf(
			(
				await makeWorkspace(
					things,
					SessionWorkspace,
					{
						workspace,
						name: "Emphasis",
						by: { kind: "person", person: page.as.person },
						input: { model: { provider, model: ids.model("faux-1"), thinking: "off" } },
					},
					c,
				)
			).workspace,
		);
		return `/w/${workspace}/${session}`;
	}, ctx);
	await page.open(url);
	assert.equal(await b.evaluate(`!!document.querySelector('[data-plugins-chip=failed]')`), false);
	await b.type("[data-composer] [data-message]", "[[Done]]");
	await b.click("[data-composer-send]");
	const body = "[data-transcript-answer=final] [data-transcript-markdown]";
	const waitLook = (look: string) =>
		b.wait(`!!document.querySelector('${body}[data-gcy-look=${look}] [data-gcy-tone=ok]')`);
	await b.wait(`!!document.querySelector('${body} [data-gcy-brackets]')`);
	await waitLook("fill");
	assert.match(
		await b.evaluate<string>(
			`getComputedStyle(document.querySelector('${body} [data-gcy-tone=ok]'), '::before').maskImage`,
		),
		/svg/,
	);
	assert.deepEqual(
		await b.evaluate(`Array.from(document.querySelectorAll('${body} [data-gcy-tone]'), x=>x.dataset.gcyTone)`),
		["ok", "bad", "ask", "ok", "ok", "ok", "ok", "ok", "ask", "ask", "ok", "ok"],
	);
	assert.equal(
		await b.evaluate(
			`!!document.querySelector('pre [data-gcy-tone],code [data-gcy-tone],[data-transcript-user] [data-gcy-tone]')`,
		),
		false,
	);
	assert.equal(await b.evaluate(`!!document.querySelector('${body} [data-gcy-heading=result]')`), true);
	const rendered = () =>
		b.evaluate(`Array.from(document.querySelectorAll('${body} [data-gcy-tone]'),x=>x.textContent)`);
	const words = [
		"已完成",
		"失败",
		"Needs you",
		"Observed",
		"保持不变",
		"已完成",
		"已通过断网测试",
		"完整",
		"未迁移",
		"In progress",
		"Keep",
		"已完成",
	];
	assert.deepEqual(await rendered(), words);
	assert.deepEqual(
		await b.evaluate(`Array.from(document.querySelectorAll('${body} [data-gcy-heading]'),x=>x.dataset.gcyHeading)`),
		["result", "flag", "result", "flag", "flag", "star", "flag"],
	);
	assert.equal(
		await b.evaluate(`document.querySelector('${body}').textContent.includes('已完成，离线 HTML 已保存到本地。')`),
		true,
	);
	assert.equal(await b.evaluate(`!!document.querySelector('${body} a [data-gcy-tone]')`), false);
	assert.notEqual(
		await b.evaluate(
			`getComputedStyle(document.querySelector('${body} [data-gcy-symbol=pin]'),'::before').maskImage`,
		),
		await b.evaluate(
			`getComputedStyle(document.querySelector('${body} [data-gcy-symbol=eye]'),'::before').maskImage`,
		),
	);
	const style = (property: string) =>
		b.evaluate(`getComputedStyle(document.querySelector('${body} [data-gcy-tone=ok]')).${property}`);
	assert.equal(await style("backgroundColor"), "rgb(8, 121, 80)");
	await page.open(`${url}?modal=pi.chrome.me/gcy-emphasis`);
	await b.wait(`!!document.querySelector('input[name=gcy-emphasis-look][value=fill]:checked')`);
	for (const look of ["soft", "line", "fill", "text"]) {
		await b.click(`input[name=gcy-emphasis-look][value=${look}]`);
		await waitLook(look);
		if (look === "line" || look === "text") assert.equal(await style("backgroundColor"), "rgba(0, 0, 0, 0)");
		if (look === "text") assert.equal(await style("borderTopWidth"), "0px");
	}
	await b.click("input[name=icons]");
	await b.wait(`!!document.querySelector('${body}:not([data-gcy-icons])')`);
	await b.reload();
	await b.wait(`!!document.querySelector('input[name=gcy-emphasis-look][value=text]:checked')`);
	await page.open(url);
	await waitLook("text");
	assert.deepEqual(await rendered(), words);
	assert.equal(await b.evaluate(`document.querySelector('${body}').hasAttribute('data-gcy-icons')`), false);
	assert.deepEqual(b.errors, []);
});
