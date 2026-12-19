/*
 * Steam Leimu — Liquid Glass SVG Refraction Engine
 * Ported from Lumina's SDF bevel displacement + RGB chromatic dispersion + specular rim filter.
 *
 * Panel edges refract the backdrop: an SVG feDisplacementMap, referenced via
 * backdrop-filter: url(#id), samples an offscreen-generated SDF displacement map
 * sized to the pane's dimensions and border-radius. Within a bevel along the edge,
 * pixels sample inward from the rim with quadratic falloff (keeping displacement
 * below half the bevel width so sampling remains monotonic without folding).
 * Red, green, and blue channels use slightly different displacement scales to produce
 * subtle chromatic dispersion, and a narrow rim band receives a theme-aware specular lift.
 */
(() => {
    if (window.__leimuLiquid) return;
    window.__leimuLiquid = true;

    const html = document.documentElement;
    if (!html.classList.contains("MillenniumWindow_MainSteamWindow")) return;

    const NS = "http://www.w3.org/2000/svg";
    const RES = 0.5;   // offscreen SDF map resolution factor
    const RIM = 4;     // specular rim band width (px)
    const SPREAD = 0.14;
    const SETTLE = 120;

    // Settings cached from computed styles on <html>; empty values during
    // stylesheet reload preserve the previous valid state.
    let on = false;
    let strength = 30;
    let scheme = "dark";
    let settings = "";

    const readSettings = () => {
        const cs = getComputedStyle(html);
        const v = cs.getPropertyValue("--leimu-liquid").trim();
        if (v) on = v === "1";

        const r = parseFloat(cs.getPropertyValue("--leimu-refraction")); // 0-100, default 30
        if (!Number.isNaN(r)) strength = Math.min(Math.max(r, 0), 100);

        const sc = cs.getPropertyValue("--scheme").trim().toLowerCase();
        if (sc === "light" || sc === "dark") scheme = sc;

        const radius = cs.getPropertyValue("--corner-radius-large").trim();
        const key = `${on}|${strength}|${radius}|${scheme}`;
        const changed = key !== settings;
        settings = key;
        return changed;
    };

    // RG = inward displacement vector (128 = neutral), B = specular rim mask
    const drawMap = (W, H, R, bevelPx) => {
        const w = Math.max(1, Math.round(W * RES));
        const h = Math.max(1, Math.round(H * RES));
        const r = Math.min(R * RES, w / 2, h / 2);
        const bevel = bevelPx * RES;
        const rim = RIM * RES;

        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const g = c.getContext("2d");
        const img = g.createImageData(w, h);
        const d = img.data;

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const px = x + 0.5 - w / 2;
                const py = y + 0.5 - h / 2;
                const qx = Math.abs(px) - (w / 2 - r);
                const qy = Math.abs(py) - (h / 2 - r);
                const ox = Math.max(qx, 0);
                const oy = Math.max(qy, 0);
                const out = Math.hypot(ox, oy);
                const inside = r - (out + Math.min(Math.max(qx, qy), 0));

                let nx = 0;
                let ny = 0;
                if (out > 0) {
                    nx = ox / out;
                    ny = oy / out;
                } else if (qx > qy) {
                    nx = 1;
                } else {
                    ny = 1;
                }
                nx *= Math.sign(px);
                ny *= Math.sign(py);

                const t = inside < bevel ? 1 - Math.max(inside, 0) / bevel : 0;
                const s = t * t * 127;
                const k = inside < rim ? 1 - Math.max(inside, 0) / rim : 0;

                const i = (y * w + x) * 4;
                d[i] = 128 - nx * s;
                d[i + 1] = 128 - ny * s;
                d[i + 2] = Math.round(k * k * 255);
                d[i + 3] = 255;
            }
        }

        g.putImageData(img, 0, 0);
        return c.toDataURL();
    };

    let svg = null;
    const filterHost = () => {
        if (!document.body) return null;
        if (!svg || !svg.isConnected) {
            svg = document.createElementNS(NS, "svg");
            svg.setAttribute("aria-hidden", "true");
            svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
            document.body.appendChild(svg);
        }
        return svg;
    };

    // RGB chromatic dispersion along the refracted bevel
    const displace = (scale, result) =>
        `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="${result}"/>`;

    const channel = (src, row, result) => {
        const rows = ["0 0 0 0 0", "0 0 0 0 0", "0 0 0 0 0"];
        rows[row] = ["1 0 0 0 0", "0 1 0 0 0", "0 0 1 0 0"][row];
        return `<feColorMatrix in="${src}" type="matrix" values="${rows.join(" ")} 0 0 0 0 1" result="${result}"/>`;
    };

    const add = (a, b, result) =>
        `<feComposite in="${a}" in2="${b}" operator="arithmetic" k2="1" k3="1" result="${result}"/>`;

    const dispersion = (scale) => {
        if (!scale) return displace(0, "body");
        const s = [scale, scale * (1 - SPREAD), scale * (1 - 2 * SPREAD)].map(v => v.toFixed(1));
        return displace(s[0], "dr") + displace(s[1], "dg") + displace(s[2], "db") +
            channel("dr", 0, "r") + channel("dg", 1, "g") + channel("db", 2, "b") +
            add("r", "g", "rg") + add("rg", "b", "rgb") +
            `<feComposite in="rgb" in2="dr" operator="in" result="body"/>`;
    };

    // Theme-aware specular rim matrix:
    // - Dark: subtle cool specular rim (saturated 2.2x, brightened 1.25x, cool lift)
    // - Light: gentle neutral brighten (~1.15x + white lift) without heavy blue cast
    const RIM_MATRIX_DARK =
        "2.4305 -1.0725 -0.108 0 0.02  -0.3195 1.6775 -0.108 0 0.03  -0.3195 -1.0725 2.642 0 0.07  0 0 0 1 0";
    const RIM_MATRIX_LIGHT =
        "1.331 -0.1645 -0.0165 0 0.06  -0.049 1.2155 -0.0165 0 0.06  -0.049 -0.1645 1.3635 0 0.06  0 0 0 1 0";

    const buildRimLight = (isLight) =>
        `<feColorMatrix in="map" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="band"/>` +
        `<feColorMatrix in="body" type="matrix" values="${isLight ? RIM_MATRIX_LIGHT : RIM_MATRIX_DARK}" result="lit"/>` +
        `<feComposite in="lit" in2="band" operator="in" result="edge"/>` +
        `<feComposite in="edge" in2="body" operator="over"/>`;

    const pane = ({ selector, id, ready, reach, disperse = true }) => {
        let el = null;
        let size = "";
        let observer = null;
        let pending = 0;

        const stretch = () => {
            const f = document.getElementById(id);
            const img = f && f.firstElementChild;
            if (!img || !el) return false;
            const W = Math.round(el.offsetWidth);
            const H = Math.round(el.offsetHeight);
            if (!W || !H) return true;
            f.setAttribute("width", W);
            f.setAttribute("height", H);
            img.setAttribute("width", W);
            img.setAttribute("height", H);
            return true;
        };

        const build = () => {
            pending = 0;
            if (!el || !el.isConnected) return;
            const host = filterHost();
            if (!host) return;

            const W = Math.round(el.offsetWidth);
            const H = Math.round(el.offsetHeight);
            const R = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
            const bevel = Math.max(1, Math.round(strength * reach));
            const scale = strength ? Math.round(bevel * 0.9) : 0;
            const key = `${W}x${H}r${R}b${bevel}s${scale}m${scheme}`;
            if (!W || !H || key === size) return;
            size = key;

            let f = host.querySelector("#" + id);
            if (!f) {
                f = document.createElementNS(NS, "filter");
                f.id = id;
                host.appendChild(f);
            }
            for (const [k, v] of Object.entries({
                x: 0,
                y: 0,
                width: W,
                height: H,
                filterUnits: "userSpaceOnUse",
                primitiveUnits: "userSpaceOnUse",
                "color-interpolation-filters": "sRGB",
            })) {
                f.setAttribute(k, v);
            }

            const refr = disperse ? dispersion(scale) : displace(scale ? scale.toFixed(1) : 0, "body");
            f.innerHTML =
                `<feImage href="${drawMap(W, H, R, bevel)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" result="map"/>` +
                refr +
                buildRimLight(scheme === "light");
            html.classList.add(ready);
        };

        const schedule = () => {
            if (!el || !el.isConnected) return;
            clearTimeout(pending);
            if (stretch()) pending = setTimeout(build, SETTLE);
            else build();
        };

        const detach = () => {
            if (observer) observer.disconnect();
            clearTimeout(pending);
            observer = null;
            el = null;
            size = "";
            pending = 0;
            html.classList.remove(ready);
        };

        const sync = (rebuild) => {
            if (!on) {
                if (el || html.classList.contains(ready)) detach();
                return;
            }
            if (!rebuild && el && el.isConnected) return;
            const found = document.querySelector(selector);
            if (found && found === el) {
                build();
                return;
            }
            if (!found) {
                if (el || html.classList.contains(ready)) detach();
                return;
            }
            detach();
            el = found;
            observer = new ResizeObserver(schedule);
            observer.observe(el);
            build();
        };

        return { sync };
    };

    const panes = [
        pane({ selector: ".jsz9DAW75D8-", id: "leimu-liquid", ready: "leimu-liquid-ready", reach: 0.92 }),
        pane({ selector: ".lm-morph.lm-morph-inpage", id: "leimu-liquid-menu", ready: "leimu-liquid-menu-ready", reach: 0.56 }),
        pane({ selector: ".oLRWSnXHl10- > .wea-05Lcymo-", id: "leimu-liquid-menus", ready: "leimu-liquid-menus-ready", reach: 0.24 }),
        pane({ selector: ".AvYYV-KXj-0-", id: "leimu-liquid-nav", ready: "leimu-liquid-nav-ready", reach: 0.24 }),
        pane({ selector: ".oLRWSnXHl10- > .vhl-71y9Fbg-", id: "leimu-liquid-controls", ready: "leimu-liquid-controls-ready", reach: 0.24 }),
        pane({ selector: ".title-bar-actions", id: "leimu-liquid-window", ready: "leimu-liquid-window-ready", reach: 0.24 }),
        pane({ selector: ".AG1LMhd36Ls- ._2qaCGzBcyVI-", id: "leimu-liquid-url", ready: "leimu-liquid-url-ready", reach: 0.24 }),
    ];

    const syncAll = (force) => {
        if (!document.body) return;
        const rebuild = readSettings() || force;
        panes.forEach(p => p.sync(rebuild));
    };

    // React immediately when morph menu mounts for the first time
    window.addEventListener("leimu-morph-mounted", () => syncAll(false));

    // React immediately when Millennium injects/updates <style> or <link> tags in <head>
    let headRaf = 0;
    const scheduleHeadSync = () => {
        if (headRaf) return;
        const run = () => {
            headRaf = 0;
            syncAll(false);
        };
        headRaf = document.hidden ? setTimeout(run, 50) : requestAnimationFrame(run);
    };

    const observeHead = () => {
        if (!document.head) return;
        const headObserver = new MutationObserver(scheduleHeadSync);
        headObserver.observe(document.head, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
        });
    };

    const init = () => {
        observeHead();
        syncAll(true);
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init, { once: true });
    } else {
        init();
    }

    document.addEventListener("load", (e) => {
        if (e.target && e.target.tagName === "LINK") syncAll(true);
    }, true);

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") syncAll(true);
    });

    setInterval(() => {
        if (!document.hidden) syncAll(false);
    }, 1000);
})();
