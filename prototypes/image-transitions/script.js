// --- view transition fallback ---
const transition = (callback) => {
    if (!document.startViewTransition) {
        callback();
        return { finished: Promise.resolve() };
    }
    return document.startViewTransition(callback);
};

const prefersReducedMotion = matchMedia(
    "(prefers-reduced-motion: reduce)",
).matches;

// --- data ---
const DATA = [
    { id: "millie", src: "https://placecats.com/millie/800/600" },
    { id: "millie_neo", src: "https://placecats.com/millie_neo/800/600" },
    { id: "neo_banana", src: "https://placecats.com/neo_banana/800/600" },
    { id: "neo", src: "https://placecats.com/neo/800/600" },
    { id: "neo_2", src: "https://placecats.com/neo_2/800/600" },
    { id: "bella", src: "https://placecats.com/bella/800/600" },
];
const deleted = new Set();

const cardsEl = document.querySelector(".cards");
const dialog = document.querySelector("dialog");
const deleteBtn = document.getElementById("delete-btn");
const restoreBtn = document.getElementById("restore-btn");
let sourceCard = null;

// no expand button anymore — the whole image is clickable
const cardHTML = ({ id, src }) => `
    <figure class="card" data-id="${id}" style="view-transition-name: card-${id}">
        <label class="select" title="Select">
            <input type="checkbox" value="${id}" />
        </label>
        <img src="${src}" alt="A cat" width="800" height="600" />
    </figure>
`;

const render = () => {
    cardsEl.innerHTML = DATA.filter((c) => !deleted.has(c.id))
        .map(cardHTML)
        .join("");
};

// --- image morph name (only the <img> now) ---
const setImgName = (img, active) => {
    if (prefersReducedMotion) return;
    img.style.viewTransitionName = active ? "card" : "";
};

const openCard = (card) => {
    sourceCard = card;
    const img = card.querySelector("img");
    if (!img || !dialog) return;

    card.style.viewTransitionName = ""; // don't let the figure name clash with the clone
    setImgName(img, true); // old snapshot names the image 'card'

    const clone = card.cloneNode(true);
    const cloneImg = clone.querySelector("img");
    const closeBtn = document.createElement("button");
    closeBtn.className = "close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.addEventListener("click", closeCard);
    clone.append(closeBtn);

    transition(() => {
        card.setAttribute("aria-expanded", "true");
        setImgName(img, false);
        cloneImg.style.viewTransitionName = "card"; // new snapshot names it 'card'

        dialog.append(clone);
        dialog.showModal();
        closeBtn.focus();
    });
};

const closeCard = () => {
    if (!dialog || !sourceCard) return;
    const clone = dialog.querySelector(".card");
    const cloneImg = clone?.querySelector("img");
    const img = sourceCard.querySelector("img");
    if (!clone || !cloneImg || !img) return;

    cloneImg.style.viewTransitionName = "card"; // old snapshot

    transition(() => {
        cloneImg.style.viewTransitionName = "";
        setImgName(img, true); // new snapshot

        sourceCard.removeAttribute("aria-expanded");
        clone.remove();
        dialog.close();
    }).finished.then(() => {
        setImgName(img, false);
        sourceCard.style.viewTransitionName = `card-${sourceCard.dataset.id}`;
    });
};

// --- delete / restore ---
const selectedIds = () =>
    [...cardsEl.querySelectorAll('input[type="checkbox"]:checked')].map(
        (cb) => cb.value,
    );

const updateToolbar = () => {
    deleteBtn.disabled = !cardsEl.querySelector(
        'input[type="checkbox"]:checked',
    );
    restoreBtn.disabled = deleted.size === 0;
};

const deleteSelected = () => {
    const ids = selectedIds();
    if (!ids.length) return;
    if (dialog.open) closeCard();
    transition(() => {
        ids.forEach((id) => deleted.add(id));
        render();
        updateToolbar();
    });
};

const restoreAll = () => {
    if (!deleted.size) return;
    if (dialog.open) closeCard();
    transition(() => {
        deleted.clear();
        render();
        updateToolbar();
    });
};

// --- events ---
cardsEl.addEventListener("click", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;

    if (t instanceof HTMLInputElement && t.type === "checkbox") {
        updateToolbar();
        return;
    }
    if (t.closest(".select")) return; // clicking the checkbox area shouldn't expand
    if (t.tagName === "IMG") openCard(t.closest(".card"));
});

deleteBtn.addEventListener("click", deleteSelected);
restoreBtn.addEventListener("click", restoreAll);

if (dialog) {
    dialog.addEventListener("cancel", (e) => {
        e.preventDefault();
        closeCard();
    });
}

render();
updateToolbar();
