(() => {
    const root = document.documentElement;
    const KEY = "showcase-theme"; // same key script.js used

    const apply = (theme) => {
        root.dataset.theme = theme;
    };

    let saved = "dark";
    try {
        saved = localStorage.getItem(KEY) || "dark";
    } catch {}
    apply(saved);

    document.addEventListener("click", (event) => {
        if (!event.target.closest("#theme-toggle, [data-theme-toggle]")) return;
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        apply(next);
        try {
            localStorage.setItem(KEY, next);
        } catch {}
    });
})();
