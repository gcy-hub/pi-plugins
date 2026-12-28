import assert from "node:assert/strict";
import { cp, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as ctx } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	BROWSER_SKIP,
	ids,
	openPage,
	owner,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

it("saves directory workspaces under the selected device", { skip: BROWSER_SKIP }, async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "tswy-sidebar-projects-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	// Load the sibling Agent Room contract from the same tree as the sidebar, not an isolated sidebar copy.
	const root = join(dir, "sidebar");
	for (const name of ["sidebar", "agent-room"])
		await cp(join(import.meta.dirname, "..", "..", name), join(dir, name), {
			recursive: true,
			filter: (path) => !["node_modules", "test", "docs"].some((part) => path.endsWith(`/${part}`)),
		});
	const page = await openPage(
		{
			plugins: [TEST_MODEL_PROVIDER, root, join(root, "..", "agent-room")],
			viewport: { width: 1280, height: 900, phone: false },
			as: owner,
			allowWarnings: "test provider",
			colorScheme: "light",
		},
		ctx,
	);
	t.after(() => page.close(ctx));
	const { browser: b, server } = page;
	const by = { kind: "person", person: page.as.person } as const;
	const address = await server.host.root(async (c) => {
		const things = await c.get(Things, {});
		const pi = await things.pi({}, c);
		const provider = await testModelProvider(server, { workspace: pi, by: page.as, script: ["Ready"] }, ctx);
		const home = (
			await makeWorkspace(
				things,
				Project,
				{ workspace: pi, name: "Test", by, input: { folder: ids.folder(dir) } },
				c,
			)
		).workspace;
		const session = (
			await makeWorkspace(
				things,
				SessionWorkspace,
				{
					workspace: home,
					name: "Files",
					by,
					input: { model: { provider, model: ids.model("faux-1"), thinking: "off" } },
				},
				c,
			)
		).workspace;
		return `/w/${pi}/${home}/${session}`;
	}, ctx);
	await writeFile(
		join(dir, "0000.png"),
		Buffer.from(
			"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
			"base64",
		),
	);
	await symlink("0000.png", join(dir, "linked.png"));
	await writeFile(join(dir, "sample.py"), 'def greet(user):\n    return "Hello " + user\n');
	await symlink("sample.py", join(dir, "linked.py"));
	await page.open(address);
	await b.wait(`!!document.querySelector('[data-sidebar-tab=directory]')`);
	const click = async (selector: string) => b.evaluate(`document.querySelector('${selector}').click()`);
	await click("[data-sidebar-tab=directory]");
	await b.wait(`!!document.querySelector('[aria-label="本机 添加工作区"]')`);
	assert.deepEqual(
		await b.evaluate(
			`Array.from(document.querySelectorAll('fieldset button[aria-expanded]'),el=>el.innerText.slice(1).trim())`,
		),
		["本机", "remote-1", "remote-2"],
	);
	await click('[aria-label="本机 添加工作区"]');
	await b.wait('!!document.querySelector("dialog[open] input")');
	await b.evaluate(
		`(()=>{const input=document.querySelector('dialog[open] input');input.value=${JSON.stringify(dir)};input.form.requestSubmit()})()`,
	);
	await b.wait(`!!document.querySelector('[data-root="${dir}"]')`);
	const branch = `fieldset button[title="${dir}/sidebar"]`;
	const sibling = `fieldset button[title="${dir}/agent-room"]`;
	await b.evaluate(`document.querySelector('${branch}').click();document.querySelector('${sibling}').click()`);
	await b.wait(
		`!!document.querySelector('[title="${dir}/sidebar/plugin.ts"]') && !!document.querySelector('[title="${dir}/agent-room/plugin.ts"]')`,
	);
	await writeFile(join(dir, "sidebar", "fresh.py"), "x=1");
	await b.wait(`!!document.querySelector('[data-sidebar-action=refresh]:enabled')`);
	await click("[data-sidebar-action=refresh]");
	await b.wait(`!!document.querySelector('[title="${dir}/sidebar/fresh.py"]')`);
	await click("[data-sidebar-action=collapse]");
	await b.wait(
		`!document.querySelector('[title="${dir}/sidebar/plugin.ts"]') && !document.querySelector('[title="${dir}/agent-room/plugin.ts"]')`,
	);
	await click('[aria-label="返回设备列表"]');
	await b.wait(`!!document.querySelector('fieldset button[title="${dir}"]')`);
	await click(`fieldset button[title="${dir}"]`);
	await b.wait(`!!document.querySelector('${branch}')`);
	await click(branch);
	await b.wait(`!!document.querySelector('[title="${dir}/sidebar/plugin.ts"]')`);
	const png = `fieldset button[title="${dir}/0000.png"]`;
	assert.equal(await b.evaluate(`document.querySelector('${png}').textContent.trim()`), "0000.png");
	await b.evaluate(
		`document.querySelector('${png}').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:120,clientY:280}))`,
	);
	await pause(250);
	const menu = await b.evaluate<string[]>(
		`Array.from(document.querySelectorAll('[role=menuitem]'),e=>e.textContent.trim())`,
	);
	assert.deepEqual(menu, ["打开", "复制绝对路径", "复制相对路径", "重命名", "删除"]);
	await b.evaluate(`document.querySelector('[role=menuitem]').click()`);
	await b.wait(`document.querySelector('[data-directory-facts]')?.innerText.includes('1 × 1')`);
	assert.equal(await b.evaluate(`document.querySelector('[data-directory-preview] header').title`), `${dir}/0000.png`);
	assert.match(await b.evaluate<string>(`document.querySelector('[data-directory-facts]').innerText`), /68 B/);
	await click('[data-directory-facts] button[title="放大"]');
	await b.wait(`document.querySelector('[data-directory-facts]').innerText.includes('125%')`);
	await click('[data-directory-facts] button[title="适应窗口"]');
	await b.wait(`document.querySelector('[data-directory-facts]').innerText.includes('100%')`);
	await click(`fieldset button[title="${dir}/sidebar/plugin.ts"]`);
	await b.wait(`!!document.querySelector('[data-files-pane-file="${dir}/sidebar/plugin.ts"]')`);
	await b.wait(`!!document.querySelector('[data-files-file]')`);
	assert.equal(
		await b.evaluate(`getComputedStyle(document.querySelector('[data-files-pane-file]'),'::before').content`),
		JSON.stringify(`${dir}/sidebar/plugin.ts`),
	);
	await click(`fieldset button[title="${dir}/linked.py"]`);
	await b.wait(`!!document.querySelector('[data-language=py]')`);
	await b.wait(`!!document.querySelector('[data-language=py] [data-code-look=colored]')`);
	await click(`fieldset button[title="${dir}/linked.png"]`);
	await b.wait(`document.querySelector('[data-directory-preview="${dir}/linked.png"] img')?.naturalWidth===1`);
	await click("[data-sidebar-tab=sessions]");
	await pause(150);
	await click("[data-sidebar-tab=directory]");
	await b.wait(`!!document.querySelector('[aria-label="本机 添加工作区"]')`);
	await click("fieldset button[aria-expanded]");
	await b.wait(`!!document.querySelector('fieldset button[title="${dir}"]')`);
	assert.deepEqual(server.errors, []);
});
