(() => {
    type Active = {
        bubble: HTMLElement;
        textNode: Text;
        caret: HTMLElement;
    };

    const REPLIES: Record<string, string> = {
        "Explain easing curves":
            "An easing curve describes how fast something moves at each moment of an animation. Linear motion feels mechanical because nothing in the real world starts and stops instantly.\n\nA cubic-bezier curve lets you shape that speed with two control points. Ease-out starts fast and settles gently, which suits things entering the screen. Ease-in starts slowly, which suits things leaving.\n\nA good rule: keep UI motion between 150 and 300 milliseconds, and use ease-out for anything the person just triggered.",
        "Why do springs feel natural?":
            "A spring has no fixed duration. It reacts to how far it has to travel and how fast it was already moving, so interrupting it halfway still looks right.\n\nSprings also overshoot slightly and settle, which mimics physical objects that have mass. That small bounce tells the eye the element has weight.\n\nIn CSS you can approximate one with the linear() easing function, or drive it from JavaScript when you need real interruption.",
        "How should an AI chat handle errors?":
            'Say what happened and what the person can do next, in plain words. "The reply stopped partway. Try again?" beats "Something went wrong."\n\nKeep the partial answer visible instead of discarding it, and put the retry action right beside it. Never apologize more than once, and never blame the person.\n\nAlso make sure the stop button works at every moment, because trust in a streaming interface depends on feeling in control.',
    };
    const FALLBACK =
        "This is a prepared reply, so it does not respond to what you typed. The point of the demo is the interface: the thinking state, text that arrives in small pieces, scrolling that follows along only while you are at the bottom, and a stop button that works at any moment.\n\nTry the starters for longer answers, or press Stop while one is streaming.";

    const byId = <T extends Element>(id: string): T =>
        document.getElementById(id) as unknown as T;

    const log = byId<HTMLElement>("log");
    const empty = byId<HTMLElement>("empty");
    const form = byId<HTMLFormElement>("form");
    const input = byId<HTMLTextAreaElement>("input");
    const sendBtn = byId<HTMLButtonElement>("send");
    const clearBtn = byId<HTMLButtonElement>("clear");
    const statusEl = byId<HTMLElement>("status");

    let streaming = false;
    let timer: number | null = null;
    let active: Active | null = null;

    function syncButton(): void {
        sendBtn.dataset.state = streaming ? "stop" : "send";
        sendBtn.setAttribute(
            "aria-label",
            streaming ? "Stop response" : "Send message",
        );
        sendBtn.disabled = !streaming && !input.value.trim();
    }

    function nearBottom(): boolean {
        return log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    }

    function scrollDown(): void {
        log.scrollTop = log.scrollHeight;
    }

    function addUser(text: string): void {
        const msg = document.createElement("article");
        msg.className = "msg user";
        const bubble = document.createElement("div");
        bubble.className = "bubble";
        bubble.textContent = text;
        msg.append(bubble);
        log.append(msg);
        scrollDown();
    }

    function addAssistant(): { bubble: HTMLElement; thinking: HTMLElement } {
        const msg = document.createElement("article");
        msg.className = "msg assistant";
        const bubble = document.createElement("div");
        bubble.className = "bubble";
        const thinking = document.createElement("span");
        thinking.className = "thinking";
        thinking.setAttribute("aria-label", "Thinking");
        thinking.innerHTML = "<i></i><i></i><i></i>";
        bubble.append(thinking);
        msg.append(bubble);
        log.append(msg);
        scrollDown();
        return { bubble, thinking };
    }

    function finish(stopped: boolean): void {
        if (timer !== null) {
            clearTimeout(timer);
            timer = null;
        }
        if (active) {
            active.caret.remove();
            if (stopped) {
                const note = document.createElement("span");
                note.className = "stopped";
                note.textContent = "Stopped";
                active.bubble.append(note);
            }
        }
        active = null;
        streaming = false;
        log.setAttribute("aria-busy", "false");
        statusEl.textContent = stopped
            ? "Response stopped"
            : "Response complete";
        syncButton();
        input.focus();
    }

    function stream(text: string): void {
        const tokens = text.match(/\s+|\S+/g) ?? [];
        let i = 0;

        const step = (): void => {
            if (i >= tokens.length) {
                finish(false);
                return;
            }
            const token = tokens[i++]!;
            const stick = nearBottom();
            if (active) active.textNode.nodeValue += token;
            if (stick) scrollDown();
            const pause = /[.!?]$/.test(token)
                ? 140
                : /,$/.test(token)
                  ? 60
                  : 0;
            timer = window.setTimeout(step, 18 + Math.random() * 40 + pause);
        };
        step();
    }

    function send(text: string): void {
        if (streaming) return;
        text = text.trim();
        if (!text) return;

        empty.hidden = true;
        addUser(text);
        input.value = "";
        input.style.height = "auto";

        streaming = true;
        log.setAttribute("aria-busy", "true");
        statusEl.textContent = "Assistant is replying";
        syncButton();

        const { bubble, thinking } = addAssistant();
        const reply = REPLIES[text] || FALLBACK;

        timer = window.setTimeout(() => {
            thinking.remove();
            const textNode = document.createTextNode("");
            const caret = document.createElement("span");
            caret.className = "caret";
            bubble.append(textNode, caret);
            active = { bubble, textNode, caret };
            stream(reply);
        }, 650);

        active = {
            bubble,
            textNode: document.createTextNode(""),
            caret: thinking,
        };
    }

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (streaming) {
            finish(true);
        } else {
            send(input.value);
        }
    });

    input.addEventListener("input", () => {
        input.style.height = "auto";
        input.style.height = Math.min(input.scrollHeight, 140) + "px";
        syncButton();
    });

    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            if (!streaming) send(input.value);
        }
    });

    document
        .querySelectorAll<HTMLButtonElement>(".starters button")
        .forEach((btn) => {
            btn.addEventListener("click", () => send(btn.textContent ?? ""));
        });

    clearBtn.addEventListener("click", () => {
        if (streaming) finish(true);
        log.querySelectorAll(".msg").forEach((m) => m.remove());
        empty.hidden = false;
        statusEl.textContent = "Conversation cleared";
        input.focus();
    });

    syncButton();
})();
