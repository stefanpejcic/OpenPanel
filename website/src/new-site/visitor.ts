// What an illustration can know about its visitor: the country, and the hour on their clock. It's only shown, nothing is
// stored. The first html has neither, so that it's the same for everyone.
import { createContext, useContext, useEffect, useState } from "react";

type Trace = { ip: string; country: string }; // country: two lower case letters, or empty
let trace: Promise<Trace> | undefined;
// Cloudflare answers this on our own domain with the visitor's IP address and its country (T1 is Tor, XX unknown)
export const cloudflareTrace = () =>
    (trace ??= fetch("/cdn-cgi/trace")
        .then((r) => (r.ok ? r.text() : ""))
        .catch(() => "")
        .then((text) => ({
            ip: /^ip=([\da-f.:]+)$/im.exec(text)?.[1] ?? "",
            country: (/^loc=(?!XX)([A-Z]{2})$/m.exec(text)?.[1] ?? "").toLowerCase(),
        })));

const SAMPLES = ["de", "nl", "fr", "it", "es", "pl", "gb", "us", "rs"];
export const sampleCountry = () => SAMPLES[Math.floor(Math.random() * SAMPLES.length)];

export const useCountry = () => {
    const [country, setCountry] = useState("");
    useEffect(() => {
        let on = true;
        cloudflareTrace().then((t) => {
            // there's no Cloudflare on localhost, any country shows how it looks, or the one in ?country=jp
            const local = () => new URLSearchParams(window.location.search).get("country") || sampleCountry();
            if (on) setCountry(t.country || (["localhost", "127.0.0.1"].includes(window.location.hostname) ? local() : ""));
        });
        return () => {
            on = false;
        };
    }, []);
    return country;
};

// where websites use something else than the country's code
const DOMAINS: Record<string, string> = {
    us: "com",
    gb: "co.uk",
    au: "com.au",
    nz: "co.nz",
    za: "co.za",
    br: "com.br",
    tr: "com.tr",
    mx: "com.mx",
    ar: "com.ar",
    ua: "com.ua",
    my: "com.my",
    sg: "com.sg",
    hk: "com.hk",
    ph: "com.ph",
    pk: "com.pk",
    bd: "com.bd",
    eg: "com.eg",
    sa: "com.sa",
    ng: "com.ng",
    ke: "co.ke",
    il: "co.il",
    kr: "co.kr",
    th: "co.th",
    cy: "com.cy",
    mt: "com.mt",
    np: "com.np",
    lb: "com.lb",
    kw: "com.kw",
    py: "com.py",
    uy: "com.uy",
    gt: "com.gt",
};
export const Country = createContext("");
// "shop.com" -> "shop.rs" in the names of the example websites
export const useLocalNames = () => {
    const country = useContext(Country);
    const domain = country ? (DOMAINS[country] ?? country) : "com";
    return (text: string) => text.replace(/\b(shop|lawfirm|bakery)\.com\b/g, `$1.${domain}`);
};

export const isNight = () => {
    const hour = new Date().getHours();
    return hour < 7 || hour >= 18;
};
export const useNight = () => {
    const [night, setNight] = useState(false);
    useEffect(() => {
        const look = () => setNight(isNight());
        look();
        const timer = setInterval(look, 60000);
        return () => clearInterval(timer);
    }, []);
    return night;
};
// hours and minutes on the visitor's clock, ten past ten in the first html
export const useClock = () => {
    const [time, setTime] = useState([10, 10]);
    useEffect(() => {
        const look = () => setTime([new Date().getHours(), new Date().getMinutes()]);
        look();
        const timer = setInterval(look, 5000);
        return () => clearInterval(timer);
    }, []);
    return time;
};
