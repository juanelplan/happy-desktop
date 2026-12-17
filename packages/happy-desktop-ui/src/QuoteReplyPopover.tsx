import { useRef } from "react";
import { Button } from "./Button";
import { escapeLayerRegister } from "./escapeLayers";
import {
    quoteOverlayPlace,
    type QuoteAnchor,
    type QuoteOverlaySide,
} from "./quoteOverlayPlacement";
import { Octicon } from "./vectorIcons/VectorIcon";
import { WindowOverlay } from "./WindowOverlay";

export type QuoteReplyPopoverProps = {
    /** The passage, or the quote row, the popover opens beside, in viewport pixels. */
    anchor: QuoteAnchor;
    /** The side it prefers; it takes the other one when it does not fit there. */
    side: QuoteOverlaySide;
    /**
     * `add` replies to a passage still highlighted beside it, so the passage is
     * not repeated. `edit` revises a quote already waiting in the draft, read
     * from wherever the reader has since scrolled to, so it shows the passage.
     */
    mode: "add" | "edit";
    /** The quoted passage, shown in `edit` mode. */
    excerpt?: string;
    /** The reply the editor opens holding. */
    initialComment?: string;
    "data-testid"?: string;
    /** Called with the reply as typed; empty keeps the quote without one. */
    onSubmit: (comment: string) => void;
    /** Closed without a change: Escape, Cancel, or a click elsewhere while untouched. */
    onCancel: () => void;
    /** Removes the quote; offered in `edit` mode. */
    onDelete?: () => void;
    /** Scrolls the transcript to the quoted passage, offered while it is out of view. */
    onReveal?: () => void;
    /** Which way the passage is, for `onReveal`'s arrow. */
    revealSide?: "above" | "below";
    /** Whether the reply differs from what it opened with, as the reader types. */
    onDirtyChange?: (dirty: boolean) => void;
};

/** About seven lines of reply before the field scrolls inside itself. */
const FIELD_MAX_HEIGHT = 152;

/**
 * The compact editor for the reply to one quoted passage. It floats beside its
 * anchor on the window's overlay lane, grows with what is typed up to about
 * seven lines and then scrolls, and keeps its submit control on the last line.
 * Enter submits, Shift+Enter starts a new line, Escape and a click elsewhere
 * close it — a click elsewhere only while nothing has been typed, so a stray
 * click never costs a half-written reply.
 */
