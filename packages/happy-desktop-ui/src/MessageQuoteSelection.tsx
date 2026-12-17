import { useRef, useState } from "react";
import { escapeLayerRegister } from "./escapeLayers";
import { commandModifier, commandModifierHeld } from "./keyboardShortcut";
import { quoteOverlayPlace, type QuoteAnchor } from "./quoteOverlayPlacement";
import { QuoteReplyPopover } from "./QuoteReplyPopover";
import { quoteSourceAt, quoteSourceFocus, quoteSourceRegister } from "./quoteSources";
import { Octicon } from "./vectorIcons/VectorIcon";
import { WindowOverlay } from "./WindowOverlay";

/** A passage the reader quoted from one message, with their reply to it. */
export type MessageQuoteCapture = {
    /** Minted here, so the passage can be found again from the draft by it. */
    readonly id: string;
    readonly text: string;
    readonly comment?: string;
    /** The whole passage came from inside one code block. */
    readonly codeBlock?: boolean;
    /** That code block's language, when it named one. */
    readonly language?: string;
};

export type MessageQuoteSelectionOptions = {
    /** Receives a quoted passage; without it nothing in the transcript can be quoted. */
    onQuote?: (capture: MessageQuoteCapture) => void;
    /**
     * Asked when the Quote control appears: why the draft takes no quote now,
     * such as a full draft or one being sent. The control then says so instead.
     */
    quoteRefusal?: () => string | undefined;
};

/** The marker a message body carries when its words can be quoted. */
export const MESSAGE_QUOTE_SOURCE_ATTRIBUTE = "data-happy-quote-source";

/**
 * Quotes the selected passage straight into its reply editor: Command-Shift-.
 * on macOS, Control-Shift-. elsewhere. Matched by the physical key, because
 * Shift turns the period into another character on most layouts.
 */
export const MESSAGE_QUOTE_SHORTCUT = {
    aria: `${commandModifier}+Shift+.`,
    caps: commandModifier === "Meta" ? "⇧⌘." : "Ctrl+Shift+.",
} as const;

function quoteShortcutMatches(event: KeyboardEvent): boolean {
    if (event.defaultPrevented || event.isComposing || event.repeat) return false;
    if (!commandModifierHeld(event, commandModifier) || !event.shiftKey || event.altKey)
        return false;
    return event.code === "Period" || event.key === "." || event.key === ">";
}

/**
 * Set on the transcript while the pointer is over a passage waiting in the
 * draft: a highlight cannot say what the pointer looks like, so this does.
 */
const PASSAGE_HOVER_ATTRIBUTE = "data-happy-quote-passage-hover";

/** Controls in a message keep their own click, even on a quoted passage. */
const INTERACTIVE =
    "a, button, input, select, textarea, summary, [contenteditable], [role='button']";

/** The highlight that keeps a quoted passage marked while its reply is written. */
const QUOTE_HIGHLIGHT = "happy-quote-selection";

type Staged = {
    readonly phase: "pill" | "reply";
    /**
     * Why the draft takes no quote, asked when the selection was staged. It is
     * read in the event, not in render, where the answer to a getter would be
     * remembered from the first time it was asked.
     */
    readonly refusal?: string;
    readonly anchor: QuoteAnchor;
    readonly text: string;
    readonly codeBlock: boolean;
    readonly language?: string;
    /** A copy of the selection, so later streaming cannot move what was picked. */
    readonly range: Range;
};

function elementOf(node: Node): Element | null {
    return node instanceof Element ? node : node.parentElement;
}

function quoteSourceOf(node: Node): Element | null {
    return elementOf(node)?.closest(`[${MESSAGE_QUOTE_SOURCE_ATTRIBUTE}]`) ?? null;
}

/**
 * What the reader has selected, when it can be quoted: a non-empty passage
 * that starts and ends inside one message body. A selection reaching across
 * messages, into a tool call, or outside the transcript is not a quote.
 */
