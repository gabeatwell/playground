(() => {
    type Lang = "html" | "css" | "js";
    type Code = Record<Lang, string>;

    const byId = <T extends Element>(id: string): T =>
        document.getElementById(id) as unknown as T;

    // ---- editors ----
    const areas: Record<Lang, HTMLTextAreaElement> = {
        html: byId<HTMLTextAreaElement>("html"),
        css: byId<HTMLTextAreaElement>("css"),
        js: byId<HTMLTextAreaElement>("js"),
    };
    const CODE_KEY = "showcase-pen";
    const saved: Partial<Code> | null = JSON.parse(
        localStorage.getItem(CODE_KEY) ?? "null",
    );

    let read!: () => Code;
    let onChange!: (fn: () => void) => void;
    const cm: Partial<Record<Lang, CmEditor>> = {};

    const CM = window.CodeMirror;

    if (CM) {
        const base: Record<string, unknown> = {
            lineNumbers: true,
            matchBrackets: true,
            autoCloseBrackets: true,
            indentUnit: 2,
            tabSize: 2,
            viewportMargin: Infinity,
        };
        for (const k of Object.keys(areas) as Lang[]) {
            const opts: Record<string, unknown> = { ...base };
            if (k === "html")
                Object.assign(opts, { mode: "htmlmixed", autoCloseTags: true });
            if (k === "css") opts.mode = "css";
            if (k === "js") opts.mode = "javascript";
            cm[k] = CM.fromTextArea(areas[k], opts);
            if (saved) cm[k]!.setValue(saved[k] ?? areas[k].value);
        }
        cm.html!.setOption("extraKeys", {
            Tab: (ed: CmEditor) =>
                tryExpandEmmet(ed) || CM.commands.indentMore(ed),
            "Shift-Tab": (ed: CmEditor) => CM.commands.indentLess(ed),
        });
        cm.css!.setOption("extraKeys", {
            Tab: (ed: CmEditor) =>
                tryExpandEmmetCss(ed) || CM.commands.indentMore(ed),
            "Shift-Tab": (ed: CmEditor) => CM.commands.indentLess(ed),
        });
        read = () => ({
            html: cm.html!.getValue(),
            css: cm.css!.getValue(),
            js: cm.js!.getValue(),
        });
        onChange = (fn) =>
            Object.values(cm).forEach((ed) => ed?.on("change", fn));
    } else {
        if (saved)
            for (const k of Object.keys(areas) as Lang[])
                areas[k].value = saved[k] ?? areas[k].value;
        read = () => ({
            html: areas.html.value,
            css: areas.css.value,
            js: areas.js.value,
        });
        onChange = (fn) =>
            Object.values(areas).forEach((t) =>
                t.addEventListener("input", fn),
            );
    }

    // ---- live preview ----
    const frame = byId<HTMLIFrameElement>("preview");
    const status = byId<HTMLElement>("status");

    const bootstrap = `<script>
      (function () {
        var post = function (type, msg) {
          try { parent.postMessage({ pen: type, msg: String(msg) }, "*"); } catch (e) {}
        };
        window.addEventListener("error", function (e) { post("error", e.message || "Error"); });
        window.addEventListener("unhandledrejection", function (e) {
          post("error", "Promise: " + ((e.reason && e.reason.message) || e.reason));
        });
        var ce = console.error;
        console.error = function () {
          post("error", [].map.call(arguments, String).join(" "));
          ce.apply(console, arguments);
        };
        post("clear");
      })();
    <\/script>`;

    function buildDoc(): string {
        const c = read();
        const jsSafe = c.js.replace(/<\/script>/g, "<\\/script>");
        return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank">
<style>*{box-sizing:border-box}html,body{margin:0}body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#111;background:#fff;padding:16px}</style>
<style>${c.css}</style>
</head><body>${c.html}${bootstrap}<script>${jsSafe}<\/script></body></html>`;
    }

    let timer: number | undefined;
    function render(): void {
        frame.srcdoc = buildDoc();
        localStorage.setItem(CODE_KEY, JSON.stringify(read()));
    }
    onChange(() => {
        clearTimeout(timer);
        timer = window.setTimeout(render, 250);
    });

    addEventListener("message", (ev: MessageEvent) => {
        const d = ev.data as { pen?: string; msg?: string } | null;
        if (!d || !d.pen) return;
        if (d.pen === "clear") {
            status.textContent = "Ready";
            status.classList.remove("error");
        } else if (d.pen === "error") {
            status.textContent = d.msg ?? "";
            status.classList.add("error");
        }
    });

    document.getElementById("run")?.addEventListener("click", render);
    document.getElementById("reset")?.addEventListener("click", () => {
        localStorage.removeItem(CODE_KEY);
        location.reload();
    });

    // ---- save each pane to a real file ----
    const DEFAULT_FILES: Record<Lang, string> = {
        html: "index.html",
        css: "style.css",
        js: "script.js",
    };
    const EXT: Record<Lang, string> = { html: "html", css: "css", js: "js" };
    const MIME: Record<Lang, string> = {
        html: "text/html",
        css: "text/css",
        js: "text/javascript",
    };
    const canPicker = typeof window.showSaveFilePicker === "function";
    const handles = new Map<Lang, FileSystemFileHandle>();

    const store = (() => {
        const open = (): Promise<IDBDatabase> =>
            new Promise((resolve, reject) => {
                const req = indexedDB.open("showcase-handles", 1);
                req.onupgradeneeded = () =>
                    req.result.createObjectStore("files");
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
        return {
            async get(key: Lang): Promise<unknown> {
                try {
                    const db = await open();
                    return await new Promise<unknown>((resolve) => {
                        const rq = db
                            .transaction("files")
                            .objectStore("files")
                            .get(key);
                        rq.onsuccess = () => resolve(rq.result);
                        rq.onerror = () => resolve(undefined);
                    });
                } catch {
                    return undefined;
                }
            },
            async set(key: Lang, handle: FileSystemFileHandle): Promise<void> {
                try {
                    const db = await open();
                    const tx = db.transaction("files", "readwrite");
                    tx.objectStore("files").put(handle, key);
                    await new Promise<void>((r) => (tx.oncomplete = () => r()));
                } catch {
                    /* structured clone unsupported — ignore, in-session cache still works */
                }
            },
        };
    })();

    type PermissionFileHandle = FileSystemFileHandle & {
        queryPermission(desc?: {
            mode?: "read" | "readwrite";
        }): Promise<PermissionState>;
        requestPermission(desc?: {
            mode?: "read" | "readwrite";
        }): Promise<PermissionState>;
    };

    async function verifyPermission(
        handle: FileSystemFileHandle,
    ): Promise<boolean> {
        const h = handle as PermissionFileHandle;
        const opts = { mode: "readwrite" as const };
        if ((await h.queryPermission(opts)) === "granted") return true;
        if ((await h.requestPermission(opts)) === "granted") return true;
        return false;
    }

    function download(filename: string, content: string): void {
        const ext = filename.split(".").pop()!.toLowerCase();
        const type =
            ext === "htm"
                ? MIME.html
                : (MIME as Record<string, string>)[ext] || "text/plain";
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    async function writeToDisk(
        lang: Lang,
        filename: string,
        content: string,
    ): Promise<void> {
        let handle: FileSystemFileHandle | undefined = handles.get(lang);
        if (!handle) {
            const stored = await store.get(lang);
            if (stored) handle = stored as FileSystemFileHandle;
        }
        if (handle && (await verifyPermission(handle))) {
            const w = await handle.createWritable();
            await w.write(content);
            await w.close();
            handles.set(lang, handle);
            return;
        }
        const picker = window.showSaveFilePicker;
        if (!picker) throw new Error("File picker unavailable");
        handle = await picker({
            suggestedName: filename,
            types: [
                {
                    description: filename,
                    accept: { [MIME[lang]]: ["." + EXT[lang]] },
                },
            ],
        });
        handles.set(lang, handle);
        void store.set(lang, handle);
        const w = await handle.createWritable();
        await w.write(content);
        await w.close();
    }

    document.querySelectorAll<HTMLButtonElement>(".save").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const lang = btn.dataset.lang as Lang | undefined;
            if (!lang || !(lang in DEFAULT_FILES)) return;
            const filename = btn.dataset.file || DEFAULT_FILES[lang];
            const content = read()[lang];
            const flash = (msg: string, good = true): void => {
                const old = "Save";
                btn.textContent = msg;
                btn.classList.toggle("saved", good);
                status.textContent = msg;
                status.classList.toggle("error", !good);
                setTimeout(() => {
                    btn.textContent = old;
                    btn.classList.remove("saved");
                }, 1200);
            };
            try {
                if (canPicker) {
                    await writeToDisk(lang, filename, content);
                    flash("Saved ✓");
                } else {
                    download(filename, content);
                    flash("Downloaded ✓");
                }
            } catch (err) {
                if (err instanceof DOMException && err.name === "AbortError")
                    return; // cancelled the picker
                try {
                    download(filename, content);
                    flash("Downloaded ✓");
                } catch {
                    flash("Save failed", false);
                }
            }
        });
    });

    // ---- resizable split (editors | divider | preview) ----
    const split = document.querySelector<HTMLElement>(".split")!;
    const divider = document.querySelector<HTMLElement>(".divider")!;
    const SPLIT_KEY = "showcase-split";
    const MIN_EDITOR = 240;
    const MIN_PREVIEW = 200;
    const isStacked = (): boolean => matchMedia("(max-width: 900px)").matches;

    const setSplit = (pct: number): void => {
        pct = Math.min(Math.max(pct, 12), 78);
        split.style.setProperty("--split", pct + "%");
    };

    const stored = parseFloat(localStorage.getItem(SPLIT_KEY) ?? "");
    if (!Number.isNaN(stored)) setSplit(stored);

    let dragging = false;
    divider.addEventListener("pointerdown", (e) => {
        if (isStacked()) return;
        dragging = true;
        divider.setPointerCapture(e.pointerId);
        document.body.classList.add("resizing");
    });
    divider.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const r = split.getBoundingClientRect();
        const pct = ((e.clientX - r.left) / r.width) * 100;
        const min = (MIN_EDITOR / r.width) * 100;
        const max = ((r.width - MIN_PREVIEW) / r.width) * 100;
        setSplit(Math.min(Math.max(pct, min), max));
    });
    const endDrag = (): void => {
        if (!dragging) return;
        dragging = false;
        document.body.classList.remove("resizing");
        localStorage.setItem(
            SPLIT_KEY,
            split.style.getPropertyValue("--split"),
        );
    };
    divider.addEventListener("pointerup", endDrag);
    divider.addEventListener("pointercancel", endDrag);

    // repaint CodeMirror whenever the editors column changes width
    if (CM && "ResizeObserver" in window) {
        const ro = new ResizeObserver(() =>
            Object.values(cm).forEach((ed) => ed?.refresh()),
        );
        ro.observe(document.querySelector(".editors")!);
    }

    // enabling emmet
    const VOID = new Set([
        "area",
        "base",
        "br",
        "col",
        "embed",
        "hr",
        "img",
        "input",
        "link",
        "meta",
        "param",
        "source",
        "track",
        "wbr",
    ]);

    interface EmmetNode {
        tag: string;
        id: string;
        classes: string[];
        attrs: [string, string][];
        text: string;
        children: EmmetNode[];
        parent: EmmetNode | null;
    }

    const emptyNode = (): EmmetNode => ({
        tag: "",
        id: "",
        classes: [],
        attrs: [],
        text: "",
        children: [],
        parent: null,
    });

    function expandEmmetMarkup(src: string): string {
        let i = 0;
        const s = src;
        const peek = (): string => s[i] ?? "";
        const eat = (c: string): boolean => (s[i] === c ? (i++, true) : false);
        const skipSpace = (): void => {
            while (s[i] === " ") i++;
        };

        type Unit = { nodes: EmmetNode[]; mult: number };

        function parseNode(): Unit {
            let tag = "";
            let id = "";
            let text = "";
            const classes: string[] = [];
            const attrs: [string, string][] = [];
            let mult = 1;
            while (i < s.length && /[a-zA-Z0-9_:@-]/.test(s[i]!)) tag += s[i++];
            while (peek() === "#" || peek() === ".") {
                const isId = s[i] === "#";
                i++;
                let name = "";
                while (i < s.length && /[a-zA-Z0-9_-]/.test(s[i]!))
                    name += s[i++];
                if (isId) id = name;
                else classes.push(name);
            }
            while (eat("[")) {
                while (i < s.length && s[i] !== "]") {
                    skipSpace();
                    if (s[i] === "]") break;
                    let k = "";
                    while (i < s.length && /[^\s=]/.test(s[i]!)) k += s[i++];
                    skipSpace();
                    let v = "";
                    if (s[i] === "=") {
                        i++;
                        skipSpace();
                        if (s[i] === '"' || s[i] === "'") {
                            const q = s[i++];
                            while (i < s.length && s[i] !== q) v += s[i++];
                            i++;
                        } else
                            while (i < s.length && s[i] !== " " && s[i] !== "]")
                                v += s[i++];
                    }
                    if (k) attrs.push([k, v]);
                }
                eat("]");
            }
            if (eat("{")) {
                while (i < s.length && s[i] !== "}") text += s[i++];
                eat("}");
            }
            if (eat("*")) {
                let n = "";
                while (i < s.length && /\d/.test(s[i]!)) n += s[i++];
                mult = Math.max(1, parseInt(n || "1", 10));
            }
            if (!tag && (id || classes.length || text)) tag = "div";
            return {
                nodes: [
                    {
                        tag,
                        id,
                        classes,
                        attrs,
                        text,
                        children: [],
                        parent: null,
                    },
                ],
                mult,
            };
        }

        function parseGroup(): Unit {
            eat("(");
            const nodes = parseSequence(")");
            eat(")");
            let mult = 1;
            if (eat("*")) {
                let n = "";
                while (i < s.length && /\d/.test(s[i]!)) n += s[i++];
                mult = Math.max(1, parseInt(n || "1", 10));
            }
            return { nodes, mult };
        }

        function parseSequence(stop: string | null): EmmetNode[] {
            const out: EmmetNode[] = [];
            const rootNode = emptyNode();
            rootNode.children = out;
            const arrOf = (node: EmmetNode): EmmetNode[] =>
                node.parent ? node.parent.children : rootNode.children;

            let cur: { node: EmmetNode; arr: EmmetNode[] } = {
                node: rootNode,
                arr: out,
            };
            let prev: EmmetNode | null = null;

            while (i < s.length) {
                if (stop && peek() === stop) break;
                let op: "+" | ">" | null = null;
                if (peek() === "+") {
                    i++;
                    op = "+";
                } else if (peek() === ">") {
                    i++;
                    op = ">";
                } else if (peek() === "^") {
                    i++;
                    cur = cur.node.parent
                        ? { node: cur.node.parent, arr: arrOf(cur.node.parent) }
                        : cur;
                }
                const container =
                    op === ">" && prev
                        ? { node: prev, arr: prev.children }
                        : cur;
                const unit = peek() === "(" ? parseGroup() : parseNode();
                for (let r = 0; r < unit.mult; r++) {
                    for (const n of unit.nodes) {
                        const clone = deepClone(
                            n,
                            container.node,
                            r,
                            unit.mult,
                        );
                        container.arr.push(clone);
                        prev = clone;
                    }
                }
                cur = container;
            }
            return out;
        }

        function deepClone(
            n: EmmetNode,
            parent: EmmetNode,
            rep: number,
            total: number,
        ): EmmetNode {
            const c: EmmetNode = {
                tag: n.tag,
                id: n.id ? applyNum(n.id, rep) : "",
                classes: n.classes.map((x) => applyNum(x, rep)),
                attrs: n.attrs.map(([k, v]): [string, string] => [
                    k,
                    applyNum(v, rep),
                ]),
                text: applyNum(n.text, rep),
                children: [],
                parent,
            };
            for (const ch of n.children)
                c.children.push(deepClone(ch, c, rep, total));
            return c;
        }

        function applyNum(str: string, rep: number): string {
            if (!str) return str;
            return str.replace(/\$+/g, (m) =>
                m.length === 1
                    ? String(rep + 1)
                    : String(rep + 1).padStart(m.length, "0"),
            );
        }

        if (!s) return "";
        const forest = parseSequence(null);
        return renderNodes(forest, 0).replace(/\n$/, "");

        function renderNodes(nodes: EmmetNode[], depth: number): string {
            const pad = "  ".repeat(depth);
            let out = "";
            for (const n of nodes) {
                out += pad + openTag(n);
                if (n.children.length)
                    out +=
                        "\n" +
                        renderNodes(n.children, depth + 1) +
                        closeTag(n.tag);
                else if (n.text)
                    out += n.text + (VOID.has(n.tag) ? "" : closeTag(n.tag));
                else out += VOID.has(n.tag) ? "" : closeTag(n.tag);
                out += "\n";
            }
            return out;
        }
        function openTag(n: EmmetNode): string {
            let a = "";
            if (n.id) a += ` id="${n.id}"`;
            if (n.classes.length) a += ` class="${n.classes.join(" ")}"`;
            for (const [k, v] of n.attrs)
                a += v === "" ? ` ${k}` : ` ${k}="${v}"`;
            return `<${n.tag}${a}>`;
        }
        function closeTag(t: string): string {
            return "</" + t + ">";
        }
    }

    function offsetToPos(
        startLine: number,
        startCh: number,
        text: string,
        offset: number,
    ): CmPos {
        const upto = text.slice(0, offset);
        const parts = upto.split("\n");
        return parts.length === 1
            ? { line: startLine, ch: startCh + parts[0]!.length }
            : {
                  line: startLine + parts.length - 1,
                  ch: parts[parts.length - 1]!.length,
              };
    }

    function tryExpandEmmet(editor: CmEditor): boolean {
        const { line, ch } = editor.getCursor();
        const before = editor.getLine(line).slice(0, ch);
        const m = before.match(/([a-zA-Z0-9_.>#*\[\]{}()^$@:+-]+)$/);
        const token = m?.[1];
        if (!token) return false;
        let out: string;
        try {
            out = expandEmmetMarkup(token);
        } catch {
            return false;
        }
        if (!out) return false;

        const startCh = ch - token.length;
        editor.replaceRange(out, { line, ch: startCh }, { line, ch });

        const idx = out.indexOf("></");
        if (idx !== -1) {
            editor.setCursor(offsetToPos(line, startCh, out, idx + 1));
        }
        return true;
    }

    const CSS_SHORT: Record<string, string> = {
        m: "margin",
        mt: "margin-top",
        mr: "margin-right",
        mb: "margin-bottom",
        ml: "margin-left",
        p: "padding",
        pt: "padding-top",
        pr: "padding-right",
        pb: "padding-bottom",
        pl: "padding-left",
        w: "width",
        h: "height",
        miw: "min-width",
        maw: "max-width",
        mih: "min-height",
        mah: "max-height",
        bg: "background",
        bgc: "background-color",
        bgp: "background-position",
        bgsz: "background-size",
        bgi: "background-image",
        c: "color",
        d: "display",
        pos: "position",
        ov: "overflow",
        ovx: "overflow-x",
        ovy: "overflow-y",
        fl: "float",
        clr: "clear",
        zi: "z-index",
        op: "opacity",
        bd: "border",
        bt: "border-top",
        bb: "border-bottom",
        bl: "border-left",
        br: "border-right",
        bdrs: "border-radius",
        fsz: "font-size",
        fw: "font-weight",
        ff: "font-family",
        fs: "font-style",
        lh: "line-height",
        ta: "text-align",
        td: "text-decoration",
        tt: "text-transform",
        ts: "text-shadow",
        va: "vertical-align",
        ws: "white-space",
        ls: "letter-spacing",
        fx: "flex",
        fd: "flex-direction",
        fw2: "flex-wrap",
        fg: "flex-grow",
        fs2: "flex-shrink",
        fb: "flex-basis",
        ai: "align-items",
        ac: "align-content",
        as: "align-self",
        jc: "justify-content",
        ji: "justify-items",
        gap: "gap",
        gt: "grid-template",
        gtc: "grid-template-columns",
        gtr: "grid-template-rows",
        ga: "grid-area",
        trs: "transition",
        trsd: "transition-duration",
        trstf: "transition-timing-function",
        anm: "animation",
        cur: "cursor",
        t: "top",
        r: "right",
        b: "bottom",
        l: "left",
        ins: "inset",
    };
    const CSS_KEYWORDS: Record<string, string> = {
        rel: "relative",
        abs: "absolute",
        fix: "fixed",
        stk: "sticky",
        stat: "static",
        ib: "inline-block",
        if: "inline-flex",
        bld: "bold",
    };
    const LENGTH_PROPS = new Set([
        "width",
        "height",
        "min-width",
        "max-width",
        "min-height",
        "max-height",
        "margin",
        "padding",
        "margin-top",
        "margin-right",
        "margin-bottom",
        "margin-left",
        "padding-top",
        "padding-right",
        "padding-bottom",
        "padding-left",
        "top",
        "right",
        "bottom",
        "left",
        "inset",
        "gap",
        "border-radius",
        "font-size",
        "letter-spacing",
        "text-indent",
    ]);

    function expandEmmetCss(src: string): string {
        let important = false;
        if (src.endsWith("!")) {
            important = true;
            src = src.slice(0, -1);
        }
        let key = src;
        let value = "";
        const idx = src.indexOf(":");
        if (idx >= 0) {
            key = src.slice(0, idx);
            value = src.slice(idx + 1);
        } else {
            const m = src.match(/^([a-zA-Z]+)(.*)$/);
            if (m) {
                key = m[1]!;
                value = m[2]!;
            }
        }
        const prop = CSS_SHORT[key.toLowerCase()] || key.toLowerCase();
        let val = value.trim();
        if (val) {
            const low = val.toLowerCase();
            if (CSS_KEYWORDS[low]) val = CSS_KEYWORDS[low]!;
            else if (/^-?\d+$/.test(val) && LENGTH_PROPS.has(prop)) val += "px";
        }
        return `${prop}: ${val}${important ? " !important" : ""};`;
    }

    function tryExpandEmmetCss(editor: CmEditor): boolean {
        const { line, ch } = editor.getCursor();
        const before = editor.getLine(line).slice(0, ch);
        const m = before.match(/([a-zA-Z0-9%#.!:_-]+)$/);
        const tok = m?.[1];
        if (!tok) return false;
        if (!/^[a-zA-Z]/.test(tok)) return false;
        const core = tok.replace(/!$/, "");
        const isAbbr =
            core.includes(":") ||
            /^[a-zA-Z]+\d/.test(core) ||
            Boolean(CSS_SHORT[core.toLowerCase()]);
        if (!isAbbr) return false;
        let out: string;
        try {
            out = expandEmmetCss(tok);
        } catch {
            return false;
        }
        if (!out) return false;

        const startCh = ch - tok.length;
        editor.replaceRange(out, { line, ch: startCh }, { line, ch });

        const semicolon = out.lastIndexOf(";");
        editor.setCursor({ line, ch: startCh + semicolon });
        return true;
    }

    // ---- vertical resizers between the three editor panes ----
    const editors = [
        ...document.querySelectorAll<HTMLElement>(".editors .editor"),
    ];
    const vdividers = [...document.querySelectorAll<HTMLElement>(".v-divider")];
    const EH_KEY = "showcase-editor-h";
    const MIN_E = 44;

    let g: number[] = editors.map(() => 1);
    try {
        const savedH: unknown = JSON.parse(
            localStorage.getItem(EH_KEY) ?? "null",
        );
        if (
            Array.isArray(savedH) &&
            savedH.length === editors.length &&
            savedH.every((n) => typeof n === "number")
        ) {
            g = savedH as number[];
        }
    } catch {}

    const applyGrow = (): void => {
        editors.forEach((el, i) => {
            el.style.flex = "1 1 0";
            el.style.flexGrow = String(g[i]);
        });
        if (CM) Object.values(cm).forEach((ed) => ed?.refresh());
    };
    applyGrow();
    requestAnimationFrame(applyGrow);

    vdividers.forEach((dv, i) => {
        dv.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            g = editors.map((el) => el.clientHeight || 1);
            const k = i;
            const startY = e.clientY;
            const A0 = g[k]!;
            const B0 = g[k + 1]!;
            const pair = A0 + B0;

            const move = (ev: PointerEvent): void => {
                const A = Math.min(
                    Math.max(A0 + (ev.clientY - startY), MIN_E),
                    pair - MIN_E,
                );
                g[k] = A;
                g[k + 1] = pair - A;
                applyGrow();
            };
            const stop = (): void => {
                window.removeEventListener("pointermove", move);
                window.removeEventListener("pointerup", stop);
                localStorage.setItem(EH_KEY, JSON.stringify(g));
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", stop);
        });

        dv.addEventListener("dblclick", () => {
            g = editors.map(() => 1);
            applyGrow();
            localStorage.setItem(EH_KEY, JSON.stringify(g));
        });
    });

    render();
})();
