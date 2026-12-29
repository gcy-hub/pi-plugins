import { headingIcon, leadingStatus, statusOf } from "./labels.ts";
import type { Appearance } from "./plugin.ts";

const BODY = "[data-transcript-answer] [data-transcript-markdown]";
const SKIP = "code,pre,button,a,kbd,[data-chip-kind],[data-mention-open],[contenteditable=true]";
const HEADINGS = "h1,h2,h3,h4,h5,h6";

function atStart(node: Node) {
	let prev = node.previousSibling;
	while (prev instanceof Text && !prev.textContent?.trim()) prev = prev.previousSibling;
	return !prev || prev instanceof HTMLBRElement;
}

function labelStatus(el: HTMLElement, status: ReturnType<typeof statusOf>) {
	if (status) el.dataset.gcyTone = status.tone;
	else delete el.dataset.gcyTone;
	if (status?.icon) el.dataset.gcySymbol = status.icon;
	else delete el.dataset.gcySymbol;
}

function mark(body: HTMLElement, options: Appearance) {
	body.dataset.gcyLook = options.look;
	body.toggleAttribute("data-gcy-icons", options.icons);
	body.toggleAttribute("data-gcy-bold", options.bold);
	for (const el of body.querySelectorAll<HTMLElement>(`strong,${HEADINGS}`)) {
		const label = el.textContent?.trim() ?? "";
		const bold = el.tagName === "STRONG";
		const eligible = !el.closest(SKIP) && !(bold && el.closest(HEADINGS));
		const lead = atStart(el) || /[:：]$/u.test(label);
		const icon = eligible && (!bold || lead) && headingIcon(label);
		if (icon) el.dataset.gcyHeading = icon;
		else delete el.dataset.gcyHeading;
		if (bold) {
			const simple = eligible && !icon && !el.querySelector(`${SKIP},[data-gcy-brackets]`);
			labelStatus(el, simple ? statusOf(label) : undefined);
		}
	}
}

// Only decorate text nodes after the answer settles. Retain the original nodes for React and for cleanup.
type Decoration = { span: HTMLElement; pieces: { node: Text; raw: string }[] };
function textLabels(body: HTMLElement, originals: Set<Decoration>) {
	if (!body.closest('[data-transcript-answer="final"]')) return;
	const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
	const found: Text[] = [];
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (!(node instanceof Text) || !node.data || !node.parentElement) continue;
		const parent = node.parentElement;
		const start =
			parent.matches("strong,p,li,td") && atStart(node) && (parent.tagName !== "STRONG" || atStart(parent));
		if (!node.data.includes("[[") && !(start && leadingStatus(node.data))) continue;
		if (!parent.closest(`${SKIP},[data-gcy-brackets],[data-gcy-tone],${HEADINGS}`)) found.push(node);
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
		function insert(start: number, end: number, word: string, status: NonNullable<ReturnType<typeof statusOf>>) {
			const tag = document.createElement("span");
			labelStatus(tag, status);
			tag.textContent = word;
			span.append(raw.slice(pos, start), tag);
			pos = end;
		}
		const first = atStart(text) && leadingStatus(raw);
		if (first) {
			const start = raw.indexOf(first.word);
			insert(start, start + first.word.length, first.word, first.status);
		}
		for (const match of raw.matchAll(/\[\[([^[\]\n]{1,32})\]\]/g)) {
			const status = statusOf(match[1]);
			if (status) insert(match.index, match.index + match[0].length, match[1], status);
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
		textLabels(body, originals);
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
				delete node.dataset.gcySymbol;
				delete node.dataset.gcyHeading;
			}
		}
	};
}
