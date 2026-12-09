// Analytics and marketing tags, loaded in line with the visitor's cookie choice
// (see /cookie-policy and src/new-site/cookie-banner.tsx).
//
// - Google Analytics + Google Ads always load, in Consent Mode v2: until the
//   visitor accepts, every consent type is "denied", so Google sets no cookies
//   and only gets cookieless pings (conversions are still modeled).
//
// The choice is kept in localStorage under CONSENT_KEY: "granted" or "denied".
// This replaces the preset's gtag option, because the consent default has to
// run before the first gtag('config') and the preset injects its tags first.

const CONSENT_KEY = "op-cookie-consent";
const GTAG_IDS = ["G-5YBHWWDTL4", "AW-18287005046"];

const consentSnippet = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.OP_CONSENT_KEY = ${JSON.stringify(CONSENT_KEY)};
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  wait_for_update: 500
});
window.opSetConsent = function (granted) {
  try { localStorage.setItem(window.OP_CONSENT_KEY, granted ? 'granted' : 'denied'); } catch (e) {}
  var v = granted ? 'granted' : 'denied';
  gtag('consent', 'update', { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
};
(function () {
  var c = null;
  try { c = localStorage.getItem(window.OP_CONSENT_KEY); } catch (e) {}
  if (c === 'granted') {
    gtag('consent', 'update', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
  }
})();
`;

module.exports = function consentPlugin() {
    const isProd = process.env.NODE_ENV === "production";
    return {
        name: "openpanel-consent",
        getClientModules() {
            return isProd ? [require.resolve("./consent-gtag-route.js")] : [];
        },
        injectHtmlTags() {
            // dev: the consent functions only, so the banner works, no tracking
            const headTags = [{ tagName: "script", innerHTML: consentSnippet }];
            if (isProd) {
                // gtag.js (and the Ads container it pulls in) is fetched after the page has
                // loaded, so it doesn't compete with the first render. Commands pushed to
                // dataLayer before that are queued and run once it arrives.
                const src = `https://www.googletagmanager.com/gtag/js?id=${GTAG_IDS[0]}`;
                headTags.push({
                    tagName: "script",
                    innerHTML: `gtag('js', new Date());
${GTAG_IDS.map((id) => `gtag('config', '${id}');`).join("\n")}
(function () {
  function load() {
    var s = document.createElement('script');
    s.async = true;
    s.src = ${JSON.stringify(src)};
    document.head.appendChild(s);
  }
  function later() { (window.requestIdleCallback || function (f) { setTimeout(f, 1); })(load, { timeout: 2000 }); }
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
})();`,
                });
            }
            return { headTags };
        },
    };
};
