export {};

declare global {
    interface PrototypeEntry {
        slug: string;
        title: string;
        description: string;
        tags: string[];
        date: string;
    }

    interface Window {
        PROTOTYPES?: PrototypeEntry[];
        CodeMirror?: CodeMirrorStatic;
        showSaveFilePicker?: (
            options?: SaveFilePickerOptions,
        ) => Promise<FileSystemFileHandle>;
    }

    interface CmPos {
        line: number;
        ch: number;
    }

    interface CmEditor {
        getValue(): string;
        setValue(value: string): void;
        getCursor(): CmPos;
        getLine(line: number): string;
        replaceRange(text: string, from: CmPos, to?: CmPos): void;
        setCursor(pos: CmPos): void;
        setOption(name: string, value: unknown): void;
        on(event: "change", handler: () => void): void;
        refresh(): void;
    }

    interface CodeMirrorStatic {
        fromTextArea(
            el: HTMLTextAreaElement,
            options?: Record<string, unknown>,
        ): CmEditor;
        commands: {
            indentMore(editor: CmEditor): void;
            indentLess(editor: CmEditor): void;
        };
    }

    interface SaveFilePickerOptions {
        suggestedName?: string;
        types?: {
            description?: string;
            accept: Record<string, string[]>;
        }[];
    }
}
