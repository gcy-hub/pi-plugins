import { idOf, pathSegments, segmentsPath } from "@earendil-works/pi-roam/v1";
import { Machine, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import {
	CodeText,
	codeLanguage,
	DescriptionIcon,
	plugin,
	useAction,
	useHeld,
	useThings,
} from "@earendil-works/pi-roam/v1/web";
import { FilePane } from "@earendil-works/pi-roam/v1/web/files";
import { type SideCommandsProps, sidePart, useSessionSide } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useState } from "react";
import styles from "./directory.module.css";
import { type Device, Directory, devices } from "./directory.ts";
import { Picture } from "./directory-picture.tsx";
import { messages } from "./messages.ts";
export type Spot = { device: Device; path: string };
const pane = plugin("tswy.sidebar").sidePart<Spot>("file");
// The coding rail sits outside the session's side provider.
let openInSession: ((spot: Spot, link: boolean) => void) | undefined;
function FileCommands({ session, open }: SideCommandsProps<Spot>) {
	const side = useSessionSide();
	const machines = useThings(session, { kind: ThisDevice });
	const row = machines.kind === "ready" ? machines.rows.at(-1) : undefined;
	const local = row && idOf(Machine, row);
	useEffect(() => {
		const show = (spot: Spot, link: boolean) => {
			if (spot.device === "local" && !link && !imageFile(spot.path) && local && side)
				side.open(FilePane, { machine: local, path: spot.path });
			else open(spot);
		};
		openInSession = show;
		return () => {
			if (openInSession === show) openInSession = undefined;
		};
	}, [local, side, open]);
	return null;
}
export function openFile(spot: Spot, link: boolean) {
	if (!openInSession) return false;
	openInSession(spot, link);
	return true;
}
export const previewPart = sidePart<Spot>({
	token: pane,
	title: messages.message("directory"),
	icon: DescriptionIcon,
	commands: FileCommands,
	placement: "grouped",
	opens: "open",
	tabs: "each",
	tabTitle: (spot) => spot?.path.split("/").at(-1),
	route: {
		parse: ([device, ...names]) => {
			const path = segmentsPath(names);
			if (!Object.hasOwn(devices, device) || !path?.startsWith("/")) return undefined;
			return { value: { device: device as Device, path }, inner: [] };
		},
		format: (spot) => [spot.device, ...pathSegments(spot.path)],
	},
	component: ({ route }) => <Preview key={`${route.value.device}:${route.value.path}`} {...route.value} />,
});
const empty = [] as const;
const media: Record<string, string> = Object.assign(Object.create(null), {
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	webp: "image/webp",
	gif: "image/gif",
	bmp: "image/bmp",
	avif: "image/avif",
	svg: "image/svg+xml",
	pdf: "application/pdf",
});
export const imageFile = (name: string) => media[name.split(".").at(-1)?.toLowerCase() ?? ""]?.startsWith("image/");
export function Preview({ device, path }: Spot) {
	const hold = useHeld(Directory, {}, empty);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { overlap } = useAction(held);
	const [content, setContent] = useState<{ url: string; size: number } | { text: string } | { error: string }>();

	const mime = media[path.split(".").at(-1)?.toLowerCase() ?? ""];
	useEffect(() => {
		if (!held) return;
		let closed = false,
			url = "";
		void overlap(async (ctx) => {
			const blocks: Uint8Array<ArrayBuffer>[] = [];
			let offset = 0;
			while (!closed) {
				const result = await held.plain.access({ device, path, op: "preview", offset, name: "", target: "" }, ctx);
				if (closed) return;
				if (result.error || result.data === undefined || result.size === undefined)
					return { error: result.error || "文件读取失败" };
				if (!mime && result.size > 2 * 1024 * 1024) return { error: "文本超过 2 MiB 预览上限" };
				const bytes = Uint8Array.from(atob(result.data), (c) => c.charCodeAt(0));
				blocks.push(bytes);
				offset += bytes.length;
				if (offset >= result.size || !bytes.length) break;
			}
			if (mime) {
				url = URL.createObjectURL(new Blob(blocks, { type: mime }));
				return { url, size: offset };
			}

			try {
				const text = new TextDecoder("utf-8", { fatal: true }).decode(await new Blob(blocks).arrayBuffer());
				if (!text.includes("\0")) return { text };
			} catch {}
			return { error: "暂不支持预览此二进制文件" };
		}).then((answer) => {
			if (!closed) setContent(answer.kind === "done" ? answer.value : { error: answer.error });
		});
		return () => {
			closed = true;
			if (url) URL.revokeObjectURL(url);
		};
	}, [held, overlap, device, path, mime]);
	return (
		<section className={styles.preview} data-directory-preview={path}>
			<header title={path}>
				{devices[device]} · {path}
			</header>
			{hold.kind === "failed" ? (
				hold.error
			) : hold.kind === "unavailable" ? (
				"无法访问该设备"
			) : !content ? (
				"正在读取…"
			) : "error" in content ? (
				content.error
			) : "text" in content ? (
				<pre data-selectable="" data-language={codeLanguage(path)}>
					<CodeText language={codeLanguage(path)} code={content.text} />
				</pre>
			) : mime === "application/pdf" ? (
				<iframe title={path} src={content.url} />
			) : (
				<Picture key={content.url} path={path} url={content.url} size={content.size} />
			)}
		</section>
	);
}
