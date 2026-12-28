import { arr, int, method, obj, oneOf, opt, Server, type Static, str } from "@earendil-works/pi-roam/v1";
import { sidebarPlugin } from "./plugin.ts";
export const devices = { local: "本机", "remote-1": "remote-1", "remote-2": "remote-2" };
export type Device = keyof typeof devices;
const roots = obj({ local: arr(str()), "remote-1": arr(str()), "remote-2": arr(str()) });
export const workspaces = sidebarPlugin.preference<Static<typeof roots>>("directory-roots", {
	version: 1,
	schema: roots,
	default: {
		local: [],
		"remote-1": [],
		"remote-2": [],
	},
});
const request = obj({
	device: oneOf("local", "remote-1", "remote-2"),
	path: str(),
	op: oneOf("list", "file", "folder", "rename", "delete", "preview"),
	offset: opt(int({ min: 0 })),
	name: str(),
	target: str(),
});
const result = obj({
	path: str(),
	error: str(),
	data: opt(str()),
	size: opt(int()),
	entries: arr(obj({ name: str(), kind: oneOf("file", "folder", "link") })),
});
export type Request = Static<typeof request>;
export type Listing = Static<typeof result>;
export const Directory = sidebarPlugin.remote("directory", {
	version: 3,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: {},
	methods: { access: method(request, result) },
});
