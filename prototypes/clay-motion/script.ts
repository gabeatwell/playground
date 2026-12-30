import * as THREE from "three";
import { gsap } from "gsap";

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

    interface Stage {
        renderer: THREE.WebGLRenderer;
        scene: THREE.Scene;
        camera: THREE.PerspectiveCamera;
        actor: THREE.Group;
        rig: THREE.Group;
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
    const camLook = new THREE.Vector3(0, 1.38, 0);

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
                THREE.MathUtils.radToDeg(target.rotation.x),
                THREE.MathUtils.radToDeg(target.rotation.y),
                THREE.MathUtils.radToDeg(target.rotation.z),
            ],
            scl: [target.scale.x, target.scale.y, target.scale.z],
        };
    }

    function applyPose(key: Keyframe): void {
        target.position.x = key.pos[0];
        target.position.y = key.pos[1];
        target.position.z = key.pos[2];
        target.rotation.x = THREE.MathUtils.degToRad(key.rot[0]);
        target.rotation.y = THREE.MathUtils.degToRad(key.rot[1]);
        target.rotation.z = THREE.MathUtils.degToRad(key.rot[2]);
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
                target.rotation.x = THREE.MathUtils.degToRad(value);
                break;
            case "rotY":
                target.rotation.y = THREE.MathUtils.degToRad(value);
                break;
            case "rotZ":
                target.rotation.z = THREE.MathUtils.degToRad(value);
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
            rotX: THREE.MathUtils.radToDeg(target.rotation.x),
            rotY: THREE.MathUtils.radToDeg(target.rotation.y),
            rotZ: THREE.MathUtils.radToDeg(target.rotation.z),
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

    // -----------------------------------------------------------------------
    // Inspector
    // -----------------------------------------------------------------------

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

    // -----------------------------------------------------------------------
    // Keyframes + timeline
    // -----------------------------------------------------------------------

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
            x: THREE.MathUtils.degToRad(first.rot[0]),
            y: THREE.MathUtils.degToRad(first.rot[1]),
            z: THREE.MathUtils.degToRad(first.rot[2]),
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
                    x: THREE.MathUtils.degToRad(key.rot[0]),
                    y: THREE.MathUtils.degToRad(key.rot[1]),
                    z: THREE.MathUtils.degToRad(key.rot[2]),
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

    // -----------------------------------------------------------------------
    // Clay scene (three.js)
    // -----------------------------------------------------------------------

    function mulberry32(seed: number): () => number {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6d2b79f5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // procedural clay surface: soft grey blobs used as a bump map
    function makeClayBump(): THREE.CanvasTexture {
        const size = 512;
        const cv = document.createElement("canvas");
        cv.width = size;
        cv.height = size;
        const ctx = cv.getContext("2d");
        if (!ctx) throw new Error("2D canvas unavailable");

        ctx.fillStyle = "#808080";
        ctx.fillRect(0, 0, size, size);

        const rng = mulberry32(7);
        for (let i = 0; i < 1400; i++) {
            const x = rng() * size;
            const y = rng() * size;
            const r = 3 + rng() * 16;
            const tone = Math.round(96 + rng() * 96);
            const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
            grad.addColorStop(0, `rgba(${tone}, ${tone}, ${tone}, 0.32)`);
            grad.addColorStop(1, `rgba(${tone}, ${tone}, ${tone}, 0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }

        const tex = new THREE.CanvasTexture(cv);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2.5, 2.5);
        return tex;
    }

    // displace vertices along their normals + add a subtle tint per vertex
    function clayify(
        geo: THREE.BufferGeometry,
        amount: number,
        seed: number,
    ): THREE.BufferGeometry {
        geo.computeVertexNormals();
        const pos = geo.getAttribute("position") as THREE.BufferAttribute;
        const nrm = geo.getAttribute("normal") as THREE.BufferAttribute;
        const colors = new Float32Array(pos.count * 3);
        const v = new THREE.Vector3();
        const n = new THREE.Vector3();

        for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i);
            n.fromBufferAttribute(nrm, i);
            const wave =
                Math.sin(v.x * 2.6 + seed * 1.7) *
                    Math.cos(v.y * 2.9 - seed) *
                    0.55 +
                Math.sin(v.z * 3.4 + seed * 0.6) * 0.35 +
                Math.cos((v.x + v.y + v.z) * 4.1 + seed * 2.3) * 0.25;
            v.addScaledVector(n, wave * amount);
            pos.setXYZ(i, v.x, v.y, v.z);
            const shade = 1 + wave * 0.055;
            colors[i * 3] = shade;
            colors[i * 3 + 1] = shade;
            colors[i * 3 + 2] = shade;
        }

        pos.needsUpdate = true;
        geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        return geo;
    }

    function clayMaterial(
        color: string,
        bump: THREE.Texture,
        roughness = 0.7,
    ): THREE.MeshStandardMaterial {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            metalness: 0,
            vertexColors: true,
            bumpMap: bump,
            bumpScale: 0.18,
            envMapIntensity: 0.55,
        });
    }

    // moody studio gradient baked into an environment map
    function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
        const envScene = new THREE.Scene();

        const sphereGeo = new THREE.SphereGeometry(12, 32, 24);
        const pos = sphereGeo.getAttribute("position") as THREE.BufferAttribute;
        const colors = new Float32Array(pos.count * 3);
        const top = new THREE.Color("#8a7fb5");
        const horizon = new THREE.Color("#4b4263");
        const bottom = new THREE.Color("#1d1927");
        const c = new THREE.Color();
        for (let i = 0; i < pos.count; i++) {
            const y = pos.getY(i) / 12;
            if (y >= 0) c.copy(horizon).lerp(top, Math.pow(y, 0.6));
            else c.copy(horizon).lerp(bottom, Math.pow(-y, 0.5));
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
        }
        sphereGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        const sphereMat = new THREE.MeshBasicMaterial({
            side: THREE.BackSide,
            vertexColors: true,
        });
        envScene.add(new THREE.Mesh(sphereGeo, sphereMat));

        const cardGeo = new THREE.PlaneGeometry(7, 5);
        const cardMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const card = new THREE.Mesh(cardGeo, cardMat);
        card.position.set(3, 7, 5);
        card.lookAt(0, 0, 0);
        envScene.add(card);

        const pmrem = new THREE.PMREMGenerator(renderer);
        const tex = pmrem.fromScene(envScene, 0.04).texture;
        pmrem.dispose();
        sphereGeo.dispose();
        sphereMat.dispose();
        cardGeo.dispose();
        cardMat.dispose();
        return tex;
    }

    function setupScene(): Stage | null {
        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({
                canvas,
                antialias: true,
                alpha: true,
            });
        } catch (err) {
            console.warn("Knead: WebGL unavailable.", err);
            return null;
        }

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        const scene = new THREE.Scene();
        scene.environment = makeEnvironment(renderer);
        scene.environmentIntensity = 0.5;

        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

        scene.add(new THREE.HemisphereLight(0x9aa3e0, 0x2a2233, 0.7));

        const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.4);
        keyLight.position.set(4.2, 6.8, 5.4);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.camera.left = -5;
        keyLight.shadow.camera.right = 5;
        keyLight.shadow.camera.top = 6;
        keyLight.shadow.camera.bottom = -4;
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 26;
        keyLight.shadow.bias = -0.0004;
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0xb59bf5, 1.3);
        rimLight.position.set(-5, 3.5, -4.5);
        scene.add(rimLight);

        const fillLight = new THREE.DirectionalLight(0x7f9be0, 0.4);
        fillLight.position.set(-3, 2.5, 5);
        scene.add(fillLight);

        const bump = makeClayBump();

        // invisible shadow catcher — the character keeps a soft shadow on nothing
        const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(16, 16),
            new THREE.ShadowMaterial({ opacity: 0.38 }),
        );
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.receiveShadow = true;
        scene.add(shadowPlane);

        // the sad purple oval (origin at its base so squash stays planted)
        const actor = new THREE.Group();
        const rig = new THREE.Group();
        rig.scale.setScalar(1.4);
        actor.add(rig);

        const skinMat = clayMaterial("#8d7ad6", bump, 0.72);
        const afroMatA = clayMaterial("#c9473c", bump, 0.78);
        const afroMatB = clayMaterial("#b23a33", bump, 0.78);
        const frameMat = clayMaterial("#141018", bump, 0.42);
        const darkMat = clayMaterial("#17131f", bump, 0.5);
        const creamMat = clayMaterial("#f3ecdd", bump, 0.5);
        const freckleMat = clayMaterial("#c06a86", bump, 0.6);
        const tearMat = clayMaterial("#9fc4e8", bump, 0.4);

        const HX = 0.46; // oval half-width
        const HY = 0.64; // oval half-height
        const HZ = 0.41; // oval half-depth
        const CENTER_Y = 0.64;

        // z of the oval surface at a given x/y, for sticking things onto it
        const surfZ = (x: number, y: number): number => {
            const u = x / HX;
            const v = (y - CENTER_Y) / HY;
            return HZ * Math.sqrt(Math.max(0, 1 - u * u - v * v));
        };

        const part = (
            geo: THREE.BufferGeometry,
            mat: THREE.Material,
            x: number,
            y: number,
            z: number,
        ): THREE.Mesh => {
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(x, y, z);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            rig.add(mesh);
            return mesh;
        };

        // purple oval body
        const bodyGeo = clayify(
            new THREE.SphereGeometry(0.5, 72, 56),
            0.035,
            1.3,
        );
        const body = part(bodyGeo, skinMat, 0, CENTER_Y, 0);
        body.scale.set(HX * 2, HY * 2, HZ * 2);

        // big red afro: a cluster of puffy clay lumps
        const afro: { pos: Vec3; r: number; seed: number }[] = [
            { pos: [0, 1.42, -0.06], r: 0.34, seed: 11.2 },
            { pos: [-0.33, 1.28, -0.04], r: 0.28, seed: 12.8 },
            { pos: [0.33, 1.28, -0.04], r: 0.28, seed: 13.4 },
            { pos: [-0.24, 1.5, -0.08], r: 0.26, seed: 14.9 },
            { pos: [0.24, 1.5, -0.08], r: 0.26, seed: 15.1 },
            { pos: [0, 1.62, -0.1], r: 0.24, seed: 16.6 },
            { pos: [-0.3, 1.32, -0.3], r: 0.3, seed: 17.3 },
            { pos: [0.3, 1.32, -0.3], r: 0.3, seed: 18.5 },
            { pos: [0, 1.42, -0.34], r: 0.32, seed: 19.2 },
            { pos: [-0.12, 1.24, 0.16], r: 0.2, seed: 20.7 },
            { pos: [0.12, 1.24, 0.16], r: 0.2, seed: 21.3 },
            { pos: [0, 1.34, 0.12], r: 0.22, seed: 22.9 },
        ];
        afro.forEach((p, i) => {
            const geo = clayify(
                new THREE.SphereGeometry(p.r, 32, 24),
                p.r * 0.22,
                p.seed,
            );
            part(
                geo,
                i % 2 === 0 ? afroMatA : afroMatB,
                p.pos[0],
                p.pos[1],
                p.pos[2],
            );
        });

        // freckles across the cheeks and nose
        const freckles: [number, number, number][] = [
            [-0.32, 0.5, 0.026],
            [-0.25, 0.56, 0.022],
            [-0.36, 0.57, 0.02],
            [-0.2, 0.49, 0.018],
            [0.32, 0.5, 0.026],
            [0.25, 0.56, 0.022],
            [0.36, 0.57, 0.02],
            [0.2, 0.49, 0.018],
            [-0.07, 0.6, 0.02],
            [0.07, 0.6, 0.02],
            [0, 0.55, 0.017],
        ];
        const freckleGeo = clayify(
            new THREE.SphereGeometry(1, 14, 10),
            0.02,
            30.5,
        );
        for (const [fx, fy, fr] of freckles) {
            const mesh = part(
                freckleGeo,
                freckleMat,
                fx,
                fy,
                surfZ(fx, fy) + 0.008,
            );
            mesh.scale.set(fr, fr, fr * 0.45);
        }

        // sad frown
        const frownGeo = clayify(
            new THREE.TorusGeometry(0.08, 0.022, 10, 24, Math.PI),
            0.004,
            8.1,
        );
        part(frownGeo, darkMat, 0, 0.47, surfZ(0, 0.47) + 0.012);

        // single tear on the left cheek, below the glasses
        const tearGeo = clayify(
            new THREE.SphereGeometry(0.04, 16, 12),
            0.002,
            9.4,
        );
        const tear = part(
            tearGeo,
            tearMat,
            -0.33,
            0.57,
            surfZ(-0.33, 0.57) + 0.015,
        );
        tear.scale.set(0.7, 1.2, 0.5);

        // worried brows
        const browGeo = clayify(
            new THREE.SphereGeometry(0.06, 18, 14),
            0.004,
            31.2,
        );
        const browL = part(
            browGeo,
            darkMat,
            -0.19,
            1.01,
            surfZ(-0.19, 1.01) + 0.02,
        );
        browL.scale.set(0.95, 0.28, 0.4);
        browL.rotation.z = 0.35;
        const browR = part(
            browGeo,
            darkMat,
            0.19,
            1.01,
            surfZ(0.19, 1.01) + 0.02,
        );
        browR.scale.set(0.95, 0.28, 0.4);
        browR.rotation.z = -0.35;

        // thick black glasses: frames, bridge, temples
        const eyeY = 0.78;
        const eyeX = 0.19;
        const frameZ = surfZ(eyeX, eyeY) + 0.03;

        const frameGeo = clayify(
            new THREE.TorusGeometry(0.14, 0.04, 16, 40),
            0.004,
            40.3,
        );
        const frameL = part(frameGeo, frameMat, -eyeX, eyeY, frameZ);
        frameL.rotation.y = -0.12;
        const frameR = part(frameGeo, frameMat, eyeX, eyeY, frameZ);
        frameR.rotation.y = 0.12;

        const bridgeGeo = clayify(
            new THREE.CylinderGeometry(0.028, 0.032, 0.12, 12, 4),
            0.003,
            41.1,
        );
        const bridge = part(
            bridgeGeo,
            frameMat,
            0,
            eyeY + 0.05,
            frameZ + 0.045,
        );
        bridge.rotation.z = Math.PI / 2;

        const templeGeo = clayify(
            new THREE.CylinderGeometry(0.026, 0.03, 0.52, 12, 6),
            0.003,
            42.6,
        );
        const templeL = part(
            templeGeo,
            frameMat,
            -0.375,
            eyeY + 0.03,
            frameZ - 0.28,
        );
        templeL.rotation.x = Math.PI / 2;
        const templeR = part(
            templeGeo,
            frameMat,
            0.375,
            eyeY + 0.03,
            frameZ - 0.28,
        );
        templeR.rotation.x = Math.PI / 2;

        // eyes behind the lenses, looking down
        const scleraGeo = clayify(
            new THREE.SphereGeometry(0.075, 24, 18),
            0.003,
            43.5,
        );
        const scleraL = part(scleraGeo, creamMat, -eyeX, eyeY, frameZ - 0.018);
        scleraL.scale.set(1, 1.05, 0.45);
        const scleraR = part(scleraGeo, creamMat, eyeX, eyeY, frameZ - 0.018);
        scleraR.scale.set(1, 1.05, 0.45);

        const pupilGeo = clayify(
            new THREE.SphereGeometry(0.036, 18, 14),
            0.002,
            44.2,
        );
        const pupilL = part(
            pupilGeo,
            darkMat,
            -eyeX,
            eyeY - 0.015,
            frameZ + 0.006,
        );
        pupilL.scale.set(0.9, 1, 0.4);
        const pupilR = part(
            pupilGeo,
            darkMat,
            eyeX,
            eyeY - 0.015,
            frameZ + 0.006,
        );
        pupilR.scale.set(0.9, 1, 0.4);

        scene.add(actor);

        return { renderer, scene, camera, actor, rig };
    }

    // -----------------------------------------------------------------------
    // Viewport: render loop, orbit, drag-to-pose
    // -----------------------------------------------------------------------

    function initViewport(): void {
        const stage = setupScene();
        if (!stage) {
            canvas.hidden = true;
            glFallback.hidden = false;
            return;
        }
        const { renderer, scene, camera, actor, rig } = stage;

        const raycaster = new THREE.Raycaster();
        const ndc = new THREE.Vector2();
        const dragPlane = new THREE.Plane();

        type Drag =
            | {
                  mode: "orbit";
                  pointerId: number;
                  lastX: number;
                  lastY: number;
              }
            | {
                  mode: "move";
                  pointerId: number;
                  startPoint: THREE.Vector3;
                  startPos: THREE.Vector3;
              };
        let drag: Drag | null = null;

        const setNdc = (e: PointerEvent): void => {
            const rect = canvas.getBoundingClientRect();
            ndc.set(
                ((e.clientX - rect.left) / rect.width) * 2 - 1,
                -(((e.clientY - rect.top) / rect.height) * 2 - 1),
            );
        };

        const planePoint = (e: PointerEvent): THREE.Vector3 | null => {
            setNdc(e);
            raycaster.setFromCamera(ndc, camera);
            const out = new THREE.Vector3();
            return raycaster.ray.intersectPlane(dragPlane, out) ? out : null;
        };

        canvas.addEventListener("pointerdown", (e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            if (state.playing) setPlaying(false);
            setNdc(e);
            raycaster.setFromCamera(ndc, camera);
            const hitActor = raycaster.intersectObject(actor, true).length > 0;
            e.preventDefault();
            canvas.setPointerCapture(e.pointerId);

            if (hitActor) {
                const normal = camera.getWorldDirection(new THREE.Vector3());
                dragPlane.setFromNormalAndCoplanarPoint(
                    normal,
                    new THREE.Vector3(
                        target.position.x,
                        target.position.y,
                        target.position.z,
                    ),
                );
                const p = planePoint(e);
                if (!p) {
                    canvas.releasePointerCapture(e.pointerId);
                    return;
                }
                drag = {
                    mode: "move",
                    pointerId: e.pointerId,
                    startPoint: p,
                    startPos: new THREE.Vector3(
                        target.position.x,
                        target.position.y,
                        target.position.z,
                    ),
                };
                canvas.classList.add("is-dragging");
            } else {
                drag = {
                    mode: "orbit",
                    pointerId: e.pointerId,
                    lastX: e.clientX,
                    lastY: e.clientY,
                };
                canvas.classList.add("is-orbiting");
            }
        });

        canvas.addEventListener("pointermove", (e) => {
            if (!drag || drag.pointerId !== e.pointerId) return;

            if (drag.mode === "orbit") {
                const dx = e.clientX - drag.lastX;
                const dy = e.clientY - drag.lastY;
                drag.lastX = e.clientX;
                drag.lastY = e.clientY;
                orbit.targetYaw -= dx * 0.006;
                orbit.targetPitch = clamp(
                    orbit.targetPitch + dy * 0.004,
                    0.06,
                    1.15,
                );
                return;
            }

            const p = planePoint(e);
            if (!p) return;
            target.position.x = clamp(
                drag.startPos.x + (p.x - drag.startPoint.x),
                -2.2,
                2.2,
            );
            target.position.y = clamp(
                drag.startPos.y + (p.y - drag.startPoint.y),
                0,
                2.6,
            );
            target.position.z = clamp(
                drag.startPos.z + (p.z - drag.startPoint.z),
                -2.2,
                2.2,
            );
            editing = true;
            syncInspectorFromActor();
            editing = false;
        });

        const endDrag = (e: PointerEvent): void => {
            if (!drag || drag.pointerId !== e.pointerId) return;
            const wasMove = drag.mode === "move";
            drag = null;
            canvas.classList.remove("is-dragging", "is-orbiting");
            if (canvas.hasPointerCapture(e.pointerId)) {
                canvas.releasePointerCapture(e.pointerId);
            }
            if (!wasMove) return;

            const key = putKeyFromActor(snapKeyTime(state.time));
            state.time = key.t;
            rebuildTimeline();
            renderKeys();
            syncInspectorFromActor();
            announce(`Pose keyed at ${key.t.toFixed(2)} seconds`);
        };

        canvas.addEventListener("pointerup", endDrag);
        canvas.addEventListener("pointercancel", endDrag);
        canvas.addEventListener(
            "wheel",
            (e) => {
                e.preventDefault();
                orbit.targetRadius = clamp(
                    orbit.targetRadius + e.deltaY * 0.0025,
                    4.8,
                    11,
                );
            },
            { passive: false },
        );

        const resize = (): void => {
            const w = viewport.clientWidth;
            const h = viewport.clientHeight;
            if (!w || !h) return;
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        };
        const ro = new ResizeObserver(resize);
        ro.observe(viewport);
        resize();

        const placeCamera = (): void => {
            const cp = Math.cos(orbit.pitch);
            camera.position.set(
                camLook.x + orbit.radius * cp * Math.sin(orbit.yaw),
                camLook.y + orbit.radius * Math.sin(orbit.pitch),
                camLook.z + orbit.radius * cp * Math.cos(orbit.yaw),
            );
            camera.lookAt(camLook);
        };
        placeCameraNow = placeCamera;
        placeCamera();

        const clock = new THREE.Clock();
        let elapsed = 0;

        renderer.setAnimationLoop(() => {
            const dt = Math.min(clock.getDelta(), 0.05);
            elapsed += dt;

            actor.position.set(
                target.position.x,
                target.position.y,
                target.position.z,
            );
            actor.rotation.set(
                target.rotation.x,
                target.rotation.y,
                target.rotation.z,
            );
            actor.scale.set(target.scale.x, target.scale.y, target.scale.z);

            // hand-animated "boil" in stop-motion mode
            if (state.stopMotion && !reducedMotion) {
                const qt = Math.floor(elapsed * 12) / 12;
                rig.rotation.set(
                    Math.cos(qt * 33.7) * 0.008,
                    0,
                    Math.sin(qt * 41.3) * 0.012,
                );
                rig.position.set(0, Math.sin(qt * 47.9) * 0.006, 0);
            } else {
                rig.rotation.set(0, 0, 0);
                rig.position.set(0, 0, 0);
            }

            const k = 1 - Math.exp(-dt * 8);
            orbit.yaw += (orbit.targetYaw - orbit.yaw) * k;
            orbit.pitch += (orbit.targetPitch - orbit.pitch) * k;
            orbit.radius += (orbit.targetRadius - orbit.radius) * k;
            placeCamera();

            renderer.render(scene, camera);
        });
    }

    // -----------------------------------------------------------------------
    // Boot
    // -----------------------------------------------------------------------

    function boot(): void {
        buildEaseOptions();
        buildInspector();
        wireHeader();
        wireTransport();
        wireLane();
        initViewport();
        loadDemo();
    }

    boot();
})();
