import {
    ACESFilmicToneMapping,
    BackSide,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    Clock,
    Color,
    CylinderGeometry,
    DirectionalLight,
    Group,
    HemisphereLight,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PCFSoftShadowMap,
    PerspectiveCamera,
    Plane,
    PlaneGeometry,
    PMREMGenerator,
    Raycaster,
    RepeatWrapping,
    Scene,
    ShadowMaterial,
    SphereGeometry,
    TorusGeometry,
    Vector2,
    Vector3,
    WebGLRenderer,
    type Material,
    type Texture,
} from "three";

interface Stage {
    renderer: WebGLRenderer;
    scene: Scene;
    camera: PerspectiveCamera;
    actor: Group;
    rig: Group;
}
type Vec3 = [number, number, number];
export interface ViewportDeps {
    canvas: HTMLCanvasElement;
    viewport: HTMLElement;
    target: {
        position: { x: number; y: number; z: number };
        rotation: { x: number; y: number; z: number };
        scale: { x: number; y: number; z: number };
    };
    orbit: {
        yaw: number;
        pitch: number;
        radius: number;
        targetYaw: number;
        targetPitch: number;
        targetRadius: number;
    };
    reducedMotion: boolean;
    isStopMotion: () => boolean;
    pausePlayback: () => void;
    syncInspector: () => void;
    commitPose: (t: number) => void;
    keyTime: () => number;
}
export interface ViewportHandle {
    placeCameraNow: () => void;
}

