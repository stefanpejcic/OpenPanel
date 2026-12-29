// The ten layers of /features/security/, in the order a request meets them: id (the anchor), name, edition.
// security-page.tsx takes the name and edition from here, the homepage lists them too.
export type LayerEdition = "both" | "enterprise";
export const SECURITY_LAYERS: [string, string, LayerEdition][] = [
    ["firewall", "Server firewall", "both"],
    ["https", "SSL & HSTS", "both"],
    ["cloudflare", "Cloudflare-only access", "both"],
    ["bots", "Bots & rate limits", "both"],
    ["waf", "Web application firewall", "enterprise"],
    ["isolation", "Account isolation", "both"],
    ["malware", "Malware scanning", "both"],
    ["wordpress", "WordPress protection", "both"],
    ["mail", "Mail protection", "enterprise"],
    ["login", "Logins & activity", "both"],
];
export const layerMeta = (id: string) => {
    const l = SECURITY_LAYERS.find(([i]) => i === id);
    if (!l) throw new Error(`unknown security layer ${id}`);
    return { short: l[1], edition: l[2] };
};
