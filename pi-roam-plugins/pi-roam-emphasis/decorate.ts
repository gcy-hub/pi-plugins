import { headingIcon, toneOf } from "./labels.ts";
import type { Appearance } from "./plugin.ts";

const BODY = "[data-transcript-answer] [data-transcript-markdown]";
const SKIP = "code,pre,button,a,kbd,[data-chip-kind],[data-mention-open],[contenteditable=true]";

function mark(body: HTMLElement, options: Appearance) {
	body.dataset.gcyLook = options.look;
	body.toggleAttribute("data-gcy-icons", options.icons);
	body.toggleAttribute("data-gcy-bold", options.bold);
	for (const el of body.querySelectorAll<HTMLElement>("strong,h1,h2,h3,h4,h5,h6")) {
		const plain = !el.closest(SKIP) && !el.querySelector(`${SKIP},[data-gcy-brackets]`);
		const label = el.textContent ?? "";
		if (el.tagName === "STRONG") {
			const tone = plain && toneOf(label);
			if (tone) el.dataset.gcyTone = tone;
			else delete el.dataset.gcyTone;
		} else {
			const icon = plain && headingIcon(label);
			if (icon) el.dataset.gcyHeading = icon;
			else delete el.dataset.gcyHeading;
		}
	}
}

// Only settled replies need extra spans for the terminal's bare [[Done]] syntax.
// Keep React's Text node in place so the original can be restored on a refresh or unload.
type Decoration = { span: HTMLElement; pieces: { node: Text; raw: string }[] };
function bracketLabels(body: HTMLElement, originals: Set<Decoration>) {
	if (!body.closest('[data-transcript-answer="final"]') || !body.textContent?.includes("[[")) return;
	const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
	const found: Text[] = [];
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (
			node instanceof Text &&
			node.data.includes("[[") &&
			!node.parentElement?.closest(`${SKIP},[data-gcy-brackets]`)
		)
			found.push(node);
	}
	for (const text of found) {
		const pieces = [{ node: text, raw: text.data }];
		// Elanor wraps the last two words of a paragraph together, even inside [[Needs you]].
		const next = text.nextSibling;
		if (
			text.data.lastIndexOf("[[") > text.data.lastIndexOf("]]") &&
			next instanceof HTMLSpanElement &&
			next.className.includes("_together") &&
			next.firstChild instanceof Text
		) {
			pieces.push({ node: next.firstChild, raw: next.firstChild.data });
		}
		const raw = pieces.map((p) => p.raw).join("");
		const span = document.createElement("span");
		span.dataset.gcyBrackets = "";
		let pos = 0;
		for (const match of raw.matchAll(/\[\[([^[\]\n]{1,32})\]\]/g)) {
			const tone = toneOf(match[1]);
			if (!tone) continue;
			const tag = document.createElement("span");
			tag.dataset.gcyTone = tone;
			tag.textContent = match[1];
			span.append(raw.slice(pos, match.index), tag);
			pos = match.index + match[0].length;
		}
		if (!pos) continue;
		span.append(raw.slice(pos));
		originals.add({ span, pieces });
		for (const piece of pieces) piece.node.data = "";
		text.after(span);
	}
}

export function decorate(options: Appearance) {
	const originals = new Set<Decoration>();
	function restore(dispose: boolean) {
		for (const item of originals) {
			const { span, pieces } = item;
			if (!dispose && pieces[0].node.nextSibling === span && pieces.every((p) => p.node.isConnected && !p.node.data))
				continue;
			for (const { node, raw } of pieces) if (!node.data) node.data = raw;
			span.remove();
			originals.delete(item);
		}
	}
	function update(body: HTMLElement) {
		mark(body, options);
		bracketLabels(body, originals);
	}
	document.querySelectorAll<HTMLElement>(BODY).forEach(update);
	const observer = new MutationObserver((records) => {
		restore(false);
		const changed = new Set<HTMLElement>();
		function collect(el: Element) {
			const body = el.closest<HTMLElement>(BODY);
			if (body) changed.add(body);
			else for (const node of el.querySelectorAll<HTMLElement>(BODY)) changed.add(node);
		}
		for (const record of records) {
			const el = record.target instanceof Element ? record.target : record.target.parentElement;
			const body = el?.closest<HTMLElement>(BODY);
			if (body) changed.add(body);
			else if (record.type === "attributes" && el) collect(el);
			else for (const child of record.addedNodes) if (child instanceof Element) collect(child);
		}
		for (const body of changed) if (body.isConnected) update(body);
	});
	observer.observe(document.body, {
		subtree: true,
		childList: true,
		characterData: true,
		attributeFilter: ["data-transcript-answer"],
	});
	return () => {
		observer.disconnect();
		restore(true);
		for (const body of document.querySelectorAll<HTMLElement>(BODY)) {
			delete body.dataset.gcyLook;
			delete body.dataset.gcyIcons;
			delete body.dataset.gcyBold;
			for (const node of body.querySelectorAll<HTMLElement>("[data-gcy-tone],[data-gcy-heading]")) {
				delete node.dataset.gcyTone;
				delete node.dataset.gcyHeading;
			}
		}
	};
}
