import { gsap } from "gsap/gsap-core";

(() => {
    type GsapTimeline = ReturnType<typeof gsap.timeline>;
    type Vec3 = [number, number, number];
    type Channel =
        | "posX"
        | "posY"
        | "posZ"
        | "rotX"
        | "rotY"
        | "rotZ"
        | "sclX"
        | "sclY"
        | "sclZ";
    type GroupKey = "pos" | "rot" | "scl";

    interface Keyframe {
        id: number;
        t: number;
        ease: string;
        pos: Vec3;
        rot: Vec3;
        scl: Vec3;
    }

    interface ControlDef {
        key: Channel;
        group: GroupKey;
        label: string;
        min: number;
        max: number;
        step: number;
        digits: number;
    }

    const KEY_SNAP = 0.05;
    const KEY_HIT = 0.026;

    const EASES: { value: string; label: string }[] = [
        { value: "power2.inOut", label: "Smooth · power2.inOut" },
        { value: "power2.out", label: "Ease out · power2.out" },
        { value: "power2.in", label: "Ease in · power2.in" },
        { value: "power3.out", label: "Snappy · power3.out" },
        { value: "sine.inOut", label: "Gentle · sine.inOut" },
        { value: "back.out(1.7)", label: "Overshoot · back.out" },
        { value: "elastic.out(1, 0.45)", label: "Elastic · elastic.out" },
        { value: "bounce.out", label: "Bounce · bounce.out" },
    ];

    const CONTROLS: ControlDef[] = [
        {
            key: "posX",
            group: "pos",
            label: "X",
            min: -2.2,
            max: 2.2,
            step: 0.01,
            digits: 2,
        },
        {
            key: "posY",
            group: "pos",
            label: "Y",
            min: 0,
            max: 2.6,
            step: 0.01,
            digits: 2,
        },
        {
            key: "posZ",
            group: "pos",
            label: "Z",
            min: -2.2,
            max: 2.2,
            step: 0.01,
            digits: 2,
        },
        {
            key: "rotX",
            group: "rot",
            label: "X",
            min: -180,
            max: 180,
            step: 1,
            digits: 0,
        },
        {
            key: "rotY",
            group: "rot",
            label: "Y",
            min: -180,
            max: 180,
            step: 1,
            digits: 0,
        },
        {
            key: "rotZ",
            group: "rot",
            label: "Z",
            min: -180,
            max: 180,
            step: 1,
            digits: 0,
        },
        {
            key: "sclX",
            group: "scl",
            label: "X",
            min: 0.4,
            max: 2,
            step: 0.01,
            digits: 2,
        },
        {
            key: "sclY",
            group: "scl",
            label: "Y",
            min: 0.4,
            max: 2,
            step: 0.01,
            digits: 2,
        },
        {
            key: "sclZ",
            group: "scl",
            label: "Z",
            min: 0.4,
            max: 2,
            step: 0.01,
            digits: 2,
        },
    ];

    // sad little bounce, 3 seconds (origin sits at the oval's base)
    const DEMO: { t: number; ease: string; pos: Vec3; rot: Vec3; scl: Vec3 }[] =
        [
            {
                t: 0,
                ease: "power2.inOut",
                pos: [0, 0, 0],
                rot: [0, 0, 0],
                scl: [1.14, 0.82, 1.14],
            },
            {
                t: 0.35,
                ease: "power2.out",
                pos: [0, 0.24, 0],
                rot: [0, 0, -6],
                scl: [0.9, 1.14, 0.9],
            },
            {
                t: 0.95,
                ease: "sine.inOut",
                pos: [0.18, 0.42, 0.06],
                rot: [0, 24, 5],
                scl: [0.97, 1.05, 0.97],
            },
            {
                t: 1.5,
                ease: "power2.in",
                pos: [0.36, 0, 0.12],
                rot: [0, 48, 0],
                scl: [1.24, 0.76, 1.24],
            },
            {
                t: 1.95,
                ease: "back.out(1.7)",
                pos: [0.36, 0.14, 0.12],
                rot: [0, 48, 0],
                scl: [0.97, 1.05, 0.97],
            },
            {
                t: 2.4,
                ease: "power2.inOut",
                pos: [0.18, 0.04, 0.05],
                rot: [0, 24, 0],
                scl: [1.05, 0.96, 1.05],
            },
            {
                t: 3,
                ease: "power2.inOut",
                pos: [0, 0, 0],
                rot: [0, 0, 0],
                scl: [1.14, 0.82, 1.14],
            },
        ];

    // -----------------------------------------------------------------------
    // DOM
    // -----------------------------------------------------------------------

    const byId = <T extends HTMLElement>(id: string): T => {
        const el = document.getElementById(id);
        if (!el) throw new Error(`Missing element #${id}`);
        return el as T;
    };

    const canvas = byId<HTMLCanvasElement>("scene");
    const viewport = byId<HTMLElement>("viewport");
    const glFallback = byId<HTMLDivElement>("glFallback");
    const playBtn = byId<HTMLButtonElement>("playBtn");
    const timeReadout = byId<HTMLSpanElement>("timeReadout");
    const loopBtn = byId<HTMLButtonElement>("loopBtn");
    const stopBtn = byId<HTMLButtonElement>("stopBtn");
    const stopBadge = byId<HTMLDivElement>("stopBadge");
    const easeSelect = byId<HTMLSelectElement>("easeSelect");
    const durationSelect = byId<HTMLSelectElement>("durationSelect");
    const rulerEl = byId<HTMLDivElement>("ruler");
    const laneEl = byId<HTMLDivElement>("lane");
    const keysEl = byId<HTMLDivElement>("keys");
    const playheadEl = byId<HTMLDivElement>("playhead");
    const keyStateEl = byId<HTMLSpanElement>("keyState");
    const addKeyBtn = byId<HTMLButtonElement>("addKeyBtn");
    const deleteKeyBtn = byId<HTMLButtonElement>("deleteKeyBtn");
    const resetViewBtn = byId<HTMLButtonElement>("resetViewBtn");
    const resetDemoBtn = byId<HTMLButtonElement>("resetDemoBtn");
    const exportBtn = byId<HTMLButtonElement>("exportBtn");
    const codeDialog = byId<HTMLDialogElement>("codeDialog");
    const codeOut = byId<HTMLElement>("codeOut");
    const copyCodeBtn = byId<HTMLButtonElement>("copyCodeBtn");
    const copyStateEl = byId<HTMLSpanElement>("copyState");
    const statusEl = byId<HTMLParagraphElement>("status");
    const rowsPos = byId<HTMLDivElement>("rowsPos");
    const rowsRot = byId<HTMLDivElement>("rowsRot");
    const rowsScl = byId<HTMLDivElement>("rowsScl");

    // -----------------------------------------------------------------------
    // State
    // -----------------------------------------------------------------------

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
    ).matches;

    const state = {
        duration: 3,
        time: 0,
        keys: [] as Keyframe[],
        playing: false,
        loop: true,
        stopMotion: false,
        defaultEase: "power2.inOut",
    };

    // GSAP animates this plain object; the render loop copies it onto the
    // three.js group, so the timeline stays usable even if WebGL is missing.
    const target = {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1.14, y: 0.82, z: 1.14 },
    };

    const orbit = {
        yaw: 0.55,
        pitch: 0.28,
        radius: 6.2,
        targetYaw: 0.55,
        targetPitch: 0.28,
        targetRadius: 6.2,
    };

    let nextKeyId = 1;
    let tl: GsapTimeline | null = null;
    let placeCameraNow: (() => void) | null = null;
    let toastTimer = 0;
    let editing = false;
    const controlInputs = new Map<Channel, HTMLInputElement>();
    const controlOutputs = new Map<Channel, HTMLOutputElement>();
    const keyEls = new Map<number, HTMLButtonElement>();

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------

    const clamp = (v: number, min: number, max: number): number =>
        Math.min(Math.max(v, min), max);
    const DEG2RAD = Math.PI / 180;
    const RAD2DEG = 180 / Math.PI;
    const cloneVec = (v: Vec3): Vec3 => [v[0], v[1], v[2]];

    const announce = (text: string): void => {
        statusEl.textContent = text;
    };

    function showToast(text: string): void {
        const existing = document.getElementById("viewportToast");
        const el = existing ?? document.createElement("div");
        if (!existing) {
            el.id = "viewportToast";
            el.className = "toast";
            el.setAttribute("role", "status");
            viewport.append(el);
        }
        el.textContent = text;
        el.classList.add("is-on");
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(
            () => el.classList.remove("is-on"),
            1600,
        );
    }

    function snapKeyTime(t: number): number {
        const snapped = Math.round(t / KEY_SNAP) * KEY_SNAP;
        return clamp(Number(snapped.toFixed(2)), 0, state.duration);
    }

    function keyAt(t: number): Keyframe | null {
        for (const k of state.keys) {
            if (Math.abs(k.t - t) <= KEY_HIT) return k;
        }
        return null;
    }

    function isEndpoint(k: Keyframe): boolean {
        return k.t <= 0.001 || Math.abs(k.t - state.duration) <= 0.001;
    }

    function readPose(): { pos: Vec3; rot: Vec3; scl: Vec3 } {
        return {
            pos: [target.position.x, target.position.y, target.position.z],
            rot: [
                target.rotation.x * RAD2DEG,
                target.rotation.y * RAD2DEG,
                target.rotation.z * RAD2DEG,
            ],
            scl: [target.scale.x, target.scale.y, target.scale.z],
        };
    }

    function applyPose(key: Keyframe): void {
        target.position.x = key.pos[0];
        target.position.y = key.pos[1];
        target.position.z = key.pos[2];
        target.rotation.x = key.rot[0] * DEG2RAD;
        target.rotation.y = key.rot[1] * DEG2RAD;
        target.rotation.z = key.rot[2] * DEG2RAD;

        target.scale.x = key.scl[0];
        target.scale.y = key.scl[1];
        target.scale.z = key.scl[2];
    }

    function setActorChannel(channel: Channel, value: number): void {
        switch (channel) {
            case "posX":
                target.position.x = value;
                break;
            case "posY":
                target.position.y = value;
                break;
            case "posZ":
                target.position.z = value;
                break;
            case "rotX":
                target.rotation.x = value * DEG2RAD;
                break;
            case "rotY":
                target.rotation.y = value * DEG2RAD;
                break;
            case "rotZ":
                target.rotation.z = value * DEG2RAD;
                break;
            case "sclX":
                target.scale.x = value;
                break;
            case "sclY":
                target.scale.y = value;
                break;
            case "sclZ":
                target.scale.z = value;
                break;
        }
    }

    function syncInspectorFromActor(): void {
        const v: Record<Channel, number> = {
            posX: target.position.x,
            posY: target.position.y,
            posZ: target.position.z,
            rotX: target.rotation.x * RAD2DEG,
            rotY: target.rotation.y * RAD2DEG,
            rotZ: target.rotation.z * RAD2DEG,
            sclX: target.scale.x,
            sclY: target.scale.y,
            sclZ: target.scale.z,
        };
        for (const def of CONTROLS) {
            const value = v[def.key];
            const input = controlInputs.get(def.key);
            const out = controlOutputs.get(def.key);
            if (input) input.value = value.toFixed(def.digits);
            if (out) out.textContent = value.toFixed(def.digits);
        }
    }

    // inspector
    function buildInspector(): void {
        const containers: Record<GroupKey, HTMLDivElement> = {
            pos: rowsPos,
            rot: rowsRot,
            scl: rowsScl,
        };
        for (const def of CONTROLS) {
            const row = document.createElement("div");
            row.className = "row";

            const label = document.createElement("label");
            label.htmlFor = `sl-${def.key}`;
            label.textContent = def.label;

            const input = document.createElement("input");
            input.type = "range";
            input.id = `sl-${def.key}`;
            input.min = String(def.min);
            input.max = String(def.max);
            input.step = String(def.step);
            input.value = "0";

            const out = document.createElement("output");
            out.htmlFor = input.id;
            out.textContent = "0";

            input.addEventListener("input", () => {
                onControlInput(def.key, Number(input.value));
            });

            row.append(label, input, out);
            containers[def.group].append(row);
            controlInputs.set(def.key, input);
            controlOutputs.set(def.key, out);
        }
    }

    function onControlInput(channel: Channel, value: number): void {
        if (state.playing) setPlaying(false);
        editing = true;
        setActorChannel(channel, value);
        const key = putKeyFromActor(snapKeyTime(state.time));
        state.time = key.t;
        tl?.pause();
        rebuildTimeline();
        renderKeys();
        editing = false;
        syncInspectorFromActor();
        updateKeyState();
    }

    // keyframes + timeline
    function putKeyFromActor(t: number): Keyframe {
        const pose = readPose();
        const existing = keyAt(t);
        if (existing) {
            existing.pos = pose.pos;
            existing.rot = pose.rot;
            existing.scl = pose.scl;
            return existing;
        }
        const key: Keyframe = {
            id: nextKeyId++,
            t,
            ease: state.defaultEase,
            pos: pose.pos,
            rot: pose.rot,
            scl: pose.scl,
        };
        state.keys.push(key);
        state.keys.sort((a, b) => a.t - b.t);
        return key;
    }

    function rebuildTimeline(): void {
        const time = clamp(state.time, 0, state.duration);
        const wasPlaying = state.playing;
        tl?.kill();

        const keys = [...state.keys].sort((a, b) => a.t - b.t);
        const first = keys[0];
        if (!first) return;

        const timeline = gsap.timeline({
            paused: true,
            repeat: state.loop ? -1 : 0,
            onUpdate: onTimelineUpdate,
            onComplete: () => {
                if (!state.loop) {
                    state.playing = false;
                    updateTransportUI();
                }
            },
        });

        timeline.set(target.position, {
            x: first.pos[0],
            y: first.pos[1],
            z: first.pos[2],
        });
        timeline.set(target.rotation, {
            x: first.rot[0] * DEG2RAD,
            y: first.rot[1] * DEG2RAD,
            z: first.rot[2] * DEG2RAD,
        });
        timeline.set(target.scale, {
            x: first.scl[0],
            y: first.scl[1],
            z: first.scl[2],
        });

        for (let i = 1; i < keys.length; i++) {
            const prev = keys[i - 1];
            const key = keys[i];
            if (!prev || !key) continue;
            const dt = Math.max(0.001, key.t - prev.t);
            const ease = state.stopMotion ? "steps(12)" : key.ease;
            timeline.to(
                target.position,
                {
                    x: key.pos[0],
                    y: key.pos[1],
                    z: key.pos[2],
                    duration: dt,
                    ease,
                },
                prev.t,
            );
            timeline.to(
                target.rotation,
                {
                    x: key.rot[0] * DEG2RAD,
                    y: key.rot[1] * DEG2RAD,
                    z: key.rot[2] * DEG2RAD,
                    duration: dt,
                    ease,
                },
                prev.t,
            );
            timeline.to(
                target.scale,
                {
                    x: key.scl[0],
                    y: key.scl[1],
                    z: key.scl[2],
                    duration: dt,
                    ease,
                },
                prev.t,
            );
        }

        const last = keys[keys.length - 1];
        if (last) {
            const pad = state.duration - last.t;
            if (pad > 0.005) {
                timeline.to(
                    target.position,
                    {
                        x: last.pos[0],
                        y: last.pos[1],
                        z: last.pos[2],
                        duration: pad,
                        ease: "none",
                    },
                    last.t,
                );
            }
        }

        tl = timeline;
        timeline.time(time);
        if (wasPlaying) timeline.play();

        updatePlayheadUI();
        updateKeyState();
        if (!editing) syncInspectorFromActor();
    }

    function onTimelineUpdate(): void {
        if (!tl) return;
        state.time = clamp(tl.time(), 0, state.duration);
        updatePlayheadUI();
        updateKeyState();
        if (!editing) syncInspectorFromActor();
    }

    function setPlaying(playing: boolean): void {
        if (!tl) return;
        state.playing = playing;
        if (playing) {
            if (!state.loop && state.time >= state.duration - 0.002) {
                tl.time(0);
            }
            tl.play();
        } else {
            tl.pause();
        }
        updateTransportUI();
    }

    function updateTransportUI(): void {
        playBtn.classList.toggle("is-playing", state.playing);
        playBtn.setAttribute("aria-label", state.playing ? "Pause" : "Play");
        loopBtn.setAttribute("aria-pressed", String(state.loop));
        loopBtn.classList.toggle("is-on", state.loop);
        stopBtn.setAttribute("aria-pressed", String(state.stopMotion));
        stopBtn.classList.toggle("is-on", state.stopMotion);
        stopBadge.hidden = !state.stopMotion;
    }

    function updateKeyState(): void {
        const active = keyAt(state.time);
        keyStateEl.textContent = active
            ? `Key at ${active.t.toFixed(2)}s`
            : "Auto-key on edit";
        deleteKeyBtn.disabled = !active || isEndpoint(active);

        const easeValue =
            active && active.t > 0.001 ? active.ease : state.defaultEase;
        if (easeSelect.value !== easeValue) easeSelect.value = easeValue;
    }

    function updatePlayheadUI(): void {
        const pct = state.duration > 0 ? state.time / state.duration : 0;
        playheadEl.style.left = `${pct * 100}%`;
        timeReadout.textContent = `${state.time.toFixed(2)}s / ${state.duration.toFixed(2)}s`;
        laneEl.setAttribute("aria-valuenow", state.time.toFixed(2));
        laneEl.setAttribute(
            "aria-valuetext",
            `${state.time.toFixed(2)} seconds`,
        );

        const activeId = keyAt(state.time)?.id ?? null;
        for (const [id, el] of keyEls) {
            el.classList.toggle("is-current", id === activeId);
            el.setAttribute("aria-pressed", String(id === activeId));
        }
    }

    function renderRuler(): void {
        rulerEl.innerHTML = "";
        const steps = Math.round(state.duration * 2);
        for (let i = 0; i <= steps; i++) {
            const t = i / 2;
            const tick = document.createElement("span");
            tick.className = "tick";
            tick.style.left = `${(t / state.duration) * 100}%`;
            tick.textContent = `${t.toFixed(t % 1 === 0 ? 0 : 1)}s`;
            rulerEl.append(tick);
        }
        laneEl.setAttribute("aria-valuemax", String(state.duration));
    }

    function renderKeys(): void {
        keysEl.innerHTML = "";
        keyEls.clear();
        const sorted = [...state.keys].sort((a, b) => a.t - b.t);
        for (const key of sorted) {
            const el = document.createElement("button");
            el.type = "button";
            el.className = "key";
            if (isEndpoint(key)) el.classList.add("is-locked");
            el.style.left = `${(key.t / state.duration) * 100}%`;
            el.dataset.id = String(key.id);
            el.title = `${key.t.toFixed(2)}s`;
            el.setAttribute(
                "aria-label",
                `Pose key at ${key.t.toFixed(2)} seconds${isEndpoint(key) ? " (locked)" : ""}`,
            );
            el.addEventListener("pointerdown", (e) =>
                onKeyPointerDown(e, key, el),
            );
            keysEl.append(el);
            keyEls.set(key.id, el);
        }
        updatePlayheadUI();
    }

    function jumpToKey(key: Keyframe): void {
        if (state.playing) {
            state.playing = false;
            tl?.pause();
            updateTransportUI();
        }
        state.time = clamp(key.t, 0, state.duration);
        tl?.time(state.time);
        updatePlayheadUI();
        updateKeyState();
        syncInspectorFromActor();
    }

    function onKeyPointerDown(
        e: PointerEvent,
        key: Keyframe,
        el: HTMLButtonElement,
    ): void {
        e.stopPropagation();
        e.preventDefault();
        if (e.pointerType === "mouse" && e.button !== 0) return;
        jumpToKey(key);
        if (isEndpoint(key)) return;

        let dragging = true;
        el.classList.add("is-dragging");
        el.setPointerCapture(e.pointerId);

        const move = (ev: PointerEvent): void => {
            if (!dragging || ev.pointerId !== e.pointerId) return;
            const rect = laneEl.getBoundingClientRect();
            const raw =
                ((ev.clientX - rect.left) / rect.width) * state.duration;
            const sorted = [...state.keys].sort((a, b) => a.t - b.t);
            const idx = sorted.findIndex((k) => k.id === key.id);
            const prevKey = idx > 0 ? sorted[idx - 1] : null;
            const nextKey =
                idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null;
            const lo = (prevKey ? prevKey.t : 0) + KEY_SNAP;
            const hi = (nextKey ? nextKey.t : state.duration) - KEY_SNAP;
            key.t = clamp(snapKeyTime(raw), lo, hi);
            el.style.left = `${(key.t / state.duration) * 100}%`;
            el.title = `${key.t.toFixed(2)}s`;
            el.setAttribute(
                "aria-label",
                `Pose key at ${key.t.toFixed(2)} seconds`,
            );
            state.time = key.t;
            applyPose(key);
            playheadEl.style.left = `${(key.t / state.duration) * 100}%`;
            timeReadout.textContent = `${key.t.toFixed(2)}s / ${state.duration.toFixed(2)}s`;
            syncInspectorFromActor();
        };

        const end = (ev: PointerEvent): void => {
            if (ev.pointerId !== e.pointerId) return;
            dragging = false;
            el.removeEventListener("pointermove", move);
            el.removeEventListener("pointerup", end);
            el.removeEventListener("pointercancel", end);
            if (el.hasPointerCapture(e.pointerId)) {
                el.releasePointerCapture(e.pointerId);
            }
            rebuildTimeline();
            renderKeys();
            syncInspectorFromActor();
            announce(`Key moved to ${key.t.toFixed(2)} seconds`);
        };

        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", end);
        el.addEventListener("pointercancel", end);
    }

    function addKeyAtPlayhead(): void {
        if (state.playing) setPlaying(false);
        const t = snapKeyTime(state.time);
        const key = putKeyFromActor(t);
        state.time = key.t;
        tl?.pause();
        rebuildTimeline();
        renderKeys();
        syncInspectorFromActor();
        updateKeyState();
        announce(`Key set at ${key.t.toFixed(2)} seconds`);
    }

    function deleteActiveKey(): void {
        const key = keyAt(state.time);
        if (!key || isEndpoint(key)) return;
        if (state.playing) setPlaying(false);
        state.keys = state.keys.filter((k) => k.id !== key.id);
        rebuildTimeline();
        renderKeys();
        syncInspectorFromActor();
        announce("Key deleted");
    }

    function setDuration(next: number): void {
        if (state.playing) setPlaying(false);
        state.duration = next;
        state.time = clamp(state.time, 0, next);

        const kept: Keyframe[] = [];
        for (const k of [...state.keys].sort((a, b) => a.t - b.t)) {
            const t = clamp(k.t, 0, next);
            const dup = kept.find((x) => Math.abs(x.t - t) <= KEY_HIT);
            if (dup) {
                if (Math.abs(t - next) <= 0.001) {
                    dup.pos = cloneVec(k.pos);
                    dup.rot = cloneVec(k.rot);
                    dup.scl = cloneVec(k.scl);
                }
                continue;
            }
            kept.push({
                ...k,
                t,
                pos: cloneVec(k.pos),
                rot: cloneVec(k.rot),
                scl: cloneVec(k.scl),
            });
        }

        const first = kept[0];
        if (!kept.some((k) => k.t <= 0.001)) {
            kept.unshift({
                id: nextKeyId++,
                t: 0,
                ease: state.defaultEase,
                pos: first ? cloneVec(first.pos) : [0, 0.02, 0],
                rot: first ? cloneVec(first.rot) : [0, 0, 0],
                scl: first ? cloneVec(first.scl) : [1, 1, 1],
            });
        }
        if (!kept.some((k) => Math.abs(k.t - next) <= 0.001)) {
            const lastPose = kept[kept.length - 1];
            if (lastPose) {
                kept.push({
                    id: nextKeyId++,
                    t: next,
                    ease: state.defaultEase,
                    pos: cloneVec(lastPose.pos),
                    rot: cloneVec(lastPose.rot),
                    scl: cloneVec(lastPose.scl),
                });
            }
        }

        state.keys = kept.sort((a, b) => a.t - b.t);
        renderRuler();
        renderKeys();
        rebuildTimeline();
        updateTransportUI();
        syncInspectorFromActor();
        updateKeyState();
    }

    function loadDemo(): void {
        if (state.playing) setPlaying(false);
        state.duration = 3;
        durationSelect.value = "3";
        state.defaultEase = "power2.inOut";
        state.time = 0;
        state.stopMotion = false;
        state.keys = DEMO.map((d) => ({
            id: nextKeyId++,
            t: d.t,
            ease: d.ease,
            pos: cloneVec(d.pos),
            rot: cloneVec(d.rot),
            scl: cloneVec(d.scl),
        }));
        updateTransportUI();
        renderRuler();
        renderKeys();
        rebuildTimeline();
        syncInspectorFromActor();
        if (!reducedMotion) setPlaying(true);
    }

    // -----------------------------------------------------------------------
    // Wiring
    // -----------------------------------------------------------------------

    function buildEaseOptions(): void {
        for (const e of EASES) {
            const opt = document.createElement("option");
            opt.value = e.value;
            opt.textContent = e.label;
            easeSelect.append(opt);
        }
        easeSelect.value = state.defaultEase;
    }

    function wireTransport(): void {
        playBtn.addEventListener("click", () => {
            if (!tl) return;
            setPlaying(!state.playing);
        });

        loopBtn.addEventListener("click", () => {
            state.loop = !state.loop;
            rebuildTimeline();
            updateTransportUI();
            announce(state.loop ? "Looping on" : "Looping off");
        });

        stopBtn.addEventListener("click", () => {
            state.stopMotion = !state.stopMotion;
            updateTransportUI();
            rebuildTimeline();
            announce(state.stopMotion ? "Stop-motion on" : "Stop-motion off");
        });

        easeSelect.addEventListener("change", () => {
            const value = easeSelect.value;
            const active = keyAt(state.time);
            if (active && active.t > 0.001) {
                active.ease = value;
                rebuildTimeline();
                announce(`Ease set to ${value}`);
            } else {
                state.defaultEase = value;
            }
        });

        durationSelect.addEventListener("change", () => {
            setDuration(Number(durationSelect.value));
        });

        addKeyBtn.addEventListener("click", addKeyAtPlayhead);
        deleteKeyBtn.addEventListener("click", deleteActiveKey);
    }

    function wireLane(): void {
        let scrubPointer: number | null = null;

        const laneTime = (clientX: number): number => {
            const rect = laneEl.getBoundingClientRect();
            const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
            return ratio * state.duration;
        };

        const scrubTo = (t: number): void => {
            state.time = clamp(t, 0, state.duration);
            tl?.time(state.time);
            updatePlayheadUI();
            updateKeyState();
            syncInspectorFromActor();
        };

        laneEl.addEventListener("pointerdown", (e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            if ((e.target as HTMLElement).closest(".key")) return;
            e.preventDefault();
            laneEl.focus({ preventScroll: true });
            if (state.playing) setPlaying(false);
            scrubPointer = e.pointerId;
            laneEl.setPointerCapture(e.pointerId);
            scrubTo(laneTime(e.clientX));
        });

        laneEl.addEventListener("pointermove", (e) => {
            if (scrubPointer !== e.pointerId) return;
            scrubTo(laneTime(e.clientX));
        });

        const endScrub = (e: PointerEvent): void => {
            if (scrubPointer !== e.pointerId) return;
            scrubPointer = null;
            if (laneEl.hasPointerCapture(e.pointerId)) {
                laneEl.releasePointerCapture(e.pointerId);
            }
        };
        laneEl.addEventListener("pointerup", endScrub);
        laneEl.addEventListener("pointercancel", endScrub);

        laneEl.addEventListener("keydown", (e) => {
            const step = e.shiftKey ? 0.25 : 0.05;
            if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                e.preventDefault();
                if (state.playing) setPlaying(false);
                scrubTo(state.time - step);
            } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                e.preventDefault();
                if (state.playing) setPlaying(false);
                scrubTo(state.time + step);
            } else if (e.key === "Home") {
                e.preventDefault();
                if (state.playing) setPlaying(false);
                scrubTo(0);
            } else if (e.key === "End") {
                e.preventDefault();
                if (state.playing) setPlaying(false);
                scrubTo(state.duration);
            } else if (e.key === " ") {
                e.preventDefault();
                setPlaying(!state.playing);
            } else if (e.key === "Delete" || e.key === "Backspace") {
                e.preventDefault();
                deleteActiveKey();
            }
        });
    }

    function wireHeader(): void {
        resetViewBtn.addEventListener("click", () => {
            // snap the camera home immediately (no easing wait)
            orbit.yaw = 0.55;
            orbit.pitch = 0.28;
            orbit.radius = 6.2;
            orbit.targetYaw = 0.55;
            orbit.targetPitch = 0.28;
            orbit.targetRadius = 6.2;
            placeCameraNow?.();

            // stop, rewind and show the first keyed pose
            tl?.pause();
            state.playing = false;
            state.time = 0;
            tl?.time(0);
            const first = [...state.keys].sort((a, b) => a.t - b.t)[0];
            if (first) applyPose(first);
            updateTransportUI();
            updatePlayheadUI();
            updateKeyState();
            syncInspectorFromActor();
            showToast("View reset");
            announce("View reset");
        });

        resetDemoBtn.addEventListener("click", () => {
            loadDemo();
            announce("Demo loaded");
        });

        exportBtn.addEventListener("click", () => {
            codeOut.textContent = generateCode();
            copyStateEl.textContent = "";
            if (typeof codeDialog.showModal === "function") {
                codeDialog.showModal();
            } else {
                codeDialog.setAttribute("open", "");
            }
        });

        copyCodeBtn.addEventListener("click", () => {
            const code = codeOut.textContent ?? "";
            const done = (): void => {
                copyStateEl.textContent = "Copied to clipboard";
                announce("GSAP code copied");
            };
            if (navigator.clipboard?.writeText) {
                navigator.clipboard
                    .writeText(code)
                    .then(done)
                    .catch(() => {
                        copyStateEl.textContent =
                            "Select the code and copy manually";
                    });
            } else {
                copyStateEl.textContent = "Select the code and copy manually";
            }
        });
    }

    function generateCode(): string {
        const num = (n: number): string => {
            const rounded = Math.round(n * 1000) / 1000;
            return Object.is(rounded, -0) ? "0" : String(rounded);
        };
        const rad = (deg: number): string => num((deg * Math.PI) / 180);

        const keys = [...state.keys].sort((a, b) => a.t - b.t);
        const first = keys[0];
        if (!first) return "";
        const last = keys[keys.length - 1] ?? first;

        const lines: string[] = [];
        lines.push('import { gsap } from "gsap";');
        lines.push("");
        lines.push("// Recreates the clay animation on any three.js group.");
        lines.push("// rotation is in radians, like THREE.Object3D.");
        lines.push("export function buildClayTimeline(actor) {");
        lines.push(
            `  const tl = gsap.timeline({ repeat: ${state.loop ? "-1" : "0"}, defaults: { ease: ${JSON.stringify(state.defaultEase)} } });`,
        );
        lines.push("");
        lines.push(
            `  tl.set(actor.position, { x: ${num(first.pos[0])}, y: ${num(first.pos[1])}, z: ${num(first.pos[2])} });`,
        );
        lines.push(
            `  tl.set(actor.rotation, { x: ${rad(first.rot[0])}, y: ${rad(first.rot[1])}, z: ${rad(first.rot[2])} });`,
        );
        lines.push(
            `  tl.set(actor.scale, { x: ${num(first.scl[0])}, y: ${num(first.scl[1])}, z: ${num(first.scl[2])} });`,
        );
        lines.push("");

        const posRows: string[] = [];
        const rotRows: string[] = [];
        const sclRows: string[] = [];
        for (let i = 1; i < keys.length; i++) {
            const prev = keys[i - 1];
            const key = keys[i];
            if (!prev || !key) continue;
            const duration = num(key.t - prev.t);
            const ease = state.stopMotion ? "steps(12)" : key.ease;
            posRows.push(
                `      { x: ${num(key.pos[0])}, y: ${num(key.pos[1])}, z: ${num(key.pos[2])}, duration: ${duration}, ease: ${JSON.stringify(ease)} },`,
            );
            rotRows.push(
                `      { x: ${rad(key.rot[0])}, y: ${rad(key.rot[1])}, z: ${rad(key.rot[2])}, duration: ${duration}, ease: ${JSON.stringify(ease)} },`,
            );
            sclRows.push(
                `      { x: ${num(key.scl[0])}, y: ${num(key.scl[1])}, z: ${num(key.scl[2])}, duration: ${duration}, ease: ${JSON.stringify(ease)} },`,
            );
        }

        const block = (prop: string, rows: string[]): void => {
            lines.push(`  tl.to(actor.${prop}, {`);
            lines.push("    keyframes: [");
            lines.push(...rows);
            lines.push("    ],");
            lines.push("  });");
            lines.push("");
        };

        block("position", posRows);
        block("rotation", rotRows);
        block("scale", sclRows);

        const pad = state.duration - last.t;
        if (pad > 0.005) {
            lines.push(
                `  tl.to({}, { duration: ${num(pad)} }, ${num(last.t)});`,
            );
            lines.push("");
        }

        lines.push("  return tl;");
        lines.push("}");
        return lines.join("\n");
    }

    // boot
    async function boot(): Promise<void> {
        buildEaseOptions();
        buildInspector();
        wireHeader();
        wireTransport();
        wireLane();

        // threejs loads here
        const { createViewport } = await import("./scene");

        const vp = createViewport({
            canvas,
            viewport,
            target,
            orbit,
            reducedMotion,
            isStopMotion: () => state.stopMotion,
            pausePlayback: () => {
                if (state.playing) setPlaying(false);
            },
            syncInspector: () => {
                editing = true;
                syncInspectorFromActor();
                editing = false;
            },
            commitPose: (t) => {
                const key = putKeyFromActor(t);
                state.time = key.t;
                rebuildTimeline();
                renderKeys();
                syncInspectorFromActor();
                announce(`Pose keyed at ${key.t.toFixed(2)} seconds`);
            },
            keyTime: () => snapKeyTime(state.time),
        });

        if (vp) {
            placeCameraNow = vp.placeCameraNow;
        } else {
            canvas.hidden = true;
            glFallback.hidden = false;
        }

        loadDemo();
    }

    void boot();
})();
