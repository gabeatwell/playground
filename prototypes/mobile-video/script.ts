import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";

(() => {
    const config = {
        firstTitle: "Showcase your",
        secondTitle: "best work",
        videoSrc: "",
        videos: [
            "../../videos/Street-Video.mp4",
            "../../videos/Waves-Crashing.mp4",
            "../../videos/Html-Code.mp4",
        ],
    };

    const video = document.getElementById("phone-video") as HTMLVideoElement;
    const switchBtn = document.getElementById(
        "video-switch",
    ) as HTMLButtonElement;

    let currentVideoIndex = 0;
    let activeVideoSrc =
        config.videoSrc || (config.videos.length ? config.videos[0]! : "");

    function applySrc(): void {
        video.src = activeVideoSrc;
        video.load();
        video.play().catch(() => {});
    }

    function handleVideoSwitch(): void {
        if (config.videos.length === 0) return;
        let newIndex: number;
        do {
            newIndex = Math.floor(Math.random() * config.videos.length);
        } while (newIndex === currentVideoIndex && config.videos.length > 1);

        currentVideoIndex = newIndex;
        activeVideoSrc = config.videos[currentVideoIndex]!;
        applySrc();
    }

    function handleVideoError(): void {
        console.error("Video failed to load:", activeVideoSrc);
        if (config.videos.length > 1) handleVideoSwitch();
    }

    (document.getElementById("first-title") as HTMLElement).textContent =
        config.firstTitle;
    (document.getElementById("second-title") as HTMLElement).textContent =
        config.secondTitle;
    switchBtn.addEventListener("click", handleVideoSwitch);
    video.addEventListener("error", handleVideoError);
    (document.getElementById("learn-more") as HTMLElement).addEventListener(
        "click",
        () => {
            window.location.href = "/projects";
        },
    );

    applySrc();

    gsap.registerPlugin(SplitText);

    const node = document.getElementById("all-content")!;
    const textContent = node.querySelector(".text-content");
    const smartphone = node.querySelector(".smartphone");

    if (textContent && smartphone) {
        const heading = textContent.querySelector("h2");
        const splitTitle = SplitText.create(heading, { type: "chars" });

        gsap.timeline()
            .fromTo(
                textContent,
                { autoAlpha: 0 },
                { autoAlpha: 1, duration: 2, ease: "power2.out" },
            )
            .fromTo(
                smartphone,
                { rotation: -180, autoAlpha: 0, scale: 1.5 },
                {
                    rotation: 0,
                    autoAlpha: 1,
                    scale: 1,
                    duration: 2.25,
                    ease: "power2.out",
                },
                "<",
            )
            .fromTo(
                splitTitle.chars,
                { rotationX: -90, autoAlpha: 0 },
                {
                    rotationX: 0,
                    autoAlpha: 1,
                    duration: 2,
                    ease: "back.out",
                    letterSpacing: "clamp(1px, 2vw, 9px)",
                    stagger: { amount: 0.5, from: "center" },
                },
                "<",
            );
    }
})();
