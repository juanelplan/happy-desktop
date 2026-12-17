/**
 * Where each quote waiting in a draft came from in the transcript, so the
 * passage can stay marked while the quote waits and be found again from the
 * composer. The passages are DOM ranges, which only the window that drew the
 * transcript can hold, so they live here, keyed by the quote's id, rather than
 * in the draft.
 *
 * Nothing in the transcript's DOM is changed: the marks are CSS Custom
 * Highlights, where the engine has them. A range the transcript has since
 * redrawn under it no longer holds the words it was taken from, and is
 * forgotten without a word.
 */

import type { QuoteAnchor } from "./quoteOverlayPlacement";

/** Every staged passage, softly tinted. */
const STAGED_HIGHLIGHT = "happy-quote-staged";
/** The one passage the reader is pointing at, in the composer or the transcript, brighter. */
const FOCUS_HIGHLIGHT = "happy-quote-focus";

type Source = { readonly range: Range; readonly text: string };

/** Opens the reply editor of one of a draft's quotes, beside its passage. */
export type QuoteSourceEdit = (quoteId: string, anchor: QuoteAnchor) => void;

type Staging = { readonly ids: readonly string[]; readonly onEdit?: QuoteSourceEdit };

const sources = new Map<string, Source>();
/** The quote ids each mounted draft is showing; a passage is marked while any shows it. */
const stagings = new Set<Staging>();
/**
 * What brightens a passage: the pointer on its quote in the composer, the
 * pointer on the passage itself, or its reply editor being open.
 */
const focused: { pointer?: string; passage?: string; editor?: string } = {};

function textOf(value: string): string {
    return value.replace(/\s+/gu, " ").trim();
}

/** The range, while it still holds the words it was taken from. */
function sourceRange(quoteId: string): Range | undefined {
    const source = sources.get(quoteId);
    if (!source) return undefined;
    const range = source.range;
    if (
        range.collapsed ||
        !range.startContainer.isConnected ||
        !range.endContainer.isConnected ||
        textOf(range.toString()) !== source.text
    ) {
        sources.delete(quoteId);
        return undefined;
    }
    return range;
}

function staged(quoteId: string): boolean {
    for (const staging of stagings) if (staging.ids.includes(quoteId)) return true;
    return false;
}

function paint(): void {
    if (typeof CSS === "undefined" || !("highlights" in CSS)) return;
    const ranges = [...sources.keys()]
        .filter(staged)
        .map(sourceRange)
        .filter((range): range is Range => range !== undefined);
    if (ranges.length === 0) CSS.highlights.delete(STAGED_HIGHLIGHT);
    else CSS.highlights.set(STAGED_HIGHLIGHT, new Highlight(...ranges));
    const id = focused.pointer ?? focused.passage ?? focused.editor;
    const focus = id !== undefined && staged(id) ? sourceRange(id) : undefined;
    if (focus === undefined) {
        CSS.highlights.delete(FOCUS_HIGHLIGHT);
        return;
    }
    const highlight = new Highlight(focus);
    highlight.priority = 1;
    CSS.highlights.set(FOCUS_HIGHLIGHT, highlight);
}

/** Remembers where a quote was taken from; `range` is kept as given, so pass a copy. */
export function quoteSourceRegister(quoteId: string, range: Range): void {
    sources.set(quoteId, { range, text: textOf(range.toString()) });
    paint();
}

/**
 * Marks the passages of the quotes a draft is showing, until the returned
 * cleanup. A quote sent or removed leaves the list, and its mark goes with it.
 * With `onEdit`, a click on one of the passages opens that quote's editor.
 */
export function quoteSourcesStage(
    quoteIds: readonly string[],
    onEdit?: QuoteSourceEdit,
): () => void {
    const ids = [...quoteIds];
    const staging: Staging = { ids, ...(onEdit ? { onEdit } : {}) };
    stagings.add(staging);
    paint();
    return () => {
        stagings.delete(staging);
        paint();
        // Gone from every draft, a passage has nothing left to be found for.
        // Asked once the commit is over, when a draft that only changed its
        // list has staged the new one.
        queueMicrotask(() => {
            for (const id of ids) if (!staged(id)) sources.delete(id);
        });
    };
}

