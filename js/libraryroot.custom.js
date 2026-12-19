/**
 * @description Main Steam window helpers: keep --leimu-nav-w synced to the
 * live width of the supernav capsule (.AvYYV-KXj-0-) so the URL bar sits
 * seamlessly on the same row right beside it regardless of language or username.
 */
(() => {
    if (window.__leimuNavSync) return;
    window.__leimuNavSync = true;

    const root = document.documentElement;
    if (!root) return;

    const NAV_SELECTOR = ".AvYYV-KXj-0-";
    let observed = null;
    let lastW = 0;

    const sync = () => {
        const nav = document.querySelector(NAV_SELECTOR);
        if (!nav) return;
        const w = Math.ceil(nav.getBoundingClientRect().width);
        if (w > 0 && w !== lastW) {
            lastW = w;
            root.style.setProperty("--leimu-nav-w", `${w}px`);
        }
    };

    const ro = new ResizeObserver(sync);
    const watch = () => {
        const nav = document.querySelector(NAV_SELECTOR);
        if (nav && nav !== observed) {
            if (observed) ro.unobserve(observed);
            observed = nav;
            ro.observe(nav);
        }
        sync();
    };

    watch();
    const mo = new MutationObserver(watch);
    if (document.body) {
        mo.observe(document.body, { childList: true, subtree: true });
    } else {
        document.addEventListener("DOMContentLoaded", () => {
            watch();
            if (document.body) mo.observe(document.body, { childList: true, subtree: true });
        }, { once: true });
    }
    const timer = setInterval(() => { if (!document.hidden) watch(); }, 1500);
    window.addEventListener("pagehide", () => {
        ro.disconnect();
        mo.disconnect();
        clearInterval(timer);
    });
})();
