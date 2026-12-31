(() => {
    const items: PrototypeEntry[] = Array.isArray(window.PROTOTYPES)
        ? window.PROTOTYPES
        : [];

    const list = document.getElementById("list") as HTMLUListElement;
    const frame = document.getElementById("frame") as HTMLIFrameElement;
    const frameWrap = document.querySelector(".frame-wrap") as HTMLElement;
    const nameEl = document.getElementById("stage-name") as HTMLElement;
    const noteEl = document.getElementById("stage-note") as HTMLElement;
    const openEl = document.getElementById("open") as HTMLAnchorElement;
    const sizeButtons =
        document.querySelectorAll<HTMLButtonElement>(".sizes button");
    const placeholder = document.getElementById("placeholder") as HTMLElement;

    let currentSlug: string | null = null;

    function showPlaceholder() {
        currentSlug = null;
        frame.hidden = true;
        frame.removeAttribute("src");
        frame.removeAttribute("srcdoc");
        placeholder.hidden = false;
        frame.title = "Prototype preview";
        nameEl.textContent = "Pick a prototype";
        noteEl.textContent = "Choose one from the list to load a live preview.";
        document.title = "Atwell Playground";
        openEl.hidden = true;
        openEl.removeAttribute("href");

        list.querySelectorAll<HTMLAnchorElement>(".item").forEach((a) => {
            a.removeAttribute("aria-current");
        });
    }

    function renderList(): void {
        list.innerHTML = "";

        if (!items.length) {
            const li = document.createElement("li");
            li.className = "empty";
            li.append("No prototypes yet. Add one from the project folder:");
            const code = document.createElement("code");
            code.textContent = "pnpm run new -- my-first-idea";
            li.append(code);
            list.append(li);
            return;
        }

        items.forEach((p) => {
            const li = document.createElement("li");
            const a = document.createElement("a");
            a.className = "item";
            a.href = "#" + p.slug;
            a.dataset.slug = p.slug;

            const title = document.createElement("span");
            title.className = "item-title";
            title.textContent = p.title;

            const desc = document.createElement("span");
            desc.className = "item-desc";
            desc.textContent = p.description;

            const meta = document.createElement("span");
            meta.className = "item-meta";
            const tags = document.createElement("span");
            tags.textContent = (p.tags || []).join(", ");
            const date = document.createElement("span");
            date.textContent = p.date || "";
            meta.append(tags, date);

            a.append(title, desc, meta);
            li.append(a);
            list.append(li);
        });
    }

    function select(slug: string): void {
        const p = items.find((x) => x.slug === slug);
        if (!p) {
            showPlaceholder();
            return;
        }
        if (p.slug === currentSlug) return;

        currentSlug = p.slug;

        // Only now do we load the prototype
        const url = "prototypes/" + p.slug + "/index.html";
        placeholder.hidden = true;
        frame.hidden = false;
        frame.removeAttribute("srcdoc");
        frame.src = url;
        frame.title = p.title + " preview";
        nameEl.textContent = p.title;
        noteEl.textContent = p.description;
        openEl.hidden = false;
        openEl.href = url;
        document.title = p.title + " | Prototype lab";

        list.querySelectorAll<HTMLAnchorElement>(".item").forEach((a) => {
            a.setAttribute("aria-current", String(a.dataset.slug === p.slug));
        });
    }

    function fromHash(): void {
        const hash = decodeURIComponent(location.hash.slice(1));
        if (!hash) {
            showPlaceholder();
            return;
        }
        select(hash);
    }

    sizeButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            sizeButtons.forEach((b) =>
                b.setAttribute("aria-pressed", String(b === btn)),
            );
            const w = btn.dataset.w ?? "100%";
            frameWrap.style.setProperty("--frame-w", w);
            frame.style.setProperty("--frame-w", w);
        });
    });

    renderList();

    if (items.length) {
        fromHash();
        window.addEventListener("hashchange", fromHash);
    } else {
        showPlaceholder();
    }
})();
