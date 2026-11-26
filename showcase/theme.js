(() => {
    const root = document.documentElement;
    try {
        root.dataset.theme =
            localStorage.getItem("playground:theme") === "light"
                ? "light"
                : "dark";
    } catch {
        root.dataset.theme = "dark";
    }
    document.addEventListener("click", (event) => {
        if (!event.target.closest("[data-theme-toggle]")) return;
        root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
        try {
            localStorage.setItem("playground:theme", root.dataset.theme);
        } catch {}
    });
})();
