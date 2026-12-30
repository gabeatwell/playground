(() => {
    type Demo = (distance: number) => [Keyframe[], KeyframeAnimationOptions][];

    interface Check {
        id: string;
        title: string;
        why: string;
        demo?: Demo;
    }

    const KEY = "animation-checklist";

    const move = (end: number): Keyframe[] => [
        { transform: "translateX(0)" },
        { transform: `translateX(${end}px)` },
    ];
    const grow = (from: number): Keyframe[] => [
        { transform: `scale(${from})`, opacity: 0 },
        { transform: "scale(1)", opacity: 1 },
    ];
    const out = "cubic-bezier(.2,.8,.2,1)";

    const checks: Check[] = [
        {
            id: "purpose",
            title: "It has a purpose",
            why: "Motion should explain a change, give feedback or guide attention.",
        },
        {
            id: "duration",
            title: "It is fast enough",
            why: "Most UI motion feels right around 150–300ms.",
            demo: (d) => [
                [move(d), { duration: 900, easing: out }],
                [move(d), { duration: 220, easing: out }],
            ],
        },
        {
            id: "easing",
            title: "Entrances ease out",
            why: "Ease-in starts slowly, so the response feels late.",
            demo: (d) => [
                [move(d), { duration: 400, easing: "ease-in" }],
                [move(d), { duration: 400, easing: out }],
            ],
        },
        {
            id: "scale",
            title: "It never grows from zero",
            why: "Start near 0.95 with a fade.",
            demo: () => [
                [grow(0), { duration: 300, easing: out }],
                [grow(0.95), { duration: 220, easing: out }],
            ],
        },
        {
            id: "gpu",
            title: "It animates transform and opacity",
            why: "Animating left, top or width triggers layout on each frame.",
            demo: (d) => [
                [
                    [{ left: "0px" }, { left: `${d}px` }],
                    { duration: 300, easing: out },
                ],
                [move(d), { duration: 300, easing: out }],
            ],
        },
        {
            id: "interrupt",
            title: "It can be interrupted",
            why: "Rapid input should retarget the motion without jumps or queues.",
        },
        {
            id: "reduced",
            title: "It respects reduced motion",
            why: "Swap large movement for a fade or an instant change.",
        },
        {
            id: "device",
            title: "It works on a real phone",
            why: "Check touch, frame rate and hover-only behaviour.",
        },
    ];

    function load(): Set<string> {
        try {
            const saved: unknown = JSON.parse(
                localStorage.getItem(KEY) ?? "null",
            );
            return new Set(
                Array.isArray(saved)
                    ? saved.filter((x): x is string => typeof x === "string")
                    : [],
            );
        } catch {
            return new Set();
        }
    }

    const done = load();
    const list = document.getElementById("list") as HTMLUListElement;

    const lane = (label: string, cls: string): string =>
        `<div class="lane ${cls}"><span>${label}</span><div class="track"><div class="dot"></div></div></div>`;

    list.innerHTML = checks
        .map(
            (c) => `
  <li data-id="${c.id}">
    <label class="check"><input type="checkbox" ${done.has(c.id) ? "checked" : ""}> ${c.title}</label>
    <p class="why">${c.why}</p>
    ${c.demo ? `${lane("Avoid", "bad")}${lane("Prefer", "good")}<button type="button" aria-label="Play demo: ${c.title}">Play</button>` : ""}
  </li>`,
        )
        .join("");

    function update(): void {
        const n = checks.filter((c) => done.has(c.id)).length;
        const bar = document.getElementById("progress") as HTMLProgressElement;
        bar.max = checks.length;
        bar.value = n;
        (document.getElementById("count") as HTMLElement).textContent =
            `${n}/${checks.length}`;
        try {
            localStorage.setItem(KEY, JSON.stringify([...done]));
        } catch {}
    }

    list.addEventListener("change", (e) => {
        const input = e.target as HTMLInputElement;
        const li = input.closest("li");
        const id = li?.dataset.id;
        if (!id) return;
        if (input.checked) done.add(id);
        else done.delete(id);
        update();
    });

    list.addEventListener("click", (e) => {
        const target = e.target;
        if (!(target instanceof HTMLButtonElement)) return;
        const li = target.closest("li");
        if (!li) return;
        const check = checks.find((c) => c.id === li.dataset.id);
        if (!check?.demo) return;
        const dots = li.querySelectorAll<HTMLElement>(".dot");
        const track = li.querySelector(".track") as HTMLElement | null;
        if (!track) return;
        const distance = track.clientWidth - 24;
        check.demo(distance).forEach(([frames, options], i) => {
            const dot = dots[i];
            if (!dot) return;
            dot.getAnimations().forEach((a) => a.cancel());
            dot.animate(frames, { ...options, fill: "forwards" });
        });
    });

    (document.getElementById("reset") as HTMLButtonElement).addEventListener(
        "click",
        () => {
            done.clear();
            list.querySelectorAll<HTMLInputElement>("input").forEach(
                (i) => (i.checked = false),
            );
            update();
        },
    );
    update();
})();
