/*
 * Motion for new chat messages.
 *
 * Mine leave from the message box: the text starts where it was typed and the
 * bubble forms around it on the way. Others emerge behind a soft gradient from
 * the avatar's side. Earlier messages glide up to make room; opening a chat and
 * loading history stay still.
 *
 * Steam re-creates a sent message once the server confirms it; the new element
 * continues the animation of the old one.
 *
 * The message box changes height smoothly as its text wraps, is deleted or sent.
 * The player card opens beside the avatar or the pointer, not after the name.
 */
(() => {
    if (window.__leimuChatAnim) return;
    window.__leimuChatAnim = true;
    if (!document.documentElement?.classList.contains("friendsui-container")) return;

    const FLY = 480, EMERGE = 640, GLIDE = 460, RESIZE = 240;   // ms
    const SETTLE = "cubic-bezier(0.22, 1, 0.36, 1)";
    const VEIL = { maskImage: "linear-gradient(105deg, #000 42%, transparent 68%)", maskSize: "300% 100%", maskRepeat: "no-repeat" };
    const SEND_TIME = 1000;   // from pressing Enter to the message appearing, at most
    const MAX_NEW = 3;        // more at once is history being loaded

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");

    // where the text stood in the message box when it was sent
    let sent = null;
    const remember = (e) => {
        if (e.type === "keydown" && e.key !== "Enter") return;
        const entry = e.target?.closest?.(".chatEntry");
        const box = entry && entry.querySelector("textarea");
        if (!box || !box.value.trim()) return;
        const { left, top } = box.getBoundingClientRect(), cs = getComputedStyle(box);
        sent = {
            chat: entry.closest(".chatWindow"), time: performance.now(),
            x: left + parseFloat(cs.paddingLeft), y: top + parseFloat(cs.paddingTop) - box.scrollTop,
        };
    };
    document.addEventListener("keydown", remember, true);
    document.addEventListener("pointerdown", remember, true);

    const fly = (row, text, from) => {
        const to = text.getBoundingClientRect(), cs = getComputedStyle(text);
        const dx = from.x - (to.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft));
        const dy = from.y - (to.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop));
        row.classList.add("lm-fly");
        const move = text.animate({ transform: [`translate(${dx}px, ${dy}px)`, "none"] }, { duration: FLY, easing: "cubic-bezier(0.3, 1.12, 0.4, 1)" });
        move.onfinish = () => row.classList.remove("lm-fly");
        return [move, text.animate([
            { backgroundColor: "transparent", borderColor: "transparent", boxShadow: "none" }, {},
        ], { duration: FLY * 0.5, easing: "ease-out" })];
    };

    const emerge = (text) => [
        text.animate({ opacity: [0, 1] }, { duration: EMERGE * 0.6, easing: "ease-out" }),
        text.animate([
            { ...VEIL, maskPosition: "100% 0", transform: "translateY(10px)" },
            { ...VEIL, maskPosition: "0% 0", transform: "none" },
        ], { duration: EMERGE, easing: "cubic-bezier(0.25, 0.6, 0.3, 1)" }),
    ];

    // Earlier rows start from where they were before the new one pushed them up;
    // lifted is how much further up a higher message box held them.
    const glide = (node, scroller, lifted) => {
        const rows = [];
        const block = node.parentElement?.closest(".ChatMessageBlock");
        for (let e = node.previousElementSibling; e; e = e.previousElementSibling) rows.push(e);
        for (let e = block && block.previousElementSibling; e; e = e.previousElementSibling) rows.push(e);
        if (!rows.length) return;
        const shift = node.getBoundingClientRect().bottom - rows[0].getBoundingClientRect().bottom - lifted;
        const top = scroller.getBoundingClientRect().top;
        for (const row of rows) {
            if (row.getBoundingClientRect().bottom + shift < top) break;
            row.animate({ transform: [`translateY(${shift}px)`, "translateY(0)"] }, { duration: GLIDE, easing: SETTLE, composite: "add" });
        }
    };

    // From the height the box had to the one its text needs now: max-height holds
    // it back while it grows, min-height while it shrinks. The history follows the
    // capsule, except after sending: then it takes its full height at once, under
    // the shrinking capsule, so that the message is not cut off as it leaves.
    // Returns how much higher the box was.
    const boxes = new WeakMap();   // textarea -> { height, run }
    const fit = (box, sending) => {
        const last = boxes.get(box);
        if (last && last.run) {
            if (!sending) return 0;   // checked again when that one ends
            last.run.cancel();
        }
        const height = box.getBoundingClientRect().height, from = last ? last.height : 0;
        const now = { height, run: null };
        boxes.set(box, now);
        if (!from || !height || Math.abs(height - from) < 1 || reduced.matches) return 0;
        const timing = { duration: RESIZE, easing: SETTLE };
        now.run = box.animate({ [height > from ? "maxHeight" : "minHeight"]: [`${from}px`, `${height}px`] }, timing);
        now.run.onfinish = () => { now.run = null; };
        if (sending) {
            const entry = box.closest(".chatEntry");
            if (entry) {
                const top = parseFloat(getComputedStyle(entry).marginTop) || 0;
                entry.animate({ marginTop: [`${top - (from - height)}px`, `${top}px`] }, timing);
            }
        }
        return from - height;
    };

    const fromEnd = (scroller) => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    const bubbles = (nodes) => nodes.reduce((n, e) => n + (e.nodeType === 1 ? e.querySelectorAll(".msgText").length : 0), 0);
    const isMessage = (e) => !!e && e.nodeType === 1 && e.matches(".msg, .ChatMessageBlock");
    const newest = new WeakMap();   // .chatHistory -> { start, from } of its newest message

    const update = (history, added, replaced) => {
        const fresh = bubbles(added) - bubbles(replaced);
        if (!added.length || fresh > MAX_NEW) return;
        const text = [...history.querySelectorAll(":scope > .LastMessageBlock > .msg > .msgText")].pop();
        const node = text && added.find((n) => n.contains(text));
        if (!node || !text.offsetParent) return;
        const row = text.parentElement, now = performance.now();
        if (fresh > 0) {
            const mine = row.classList.contains("isCurrentUser"), chat = row.closest(".chatWindow");
            const typed = mine && chat && sent && sent.chat === chat && now - sent.time < SEND_TIME;
            const scroller = history.closest(".chatHistoryScroll"), atEnd = scroller && fromEnd(scroller) < 2;
            newest.set(history, { start: now, from: typed ? sent : null });
            if (mine) sent = null;
            const box = typed && chat.querySelector(".chatEntry textarea");
            const lifted = box ? fit(box, true) : 0;
            if (atEnd) glide(node, scroller, lifted);
        }
        const state = newest.get(history);
        if (!state || now - state.start > EMERGE) return;
        const parts = state.from ? fly(row, text, state.from) : emerge(text);
        const speaker = node !== row && node.querySelector(":scope > .ChatSpeaker");
        if (speaker) parts.push(speaker.animate({ opacity: [0, 1] }, { duration: EMERGE * 0.6, easing: "ease-out" }));
        parts.forEach((a) => { a.currentTime = now - state.start; });
    };

    new MutationObserver((records) => {
        if (reduced.matches) return;
        const chats = new Map();   // every open tab has its own .chatHistory
        for (const r of records) {
            if (r.target.nodeType !== 1 || !r.target.matches(".chatHistory, .ChatMessageBlock")) continue;
            const history = r.target.closest(".chatHistory");
            if (!history) continue;
            if (!chats.has(history)) chats.set(history, { added: [], replaced: [] });
            const chat = chats.get(history);
            chat.added.push(...r.addedNodes);
            // removed from the end: re-created; from the top: old messages trimmed
            if (!isMessage(r.nextSibling)) chat.replaced.push(...r.removedNodes);
        }
        chats.forEach((chat, history) => update(history, chat.added, chat.replaced));
    }).observe(document, { childList: true, subtree: true });

    // a growing message box takes room from the history, which stays at its end
    const heights = new WeakMap();
    const keepEnd = new ResizeObserver((entries) => {
        for (const { target } of entries) {
            const lost = (heights.get(target) || 0) - target.clientHeight;
            heights.set(target, target.clientHeight);
            if (lost > 0 && fromEnd(target) <= lost + 1) target.scrollTop = target.scrollHeight;
        }
    });
    const boxSize = new ResizeObserver((entries) => entries.forEach((e) => fit(e.target, false)));
    const watch = (el) => {
        const entry = el && el.closest && el.closest(".chatEntry");
        if (!entry) return;
        const scroller = entry.closest(".chatWindow")?.querySelector(".chatHistoryScroll");
        const box = entry.querySelector("textarea");
        if (scroller) keepEnd.observe(scroller);
        if (box) boxSize.observe(box);
    };
    document.addEventListener("focusin", (e) => watch(e.target), true);
    watch(document.activeElement);   // focused before this script ran

    // Steam aligns the player card to the box around the avatar and the name, as
    // long as that is. The box reports itself only as far as the avatar, or as the
    // pointer when it came in over the name.
    const PAST_POINTER = 8;
    let hovered = null;
    document.addEventListener("mouseover", (e) => {
        const area = e.target?.closest ? e.target.closest(".speakerHoverArea") : null;
        if (area === hovered) return;
        hovered = area;
        if (!area || !area.firstElementChild) return;
        const x = e.clientX;
        area.getBoundingClientRect = () => {
            const box = Element.prototype.getBoundingClientRect.call(area);
            const avatar = area.firstElementChild.getBoundingClientRect();
            const right = x <= avatar.right ? avatar.right : Math.min(x + PAST_POINTER, box.right);
            return new DOMRect(box.x, box.y, right - box.x, box.height);
        };
    }, true);
})();
