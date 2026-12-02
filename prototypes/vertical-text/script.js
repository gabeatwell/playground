const DEFAULTS = {
    text: "atwell",
    fontSize: "clamp(var(--h4), 20vw, var(--xxxl))",
    fontWeight: 800,
    letterSpacing: "-0.02em",
    lineHeight: 1,
    intensity: 0.64,
    amplitude: 64,
    centerOffset: 22,
    pace: 2,
    enter: 40,
    hold: 5,
    exit: 36,
    pause: 24,
    loop: true,
    frontColor: "var(--clr-light-500)",
    backColor: "#aaa",
    backFontOpacity: 0.2,
    showBackFont: true,
    showLive: true,
    liveOnTop: true,
    liveVisibleAtHome: true,
};

const camelToKebab = (s) => s.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());

class VerticalText extends HTMLElement {
    connectedCallback() {
        // 1. Read props: attribute (kebab-case) overrides the default.
        const props = { ...DEFAULTS };
        for (const key of Object.keys(DEFAULTS)) {
            const attr = camelToKebab(key);
            if (!this.hasAttribute(attr)) continue;
            const raw = this.getAttribute(attr);
            if (typeof DEFAULTS[key] === "number") props[key] = parseFloat(raw);
            else if (typeof DEFAULTS[key] === "boolean")
                props[key] = raw !== "false"; // present & not "false" => true
            else props[key] = raw;
        }
        this.render(props);
    }

    render(p) {
        const segments = [
            ...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(
                p.text,
            ),
        ].map((s) => s.segment);
        const segmentCount = segments.length;
        const centerIdx = (segmentCount - 1) / 2;

        // (1) re-add baseStyle, it's used by both layers below
        const baseStyle =
            `font-size:${p.fontSize}; font-weight:${p.fontWeight}; ` +
            `letter-spacing:${p.letterSpacing}; line-height:${p.lineHeight};`;

        this.innerHTML = "";
        const wrap = document.createElement("section");
        wrap.className = "vertical-text-wrapper";

        // ghost / back layer  ({#if showBackFont})
        if (p.showBackFont) {
            const ghost = document.createElement("div");
            ghost.className =
                "ghost-layer" + (p.liveOnTop ? " live-on-top" : "");
            ghost.setAttribute(
                "style",
                `${baseStyle} opacity:${p.backFontOpacity}; color:${p.backColor};`,
            );
            ghost.setAttribute("aria-hidden", "true");
            ghost.innerHTML = segments
                .map((s) => `<span class="segment">${escapeHtml(s)}</span>`)
                .join("");
            wrap.append(ghost);
        }

        // live / front layer
        let liveRefs = [];
        if (p.showLive) {
            const live = document.createElement("div");
            live.className = "live-layer" + (p.liveOnTop ? " live-on-top" : "");
            live.setAttribute("style", `${baseStyle} color:${p.frontColor};`);
            liveRefs = segments.map((s, i) => {
                const span = document.createElement("span");
                span.className = "segment";
                const dist =
                    centerIdx === 0 ? 0 : Math.abs(i - centerIdx) / centerIdx;
                const dir = i % 2 === 0 ? 1 : -1;
                const y =
                    (p.amplitude + dist * p.centerOffset) * p.intensity * dir;
                span.style.cssText = `display:inline-block; transform: translateY(${y}px);`;
                span.textContent = s;
                return span;
            });
            live.append(...liveRefs);
            wrap.append(live);
        }

        // (2)+(3) append to `this`, AFTER the children are built — replaces root.append
        this.append(wrap);
        if (!liveRefs.length) return;

        const f = (frames) => frames / 60;
        const tl = gsap.timeline({ repeat: p.loop ? -1 : 0, yoyo: true });

        liveRefs.forEach((el, i) => {
            const stagger = Math.abs(i - centerIdx) * f(p.pace) || 0;
            tl.to(
                el,
                { y: 0, ease: "power2.inOut", duration: f(p.enter) },
                stagger,
            );
        });

        if (p.hold > 0 || p.pause > 0) {
            const totalAnimDuration =
                f(p.enter) + Math.abs(segmentCount - 1) * f(p.pace);
            tl.to({}, { duration: f(p.hold) }, totalAnimDuration).to(
                {},
                { duration: f(p.pause) },
                `+=${totalAnimDuration + f(p.hold)}`,
            );
        }
    }
}

customElements.define("vertical-text", VerticalText);

function escapeHtml(s) {
    return s.replace(
        /[&<>"']/g,
        (c) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[c],
    );
}
