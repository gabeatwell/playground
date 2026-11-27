const KEY = "animation-checklist";

// Each demo: [keyframes, options]. "end" is the travel distance in px.
const move = (end) => [
    { transform: "translateX(0)" },
    { transform: `translateX(${end}px)` },
];
const grow = (from) => [
    { transform: `scale(${from})`, opacity: 0 },
    { transform: "scale(1)", opacity: 1 },
];
const out = "cubic-bezier(.2,.8,.2,1)";

const checks = [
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

function load() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        return new Set(Array.isArray(saved) ? saved : []);
    } catch {
        return new Set();
    }
}
const done = load();
const list = document.getElementById("list");

const lane = (label, cls) =>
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

function update() {
    const n = checks.filter((c) => done.has(c.id)).length;
    const bar = document.getElementById("progress");
    bar.max = checks.length;
    bar.value = n;
    document.getElementById("count").textContent = `${n}/${checks.length}`;
    try {
        localStorage.setItem(KEY, JSON.stringify([...done]));
    } catch {}
}

list.addEventListener("change", (e) => {
    const { id } = e.target.closest("li").dataset;
    e.target.checked ? done.add(id) : done.delete(id);
    update();
});

// Demos run only when the user presses Play.
list.addEventListener("click", (e) => {
    if (!e.target.matches("button")) return;
    const li = e.target.closest("li");
    const check = checks.find((c) => c.id === li.dataset.id);
    const dots = li.querySelectorAll(".dot");
    const distance = li.querySelector(".track").clientWidth - 24;
    check.demo(distance).forEach(([frames, options], i) => {
        dots[i].getAnimations().forEach((a) => a.cancel());
        dots[i].animate(frames, { ...options, fill: "forwards" });
    });
});

document.getElementById("reset").addEventListener("click", () => {
    done.clear();
    list.querySelectorAll("input").forEach((i) => (i.checked = false));
    update();
});
update();
