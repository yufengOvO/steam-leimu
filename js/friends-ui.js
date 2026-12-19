/*
 * Friends list helpers: localized search placeholder, clean group count
 * attributes (data-lm-n), and Ctrl+F quick search focus.
 */
(() => {
    if (window.__leimuFriendsUi) return;
    window.__leimuFriendsUi = true;

    const root = document.documentElement;
    if (!root || !root.classList.contains("friendsui-container")) return;

    const SEARCH_PLACEHOLDER = /^zh/i.test(root.lang || navigator.language || "")
        ? "搜索好友…"
        : "Search friends...";

    let mounted = null;
    let observedList = null;
    let listObserver = null;
    let structureObserver = null;
    let bootObserver = null;
    let syncTimer = 0;

    const syncList = (list) => {
        // Remove any legacy filter bar left over from earlier hot-reloads
        list.querySelectorAll(".lm-fl-filters").forEach((el) => el.remove());
        delete list.dataset.lmFilter;
        delete list.dataset.lmEmpty;
        delete list.dataset.lmSearching;

        const searchBtn = list.querySelector(".searchIconButton");
        if (searchBtn && searchBtn.getAttribute("data-lm-placeholder") !== SEARCH_PLACEHOLDER) {
            searchBtn.setAttribute("data-lm-placeholder", SEARCH_PLACEHOLDER);
        }

        // Bare number for group count badges drawn without parentheses
        list.querySelectorAll(".friendGroup .groupCount").forEach((badge) => {
            const m = (badge.textContent || "").match(/\d+/);
            if (m && badge.getAttribute("data-lm-n") !== m[0]) {
                badge.setAttribute("data-lm-n", m[0]);
            }
        });
    };

    const scheduleSync = (list, delay) => {
        if (syncTimer) return;
        syncTimer = setTimeout(() => {
            syncTimer = 0;
            if (list.isConnected) reconcile(list);
        }, delay || 140);
    };

    const reconcile = (list) => {
        const box = list.querySelector(".friendlistListContainer");
        if (!box) {
            if (listObserver) { listObserver.disconnect(); observedList = null; }
            return;
        }
        if (observedList !== box) {
            if (listObserver) listObserver.disconnect();
            observedList = box;
            listObserver = new MutationObserver(() => scheduleSync(list, 180));
            listObserver.observe(box, { childList: true, subtree: true });
        }
        syncList(list);
    };

    const mount = (list) => {
        const header = list.querySelector(".friendListHeaderContainer");
        if (!header) return false;
        mounted = list;
        reconcile(list);
        if (structureObserver) structureObserver.disconnect();
        structureObserver = new MutationObserver(() => scheduleSync(list, 40));
        structureObserver.observe(header, { childList: true });
        const content = list.querySelector(".FriendsListContent");
        if (content) structureObserver.observe(content, { childList: true });
        return true;
    };

    document.addEventListener("keydown", (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || !e.key || e.key.toLowerCase() !== "f") return;
        const list = document.querySelector(".friendlist");
        if (!list) return;
        const input = list.querySelector("#friendSearchInputID");
        if (input) { e.preventDefault(); input.focus(); input.select(); return; }
        const btn = list.querySelector(".searchIconButton");
        if (!btn) return;
        e.preventDefault();
        btn.click();
        setTimeout(() => {
            const opened = list.querySelector("#friendSearchInputID");
            if (opened) opened.focus();
        }, 60);
    });

    const scan = () => {
        if (!document.body) return false;
        const list = document.querySelector(".friendlist");
        if (list && list !== mounted) mount(list);
        return !!mounted && mounted.isConnected;
    };

    const ensureBoot = () => {
        if (scan()) {
            if (bootObserver) { bootObserver.disconnect(); bootObserver = null; }
            return;
        }
        if (bootObserver) return;
        const target = document.body || root;
        if (!target) return;
        bootObserver = new MutationObserver(() => {
            if (scan()) {
                bootObserver.disconnect();
                bootObserver = null;
            }
        });
        bootObserver.observe(target, { childList: true, subtree: true });
    };

    ensureBoot();
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", ensureBoot, { once: true });
    }
    const pollTimer = setInterval(() => { if (!document.hidden) scan(); }, 2000);

    window.addEventListener("pagehide", () => {
        if (bootObserver) { bootObserver.disconnect(); bootObserver = null; }
        if (listObserver) listObserver.disconnect();
        if (structureObserver) structureObserver.disconnect();
        clearTimeout(syncTimer);
        clearInterval(pollTimer);
    });
})();
