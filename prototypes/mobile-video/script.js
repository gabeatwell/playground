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

const video = document.getElementById("phone-video");
const switchBtn = document.getElementById("video-switch");

let currentVideoIndex = 0;
let activeVideoSrc =
    config.videoSrc || (config.videos.length ? config.videos[0] : "");

function applySrc() {
    video.src = activeVideoSrc;
    video.load();
    video.play().catch(() => {}); // autoplay can be blocked; ignore
}

function handleVideoSwitch() {
    if (config.videos.length === 0) return;
    let newIndex;
    do {
        newIndex = Math.floor(Math.random() * config.videos.length);
    } while (newIndex === currentVideoIndex && config.videos.length > 1);

    currentVideoIndex = newIndex;
    activeVideoSrc = config.videos[currentVideoIndex];
    applySrc();
}

function handleVideoError() {
    console.error("Video failed to load:", activeVideoSrc);
    if (config.videos.length > 1) handleVideoSwitch();
}

document.getElementById("first-title").textContent = config.firstTitle;
document.getElementById("second-title").textContent = config.secondTitle;
switchBtn.addEventListener("click", handleVideoSwitch);
video.addEventListener("error", handleVideoError);
document.getElementById("learn-more").addEventListener("click", () => {
    window.location.href = "/projects"; // was goto('/projects')
});

applySrc();

gsap.registerPlugin(SplitText);

const node = document.getElementById("all-content");
const textContent = node.querySelector(".text-content");
const smartphone = node.querySelector(".smartphone");

if (textContent && smartphone) {
    const splitTitle = SplitText.create(textContent.querySelector("h2"), {
        type: "chars",
    });

    const _tl = gsap
        .timeline()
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
