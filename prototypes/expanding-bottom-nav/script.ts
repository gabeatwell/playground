import { gsap } from "gsap";

(() => {
    const items = [
        { label: "Home", href: "/" },
        { label: "Work", href: "/projects" },
        { label: "About", href: "/about" },
        { label: "Contact", href: "/contact" },
    ];

    const CLOSED_SIZE = 60;
    const OPEN_RADIUS = 26;
    const MAX_WIDTH = 340;
    const VIEWPORT_GAP = 24;
    const ASPECT = 9 / 16;

    let isOpen = false;
    let tl: any = null;
    let ctx: any = null;

    const shellEl = document.getElementById("nav-shell") as HTMLElement;
    const toggleEl = document.getElementById("nav-toggle") as HTMLButtonElement;
    const panelEl = document.getElementById(
        "expanding-nav-panel",
    ) as HTMLElement;
    const listEl = document.getElementById("nav-list") as HTMLElement;

    listEl.innerHTML = items
        .map(
            (item, i) => `
        <li>
            <a class="nav-link" href="${item.href}">
                <span class="nav-index">${String(i + 1).padStart(2, "0")}</span>
                <span class="nav-label">${item.label}</span>
                <span class="nav-arrow" aria-hidden="true">↗</span>
            </a>
        </li>`,
        )
        .join("");

    function getOpenSize(): { width: number; height: number } {
        const availableHeight = window.innerHeight - VIEWPORT_GAP * 2;
        const width = Math.min(
            window.innerWidth * 0.92,
            MAX_WIDTH,
            availableHeight * ASPECT,
        );
        return { width, height: width / ASPECT };
    }

    function buildTimeline(): void {
        if (!shellEl) return;

        ctx?.revert();
        tl?.kill();
        tl = null;

        const links = Array.from(shellEl.querySelectorAll(".nav-link"));
        const eyebrow = shellEl.querySelector(".nav-eyebrow");
        const line1 = shellEl.querySelector(".nav-line-1");
        const line2 = shellEl.querySelector(".nav-line-2");
        const line3 = shellEl.querySelector(".nav-line-3");
        const reveals = [eyebrow, ...links].filter(
            (el): el is Element => el !== null,
        );

        const { width, height } = getOpenSize();
        const reduce = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;
        const speed = reduce ? 0 : 1;

        ctx = gsap.context(() => {
            gsap.set(shellEl, {
                width: CLOSED_SIZE,
                height: CLOSED_SIZE,
                borderRadius: CLOSED_SIZE / 2,
            });
            gsap.set(reveals, { autoAlpha: 0, y: 18 });
            gsap.set([line1, line2, line3], {
                y: 0,
                rotation: 0,
                autoAlpha: 1,
                scaleX: 1,
            });

            tl = gsap.timeline({ paused: true });

            tl.to(
                shellEl,
                {
                    width,
                    borderRadius: OPEN_RADIUS,
                    duration: 0.4 * speed,
                    ease: "power3.out",
                },
                0,
            )
                .to(
                    line1,
                    {
                        y: 7,
                        rotation: 45,
                        duration: 0.36 * speed,
                        ease: "power2.inOut",
                    },
                    0,
                )
                .to(
                    line2,
                    { autoAlpha: 0, scaleX: 0.2, duration: 0.18 * speed },
                    0,
                )
                .to(
                    line3,
                    {
                        y: -7,
                        rotation: -45,
                        duration: 0.36 * speed,
                        ease: "power2.inOut",
                    },
                    0,
                )
                .to(
                    shellEl,
                    { height, duration: 0.52 * speed, ease: "power3.inOut" },
                    0.32 * speed,
                )
                .to(
                    reveals,
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.38 * speed,
                        stagger: 0.055 * speed,
                        ease: "power2.out",
                    },
                    0.6 * speed,
                );
        }, shellEl);
    }

    let frame = 0;
    function onResize(): void {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            if (!isOpen) {
                ctx?.revert();
                ctx = null;
                tl = null;
                return;
            }
            buildTimeline();
            tl?.progress(1);
        });
    }

    function open(): void {
        if (!tl) buildTimeline();
        isOpen = true;
        syncAria();
        tl?.play();
    }

    function close(): void {
        if (!isOpen) return;
        isOpen = false;
        syncAria();
        tl?.reverse();
    }

    function toggle(): void {
        if (isOpen) close();
        else open();
    }

    function syncAria(): void {
        shellEl.classList.toggle("is-open", isOpen);
        panelEl.inert = !isOpen;
        toggleEl.setAttribute("aria-expanded", String(isOpen));
        toggleEl.setAttribute(
            "aria-label",
            isOpen ? "Close menu" : "Open menu",
        );
    }

    function handleLinkClick(): void {
        close();
    }

    function handleKeydown(event: KeyboardEvent): void {
        if (event.key !== "Escape" || !isOpen) return;
        close();
        toggleEl?.focus();
    }

    function handleWindowPointerDown(event: PointerEvent): void {
        if (!isOpen) return;
        if (event.target instanceof Node && shellEl.contains(event.target))
            return;
        close();
    }

    toggleEl.addEventListener("click", toggle);
    listEl.addEventListener("click", (e) => {
        const target = e.target;
        if (!(target instanceof Element)) return;
        const link = target.closest(".nav-link");
        if (link) handleLinkClick();
    });
    window.addEventListener("keydown", handleKeydown);
    window.addEventListener("pointerdown", handleWindowPointerDown);
    window.addEventListener("resize", onResize);

    buildTimeline();
    syncAria();
})();
