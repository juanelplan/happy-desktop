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

/** Every staged passage, softly tinted. */
const STAGED_HIGHLIGHT = "happy-quote-staged";
/** The one passage the reader is pointing at in the composer, brighter. */
const FOCUS_HIGHLIGHT = "happy-quote-focus";

type Source = { readonly range: Range; readonly text: string };

const sources = new Map<string, Source>();
/** The quote ids each mounted draft is showing; a passage is marked while any shows it. */
const stagings = new Set<readonly string[]>();
/** What brightens a passage: the pointer on its quote, or its reply editor being open. */
const focused: { pointer?: string; editor?: string } = {};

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
    for (const ids of stagings) if (ids.includes(quoteId)) return true;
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
    const id = focused.pointer ?? focused.editor;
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
 */
export function quoteSourcesStage(quoteIds: readonly string[]): () => void {
    const ids = [...quoteIds];
    stagings.add(ids);
    paint();
    return () => {
        stagings.delete(ids);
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
 * Brightens one staged passage while the reader points at its quote, or while
 * its reply editor is open; `undefined` lets go. The pointer wins over the
 * editor, so pointing at another quote with an editor open shows that one.
 */
export function quoteSourceFocus(by: "editor" | "pointer", quoteId: string | undefined): void {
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
