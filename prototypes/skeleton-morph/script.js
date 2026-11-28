const card = document.getElementById("card");
const content = document.querySelector(".content");
const bodyEl = document.getElementById("body-content");
const nameEl = document.getElementById("name");
const avatarEl = document.getElementById("avatar");
const titleInput = document.getElementById("title");
const bodyInput = document.getElementById("body");

// render content from inputs
function renderContent() {
    const title = titleInput.value.trim() || "Untitled";
    const raw = bodyInput.value.trim();

    nameEl.textContent = title;
    avatarEl.textContent =
        title
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join("")
            .toUpperCase() || "?";

    // lank lines start a new paragraph - single newline stays one block
    const paragraphs = raw ? raw.split(/\n{2,}/) : [];
    bodyEl.replaceChildren(
        ...paragraphs.map((p) => {
            const el = document.createElement("p");
            el.textContent = p.trim();
            return el;
        }),
    );
}

// skeleton mirrors layout of content
function buildSkeleton() {
    card.querySelector(".skeleton")?.remove();

    const layer = document.createElement("div");
    layer.className = "skeleton";
    layer.setAttribute("aria-hidden", "true");
    card.appendChild(layer);

    const base = card.getBoundingClientRect();
    const addBar = (rect, radius) => {
        const bar = document.createElement("div");
        bar.className = "sk-bar";
        bar.style.top = `${rect.top - base.top}px`;
        bar.style.left = `${rect.left - base.left}px`;
        bar.style.width = `${rect.width}px`;
        bar.style.height = `${rect.height}px`;

        if (radius) bar.style.borderRadius = radius;
        layer.appendChild(bar);
    };

    // content placeholder - shapes
    content.querySelectorAll(".avatar, img, svg, canvas").forEach((el) => {
        addBar(el.getBoundingClientRect(), getComputedStyle(el).borderRadius);
    });

    // content placeholder - text
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
        if (!node.textContent.trim()) continue;
        // skip text already covered by a shape (e.g. avatar initials)
        if (node.parentElement.closest(".avatar, img, svg, canvas")) continue;

        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
            if (rect.width < 2 || rect.height < 2) continue;
            addBar(rect, "6px");
        }
    }
}

function load() {
    card.classList.remove("loaded");
    renderContent();

    requestAnimationFrame(() => {
        buildSkeleton();
        setTimeout(() => card.classList.add("loaded"), 1600);
    });
}

// re-measure when box changes
new ResizeObserver(buildSkeleton).observe(card);

document.getElementById("reload").addEventListener("click", load);
document.getElementById("toggle").addEventListener("click", () => {
    card.classList.toggle("loaded");
});

renderContent();
load();
