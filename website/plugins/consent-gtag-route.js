// page_view on client-side navigation, as @docusaurus/plugin-google-gtag did
// (see plugins/consent.js, which replaced it)
export default {
    onRouteDidUpdate({ location, previousLocation }) {
        if (
            previousLocation &&
            (location.pathname !== previousLocation.pathname ||
                location.search !== previousLocation.search ||
                location.hash !== previousLocation.hash)
        ) {
            // the title updates on the next tick, so send it from there
            setTimeout(() => {
                if (typeof window.gtag !== "function") return;
                window.gtag("set", "page_path", location.pathname + location.search + location.hash);
                window.gtag("event", "page_view");
            });
        }
    },
};
