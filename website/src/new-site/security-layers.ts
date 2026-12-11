// The ten layers of /features/security/, in the order a request meets them: id (the anchor), name, edition.
// security-page.tsx takes the name and edition from here, the homepage lists them too.
export type LayerEdition = "both" | "enterprise";
export const SECURITY_LAYERS: [string, string, LayerEdition][] = [
    ["firewall", "Server firewall", "both"],
    ["bots", "AI & bot control", "enterprise"],
    ["waf", "Web application firewall", "enterprise"],
    ["images", "Trusted images", "both"],
    ["isolation", "Isolation & limits", "both"],
    ["malware", "Real-time malware scanning", "both"],
    ["mail", "Mail security", "enterprise"],
    ["wordpress", "WordPress security", "both"],
    ["login", "Login security", "both"],
    ["audit", "Activity log & sessions", "both"],
];
export const layerMeta = (id: string) => {
    const l = SECURITY_LAYERS.find(([i]) => i === id);
    if (!l) throw new Error(`unknown security layer ${id}`);
    return { short: l[1], edition: l[2] };
};
