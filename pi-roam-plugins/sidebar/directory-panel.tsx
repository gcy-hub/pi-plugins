import {
	ArrowBackIcon,
	ContextMenu,
	DescriptionIcon,
	ErrorLine,
	FolderIcon,
	ImageIcon,
	useAction,
	useHeld,
	useMe,
} from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { type ReactNode, useRef, useState } from "react";
import styles from "./directory.module.css";
import { type Device, Directory, devices, type Listing, type Request, workspaces } from "./directory.ts";
import { imageFile, openFile, Preview, type Spot } from "./directory-preview.tsx";
import { SectionAction } from "./section-head.tsx";

const empty = [] as const;
const join = (path: string, name: string) => (path === "/" ? `/${name}` : `${path}/${name}`);
const choices = Object.keys(devices) as Device[];
export function DirectoryPanel() {
	const me = useMe();
	const owner = me?.kind === "person" && me.owner;
	const hold = useHeld(Directory, owner ? {} : undefined, empty);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(held);
	const [roots, save] = usePreference(workspaces);
	const [expanded, setExpanded] = useState<Partial<Record<Device, boolean>>>({});
	const reads = useAction(held);
	const pending = useRef(new Set<string>());
	const [opened, setOpened] = useState(new Set<string>());
	const [tree, setTree] = useState(new Map<string, { entries: Listing["entries"]; at: number }>());
	const [menu, setMenu] = useState<ReactNode>();
	const [workspace, setWorkspace] = useState<Spot>();
	const [fallback, setFallback] = useState<Spot>();
	const [current, setCurrent] = useState("");
	const [dialog, setDialog] = useState<{ title: string; initial?: string; submit: (value: string) => void }>();
	const [notice, setNotice] = useState("");
	if (!owner) return <p>仅 Pi 所有者可访问设备目录。</p>;
	if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
	if (!held) return <p>正在连接…</p>;
	function collapse() {
		setOpened(new Set());
		setMenu(undefined);
		if (!workspace) setExpanded({});
		setNotice("");
	}
	function back() {
		setWorkspace(undefined);
		setOpened(new Set());
		setMenu(undefined);
		setNotice("");
	}
	function enter(device: Device, path: string) {
		setWorkspace({ device, path });
		setOpened(new Set());
		void read(device, path, "open");
	}
	function refresh() {
		setNotice("");
		setMenu(undefined);
		if (!workspace) {
			setTree(new Map());
			for (const d of choices) if (expanded[d]) for (const path of roots[d]) void read(d, path, "refresh");
			return;
		}
		const { device, path } = workspace;
		const base = `${device}:${path}`;
		const prefix = base.endsWith("/") ? base : `${base}/`;
		setTree((before) => new Map([...before].filter(([key]) => !key.startsWith(prefix) || opened.has(key))));
		void read(device, path, "refresh");
		for (const key of opened)
			if (key.startsWith(prefix) && key !== base) void read(device, key.slice(device.length + 1), "refresh");
	}
	function expand(key: string) {
		setOpened((before) => new Set(before).add(key));
	}
	async function read(d: Device, path: string, mode: "open" | "prefetch" | "refresh") {
		if (!held) return;
		const key = `${d}:${path}`;
		if (mode === "open") {
			setNotice("");
			setMenu(undefined);
			expand(key);
		}
		const cached = tree.get(key);
		if (pending.current.has(key) || (mode !== "refresh" && cached && Date.now() - cached.at < 5000)) return;
		pending.current.add(key);
		const answer = await reads.overlap((ctx) =>
			held.plain.access({ device: d, path, op: "list", name: "", target: "" }, ctx),
		);
		pending.current.delete(key);
		if (answer.kind !== "done" || answer.value.error) {
			if (mode !== "prefetch" || !cached)
				setNotice(`${devices[d]} · ${answer.kind === "done" ? answer.value.error : answer.error}`);
			if (!cached)
				setOpened((before) => {
					const next = new Set(before);
					next.delete(key);
					return next;
				});
			return;
		}
		const { entries } = answer.value;
		setTree((before) => new Map(before).set(key, { entries, at: Date.now() }));
	}
	async function load(d: Device, path: string, op: Request["op"], name = "", target = "") {
		if (!held || action.pending) return;
		setNotice("");
		setMenu(undefined);
		const answer = await action.run((ctx) =>
			held.plain.access({ device: d, path, op, name: op === "list" ? "" : name, target }, ctx),
		);
		if (answer.kind !== "done") return;
		const result = answer.value;
		if (result.error) {
			setNotice(`${devices[d]} · ${result.error}`);
			return;
		}
		if (op === "list") {
			const paths = roots[d].filter((item) => item !== name);
			if (!paths.includes(result.path)) paths.push(result.path);
			const saved = await action.run((ctx) => save({ ...roots, [d]: paths }, ctx));
			if (saved.kind !== "done") return;
			setWorkspace({ device: d, path: result.path });
			setOpened(new Set());
		}
		const key = `${d}:${result.path}`;
		const old = op === "list" ? undefined : `${d}:${join(path, name)}`;
		function keep(item: string) {
			return !old || (item !== old && !item.startsWith(`${old}/`));
		}
		setOpened((before) => new Set([...before].filter(keep)).add(key));
		setTree((before) =>
			new Map([...before].filter(([item]) => keep(item))).set(key, { entries: result.entries, at: Date.now() }),
		);
	}
	function configure(d: Device, old = "") {
		setExpanded({ ...expanded, [d]: true });
		setDialog({
			title: `${devices[d]} · ${old ? "修改" : "添加"}工作区（绝对路径）`,
			initial: old,
			submit: (value) => void load(d, value, "list", old),
		});
	}
	function forget(d: Device, path: string) {
		setMenu(undefined);
		setNotice("");
		void action
			.run((ctx) => save({ ...roots, [d]: roots[d].filter((item) => item !== path) }, ctx))
			.then((answer) => {
				if (answer.kind === "done" && workspace) back();
			});
	}
	async function copy(value: string) {
		try {
			await navigator.clipboard.writeText(value);
			setNotice(`已复制：${value}`);
			setMenu(undefined);
		} catch {
			setNotice(`请手动复制：${value}`);
		}
	}
	function row(
		d: Device,
		path: string,
		name: string,
		kind: "file" | "folder" | "link",
		depth: number,
		root = path,
	): ReactNode {
		const top = depth === 0;
		const full = top ? path : join(path, name);
		const folder = kind === "folder";
		const key = `${d}:${full}`;
		const inside = top && !!workspace;
		const open = top ? inside : folder && opened.has(key);
		function show() {
			setCurrent(key);
			const spot = { device: d, path: full };
			if (!openFile(spot, kind === "link")) setFallback(spot);
		}
		function toggle() {
			if (top) {
				if (!inside) enter(d, path);
				return;
			}
			if (!folder) {
				show();
				return;
			}
			if (!open) {
				void read(d, full, "open");
				return;
			}
			setOpened((before) => {
				const next = new Set(before);
				for (const item of next) if (item === key || item.startsWith(`${key}/`)) next.delete(item);
				return next;
			});
			setMenu(undefined);
		}
		function create(op: "file" | "folder") {
			setDialog({
				title: op === "file" ? "新建文件" : "新建目录",
				initial: "",
				submit: (value) => void load(d, full, op, value),
			});
		}
		function rename() {
			setDialog({
				title: "重命名",
				initial: name,
				submit: (value) => {
					if (value !== name) void load(d, path, "rename", name, value);
				},
			});
		}
		function remove() {
			setDialog({
				title: `从 ${devices[d]} 永久删除${folder ? "目录及全部内容" : "此项"}？\n${full}\n此操作无法撤销。`,
				submit: () => void load(d, path, "delete", name),
			});
		}
		const entries = open ? tree.get(key)?.entries : undefined;
		function actions() {
			setMenu(
				<>
					{!folder && <ContextMenu.Item onClick={show}>打开</ContextMenu.Item>}

					<ContextMenu.Item onClick={() => void copy(full)}>复制绝对路径</ContextMenu.Item>
					<ContextMenu.Item onClick={() => void copy(top ? "." : full.slice(root === "/" ? 1 : root.length + 1))}>
						复制相对路径
					</ContextMenu.Item>
					{folder && (
						<>
							<ContextMenu.Item onClick={() => create("file")}>新建文件</ContextMenu.Item>
							<ContextMenu.Item onClick={() => create("folder")}>新建目录</ContextMenu.Item>
							{!top && (
								<ContextMenu.Item onClick={() => void load(d, full, "list")}>添加为工作区</ContextMenu.Item>
							)}
							<ContextMenu.Item
								onClick={() => {
									setMenu(undefined);
									if (inside) refresh();
									else void read(d, full, "refresh");
								}}
							>
								刷新
							</ContextMenu.Item>
						</>
					)}
					{top && (
						<>
							<ContextMenu.Item onClick={() => configure(d, full)}>修改工作区</ContextMenu.Item>
							<ContextMenu.Item title="仅从列表移除，不删除文件" onClick={() => forget(d, full)}>
								移除工作区
							</ContextMenu.Item>
						</>
					)}
					{!top && (
						<>
							<ContextMenu.Item onClick={rename}>重命名</ContextMenu.Item>
							<ContextMenu.Item className={styles.remove} onClick={remove}>
								删除
							</ContextMenu.Item>
						</>
					)}
				</>,
			);
		}
		return (
			<div key={full}>
				<div
					className={inside ? styles.workspaceHead : styles.row}
					data-selected={current === key}
					style={{ paddingInlineStart: Math.min(Math.max(0, depth - 1) * 13, 120) }}
				>
					{inside ? (
						<>
							<button type="button" title="返回设备列表" aria-label="返回设备列表" onClick={back}>
								<ArrowBackIcon />
							</button>
							<strong data-root={path} title={`${devices[d]} · ${path}`} onContextMenuCapture={actions}>
								{devices[d]} · {path.split("/").at(-1) || "/"}
							</strong>
						</>
					) : (
						<button
							type="button"
							className={styles.label}
							title={full}
							data-entry=""
							onContextMenuCapture={actions}
							onClick={toggle}
							aria-expanded={folder && !top ? open : undefined}
						>
							<span className={styles.arrow}>{folder ? (open ? "▾" : "▸") : kind === "link" ? "↗" : null}</span>
							{folder ? <FolderIcon /> : imageFile(name) ? <ImageIcon /> : <DescriptionIcon />}
							<span className={top ? styles.root : undefined}>{name}</span>
						</button>
					)}
				</div>
				{open && !entries && !notice && <small style={{ paddingLeft: (depth + 1) * 13 }}>正在读取…</small>}
				{entries?.length === 0 && <small style={{ paddingLeft: (depth + 1) * 13 }}>空目录</small>}
				{entries?.map((entry) => row(d, full, entry.name, entry.kind, depth + 1, root))}
			</div>
		);
	}
	return (
		<fieldset className={styles.panel} disabled={action.pending}>
			{fallback && (
				<dialog
					className={styles.fallback}
					ref={(node) => {
						if (node && !node.open) node.showModal();
					}}
					onCancel={() => setFallback(undefined)}
				>
					<button type="button" onClick={() => setFallback(undefined)}>
						关闭
					</button>
					<Preview {...fallback} />
				</dialog>
			)}
			{dialog && (
				<dialog
					className={styles.dialog}
					aria-label={dialog.title}
					ref={(node) => {
						if (node && !node.open) {
							node.showModal();
							node.querySelector("input")?.select();
						}
					}}
					onCancel={() => setDialog(undefined)}
				>
					<form
						onSubmit={(e) => {
							e.preventDefault();
							const value = String(new FormData(e.currentTarget).get("entry") ?? "");
							setDialog(undefined);
							dialog.submit(value);
						}}
					>
						<strong>{dialog.title}</strong>
						{dialog.initial !== undefined && (
							<input name="entry" aria-label={dialog.title} required defaultValue={dialog.initial} />
						)}
						<div>
							<button type="button" onClick={() => setDialog(undefined)}>
								取消
							</button>
							<button type="submit" className={dialog.initial === undefined ? styles.danger : undefined}>
								{dialog.initial === undefined ? "永久删除" : "确定"}
							</button>
						</div>
					</form>
				</dialog>
			)}
			<SectionAction icon="refresh" label="" title="刷新目录" onClick={refresh} disabled={reads.pending} />
			<SectionAction icon="collapse" label="" title="全部折叠" onClick={collapse} />
			<div className={styles.head}>
				{!workspace && <strong>设备</strong>}
				<ErrorLine text={action.error} />
				{action.pending ? <output>正在处理…</output> : notice && <output>{notice}</output>}
			</div>
			<ContextMenu.Root>
				<ContextMenu.Trigger
					render={
						<div
							onContextMenuCapture={(event) => {
								if (
									!(
										event.target instanceof Element &&
										event.target.closest("button[title][data-entry],[data-root]")
									)
								)
									event.stopPropagation();
							}}
						/>
					}
				>
					{workspace
						? row(workspace.device, workspace.path, workspace.path, "folder", 0)
						: choices.map((d) => (
								<div key={d}>
									<div className={styles.bar}>
										<button
											className={styles.label}
											type="button"
											aria-expanded={!!expanded[d]}
											onClick={() => {
												setExpanded({ ...expanded, [d]: !expanded[d] });
												if (!expanded[d] && roots[d][0]) void read(d, roots[d][0], "prefetch");
												setMenu(undefined);
												setNotice("");
											}}
										>
											<span>{expanded[d] ? "▾" : "▸"}</span>
											<strong>{devices[d]}</strong>
										</button>
										<button
											type="button"
											title="添加工作区"
											aria-label={`${devices[d]} 添加工作区`}
											onClick={() => configure(d)}
										>
											＋
										</button>
									</div>
									{expanded[d] && (
										<div className={styles.workspaces}>
											{roots[d].length === 0 && (
												<button type="button" onClick={() => configure(d)}>
													添加工作区
												</button>
											)}
											{roots[d].map((path) => row(d, path, path, "folder", 0))}
										</div>
									)}
								</div>
							))}
				</ContextMenu.Trigger>
				<ContextMenu.Portal>
					<ContextMenu.Positioner>
						<ContextMenu.Popup className={styles.menu}>{menu}</ContextMenu.Popup>
					</ContextMenu.Positioner>
				</ContextMenu.Portal>
			</ContextMenu.Root>
		</fieldset>
	);
}