function selectionStage(root: HTMLElement): Staged | undefined {
    const selection = root.ownerDocument.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return undefined;
    const range = selection.getRangeAt(0);
    const source = quoteSourceOf(range.startContainer);
    if (!source || source !== quoteSourceOf(range.endContainer) || !root.contains(source))
        return undefined;
    const text = selection.toString();
    if (text.trim().length === 0) return undefined;
    const pre = elementOf(range.startContainer)?.closest("pre");
    const codeBlock =
        pre !== null &&
        pre !== undefined &&
        source.contains(pre) &&
        pre.contains(range.endContainer);
    const language = codeBlock
        ? /(?:^|\s)language-([\w#+.-]+)/u.exec(pre.querySelector("code")?.className ?? "")?.[1]
        : undefined;
    const rect = range.getBoundingClientRect();
    return {
        phase: "pill",
        anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
        text,
        codeBlock,
        ...(language === undefined ? {} : { language }),
        range: range.cloneRange(),
    };
}

/**
 * Lets the reader quote a passage out of a transcript: select words inside a
 * message body, take the floating Quote control over them, and write an
 * optional reply in the compact editor that opens under the passage.
 *
 * `root` is the element holding the transcript; this component listens to it
 * and draws only its own overlays. Nothing in the transcript's DOM is changed:
 * the passage stays marked while its reply is written through the CSS Custom
 * Highlight API, where the engine has it. Scrolling takes the Quote control
 * away at once, and the editor only while nothing has been typed into it.
 *
 * A passage already waiting in the draft brightens under the pointer, and a
 * click on it, one that selects nothing, opens its quote's editor under it.
 */
export function MessageQuoteSelection(
    props: MessageQuoteSelectionOptions & { readonly root: HTMLElement | null },
) {
    const [staged, setStaged] = useState<Staged | null>(null);
    const replyDirty = useRef(false);
    const root = props.onQuote === undefined ? null : props.root;

    const listenRef = (mark: HTMLSpanElement | null) => {
        if (!mark || !root) return undefined;
        const document = root.ownerDocument;
        const fromOverlay = (event: Event) =>
            event.target instanceof Element &&
            event.target.closest("[data-happy-quote-overlay]") !== null;
        const stage = (event: Event) => {
            if (fromOverlay(event)) return;
            const next = selectionStage(root);
            const refusal = props.quoteRefusal?.();
            setStaged((current) =>
                current?.phase === "reply"
                    ? current
                    : next
                      ? { ...next, ...(refusal === undefined ? {} : { refusal }) }
                      : null,
            );
        };
        const cleared = () => {
            const selection = document.getSelection();
            if (selection && !selection.isCollapsed) return;
            setStaged((current) => (current?.phase === "pill" ? null : current));
        };
        const scrolled = (event: Event) => {
            if (fromOverlay(event)) return;
            setStaged((current) =>
                current === null || (current.phase === "reply" && replyDirty.current)
                    ? current
                    : null,
            );
        };
        const keyed = (event: KeyboardEvent) => {
            if (event.shiftKey || event.key === "Shift" || event.key.startsWith("Arrow"))
                stage(event);
        };
        // The chord skips the Quote control and opens the reply editor at once.
        // It answers only a selection inside one of this transcript's message
        // bodies; anywhere else the keys are left alone.
        const shortcut = (event: KeyboardEvent) => {
            if (!quoteShortcutMatches(event)) return;
            const next = selectionStage(root);
            if (!next) return;
            event.preventDefault();
            const refusal = props.quoteRefusal?.();
            setStaged((current) => {
                if (current?.phase === "reply" && replyDirty.current) return current;
                if (refusal !== undefined) return { ...next, phase: "pill", refusal };
                replyDirty.current = false;
                return { ...next, phase: "reply" };
            });
        };
        // The passage under the pointer is found once a frame at most, from
        // the last place the pointer was; a press, which may be starting a
        // new selection, points at none.
        let pointer: { readonly x: number; readonly y: number } | undefined = undefined;
        let frame = 0;
        const hover = (quoteId: string | undefined) => {
            if (quoteId === undefined) root.removeAttribute(PASSAGE_HOVER_ATTRIBUTE);
            else root.setAttribute(PASSAGE_HOVER_ATTRIBUTE, "");
            quoteSourceFocus("passage", quoteId);
        };
        const hoverLater = () => {
            if (frame !== 0) return;
            frame =
                document.defaultView?.requestAnimationFrame(() => {
                    frame = 0;
                    hover(pointer ? quoteSourceAt(root, pointer.x, pointer.y)?.quoteId : undefined);
                }) ?? 0;
        };
        const moved = (event: PointerEvent) => {
            pointer =
                event.buttons === 0 && !fromOverlay(event)
                    ? { x: event.clientX, y: event.clientY }
                    : undefined;
            hoverLater();
        };
        const left = () => {
            pointer = undefined;
            hoverLater();
        };
        // Only a click that leaves nothing selected opens the editor: a drag
        // across the passage is a new selection, and takes the Quote control.
        const clicked = (event: MouseEvent) => {
            if (event.button !== 0 || event.defaultPrevented || fromOverlay(event)) return;
            if (document.getSelection()?.isCollapsed !== true) return;
            if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return;
            quoteSourceAt(root, event.clientX, event.clientY)?.edit();
        };
        root.addEventListener("pointerup", stage);
        root.addEventListener("pointermove", moved);
        root.addEventListener("pointerleave", left);
        root.addEventListener("click", clicked);
        document.addEventListener("keydown", shortcut);
        root.addEventListener("keyup", keyed);
        root.addEventListener("scroll", scrolled, true);
        root.addEventListener("scroll", hoverLater, true);
        document.addEventListener("selectionchange", cleared);
        return () => {
            root.removeEventListener("pointerup", stage);
            root.removeEventListener("pointermove", moved);
            root.removeEventListener("pointerleave", left);
            root.removeEventListener("click", clicked);
            document.removeEventListener("keydown", shortcut);
            root.removeEventListener("keyup", keyed);
            root.removeEventListener("scroll", scrolled, true);
            root.removeEventListener("scroll", hoverLater, true);
            document.removeEventListener("selectionchange", cleared);
            if (frame !== 0) document.defaultView?.cancelAnimationFrame(frame);
            hover(undefined);
        };
    };

    const dismiss = () => {
        replyDirty.current = false;
        setStaged(null);
    };

    const listener = <span hidden ref={listenRef} />;
    if (!root || staged === null) return listener;

    if (staged.phase === "pill") {
        const refusal = staged.refusal;
        const full = refusal !== undefined;
        return (
            <>
                {listener}
                <WindowOverlay>
                    <button
                        aria-disabled={full ? "true" : undefined}
                        aria-keyshortcuts={full ? undefined : MESSAGE_QUOTE_SHORTCUT.aria}
                        className="happy-quote-pill"
                        data-happy-desktop-ui="quote-pill"
                        data-happy-quote-overlay=""
                        onClick={() => {
                            if (full) return;
                            replyDirty.current = false;
                            setStaged({ ...staged, phase: "reply" });
                        }}
                        // Pressing must not take focus, which would clear the
                        // selection it is about to quote.
                        onPointerDown={(event) => event.preventDefault()}
                        ref={(node) => {
                            if (!node) return;
                            quoteOverlayPlace(node, staged.anchor, "above");
                            return escapeLayerRegister(node, "menu", dismiss);
                        }}
                        title={refusal ?? `Quote and reply (${MESSAGE_QUOTE_SHORTCUT.caps})`}
                        type="button"
                    >
                        <Octicon name="quote" size={14} />
                        <span className="happy-quote-pill__label">Quote</span>
                    </button>
                </WindowOverlay>
            </>
        );
    }

    return (
        <>
            {listener}
            <span
                hidden
                ref={() => {
                    if (typeof CSS === "undefined" || !("highlights" in CSS)) return undefined;
                    CSS.highlights.set(QUOTE_HIGHLIGHT, new Highlight(staged.range));
                    return () => {
                        CSS.highlights.delete(QUOTE_HIGHLIGHT);
                    };
                }}
            />
            <QuoteReplyPopover
                anchor={staged.anchor}
                mode="add"
                onCancel={dismiss}
                onDirtyChange={(dirty) => {
                    replyDirty.current = dirty;
                }}
                onSubmit={(comment) => {
                    // A draft being sent takes nothing; the reply waits here.
                    if (props.quoteRefusal?.() !== undefined) return;
                    const id = `quote:${crypto.randomUUID()}`;
                    quoteSourceRegister(id, staged.range);
                    props.onQuote?.({
                        id,
                        text: staged.text,
                        ...(comment.trim().length > 0 ? { comment } : {}),
                        ...(staged.codeBlock ? { codeBlock: true } : {}),
                        ...(staged.language === undefined ? {} : { language: staged.language }),
                    });
                    dismiss();
                    staged.range.startContainer.ownerDocument?.getSelection()?.removeAllRanges();
                }}
                side="below"
            />
        </>
    );
}
