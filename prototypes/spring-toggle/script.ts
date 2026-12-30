(() => {
    type Curve = { xs: number[]; ms: number };
    type Sim = Curve & { peak: number };

    const byId = <T extends Element>(id: string): T =>
        document.getElementById(id) as unknown as T;

    const root = document.documentElement;
    const stiffness = byId<HTMLInputElement>("stiffness");
    const damping = byId<HTMLInputElement>("damping");
    const stiffnessOut = byId<HTMLOutputElement>("stiffnessOut");
    const dampingOut = byId<HTMLOutputElement>("dampingOut");
    const resp = byId<SVGPolylineElement>("resp");
    const respEase = byId<SVGPolylineElement>("respEase");
    const playhead = byId<SVGLineElement>("playhead");
    const dot = byId<SVGCircleElement>("dot");
    const codeEl = byId<HTMLElement>("code");
    const copyBtn = byId<HTMLButtonElement>("copy");
    const statusEl = byId<HTMLElement>("status");
    const supportNote = byId<HTMLElement>("support");
    const rail = byId<HTMLElement>("rail");
    const ball = byId<HTMLElement>("ball");
    const marker = byId<HTMLElement>("marker");
    const playBtn = byId<HTMLButtonElement>("play");
    const statDur = byId<HTMLElement>("statDur");
    const statOver = byId<HTMLElement>("statOver");
    const statRegime = byId<HTMLElement>("statRegime");
    const swEase = document.querySelector(".sw-ease") as HTMLButtonElement;
    const swSpring = document.querySelector(".sw-spring") as HTMLButtonElement;

    const supportsLinear = Boolean(
        window.CSS &&
        CSS.supports("transition-timing-function", "linear(0, 1)"),
    );
    const FALLBACK = "cubic-bezier(0.34, 1.56, 0.64, 1)";
    const r3 = (v: number): string => String(+v.toFixed(3));
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const GX0 = 2;
    const GX1 = 298;
    const GY0 = 100;
    const SCALE = 70;
    const EASE_MS = 200;

    let sim: Sim | null = null;
    let raf = 0;
    let atEnd = false;

    function cubicBezier(
        x1: number,
        y1: number,
        x2: number,
        y2: number,
    ): (t: number) => number {
        const bx = (u: number): number =>
            3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3;
        const by = (u: number): number =>
            3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3;
        return (t: number): number => {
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

    const easeCurve: Curve = (() => {
        const f = cubicBezier(0.25, 0.1, 0.25, 1);
        const steps = Math.round((EASE_MS * 240) / 1000);
        const xs: number[] = [];
        for (let i = 0; i <= steps; i++)
            xs.push(i === steps ? 1 : f(i / steps));
        return { xs, ms: EASE_MS };
    })();

    function simulate(k: number, c: number): Curve {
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

    function graphPoints(curve: Curve, n: number): string {
        const xs = curve.xs;
        return Array.from({ length: n }, (_, i) => {
            const idx = Math.round((i / (n - 1)) * (xs.length - 1));
            const v = Math.min(Math.max(xs[idx]!, -0.2), 1.4);
            const x = GX0 + (i / (n - 1)) * (GX1 - GX0);
            return r3(x) + "," + r3(GY0 - v * SCALE);
        }).join(" ");
    }

    function metrics(): { pad: number; travel: number } {
        const pad = 14;
        const room = Math.max(
            0,
            rail.clientWidth - pad * 2 - ball.offsetWidth - 10,
        );
        return { pad, travel: room / Math.max(1, sim!.peak) };
    }

    function stop(): void {
        cancelAnimationFrame(raf);
        raf = 0;
        playhead.classList.remove("on");
        dot.classList.remove("on");
    }

    function place(): void {
        if (!sim) return;
        const { pad, travel } = metrics();
        marker.style.left = pad + travel + "px";
        ball.classList.add("no-anim");
        ball.style.transform = "translateX(" + (atEnd ? travel : 0) + "px)";
        void ball.offsetWidth;
        ball.classList.remove("no-anim");
    }

    function trace(curve: Curve, dir = 1): void {
        stop();
        const { xs, ms } = curve;
        const dt = ms / (xs.length - 1);
        const t0 = performance.now();
        playhead.classList.add("on");
        dot.classList.add("on");

        const step = (now: number): void => {
            const t = Math.min(now - t0, ms);
            const i = Math.min(xs.length - 1, Math.round(t / dt));
            const raw = xs[i]!;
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

    function retrigger(sw: HTMLElement): boolean {
        const checked = sw.getAttribute("aria-checked") === "true";
        sw.classList.add("no-anim");
        sw.setAttribute("aria-checked", String(!checked));
        void sw.offsetWidth;
        sw.classList.remove("no-anim");
        sw.setAttribute("aria-checked", String(checked));
        return checked;
    }

    function play(): void {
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

    function build(): void {
        const k = Number(stiffness.value);
        const c = Number(damping.value);
        stiffnessOut.textContent = String(k);
        dampingOut.textContent = String(c);

        const { xs, ms } = simulate(k, c);
        const n = 48;
        const samples: number[] = [];
        for (let i = 0; i < n; i++) {
            const idx = Math.round((i / (n - 1)) * (xs.length - 1));
            samples.push(i === n - 1 ? 1 : xs[idx]!);
        }
        let peak = 1;
        for (let i = 0; i < xs.length; i++) {
            if (xs[i]! > peak) peak = xs[i]!;
        }

        const ease = supportsLinear
            ? "linear(" + samples.map(r3).join(", ") + ")"
            : FALLBACK;
        root.style.setProperty("--spring-ease", ease);
        root.style.setProperty("--spring-dur", ms + "ms");
        supportNote.hidden = supportsLinear;

        resp.setAttribute("points", graphPoints({ xs, ms }, n));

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

    document.querySelectorAll<HTMLButtonElement>(".preset").forEach((btn) => {
        btn.addEventListener("click", () => {
            stiffness.value = btn.dataset.k ?? "";
            damping.value = btn.dataset.c ?? "";
            build();
            play();
        });
    });

    document.querySelectorAll<HTMLButtonElement>(".sw").forEach((sw) => {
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
            await navigator.clipboard.writeText(codeEl.textContent ?? "");
            copyBtn.textContent = "Copied";
            statusEl.textContent = "Copied to clipboard";
        } catch {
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
