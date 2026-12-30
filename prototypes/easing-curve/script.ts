(() => {
    const S = 200;
    const X0 = 50;
    const Y0 = 310;
    const Y_MIN = -0.5;
    const Y_MAX = 1.5;

    const byId = <T extends Element>(id: string): T =>
        document.getElementById(id) as unknown as T;

    const svg = byId<SVGSVGElement>("plot");
    const curve = byId<SVGPathElement>("curve");

    interface Handle {
        n: 1 | 2;
        el: SVGCircleElement;
        arm: SVGLineElement;
        dragging: boolean;
    }

    const handles: Handle[] = [
        {
            n: 1,
            el: byId<SVGCircleElement>("h1"),
            arm: byId<SVGLineElement>("arm1"),
            dragging: false,
        },
        {
            n: 2,
            el: byId<SVGCircleElement>("h2"),
            arm: byId<SVGLineElement>("arm2"),
            dragging: false,
        },
    ];

    const cssEl = byId<HTMLElement>("css");
    const copyBtn = byId<HTMLButtonElement>("copy");
    const statusEl = byId<HTMLElement>("status");
    const dot = byId<HTMLDivElement>("dot");
    const box = byId<HTMLDivElement>("box");
    const track = byId<HTMLElement>("track");
    const dur = byId<HTMLInputElement>("dur");
    const durOut = byId<HTMLOutputElement>("durOut");
    const playBtn = byId<HTMLButtonElement>("play");

    type State = { x1: number; y1: number; x2: number; y2: number };
    const state: State = { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 };

    const clamp = (v: number, lo: number, hi: number): number =>
        Math.min(hi, Math.max(lo, v));
    const fmt = (n: number): string => String(+n.toFixed(2));
    const px = (x: number): number => X0 + x * S;
    const py = (y: number): number => Y0 - y * S;
    const easing = (): string =>
        `cubic-bezier(${fmt(state.x1)}, ${fmt(state.y1)}, ${fmt(state.x2)}, ${fmt(state.y2)})`;

    function draw(): void {
        curve.setAttribute(
            "d",
            `M${px(0)} ${py(0)} C${px(state.x1)} ${py(state.y1)}, ${px(state.x2)} ${py(state.y2)}, ${px(1)} ${py(1)}`,
        );
        handles.forEach((h) => {
            const xKey = `x${h.n}` as "x1" | "x2";
            const yKey = `y${h.n}` as "y1" | "y2";
            const x = state[xKey];
            const y = state[yKey];
            h.el.setAttribute("cx", String(px(x)));
            h.el.setAttribute("cy", String(py(y)));
            h.el.setAttribute("aria-valuenow", fmt(x));
            h.el.setAttribute("aria-valuetext", `x ${fmt(x)}, y ${fmt(y)}`);
            h.arm.setAttribute("x2", String(px(x)));
            h.arm.setAttribute("y2", String(py(y)));
        });
        cssEl.textContent = easing();
    }

    // Playback
    let dotAnim: Animation | null = null;
    let boxAnim: Animation | null = null;
    let playTimer: number | undefined;

    function play(): void {
        const ms = Number(dur.value);
        const travel = Math.max(0, track.clientWidth - dot.offsetWidth);
        const ease = easing();
        if (dotAnim) dotAnim.cancel();
        if (boxAnim) boxAnim.cancel();
        dotAnim = dot.animate(
            [
                { transform: "translateX(0)" },
                { transform: `translateX(${travel}px)` },
            ],
            { duration: ms, easing: ease, fill: "both" },
        );
        boxAnim = box.animate(
            [
                { transform: "scale(0.5)", opacity: 0.25 },
                { transform: "scale(1)", opacity: 1 },
            ],
            { duration: ms, easing: ease, fill: "both" },
        );
    }

    function schedulePlay(): void {
        clearTimeout(playTimer);
        playTimer = window.setTimeout(play, 250);
    }

    function toValue(evt: PointerEvent): { x: number; y: number } {
        const pt = svg.createSVGPoint();
        pt.x = evt.clientX;
        pt.y = evt.clientY;
        const ctm = svg.getScreenCTM();
        if (!ctm) return { x: 0, y: 0 };
        const p = pt.matrixTransform(ctm.inverse());
        return {
            x: clamp((p.x - X0) / S, 0, 1),
            y: clamp((Y0 - p.y) / S, Y_MIN, Y_MAX),
        };
    }

    handles.forEach((h) => {
        h.el.addEventListener("pointerdown", (e) => {
            h.el.setPointerCapture(e.pointerId);
            h.dragging = true;
            h.el.focus();
            e.preventDefault();
        });

        h.el.addEventListener("pointermove", (e) => {
            if (!h.dragging) return;
            const v = toValue(e);
            state[`x${h.n}` as "x1" | "x2"] = v.x;
            state[`y${h.n}` as "y1" | "y2"] = v.y;
            draw();
        });

        const stop = (): void => {
            if (!h.dragging) return;
            h.dragging = false;
            play();
        };
        h.el.addEventListener("pointerup", stop);
        h.el.addEventListener("pointercancel", stop);

        h.el.addEventListener("keydown", (e) => {
            const step = e.shiftKey ? 0.05 : 0.01;
            let dx = 0;
            let dy = 0;
            if (e.key === "ArrowLeft") dx = -step;
            else if (e.key === "ArrowRight") dx = step;
            else if (e.key === "ArrowUp") dy = step;
            else if (e.key === "ArrowDown") dy = -step;
            else return;
            e.preventDefault();
            const xKey = `x${h.n}` as "x1" | "x2";
            const yKey = `y${h.n}` as "y1" | "y2";
            state[xKey] = clamp(state[xKey] + dx, 0, 1);
            state[yKey] = clamp(state[yKey] + dy, Y_MIN, Y_MAX);
            draw();
            schedulePlay();
        });
    });

    document
        .querySelectorAll<HTMLButtonElement>("[data-curve]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const [x1, y1, x2, y2] = (btn.dataset.curve ?? "")
                    .split(",")
                    .map(Number);
                Object.assign(state, { x1, y1, x2, y2 });
                draw();
                play();
            });
        });

    dur.addEventListener("input", () => {
        durOut.textContent = dur.value + " ms";
        schedulePlay();
    });
    playBtn.addEventListener("click", play);

    copyBtn.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(easing());
            copyBtn.textContent = "Copied";
            statusEl.textContent = "Copied to clipboard";
        } catch {
            statusEl.textContent =
                "Could not copy. Select the value and copy it manually.";
        }
        setTimeout(() => {
            copyBtn.textContent = "Copy";
            statusEl.textContent = "";
        }, 1500);
    });

    draw();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setTimeout(play, 400);
    }
})();