export function createViewport(deps: ViewportDeps): ViewportHandle | null {
    const {
        canvas,
        viewport,
        target,
        orbit,
        reducedMotion,
        isStopMotion,
        pausePlayback,
        syncInspector,
        commitPose,
        keyTime,
    } = deps;

    const camLook = new Vector3(0, 1.38, 0);
    const clamp = (v: number, min: number, max: number): number =>
        Math.min(Math.max(v, min), max);

    // clay scene (three.js)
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
    function makeClayBump(): CanvasTexture {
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

        const tex = new CanvasTexture(cv);
        tex.wrapS = RepeatWrapping;
        tex.wrapT = RepeatWrapping;
        tex.repeat.set(2.5, 2.5);
        return tex;
    }

    // displace vertices along their normals + add a subtle tint per vertex
    function clayify(
        geo: BufferGeometry,
        amount: number,
        seed: number,
    ): BufferGeometry {
        geo.computeVertexNormals();
        const pos = geo.getAttribute("position") as BufferAttribute;
        const nrm = geo.getAttribute("normal") as BufferAttribute;
        const colors = new Float32Array(pos.count * 3);
        const v = new Vector3();
        const n = new Vector3();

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
        geo.setAttribute("color", new BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        return geo;
    }

    function clayMaterial(
        color: string,
        bump: Texture,
        roughness = 0.7,
    ): MeshStandardMaterial {
        return new MeshStandardMaterial({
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
    function makeEnvironment(renderer: WebGLRenderer): Texture {
        const envScene = new Scene();

        const sphereGeo = new SphereGeometry(12, 32, 24);
        const pos = sphereGeo.getAttribute("position") as BufferAttribute;
        const colors = new Float32Array(pos.count * 3);
        const top = new Color("#8a8a8f");
        const horizon = new Color("#4b4b50");
        const bottom = new Color("#1d1d1f");
        const c = new Color();
        for (let i = 0; i < pos.count; i++) {
            const y = pos.getY(i) / 12;
            if (y >= 0) c.copy(horizon).lerp(top, Math.pow(y, 0.6));
            else c.copy(horizon).lerp(bottom, Math.pow(-y, 0.5));
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
        }
        sphereGeo.setAttribute("color", new BufferAttribute(colors, 3));
        const sphereMat = new MeshBasicMaterial({
            side: BackSide,
            vertexColors: true,
        });
        envScene.add(new Mesh(sphereGeo, sphereMat));

        const cardGeo = new PlaneGeometry(7, 5);
        const cardMat = new MeshBasicMaterial({ color: 0xffffff });
        const card = new Mesh(cardGeo, cardMat);
        card.position.set(3, 7, 5);
        card.lookAt(0, 0, 0);
        envScene.add(card);

        const pmrem = new PMREMGenerator(renderer);
        const tex = pmrem.fromScene(envScene, 0.04).texture;
        pmrem.dispose();
        sphereGeo.dispose();
        sphereMat.dispose();
        cardGeo.dispose();
        cardMat.dispose();
        return tex;
    }

    function setupScene(): Stage | null {
        let renderer: WebGLRenderer;
        try {
            renderer = new WebGLRenderer({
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
        renderer.shadowMap.type = PCFSoftShadowMap;
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = true;
        renderer.toneMapping = ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        const scene = new Scene();
        scene.environment = makeEnvironment(renderer);
        scene.environmentIntensity = 0.5;

        const camera = new PerspectiveCamera(34, 1, 0.1, 80);

        scene.add(new HemisphereLight(0xa8a8b0, 0x2a2a2e, 0.7));

        const keyLight = new DirectionalLight(0xfff1e0, 2.4);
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

        const rimLight = new DirectionalLight(0xffe8d8, 1.3);
        rimLight.position.set(-5, 3.5, -4.5);
        scene.add(rimLight);

        const fillLight = new DirectionalLight(0x9aa0b0, 0.4);
        fillLight.position.set(-3, 2.5, 5);
        scene.add(fillLight);

        const bump = makeClayBump();

        // invisible shadow catcher — the character keeps a soft shadow on nothing
        const shadowPlane = new Mesh(
            new PlaneGeometry(16, 16),
            new ShadowMaterial({ opacity: 0.38 }),
        );
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.receiveShadow = true;
        scene.add(shadowPlane);

        // the sad purple oval (origin at its base so squash stays planted)
        const actor = new Group();
        const rig = new Group();
        rig.scale.setScalar(1.4);
        actor.add(rig);

        const skinMat = clayMaterial("#8d7ad6", bump, 0.72);
        const afroMatA = clayMaterial("#c9473c", bump, 0.78);
        const afroMatB = clayMaterial("#b23a33", bump, 0.78);
        const frameMat = clayMaterial("#141018", bump, 0.42);
        const darkMat = clayMaterial("#17131f", bump, 0.5);
        const creamMat = clayMaterial("#f3ecdd", bump, 0.5);
        const freckleMat = clayMaterial("#c06a86", bump, 0.6);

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
            geo: BufferGeometry,
            mat: Material,
            x: number,
            y: number,
            z: number,
        ): Mesh => {
            const mesh = new Mesh(geo, mat);
            mesh.position.set(x, y, z);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            rig.add(mesh);
            return mesh;
        };

        // purple oval body
        const bodyGeo = clayify(new SphereGeometry(0.5, 72, 56), 0.035, 1.3);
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
                new SphereGeometry(p.r, 32, 24),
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
        const freckleGeo = clayify(new SphereGeometry(1, 14, 10), 0.02, 30.5);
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
            new TorusGeometry(0.08, 0.022, 10, 24, Math.PI),
            0.004,
            8.1,
        );
        part(frownGeo, darkMat, 0, 0.47, surfZ(0, 0.47) + 0.012);

        // worried brows
        const browGeo = clayify(new SphereGeometry(0.06, 18, 14), 0.004, 31.2);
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
            new TorusGeometry(0.14, 0.04, 16, 40),
            0.004,
            40.3,
        );
        const frameL = part(frameGeo, frameMat, -eyeX, eyeY, frameZ);
        frameL.rotation.y = -0.12;
        const frameR = part(frameGeo, frameMat, eyeX, eyeY, frameZ);
        frameR.rotation.y = 0.12;

        const bridgeGeo = clayify(
            new CylinderGeometry(0.028, 0.032, 0.12, 12, 4),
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
            new CylinderGeometry(0.026, 0.03, 0.52, 12, 6),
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
            new SphereGeometry(0.075, 24, 18),
            0.003,
            43.5,
        );
        const scleraL = part(scleraGeo, creamMat, -eyeX, eyeY, frameZ - 0.018);
        scleraL.scale.set(1, 1.05, 0.45);
        const scleraR = part(scleraGeo, creamMat, eyeX, eyeY, frameZ - 0.018);
        scleraR.scale.set(1, 1.05, 0.45);

        const pupilGeo = clayify(
            new SphereGeometry(0.036, 18, 14),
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

    // viewport: render loop, orbit, drag-to-pose
    function initViewport(): ViewportHandle | null {
        const stage = setupScene();
        if (!stage) return null;
        const { renderer, scene, camera, actor, rig } = stage;

        const raycaster = new Raycaster();
        const ndc = new Vector2();
        const dragPlane = new Plane();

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
                  startPoint: Vector3;
                  startPos: Vector3;
              };
        let drag: Drag | null = null;

        const setNdc = (e: PointerEvent): void => {
            const rect = canvas.getBoundingClientRect();
            ndc.set(
                ((e.clientX - rect.left) / rect.width) * 2 - 1,
                -(((e.clientY - rect.top) / rect.height) * 2 - 1),
            );
        };

        const planePoint = (e: PointerEvent): Vector3 | null => {
            setNdc(e);
            raycaster.setFromCamera(ndc, camera);
            const out = new Vector3();
            return raycaster.ray.intersectPlane(dragPlane, out) ? out : null;
        };

        canvas.addEventListener("pointerdown", (e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            pausePlayback();
            setNdc(e);
            raycaster.setFromCamera(ndc, camera);
            const hitActor = raycaster.intersectObject(actor, true).length > 0;
            e.preventDefault();
            canvas.setPointerCapture(e.pointerId);

            if (hitActor) {
                const normal = camera.getWorldDirection(new Vector3());
                dragPlane.setFromNormalAndCoplanarPoint(
                    normal,
                    new Vector3(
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
                    startPos: new Vector3(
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
            syncInspector();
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

            commitPose(keyTime());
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
        placeCamera();

        const clock = new Clock();
        let elapsed = 0;

        let lastPose = "";
        let lastBoil = 0;
        renderer.setAnimationLoop(() => {
            const dt = Math.min(clock.getDelta(), 0.05);
            elapsed += dt;

            const pose = `${target.position.x},${target.position.y},${target.position.z},${target.rotation.x},${target.rotation.y},${target.rotation.z},${target.scale.x},${target.scale.y},${target.scale.z}`;
            const boilStep =
                isStopMotion() && !reducedMotion
                    ? Math.floor(elapsed * 12) / 12
                    : 0;
            if (pose !== lastPose || boilStep !== lastBoil) {
                lastPose = pose;
                lastBoil = boilStep;
                renderer.shadowMap.needsUpdate = true;
            }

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
            if (isStopMotion() && !reducedMotion) {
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

        return { placeCameraNow: placeCamera };
    }

    return initViewport();
}
