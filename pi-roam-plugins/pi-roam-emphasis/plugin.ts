import { bool, obj, oneOf, plugin, type Static } from "@earendil-works/pi-roam/v1";

export const emphasis = plugin("gcy.pi-roam-emphasis");
export const looks = ["soft", "line", "fill", "text"] as const;
const Appearance = obj({ look: oneOf(...looks), icons: bool(), bold: bool() });
export type Appearance = Static<typeof Appearance>;
export const appearance = emphasis.preference<Appearance>("appearance", {
	version: 1,
	schema: Appearance,
	default: { look: "fill", icons: true, bold: true },
});
