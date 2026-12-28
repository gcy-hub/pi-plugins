import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import type { Listing, Request } from "./directory.ts";

// Only the fixed program travels in the shell command. Paths and names are JSON on stdin.
const program = `
import os, sys, json, shutil, base64
home = os.path.expanduser("~")
for line in sys.stdin:
    q = json.loads(line)
    path = os.path.normpath(q["path"] or home)
    op, name, target = q["op"], q["name"], q["target"]
    result = dict(path=path, entries=[], error="")
    def child(name):
        if name in ("", ".", "..", ".ssh") or "/" in name:
            raise ValueError("请输入单个有效名称")
        return os.path.join(path, name)
    try:
        if not os.path.isabs(path) or ".ssh" in path.split("/") or ".ssh" in os.path.realpath(path).split("/"):
            raise ValueError("请选择允许访问的绝对路径")
        if op == "preview":
            if not os.path.isfile(path):
                raise ValueError("仅可预览普通文件")
            size = os.path.getsize(path)
            if size > 32 * 1024 * 1024:
                raise ValueError("文件超过 32 MiB 预览上限")
            with open(path, "rb") as f:
                f.seek(q.get("offset", 0))
                result.update(size=size, data=base64.b64encode(f.read(384 * 1024)).decode("ascii"))
        else:
            if op != "list":
                src = child(name)
                if op in ("delete", "rename") and not os.path.islink(src) and os.path.commonpath([os.path.realpath(src), os.path.realpath(home)]) == os.path.realpath(src):
                    raise ValueError("不能删除或重命名主目录及其上级目录")
                if op == "file":
                    open(src, "xb").close()
                elif op == "folder":
                    os.mkdir(src)
                elif op == "rename":
                    dst = child(target)
                    if os.path.lexists(dst):
                        raise ValueError("目标已存在：" + target)
                    os.rename(src, dst)
                elif op == "delete":
                    if os.path.islink(src) or not os.path.isdir(src):
                        os.unlink(src)
                    else:
                        shutil.rmtree(src)
            with os.scandir(path) as rows:
                for row in rows:
                    if row.name == ".ssh": continue
                    kind = "link" if row.is_symlink() else "folder" if row.is_dir() else "file"
                    result["entries"].append(dict(name=row.name, kind=kind))
            result["entries"].sort(key=lambda row:(row["kind"] != "folder", row["name"].casefold()))
    except (OSError,ValueError) as err:
        result["error"] = str(err)
    print("PI_DIR:" + json.dumps(result, separators=(",", ":")), flush=True)
`;

// One ordered request stream per device. Closing stdin releases Python and SSH after idle time.
const sessions = new Map<Request["device"], ReturnType<typeof connect>>();
function connect(device: Request["device"]) {
	const child =
		device === "local"
			? spawn("/usr/bin/python3", ["-c", program])
			: spawn("ssh", [
					"-o",
					"BatchMode=yes",
					"-o",
					"ConnectTimeout=10",
					"-o",
					"ServerAliveInterval=15",
					"-o",
					"ServerAliveCountMax=2",
					device,
					`python3 -c '${program}'`,
				]);
	const queue: Array<(result: Listing) => void> = [];
	let idle: ReturnType<typeof setTimeout> | undefined;
	let error = "";
	const send = (q: Request) =>
		new Promise<Listing>((resolve) => {
			clearTimeout(idle);
			queue.push(resolve);
			child.stdin.write(`${JSON.stringify(q)}\n`);
		});
	function close() {
		clearTimeout(idle);
		if (sessions.get(device) === send) sessions.delete(device);
		child.stdin.end();
	}
	child.stderr.setEncoding("utf8").on("data", (data) => {
		error += data;
	});
	child.on("error", (err) => {
		error = err.message;
	});
	child.stdin.on("error", () => child.kill());
	child.on("close", () => {
		close();
		for (const resolve of queue) resolve({ path: "", entries: [], error: error.trim() || "连接已断开，请刷新目录" });
	});
	createInterface({ input: child.stdout }).on("line", (line) => {
		if (!line.startsWith("PI_DIR:")) return;
		const result: Listing = JSON.parse(line.slice(7));
		queue.shift()?.(result);
		if (!queue.length) idle = setTimeout(close, 120000);
	});
	return send;
}
export function access(q: Request): Promise<Listing> {
	let send = sessions.get(q.device);
	if (!send) {
		send = connect(q.device);
		sessions.set(q.device, send);
	}
	return send(q);
}
