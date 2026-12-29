// list prices for a year, one server with n accounts, from the vendors' pricing pages on 2026-12-23:
// cPanel Pro up to 30 paid yearly, 12 months of Premier with 100 and $0.55 for each above; 12 months of CloudLinux Unlimited; Imunify360 by users; Softaculous for a dedicated server
export const LICENSE_COSTS: [string, (n: number) => number][] = [
    ["cPanel", (n) => (12 * (n <= 30 ? 54.07 : 76.99 + Math.max(0, n - 100) * 0.55))],
    ["CloudLinux", () => 216],
    ["Imunify360", (n) => (n <= 30 ? 300 : n <= 250 ? 420 : 540)],
    ["Softaculous", () => 24],
];