export function QuoteReplyPopover(props: QuoteReplyPopoverProps) {
    const initial = props.initialComment ?? "";
    const field = useRef<HTMLTextAreaElement | null>(null);
    const placed = useRef<QuoteOverlaySide | undefined>(undefined);
    const placedFor = useRef<QuoteAnchor | undefined>(undefined);
    const dirty = useRef(false);
    const submit = () => props.onSubmit(field.current?.value ?? initial);

    const place = (node: HTMLElement) => {
        placed.current = quoteOverlayPlace(
            node,
            props.anchor,
            placed.current ?? props.side,
            placed.current !== undefined,
        );
    };
    const fieldFit = (textarea: HTMLTextAreaElement) => {
        textarea.style.height = "auto";
        textarea.style.height = `${String(Math.min(textarea.scrollHeight, FIELD_MAX_HEIGHT))}px`;
    };
    // The field takes the caret once, when it appears. A ref callback runs
    // again whenever its owner re-renders, and a transcript streaming under an
    // open editor must not take the caret back to the end of the reply.
    const fieldRef = (textarea: HTMLTextAreaElement | null) => {
        if (!textarea || field.current === textarea) return;
        field.current = textarea;
        fieldFit(textarea);
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    };
    // Placing is apart from focus. It chooses a side once per anchor; placing
    // again for the same anchor keeps that side, so it moves nothing.
    const popoverRef = (node: HTMLDivElement | null) => {
        if (!node) return;
        if (placedFor.current !== props.anchor) {
            placedFor.current = props.anchor;
            placed.current = undefined;
        }
        place(node);
    };
    // Escape and a click elsewhere, registered apart so a new handler from
    // the owner only swaps the listeners.
    const dismissRef = (mark: HTMLSpanElement | null) => {
        const node = mark?.parentElement;
        if (!node) return;
        const outside = (event: PointerEvent) => {
            if (event.target instanceof Node && node.contains(event.target)) return;
            if (!dirty.current) props.onCancel();
        };
        const escape = escapeLayerRegister(node, "menu", props.onCancel);
        node.ownerDocument.addEventListener("pointerdown", outside, true);
        return () => {
            escape();
            node.ownerDocument.removeEventListener("pointerdown", outside, true);
        };
    };

    return (
        <WindowOverlay>
            <div
                aria-label={props.mode === "add" ? "Reply to quote" : "Edit quote"}
                className="happy-quote-reply"
                data-happy-desktop-ui="quote-reply-popover"
                data-happy-quote-overlay=""
                data-mode={props.mode}
                data-testid={props["data-testid"]}
                onKeyDown={(event) => {
                    if (event.key !== "Tab") return;
                    // Focus goes round the popover rather than out of it.
                    const focusable = [
                        ...event.currentTarget.querySelectorAll<HTMLElement>(
                            "textarea, button:not(:disabled)",
                        ),
                    ];
                    const at = focusable.indexOf(document.activeElement as HTMLElement);
                    const next =
                        (at + (event.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
                    event.preventDefault();
                    focusable[next]?.focus();
                }}
                ref={popoverRef}
                role="dialog"
            >
                <span hidden ref={dismissRef} />
                {props.mode === "edit" && props.excerpt !== undefined ? (
                    <div
                        className="happy-quote-reply__excerpt"
                        data-happy-desktop-ui="quote-reply-excerpt"
                    >
                        <span className="happy-quote-reply__excerpt-icon">
                            <Octicon name="quote" size={12} />
                        </span>
                        <span className="happy-quote-reply__excerpt-text">{props.excerpt}</span>
                    </div>
                ) : null}
                <div className="happy-quote-reply__field" data-happy-desktop-ui="quote-reply-field">
                    <textarea
                        aria-label="Reply"
                        className="happy-quote-reply__textarea"
                        defaultValue={initial}
                        onInput={(event) => {
                            const textarea = event.currentTarget;
                            fieldFit(textarea);
                            const popover = textarea.closest<HTMLElement>(".happy-quote-reply");
                            if (popover) place(popover);
                            const changed = textarea.value !== initial;
                            if (changed !== dirty.current) {
                                dirty.current = changed;
                                props.onDirtyChange?.(changed);
                            }
                        }}
                        onKeyDown={(event) => {
                            if (
                                event.key !== "Enter" ||
                                event.shiftKey ||
                                event.nativeEvent.isComposing
                            )
                                return;
                            event.preventDefault();
                            submit();
                        }}
                        placeholder="Add an optional reply…"
                        ref={fieldRef}
                        rows={1}
                    />
                    {props.mode === "add" ? (
                        <Button onClick={submit} size="small" variant="primary">
                            Quote
                        </Button>
                    ) : null}
                </div>
                {props.mode === "edit" ? (
                    <div
                        className="happy-quote-reply__actions"
                        data-happy-desktop-ui="quote-reply-actions"
                    >
                        <div className="happy-quote-reply__action-group">
                            {props.onReveal ? (
                                <Button
                                    icon={props.revealSide === "below" ? "arrow-down" : "arrow-up"}
                                    onClick={props.onReveal}
                                    size="small"
                                    variant="ghost"
                                >
                                    Show in chat
                                </Button>
                            ) : null}
                            {props.onDelete ? (
                                <Button
                                    icon="trash"
                                    onClick={props.onDelete}
                                    size="small"
                                    variant="ghost"
                                >
                                    Delete
                                </Button>
                            ) : null}
                        </div>
                        <div className="happy-quote-reply__action-group">
                            <Button onClick={props.onCancel} size="small" variant="ghost">
                                Cancel
                            </Button>
                            <Button onClick={submit} size="small" variant="primary">
                                Save
                            </Button>
                        </div>
                    </div>
                ) : null}
            </div>
        </WindowOverlay>
    );
}
