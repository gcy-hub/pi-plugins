// The server facet: the session triage marks and the selections the Sessions view lists (T3 Thread's own scheme,
// under this plugin's names).

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { admitOwner, serveMarks, serveSelections } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { Directory, workspaces } from "./directory.ts";
import { access } from "./directory-server.ts";
import { appearance, disposition, lists, projects, seen, until } from "./plugin.ts";

export default defineFacet((host, self) => {
	self.contribute(Preferences, [workspaces]);
	host.serve(Directory, () => ({ access }), { admit: admitOwner, untraced: true });
	serveMarks(host, [disposition, seen, until, appearance]);
	serveSelections(host, [...Object.values(lists), projects]);
});