/**
 * Brightens one staged passage while the reader points at its quote or at the
 * passage itself, or while its reply editor is open; `undefined` lets go. The
 * pointer wins over the editor, so pointing at another quote with an editor
 * open shows that one.
 */
export function quoteSourceFocus(
    by: "editor" | "passage" | "pointer",
    quoteId: string | undefined,
): void {
    if (focused[by] === quoteId) return;
    focused[by] = quoteId;
    paint();
}

function scrollportOf(element: Element): Element | undefined {
    for (let node = element.parentElement; node; node = node.parentElement) {
        const overflow = getComputedStyle(node).overflowY;
        if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight)
            return node;
    }
    return undefined;
}

function elementOf(node: Node): Element | null {
    return node instanceof Element ? node : node.parentElement;
}

/**
 * Where a quote's passage is against what its transcript is showing: in view,
 * scrolled away above or below, or `undefined` when it cannot be found.
 */
export function quoteSourceWhere(quoteId: string): "above" | "below" | "visible" | undefined {
    const range = sourceRange(quoteId);
    const element = range ? elementOf(range.startContainer) : null;
    if (!range || !element) return undefined;
    const rect = range.getBoundingClientRect();
    const port = scrollportOf(element);
    const view = port
        ? port.getBoundingClientRect()
        : { top: 0, bottom: element.ownerDocument.defaultView?.innerHeight ?? 0 };
    if (rect.bottom <= view.top) return "above";
    if (rect.top >= view.bottom) return "below";
    return "visible";
}

/** Scrolls the transcript to a quote's passage, at the reader's asking. */
export function quoteSourceReveal(quoteId: string): void {
    const range = sourceRange(quoteId);
    const element = range ? elementOf(range.startContainer) : null;
    element?.scrollIntoView({ block: "center", behavior: "smooth" });
}

/** The boxes of the words a range holds, without the empty ends of the blocks it spans. */
function textRects(range: Range): DOMRect[] {
    const root = range.commonAncestorContainer;
    const document = root.ownerDocument;
    if (root.nodeType === Node.TEXT_NODE || !document) return [...range.getClientRects()];
    const rects: DOMRect[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const part = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!range.intersectsNode(node)) continue;
        part.selectNodeContents(node);
        if (node === range.startContainer) part.setStart(node, range.startOffset);
        if (node === range.endContainer) part.setEnd(node, range.endOffset);
        rects.push(...part.getClientRects());
    }
    return rects;
}

/** A staged passage the reader can open the editor of, found under the pointer. */
export type QuoteSourceHit = {
    readonly quoteId: string;
    /** Opens its quote's editor under the passage. */
    readonly edit: () => void;
};

/**
 * The staged passage drawn under a point of the viewport inside `root`, when
 * the draft showing its quote can open the quote's editor. Read from where the
 * engine lays the words out now, so nothing in the transcript is changed.
 */
export function quoteSourceAt(root: Node, x: number, y: number): QuoteSourceHit | undefined {
    for (const staging of stagings) {
        const onEdit = staging.onEdit;
        if (!onEdit) continue;
        for (const quoteId of staging.ids) {
            const range = sourceRange(quoteId);
            if (!range || !root.contains(range.commonAncestorContainer)) continue;
            const hit = textRects(range).some(
                (rect) => x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom,
            );
            if (!hit) continue;
            return {
                quoteId,
                edit: () => {
                    const rect = range.getBoundingClientRect();
                    onEdit(quoteId, {
                        top: rect.top,
                        bottom: rect.bottom,
                        left: rect.left,
                        right: rect.right,
                    });
                },
            };
        }
    }
    return undefined;
}
