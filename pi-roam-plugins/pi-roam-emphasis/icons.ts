const icons = {
	arrow: "M4 12h16m-7-7 7 7-7 7",
	result: "M3 3v16a2 2 0 0 0 2 2h16M8 15v-4m5 4V5m5 10V8",
	ok: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l2.7 2.7 5.7-5.8",
	bad: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9.1 9.1l5.8 5.8m0-5.8-5.8 5.8",
	ask: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM9.4 9.3A2.7 2.7 0 1 1 14 11.2C12.8 12.2 12 12.1 12 13.6m0 3.4h.01",
	mode: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
	owner: "M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Zm4-3a3.5 3.5 0 0 1 0 6.5m2 4A5 5 0 0 1 22 20",
	danger: "M10 4 2.5 17a2.3 2.3 0 0 0 2 3.5h15a2.3 2.3 0 0 0 2-3.5L14 4a2.3 2.3 0 0 0-4 0ZM12 9v4m0 3h.01",
	note: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9h.01",
	fix: "M15.5 3.5 12 7l5 5 3.5-3.5a6.3 6.3 0 0 1-7.9 7.2l-5.2 5.1a3 3 0 0 1-4.2-4.2l5.1-5.2a6.3 6.3 0 0 1 7.2-7.9Z",
};

export function installIcons() {
	const style = document.documentElement.style;
	for (const [name, path] of Object.entries(icons)) {
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="black" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="${path}"/></svg>`;
		style.setProperty(`--gcy-mask-${name}`, `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
	}
	return () => {
		for (const name of Object.keys(icons)) style.removeProperty(`--gcy-mask-${name}`);
	};
}
