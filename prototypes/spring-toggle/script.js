(() => {
    const root = document.documentElement;
    const stiffness = document.getElementById("stiffness");
    const damping = document.getElementById("damping");
    const stiffnessOut = document.getElementById("stiffnessOut");
    const dampingOut = document.getElementById("dampingOut");
    const resp = document.getElementById("resp");
    const respEase = document.getElementById("respEase");
    const playhead = document.getElementById("playhead");
    const dot = document.getElementById("dot");
    const codeEl = document.getElementById("code");
    const copyBtn = document.getElementById("copy");
    const statusEl = document.getElementById("status");
    const supportNote = document.getElementById("support");
    const rail = document.getElementById("rail");
    const ball = document.getElementById("ball");
    const marker = document.getElementById("marker");
    const playBtn = document.getElementById("play");
    const statDur = document.getElementById("statDur");
    const statOver = document.getElementById("statOver");
    const statRegime = document.getElementById("statRegime");
    const swEase = document.querySelector(".sw-ease");
    const swSpring = document.querySelector(".sw-spring");

    const supportsLinear =
        window.CSS &&
        CSS.supports("transition-timing-function", "linear(0, 1)");
    const FALLBACK = "cubic-bezier(0.34, 1.56, 0.64, 1)";
    const r3 = (v) => String(+v.toFixed(3));
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const GX0 = 2;
    const GX1 = 298;
    const GY0 = 100;
    const SCALE = 70;
    const EASE_MS = 200;

    let sim = null;
    let raf = 0;
    let atEnd = false;

    function cubicBezier(x1, y1, x2, y2) {
        const bx = (u) =>
            3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3;
        const by = (u) =>
            3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3;
        return (t) => {
            let lo = 0;
            let hi = 1;
            let u = t;
            for (let i = 0; i < 24; i++) {
                u = (lo + hi) / 2;
                if (bx(u) < t) lo = u;
                else hi = u;
            }
            return by(u);
        };
    }

    // CSS `ease` sampled at the same rate as the spring simulation.
    const easeCurve = (() => {
        const f = cubicBezier(0.25, 0.1, 0.25, 1);
        const steps = Math.round((EASE_MS * 240) / 1000);
        const xs = [];
        for (let i = 0; i <= steps; i++)
            xs.push(i === steps ? 1 : f(i / steps));
        return { xs, ms: EASE_MS };
    })();

    // Step response of a mass-spring-damper (mass = 1) travelling from 0 to 1.
    function simulate(k, c) {
        const dt = 1 / 240;
        const maxSteps = 4 * 240;
        let x = 0;
        let v = 0;
        let lastActive = 1;
        const xs = [0];
        for (let i = 1; i <= maxSteps; i++) {
            v += (-k * (x - 1) - c * v) * dt;
            x += v * dt;
            xs.push(x);
            if (Math.abs(x - 1) > 0.002 || Math.abs(v) > 0.01) lastActive = i;
        }
        const end = Math.min(xs.length - 1, lastActive + 1);
        return { xs: xs.slice(0, end + 1), ms: Math.round(end * dt * 1000) };
    }

    function graphPoints(curve, n) {
        const xs = curve.xs;
        return Array.from({ length: n }, (_, i) => {
            const idx = Math.round((i / (n - 1)) * (xs.length - 1));
            const v = Math.min(Math.max(xs[idx], -0.2), 1.4);
            const x = GX0 + (i / (n - 1)) * (GX1 - GX0);
            return r3(x) + "," + r3(GY0 - v * SCALE);
        }).join(" ");
    }

    function metrics() {
        const pad = 14;
        const room = Math.max(
            0,
            rail.clientWidth - pad * 2 - ball.offsetWidth - 10,
        );
        return { pad, travel: room / Math.max(1, sim.peak) };
    }

    function stop() {
        cancelAnimationFrame(raf);
        raf = 0;
        playhead.classList.remove("on");
        dot.classList.remove("on");
    }

    function place() {
        if (!sim) return;
        const { pad, travel } = metrics();
        marker.style.left = pad + travel + "px";
        ball.classList.add("no-anim");
        ball.style.transform = "translateX(" + (atEnd ? travel : 0) + "px)";
        void ball.offsetWidth;
        ball.classList.remove("no-anim");
    }

    function trace(curve, dir = 1) {
        stop();
        const { xs, ms } = curve;
        const dt = ms / (xs.length - 1);
        const t0 = performance.now();
        playhead.classList.add("on");
        dot.classList.add("on");

        const step = (now) => {
            const t = Math.min(now - t0, ms);
            const i = Math.min(xs.length - 1, Math.round(t / dt));
            const raw = xs[i];
            const v = dir < 0 ? 1 - raw : raw;
            const clamped = Math.min(Math.max(v, -0.2), 1.4);
            const x = GX0 + (t / ms) * (GX1 - GX0);
            const y = GY0 - clamped * SCALE;
            playhead.setAttribute("x1", r3(x));
            playhead.setAttribute("x2", r3(x));
            dot.setAttribute("cx", r3(x));
            dot.setAttribute("cy", r3(y));
            if (t < ms) {
                raf = requestAnimationFrame(step);
            } else {
                raf = 0;
                playhead.classList.remove("on");
                dot.classList.remove("on");
            }
        };
        raf = requestAnimationFrame(step);
    }

    // Run the knob from the opposite end back to its current state.
    function retrigger(sw) {
        const checked = sw.getAttribute("aria-checked") === "true";
        sw.classList.add("no-anim");
        sw.setAttribute("aria-checked", String(!checked));
        void sw.offsetWidth;
        sw.classList.remove("no-anim");
        sw.setAttribute("aria-checked", String(checked));
        return checked;
    }

    function play() {
        if (!sim) return;
        stop();
        const { pad, travel } = metrics();
        marker.style.left = pad + travel + "px";

        ball.classList.add("no-anim");
        ball.style.transform = "translateX(0px)";
        void ball.offsetWidth;
        ball.classList.remove("no-anim");
        ball.style.transform = "translateX(" + travel + "px)";

        atEnd = true;
        const checked = retrigger(swSpring);
        if (reducedQuery.matches) return;
        trace(sim, checked ? 1 : -1);
    }

    function build() {
        const k = Number(stiffness.value);
        const c = Number(damping.value);
        stiffnessOut.textContent = k;
        dampingOut.textContent = c;

        const { xs, ms } = simulate(k, c);
        const n = 48;
        const samples = [];
        for (let i = 0; i < n; i++) {
            const idx = Math.round((i / (n - 1)) * (xs.length - 1));
            samples.push(i === n - 1 ? 1 : xs[idx]);
        }
        let peak = 1;
        for (let i = 0; i < xs.length; i++) {
            if (xs[i] > peak) peak = xs[i];
        }

        const ease = supportsLinear
            ? "linear(" + samples.map(r3).join(", ") + ")"
            : FALLBACK;
        root.style.setProperty("--spring-ease", ease);
        root.style.setProperty("--spring-dur", ms + "ms");
        supportNote.hidden = !!supportsLinear;

        resp.setAttribute("points", graphPoints({ xs }, n));

        const zeta = c / (2 * Math.sqrt(k));
        const overshoot = Math.max(0, (peak - 1) * 100);
        statDur.textContent = ms + " ms";
        statOver.textContent =
            overshoot < 0.5 ? "0%" : Math.round(overshoot) + "%";
        statRegime.textContent =
            zeta < 0.98
                ? "Underdamped"
                : zeta <= 1.02
                  ? "Critical"
                  : "Overdamped";
        statRegime.title = "Damping ratio ζ = " + zeta.toFixed(2);

        codeEl.textContent =
            ".knob {\n  transition: transform " + ms + "ms " + ease + ";\n}";

        sim = { xs, ms, peak };
        atEnd = false;
        stop();
        place();
    }

    [stiffness, damping].forEach((el) => {
        el.addEventListener("input", build);
        el.addEventListener("change", play);
    });

    document.querySelectorAll(".preset").forEach((btn) => {
        btn.addEventListener("click", () => {
            stiffness.value = btn.dataset.k;
            damping.value = btn.dataset.c;
            build();
            play();
        });
    });

    document.querySelectorAll(".sw").forEach((sw) => {
        sw.addEventListener("click", () => {
            const next = sw.getAttribute("aria-checked") !== "true";
            sw.setAttribute("aria-checked", String(next));
            if (reducedQuery.matches) return;
            if (sw === swEase) trace(easeCurve, next ? 1 : -1);
            else if (sim) trace(sim, next ? 1 : -1);
        });
    });

    playBtn.addEventListener("click", play);

    copyBtn.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(codeEl.textContent);
            copyBtn.textContent = "Copied";
            statusEl.textContent = "Copied to clipboard";
        } catch (err) {
            statusEl.textContent =
                "Could not copy. Select the code and copy it manually.";
        }
        setTimeout(() => {
            copyBtn.textContent = "Copy CSS";
            statusEl.textContent = "";
        }, 1500);
    });

    window.addEventListener("resize", place);

    respEase.setAttribute("points", graphPoints(easeCurve, 48));
    build();
    if (!reducedQuery.matches) setTimeout(play, 300);
})();
