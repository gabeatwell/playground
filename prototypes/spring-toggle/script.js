(() => {
    const root = document.documentElement;
    const stiffness = document.getElementById("stiffness");
    const damping = document.getElementById("damping");
    const stiffnessOut = document.getElementById("stiffnessOut");
    const dampingOut = document.getElementById("dampingOut");
    const resp = document.getElementById("resp");
    const codeEl = document.getElementById("code");
    const copyBtn = document.getElementById("copy");
    const statusEl = document.getElementById("status");
    const supportNote = document.getElementById("support");

    const supportsLinear =
        window.CSS &&
        CSS.supports("transition-timing-function", "linear(0, 1)");
    const FALLBACK = "cubic-bezier(0.34, 1.56, 0.64, 1)";
    const r3 = (v) => String(+v.toFixed(3));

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

    function build() {
        const k = Number(stiffness.value);
        const c = Number(damping.value);
        stiffnessOut.textContent = k;
        dampingOut.textContent = c;

        const { xs, ms } = simulate(k, c);
        const n = 40;
        const samples = [];
        for (let i = 0; i < n; i++) {
            const idx = Math.round((i / (n - 1)) * (xs.length - 1));
            samples.push(i === n - 1 ? 1 : xs[idx]);
        }

        const ease = supportsLinear
            ? "linear(" + samples.map(r3).join(", ") + ")"
            : FALLBACK;
        root.style.setProperty("--spring-ease", ease);
        root.style.setProperty("--spring-dur", ms + "ms");
        supportNote.hidden = !supportsLinear;

        const points = samples
            .map(
                (v, i) =>
                    r3(2 + (i / (n - 1)) * 296) +
                    "," +
                    r3(100 - Math.min(Math.max(v, -0.2), 1.4) * 70),
            )
            .join(" ");
        resp.setAttribute("points", points);

        codeEl.textContent =
            ".knob {\n  transition: transform " + ms + "ms " + ease + ";\n}";
    }

    [stiffness, damping].forEach((el) => el.addEventListener("input", build));

    document.querySelectorAll(".sw").forEach((sw) => {
        sw.addEventListener("click", () => {
            sw.setAttribute(
                "aria-checked",
                String(sw.getAttribute("aria-checked") !== "true"),
            );
        });
    });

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

    build();
})();
