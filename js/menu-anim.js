/*
 * Steam Leimu — Popup & Dropdown Menu Animation Engine
 * Ported from Lumina's menu-anim.js:
 * - Restarts open animations Chromium sometimes skips on a popup's first open
 * - Delays popup HideWindow so roll-up / roll-down close animations can play
 * - Numbers menu items (--lm-i, --lm-n) and detects upward opening (.lm-up)
 *   for the tray menu and "+ Add a Game" menu
 * - Prevents second click on "+ Add a Game" / user menu button from immediately
 *   reopening a menu that just closed
 * - Plays close animation for in-window menus via a transient ghost clone
 */
(() => {
    if (window.__leimuMenuAnim) return;
    window.__leimuMenuAnim = true;

    let timer = 0;

    const POPUP = "._75X6HzwBhoc-";
    const MENU = ":is(.JFSzUCtMXFw-,.tWKaLgB0owM-)";
    const CONTENTS = ":is(.n2n5yuvfD-s-,.OFr-eEHnljA-)";
    const ITEM = ":is(._76JQCA2LSJ0-,.O19fZ13-A5w-)";
    const isPopup = () => document.documentElement.matches(POPUP);

    const findMenu = () => (isPopup() ? document.querySelector(MENU) : null);

    /* ---- Restart a skipped first-open animation ---- */

    const restartStuck = () => {
        const menu = findMenu();
        if (!menu || !menu.classList.contains("ready")) return;
        const els = [menu, ...menu.querySelectorAll(ITEM)];
        const stuck = els.filter(
            (e) => getComputedStyle(e).animationName !== "none" && e.getAnimations().length === 0
        );
        if (!stuck.length) return;
        stuck.forEach((e) => { e.style.animationName = "none"; });
        void menu.offsetWidth;
        stuck.forEach((e) => { e.style.animationName = ""; });
    };

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") requestAnimationFrame(restartStuck);
    });

    const closeDuration = (el) => {
        const raw = getComputedStyle(el).getPropertyValue("--lm-menu-close").trim();
        const n = parseFloat(raw);
        if (!n || n < 0) return 0;
        return raw.endsWith("ms") ? n : n * 1000;
    };

    /* ---- Delay HideWindow for popup close animation ---- */

    let reopened = false;
    const W = window.SteamClient && window.SteamClient.Window;
    if (W && typeof W.HideWindow === "function") {
        const realHide = W.HideWindow;

        W.HideWindow = function (...args) {
            const menu = findMenu();
            const ms = menu && document.visibilityState === "visible" ? closeDuration(menu) : 0;
            clearTimeout(timer);
            timer = 0;
            if (!ms) return realHide.apply(this, args);

            reopened = false;
            menu.classList.add("lm-closing");
            timer = setTimeout(() => {
                timer = 0;
                menu.classList.remove("lm-closing");
                if (!reopened) realHide.apply(this, args);
            }, ms);
        };
    }

    new MutationObserver((records) => {
        for (const rec of records) {
            const el = rec.target;
            if (!el.matches || !el.matches(MENU) || !el.classList.contains("lm-closing")) continue;
            const was = (rec.oldValue || "").split(/\s+/).includes("ready");
            if (!was && el.classList.contains("ready")) {
                reopened = true;
                clearTimeout(timer);
                timer = 0;
                el.classList.remove("lm-closing");
            }
        }
    }).observe(document.documentElement, {
        subtree: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ["class"],
    });

    /* ---- Opening direction (.lm-up) & cascade numbering (--lm-i, --lm-n) ---- */

    const anchorY = (menu) => {
        const el = menu.querySelector(CONTENTS) || menu;
        const key = Object.keys(el).find((k) => k.startsWith("__reactFiber"));
        for (let f = key && el[key], i = 0; f && i < 16; f = f.return, i++) {
            const p = f.memoizedProps;
            if (p && typeof p.clientY === "number") return p.clientY;
        }
        return null;
    };

    const setDirection = (menu) => {
        if (!isPopup()) {
            menu.classList.toggle("lm-up", !!menu.style.bottom && !menu.style.top);
            return;
        }
        const y = anchorY(menu);
        if (y === null) return;
        const top = window.screenY;
        const bottom = top + window.innerHeight;
        menu.classList.toggle("lm-up", Math.abs(bottom - y) < Math.abs(top - y));
    };

    document.addEventListener("visibilitychange", () => {
        const menu = findMenu();
        if (document.visibilityState === "visible" && menu && menu.classList.contains("ready")) {
            setDirection(menu);
        }
    });

    const numberItems = (menu) => {
        setDirection(menu);
        const items = menu.querySelectorAll(ITEM);
        items.forEach((it, i) => {
            it.style.setProperty("--lm-i", String(i));
            it.style.setProperty("--lm-n", String(items.length));
        });
    };

    new MutationObserver((records) => {
        for (const rec of records) {
            const el = rec.target;
            if (!el.matches || !el.matches(MENU) || !el.classList.contains("ready")) continue;
            if (!(rec.oldValue || "").split(/\s+/).includes("ready")) numberItems(el);
        }
    }).observe(document.documentElement, {
        subtree: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ["class"],
    });

    /* ---- Second click on trigger button closes instead of reopening ---- */

    const installToggleGuard = (buttonSelector, isMenuShown) => {
        const REOPEN = 400;
        let ours = false;
        let closedAt = 0;
        let dropping = false;

        window.addEventListener("focus", () => {
            if (ours && isMenuShown()) closedAt = performance.now();
            ours = false;
        });

        const onButton = (e) => e.target instanceof Element && e.target.closest(buttonSelector);

        window.addEventListener("pointerdown", (e) => {
            if (!onButton(e) || e.button !== 0) return;
            dropping = (ours && isMenuShown()) || performance.now() - closedAt < REOPEN;
            if (dropping) {
                ours = false;
                closedAt = 0;
                e.stopPropagation();
                e.preventDefault();
            }
        }, true);

        for (const type of ["mousedown", "mouseup"]) {
            window.addEventListener(type, (e) => {
                if (dropping && onButton(e)) {
                    e.stopPropagation();
                    e.preventDefault();
                }
            }, true);
        }

        window.addEventListener("click", (e) => {
            if (!onButton(e)) return;
            if (dropping) {
                dropping = false;
                e.stopPropagation();
                e.preventDefault();
                return;
            }
            ours = true;
        }, true);
    };

    const getPopupManager = () => {
        try {
            return (window.opener && window.opener.g_PopupManager) || window.g_PopupManager || null;
        } catch {
            return null;
        }
    };

    if (document.documentElement.classList.contains("MillenniumWindow_MainSteamWindow")) {
        installToggleGuard(".HlivdmRReCw-", () => {
            try {
                const pm = getPopupManager();
                return !!pm && [...pm.GetPopups()].some(
                    (p) => p.m_strTitle === "Menu" && p.window && p.window.document.visibilityState === "visible"
                );
            } catch {
                return false;
            }
        });
    }

    if (document.documentElement.classList.contains("friendsui-container")) {
        installToggleGuard(".currentUserContainer .ContextMenuButton", () => {
            if (document.querySelector(".currentUserContextMenu")) return true;
            try {
                const pm = getPopupManager();
                return !!pm && [...pm.GetPopups()].some((p) => {
                    const doc = p.window && p.window.document;
                    if (!doc || doc.visibilityState !== "visible") return false;
                    return !!doc.querySelector(".currentUserContextMenu") || p.m_strTitle === "Menu";
                });
            } catch {
                return false;
            }
        });
    }

    /* ---- Close animation for in-window menus ---- */

    const attachInWindowObserver = () => {
        if (!document.body) return;
        const ghost = (menu, parent, next) => {
            if (!parent.isConnected || menu.dataset.lmGhost) return;
            const ms = closeDuration(parent);
            if (!ms) return;
            const copy = menu.cloneNode(true);
            copy.dataset.lmGhost = "1";
            copy.classList.remove("ready");
            copy.classList.add("lm-closing");
            copy.setAttribute("aria-hidden", "true");
            parent.insertBefore(copy, next && next.parentNode === parent ? next : null);
            const done = () => copy.remove();
            copy.addEventListener("animationend", (e) => { if (e.target === copy) done(); });
            setTimeout(done, ms + 100);
        };

        new MutationObserver((records) => {
            for (const rec of records) {
                for (const n of rec.removedNodes) {
                    if (n.nodeType === 1 && n.matches(MENU) && n.classList.contains("ready")) {
                        ghost(n, rec.target, rec.nextSibling);
                    }
                }
            }
        }).observe(document.body, { childList: true, subtree: true });
    };

    if (!isPopup()) {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", attachInWindowObserver, { once: true });
        } else {
            attachInWindowObserver();
        }
    }
})();
