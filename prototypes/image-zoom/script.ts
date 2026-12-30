import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

(() => {
    gsap.registerPlugin(ScrollTrigger);

    const node = document.querySelector(".wrapper") as HTMLElement;

    const overlay = node.querySelector(".overlay-text")!;
    const titleStart = node.querySelector(".title-start")!;
    const titleEnd = node.querySelector(".title-end")!;
    const img = node.querySelector("img")!;
    img.addEventListener("load", () => ScrollTrigger.refresh());
    const hero = node.querySelector(".section.hero")!;
    const desc = node.querySelector(".desc")!;

    const tl = gsap.timeline({
        scrollTrigger: {
            trigger: node,
            start: "top top",
            end: "+=150%",
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true,
            markers: true,
        },
    });

    tl.set(titleStart, { xPercent: -100, opacity: 0 });
    tl.set(titleEnd, { xPercent: 100, opacity: 0 });

    tl.to(img, {
        scale: 2,
        transformOrigin: "50% 50%",
        ease: "power1.inOut",
    });
    tl.to(hero, {
        scale: 1.1,
        transformOrigin: "50% 50%",
        ease: "power1.inOut",
    });
    tl.to(overlay, { opacity: 1, ease: "power1.out" }, ">-0.3");
    tl.to([titleStart, titleEnd], {
        xPercent: 0,
        opacity: 1,
        ease: "power1.in",
    });
    tl.from(desc, { opacity: 0 }, "+=0.2");
})();
