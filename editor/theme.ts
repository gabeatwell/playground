(() => {
    type Theme = "dark" | "light";

    const root = document.documentElement;
    const KEY = "showcase-theme";

    const apply = (theme: Theme): void => {
        root.dataset.theme = theme;
    };

    let saved: Theme = "dark";
    try {
        const stored = localStorage.getItem(KEY);
        if (stored === "dark" || stored === "light") saved = stored;
    } catch {}
    apply(saved);

    document.addEventListener("click", (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (!target.closest("#theme-toggle, [data-theme-toggle]")) return;
        const next: Theme = root.dataset.theme === "dark" ? "light" : "dark";
        apply(next);
        try {
            localStorage.setItem(KEY, next);
        } catch {}
    });
})();
