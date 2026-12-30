(() => {
    const card = document.getElementById("card") as HTMLElement;
    const content = document.querySelector(".content") as HTMLElement;
    const bodyEl = document.getElementById("body-content") as HTMLElement;
    const nameEl = document.getElementById("name") as HTMLElement;
    const avatarEl = document.getElementById("avatar") as HTMLElement;
    const titleInput = document.getElementById("title") as HTMLInputElement;
    const bodyInput = document.getElementById("body") as HTMLTextAreaElement;

    function renderContent(): void {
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

        const paragraphs = raw ? raw.split(/\n{2,}/) : [];
        bodyEl.replaceChildren(
            ...paragraphs.map((p) => {
                const el = document.createElement("p");
                el.textContent = p.trim();
                return el;
            }),
        );
    }

    function buildSkeleton(): void {
        card.querySelector(".skeleton")?.remove();

        const layer = document.createElement("div");
        layer.className = "skeleton";
        layer.setAttribute("aria-hidden", "true");
        card.appendChild(layer);

        const base = card.getBoundingClientRect();
        const addBar = (rect: DOMRect, radius: string): void => {
            const bar = document.createElement("div");
            bar.className = "sk-bar";
            bar.style.top = `${rect.top - base.top}px`;
            bar.style.left = `${rect.left - base.left}px`;
            bar.style.width = `${rect.width}px`;
            bar.style.height = `${rect.height}px`;

            if (radius) bar.style.borderRadius = radius;
            layer.appendChild(bar);
        };

        content.querySelectorAll(".avatar, img, svg, canvas").forEach((el) => {
            addBar(
                el.getBoundingClientRect(),
                getComputedStyle(el).borderRadius,
            );
        });

        const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
        let node: Node | null;
        while ((node = walker.nextNode())) {
            const text = node.textContent ?? "";
            if (!text.trim()) continue;
            if (node.parentElement?.closest(".avatar, img, svg, canvas"))
                continue;

            const range = document.createRange();
            range.selectNodeContents(node);
            for (const rect of Array.from(range.getClientRects())) {
                if (rect.width < 2 || rect.height < 2) continue;
                addBar(rect, "6px");
            }
        }
    }

    function load(): void {
        card.classList.remove("loaded");
        renderContent();

        requestAnimationFrame(() => {
            buildSkeleton();
            setTimeout(() => card.classList.add("loaded"), 1600);
        });
    }

    new ResizeObserver(buildSkeleton).observe(card);

    (document.getElementById("reload") as HTMLButtonElement).addEventListener(
        "click",
        load,
    );
    (document.getElementById("toggle") as HTMLButtonElement).addEventListener(
        "click",
        () => {
            card.classList.toggle("loaded");
        },
    );

    renderContent();
    load();
})();
