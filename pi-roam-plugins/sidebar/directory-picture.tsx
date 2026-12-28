import { RestartAltIcon } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useRef, useState } from "react";
import styles from "./directory.module.css";

function bytes(n: number) {
	if (n < 1024) return `${n} B`;
	return n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
}
function Lens({ plus = false }: { plus?: boolean }) {
	return (
		<svg
			viewBox="0 0 24 24"
			stroke="currentColor"
			strokeWidth="1.7"
			fill="none"
			strokeLinecap="round"
			aria-hidden="true"
		>
			<circle cx="10" cy="10" r="7" />
			<path d="M15 15l6 6M7 10h6" />
			{plus && <path d="M10 7v6" />}
		</svg>
	);
}
export function Picture({ url, path, size }: { url: string; path: string; size: number }) {
	const view = useRef<HTMLDivElement>(null);
	const [bounds, setBounds] = useState({ width: 0, height: 0 });
	const [pixels, setPixels] = useState<{ width: number; height: number }>();
	const [zoom, setZoom] = useState<number>();
	const [failed, setFailed] = useState(false);
	useLayoutEffect(() => {
		const node = view.current;
		if (!node) return;
		const observer = new ResizeObserver(([entry]) => setBounds(entry.contentRect));
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	const fit = pixels ? Math.min(1, bounds.width / pixels.width, bounds.height / pixels.height) : 1;
	const scale = zoom ?? fit;
	const name = path.split("/").at(-1);
	function change(factor: number) {
		setZoom(Math.min(16, Math.max(fit / 4, scale * factor)));
	}
	return (
		<>
			<div ref={view} className={styles.picture}>
				{failed ? (
					"无法解码此图片"
				) : (
					<button
						type="button"
						title={zoom === undefined ? "查看原始尺寸" : "适应窗口"}
						onClick={() => setZoom(zoom === undefined ? 1 : undefined)}
						style={{
							width: pixels ? Math.round(pixels.width * scale) : 0,
							height: pixels ? Math.round(pixels.height * scale) : 0,
						}}
					>
						<img
							src={url}
							alt={name}
							onError={() => setFailed(true)}
							onLoad={(event) => {
								const img = event.currentTarget;
								setPixels({ width: img.naturalWidth, height: img.naturalHeight });
							}}
						/>
					</button>
				)}
			</div>
			<footer className={styles.facts} data-directory-facts="">
				<div>
					<button type="button" title="缩小" onClick={() => change(0.8)}>
						<Lens />
					</button>
					<button type="button" title="适应窗口" onClick={() => setZoom(undefined)}>
						<RestartAltIcon />
					</button>
					<button type="button" title="放大" onClick={() => change(1.25)}>
						<Lens plus />
					</button>
					<button type="button" title="原始尺寸" onClick={() => setZoom(1)}>
						{Math.round(scale * 100)}%
					</button>
				</div>
				<span className={styles.filename} title={path}>
					{name}
				</span>
				{pixels && (
					<span>
						{pixels.width} × {pixels.height}
					</span>
				)}
				<span title={`${size.toLocaleString()} 字节`}>{bytes(size)}</span>
			</footer>
		</>
	);
}
