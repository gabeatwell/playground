(() => {
    const S = 200,
        X0 = 50,
        Y0 = 310;
    const Y_MIN = -0.5,
        Y_MAX = 1.5;

    const svg = document.getElementById("plot");
    const curve = document.getElementById("curve");
    const handles = [
        {
            n: 1,
            el: document.getElementById("h1"),
            arm: document.getElementById("arm1"),
        },
        {
            n: 2,
            el: document.getElementById("h2"),
            arm: document.getElementById("arm2"),
        },
    ];
    const cssEl = document.getElementById("css");
    const copyBtn = document.getElementById("copy");
    const statusEl = document.getElementById("status");
    const dot = document.getElementById("dot");
    const box = document.getElementById("box");
    const track = document.getElementById("track");
    const dur = document.getElementById("dur");
    const durOut = document.getElementById("durOut");
    const playBtn = document.getElementById("play");

    const state = { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 };

    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const fmt = (n) => String(+n.toFixed(2));
    const px = (x) => X0 + x * S;
    const py = (y) => Y0 - y * S;
    const easing = () =>
        `cubic-bezier(${fmt(state.x1)}, ${fmt(state.y1)}, ${fmt(state.x2)}, ${fmt(state.y2)})`;

    function draw() {
        curve.setAttribute(
            "d",
            `M${px(0)} ${py(0)} C${px(state.x1)} ${py(state.y1)}, ${px(state.x2)} ${py(state.y2)}, ${px(1)} ${py(1)}`,
        );
        handles.forEach((h) => {
            const x = state["x" + h.n];
            const y = state["y" + h.n];
            h.el.setAttribute("cx", px(x));
            h.el.setAttribute("cy", py(y));
            h.el.setAttribute("aria-valuenow", fmt(x));
            h.el.setAttribute("aria-valuetext", `x ${fmt(x)}, y ${fmt(y)}`);
            h.arm.setAttribute("x2", px(x));
            h.arm.setAttribute("y2", py(y));
        });
        cssEl.textContent = easing();
    }

    // Playback
    let dotAnim, boxAnim, playTimer;

    function play() {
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

    function schedulePlay() {
        clearTimeout(playTimer);
        playTimer = setTimeout(play, 250);
    }

    // Pointer dragging
    function toValue(evt) {
        const pt = svg.createSVGPoint();
        pt.x = evt.clientX;
        pt.y = evt.clientY;
        const p = pt.matrixTransform(svg.getScreenCTM().inverse());
        return {
            x: clamp((p.x - X0) / S, 0, 1),
            y: clamp((Y0 - p.y) / S, Y_MIN, Y_MAX),
        };
    }

    handles.forEach((h) => {
        h.dragging = false;

        h.el.addEventListener("pointerdown", (e) => {
            h.el.setPointerCapture(e.pointerId);
            h.dragging = true;
            h.el.focus();
            e.preventDefault();
        });

        h.el.addEventListener("pointermove", (e) => {
            if (!h.dragging) return;
            const v = toValue(e);
            state["x" + h.n] = v.x;
            state["y" + h.n] = v.y;
            draw();
        });

        const stop = () => {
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
            state["x" + h.n] = clamp(state["x" + h.n] + dx, 0, 1);
            state["y" + h.n] = clamp(state["y" + h.n] + dy, Y_MIN, Y_MAX);
            draw();
            schedulePlay();
        });
    });

    // Presets
    document.querySelectorAll("[data-curve]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const [x1, y1, x2, y2] = btn.dataset.curve.split(",").map(Number);
            Object.assign(state, { x1, y1, x2, y2 });
            draw();
            play();
        });
    });

    // Duration and play
    dur.addEventListener("input", () => {
        durOut.textContent = dur.value + " ms";
        schedulePlay();
    });
    playBtn.addEventListener("click", play);

    // Copy
    copyBtn.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(easing());
            copyBtn.textContent = "Copied";
            statusEl.textContent = "Copied to clipboard";
        } catch (err) {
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
