(() => {
    type ViewTransitionLike = { finished: Promise<void> };
    type TransitionDocument = Document & {
        startViewTransition?: (callback: () => void) => ViewTransitionLike;
    };
    type NamedStyle = CSSStyleDeclaration & { viewTransitionName: string };

    const transition = (callback: () => void): ViewTransitionLike => {
        const doc = document as unknown as TransitionDocument;
        if (!doc.startViewTransition) {
            callback();
            return { finished: Promise.resolve() };
        }
        return doc.startViewTransition(callback);
    };

    const prefersReducedMotion = matchMedia(
        "(prefers-reduced-motion: reduce)",
    ).matches;

    interface CardData {
        id: string;
        src: string;
    }

    const DATA: CardData[] = [
        { id: "millie", src: "https://placecats.com/millie/800/600" },
        { id: "millie_neo", src: "https://placecats.com/millie_neo/800/600" },
        { id: "neo_banana", src: "https://placecats.com/neo_banana/800/600" },
        { id: "neo", src: "https://placecats.com/neo/800/600" },
        { id: "neo_2", src: "https://placecats.com/neo_2/800/600" },
        { id: "bella", src: "https://placecats.com/bella/800/600" },
    ];
    const deleted = new Set<string>();

    const cardsEl = document.querySelector(".cards") as HTMLElement;
    const dialog = document.querySelector("dialog") as HTMLDialogElement | null;
    const deleteBtn = document.getElementById(
        "delete-btn",
    ) as HTMLButtonElement;
    const restoreBtn = document.getElementById(
        "restore-btn",
    ) as HTMLButtonElement;
    let sourceCard: HTMLElement | null = null;

    const cardHTML = ({ id, src }: CardData): string => `
    <figure class="card" data-id="${id}" style="view-transition-name: card-${id}">
        <label class="select" title="Select">
            <input type="checkbox" value="${id}" />
        </label>
        <img src="${src}" alt="A cat" width="800" height="600" />
    </figure>
`;

    const styleOf = (el: Element): NamedStyle =>
        (el as HTMLElement).style as NamedStyle;

    const render = (): void => {
        cardsEl.innerHTML = DATA.filter((c) => !deleted.has(c.id))
            .map(cardHTML)
            .join("");
    };

    const setImgName = (img: Element, active: boolean): void => {
        if (prefersReducedMotion) return;
        styleOf(img).viewTransitionName = active ? "card" : "";
    };

    const openCard = (card: HTMLElement): void => {
        sourceCard = card;
        const img = card.querySelector("img");
        if (!img || !dialog) return;

        styleOf(card).viewTransitionName = "";
        setImgName(img, true);

        const clone = card.cloneNode(true) as HTMLElement;
        const cloneImg = clone.querySelector("img");
        if (!cloneImg) return;
        const closeBtn = document.createElement("button");

        transition(() => {
            card.setAttribute("aria-expanded", "true");
            setImgName(img, false);
            styleOf(cloneImg).viewTransitionName = "card";

            dialog.append(clone);
            dialog.showModal();
            closeBtn.focus();
        });
    };

    const closeCard = (): void => {
        const source = sourceCard;
        if (!dialog || !source) return;
        const clone = dialog.querySelector<HTMLElement>(".card");
        const cloneImg = clone?.querySelector("img");
        const img = source.querySelector("img");
        if (!clone || !cloneImg || !img) return;

        styleOf(cloneImg).viewTransitionName = "card";

        transition(() => {
            styleOf(cloneImg).viewTransitionName = "";
            setImgName(img, true);

            source.removeAttribute("aria-expanded");
            clone.remove();
            dialog.close();
        }).finished.then(() => {
            setImgName(img, false);
            styleOf(source).viewTransitionName =
                `card-${source.dataset.id ?? ""}`;
        });
    };

    const selectedIds = (): string[] =>
        [
            ...cardsEl.querySelectorAll<HTMLInputElement>(
                'input[type="checkbox"]:checked',
            ),
        ].map((cb) => cb.value);

    const updateToolbar = (): void => {
        deleteBtn.disabled = !cardsEl.querySelector(
            'input[type="checkbox"]:checked',
        );
        restoreBtn.disabled = deleted.size === 0;
    };

    const deleteSelected = (): void => {
        const ids = selectedIds();
        if (!ids.length) return;
        if (dialog?.open) closeCard();
        transition(() => {
            ids.forEach((id) => deleted.add(id));
            render();
            updateToolbar();
        });
    };

    const restoreAll = (): void => {
        if (!deleted.size) return;
        if (dialog?.open) closeCard();
        transition(() => {
            deleted.clear();
            render();
            updateToolbar();
        });
    };

    cardsEl.addEventListener("click", (e) => {
        const t = e.target;
        if (!(t instanceof Element)) return;

        if (t instanceof HTMLInputElement && t.type === "checkbox") {
            updateToolbar();
            return;
        }
        if (t.closest(".select")) return;
        if (t.tagName === "IMG") {
            const card = t.closest<HTMLElement>(".card");
            if (card) openCard(card);
        }
    });

    deleteBtn.addEventListener("click", deleteSelected);
    restoreBtn.addEventListener("click", restoreAll);

    if (dialog) {
        dialog.addEventListener("cancel", (e) => {
            e.preventDefault();
            closeCard();
        });

        dialog.addEventListener("click", (e) => {
            if (e.target === dialog) {
                closeCard();
            }
        });
    }

    render();
    updateToolbar();
})();
