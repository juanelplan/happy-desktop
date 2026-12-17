import { useRef, useState, type CSSProperties } from "react";
import { Button } from "./Button";
import { ComposerAttachmentRemoveButton } from "./ComposerAttachmentRemoveButton";
import {
    ComposerQuoteSourceButton,
    composerQuoteSourceHover,
    type ComposerQuoteSourceAway,
} from "./ComposerQuoteSource";
import { escapeLayerRegister } from "./escapeLayers";
import { FilePathLabel } from "./FilePathLabel";
import { Icon } from "./Icon";
import type { ImageViewerLoadedImage } from "./ImageViewer";
import type { QuoteAnchor } from "./quoteOverlayPlacement";
import { Ionicon, Octicon } from "./vectorIcons/VectorIcon";

export type ComposerAttachmentPreviewKind = "comments" | "file" | "image" | "quotes" | "video";

/** One review note behind a `comments` chip, already said the way it reads. */
export type ComposerAttachmentNote = {
    id: string;
    /** Where the note is attached, such as `line R16` or `this file`. */
    place: string;
    path: string;
    /** Written before the file changed again, so its line has moved. */
    stale?: boolean;
    text: string;
};

/** One passage quoted from the transcript behind a `quotes` attachment. */
export type ComposerAttachmentQuote = {
    id: string;
    text: string;
    /** The reader's reply to this passage. */
    comment?: string;
    codeBlock?: boolean;
};

/**
 * How a draft's quotes are drawn. `chip` is one pill after the other
 * attachments: the start of the passage while there is one quote, how many
 * once there are more, with the quotes listed over it. `inline` and `stacked`
 * are a strip of rows at the top of the composer (`ComposerQuoteRows`), and
 * `pills` one pill per quote in a strip of their own (`ComposerQuotePills`);
 * those leave the attachment strip without its quotes.
 */
export type ComposerQuoteLayout = "chip" | "inline" | "stacked" | "pills";

export type ComposerAttachmentPreview = {
    detail?: string;
    /** It cannot be sent; `detail` says why. */
    failed?: boolean;
    id: string;
    kind: ComposerAttachmentPreviewKind;
    name: string;
    /** What a `comments` chip is carrying, revealed under the pointer. */
    notes?: readonly ComposerAttachmentNote[];
    /** The passages a `quotes` attachment carries, in the order they were quoted. */
    quotes?: readonly ComposerAttachmentQuote[];
    /**
     * How much of the work it waits on before it can be sent is done, 0 to 1,
     * such as a large video being made smaller. Absent once nothing is left.
     */
    progress?: number;
    url?: string;
};

export type ComposerAttachmentPreviewsProps = {
    className?: string;
    "data-testid"?: string;
    items: readonly ComposerAttachmentPreview[];
    /** Opens image or video media in the draft's full-window viewer. */
    onOpen?: (id: string, loadedImage?: ImageViewerLoadedImage) => void;
    onRemove?: (id: string) => void;
    /** Opens the reply editor for one quote, beside the control that asked. */
    onQuoteEdit?: (quoteId: string, anchor: QuoteAnchor) => void;
    /** Drops one quote, leaving the rest. */
    onQuoteRemove?: (quoteId: string) => void;
    /** Tries a failed attachment again; without it a failed one only says why. */
    onRetry?: (id: string) => void;
    readOnly?: boolean;
    style?: CSSProperties;
};

/**
 * Compact draft attachments shown above the composer's text. Media owns the
 * square when a preview URL exists; other files use the same footprint with a
 * document glyph and a bounded name. Review notes have nothing to look at, so
 * they take a pill that says how many are going rather than a preview square.
 */
export function ComposerAttachmentPreviews(props: ComposerAttachmentPreviewsProps) {
    const images = useRef(new Map<string, HTMLImageElement>());
    return (
        <div
            className={["happy-composer-attachments", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="composer-attachments"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.items.map((item) =>
                item.kind === "quotes" ? (
                    <ComposerQuotesChip
                        item={item}
                        key={item.id}
                        onEdit={props.readOnly ? undefined : props.onQuoteEdit}
                        onQuoteRemove={props.readOnly ? undefined : props.onQuoteRemove}
                        onRemove={props.readOnly ? undefined : props.onRemove}
                    />
                ) : (
                    <div
                        aria-label={item.detail ? `${item.name}, ${item.detail}` : item.name}
                        className="happy-composer-attachments__item"
                        data-happy-desktop-ui="composer-attachment"
                        data-kind={item.kind}
                        key={item.id}
                        role="group"
                        // A chip that shows its notes under the pointer has no use
                        // for a native bubble arriving over them a moment later.
                        title={
                            item.kind === "comments"
                                ? undefined
                                : item.detail
                                  ? `${item.name} · ${item.detail}`
                                  : item.name
                        }
                    >
                        {item.kind === "comments" ? (
                            <span
                                className="happy-composer-attachments__comments"
                                data-happy-desktop-ui="composer-attachment-comments"
                            >
                                <Octicon name="comment" size={14} />
                                <span className="happy-composer-attachments__comments-label">
                                    {item.name}
                                </span>
                            </span>
                        ) : item.kind === "image" && item.url ? (
                            <img
                                alt=""
                                className="happy-composer-attachments__media"
                                data-happy-desktop-ui="composer-attachment-image"
                                draggable={false}
                                ref={(element) => {
                                    if (!element) return;
                                    images.current.set(item.id, element);
                                    return () => {
                                        images.current.delete(item.id);
                                    };
                                }}
                                src={item.url}
                            />
                        ) : item.kind === "video" && item.url ? (
                            <video
                                aria-hidden="true"
                                className="happy-composer-attachments__media"
                                data-happy-desktop-ui="composer-attachment-video"
                                muted
                                playsInline
                                preload="metadata"
                                src={item.url}
                            />
                        ) : (
                            <span
                                className="happy-composer-attachments__file"
                                data-happy-desktop-ui="composer-attachment-file"
                            >
                                <Icon name="doc" size={20} />
                                <span className="happy-composer-attachments__name">
                                    {item.name}
                                </span>
                            </span>
                        )}
                        {item.kind === "comments" && item.notes && item.notes.length > 0 ? (
                            <div
                                className="happy-composer-attachments__notes"
                                data-happy-desktop-ui="composer-attachment-notes"
                                role="tooltip"
                            >
                                <div className="happy-composer-attachments__note-list">
                                    {item.notes.map((note) => (
                                        <div
                                            className="happy-composer-attachments__note"
                                            key={note.id}
                                        >
                                            <div className="happy-composer-attachments__note-where">
                                                <Octicon name="file" size={12} />
                                                <FilePathLabel
                                                    className="happy-composer-attachments__note-path"
                                                    path={note.path}
                                                />
                                                <span className="happy-composer-attachments__note-place">
                                                    {note.stale
                                                        ? `${note.place} · moved`
                                                        : note.place}
                                                </span>
                                            </div>
                                            <div className="happy-composer-attachments__note-text">
                                                {note.text}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : null}
                        {item.kind === "video" && item.progress === undefined && !item.failed ? (
                            <span
                                aria-hidden="true"
                                className="happy-composer-attachments__play"
                                data-happy-desktop-ui="composer-attachment-play"
                            >
                                <Icon name="play" size={12} />
                            </span>
                        ) : null}
                        {item.progress !== undefined ? (
                            <span
                                aria-label={item.detail ?? item.name}
                                aria-valuemax={100}
                                aria-valuemin={0}
                                aria-valuenow={Math.round(item.progress * 100)}
                                className="happy-composer-attachments__progress"
                                data-happy-desktop-ui="composer-attachment-progress"
                                role="progressbar"
                                style={
                                    {
                                        "--happy-composer-attachment-progress": String(
                                            Math.min(1, Math.max(0, item.progress)),
                                        ),
                                    } as CSSProperties
                                }
                            >
                                {`${String(Math.round(item.progress * 100))}%`}
                            </span>
                        ) : item.failed && props.onRetry && !props.readOnly ? (
                            <button
                                aria-label={`Retry ${item.name}`}
                                className="happy-composer-attachments__failed happy-composer-attachments__retry"
                                data-happy-desktop-ui="composer-attachment-retry"
                                onClick={() => props.onRetry?.(item.id)}
                                type="button"
                            >
                                <Ionicon name="refresh-outline" size={20} />
                            </button>
                        ) : item.failed ? (
                            <span
                                aria-hidden="true"
                                className="happy-composer-attachments__failed"
                                data-happy-desktop-ui="composer-attachment-failed"
                            >
                                <Icon name="alert" size={20} />
                            </span>
                        ) : null}
                        {(item.kind === "image" || item.kind === "video") &&
                        item.url &&
                        props.onOpen ? (
                            <button
                                aria-label={`Preview ${item.name}`}
                                className="happy-composer-attachments__open"
                                data-happy-desktop-ui="composer-attachment-open"
                                onClick={() => {
                                    const image = images.current.get(item.id);
                                    const loadedImage =
                                        item.url &&
                                        image?.complete &&
                                        image.naturalWidth > 0 &&
                                        image.naturalHeight > 0
                                            ? {
                                                  url: item.url,
                                                  width: image.naturalWidth,
                                                  height: image.naturalHeight,
                                              }
                                            : undefined;
                                    props.onOpen?.(item.id, loadedImage);
                                }}
                                type="button"
                            />
                        ) : null}
                        {!props.readOnly && props.onRemove ? (
                            <ComposerAttachmentRemoveButton
                                name={item.name}
                                onRemove={() => props.onRemove?.(item.id)}
                            />
                        ) : null}
                    </div>
                ),
            )}
        </div>
    );
}

/** Where an editor opened from inside an attachment should float: over its chip. */
export function composerQuoteAnchorOf(element: Element): QuoteAnchor {
    const rect = (
        element.closest(".happy-composer-attachments__item") ?? element
    ).getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
}

/** The widest the chip's list of quotes is drawn. */
const QUOTE_CARD_MAX_WIDTH = 420;

/**
 * Keeps the chip's list inside the composer it opens over: no wider than the
 * composer, and moved back from the chip's left edge as far as it would
 * otherwise run past the composer's right one. Measured when the list is
 * about to show, as the composer's width is the pane's.
 */
function quoteCardFit(item: HTMLElement): void {
    const card = item.querySelector<HTMLElement>(".happy-composer-attachments__quote-card");
    const bound = item.closest('[data-happy-desktop-ui="composer"]') ?? item.parentElement;
    if (!card || !bound) return;
    const frame = bound.getBoundingClientRect();
    const chip = item.getBoundingClientRect();
    card.style.maxWidth = `${String(Math.min(QUOTE_CARD_MAX_WIDTH, frame.width))}px`;
    card.style.left = "0px";
    const over = card.getBoundingClientRect().right - frame.right;
    card.style.left =
        over > 0 ? `${String(-Math.min(over, Math.max(0, chip.left - frame.left)))}px` : "0px";
}

/**
 * The draft's quotes as one chip. While there is one, the chip shows the start
 * of the passage and a mark when it carries a reply; once there are more, how
 * many. The quotes are listed over it under the pointer, and a click holds the
 * list open: then only a click elsewhere, Escape, or the pointer moving away
 * puts it away, never the list growing shorter under a still pointer as quotes
 * are deleted from it.
 */
function ComposerQuotesChip(props: {
    item: ComposerAttachmentPreview;
    onEdit?: (quoteId: string, anchor: QuoteAnchor) => void;
    onQuoteRemove?: (quoteId: string) => void;
    onRemove?: (id: string) => void;
}) {
    const [held, setHeld] = useState(false);
    const [away, setAway] = useState<ComposerQuoteSourceAway | undefined>(undefined);
    const item = props.item;
    const quotes = item.quotes ?? [];
    const only = quotes.length === 1 ? quotes[0] : undefined;
    // Listening only while held: anything that is not a move inside the chip
    // or its list lets go. The pointer must really have moved, so the list
    // shrinking away from where it rests is not taken for leaving.
    const holdRef = (node: HTMLDivElement | null) => {
        if (!node || !held) return undefined;
        const document = node.ownerDocument;
        let last: { x: number; y: number } | undefined = undefined;
        const release = () => setHeld(false);
        const pressed = (event: PointerEvent) => {
            if (!(event.target instanceof Node) || !node.contains(event.target)) release();
        };
        const moved = (event: PointerEvent) => {
            const still = last?.x === event.clientX && last.y === event.clientY;
            last = { x: event.clientX, y: event.clientY };
            if (still) return;
            if (!(event.target instanceof Node) || !node.contains(event.target)) release();
        };
        const escape = escapeLayerRegister(node, "menu", release);
        document.addEventListener("pointerdown", pressed, true);
        document.addEventListener("pointermove", moved, true);
        return () => {
            escape();
            document.removeEventListener("pointerdown", pressed, true);
            document.removeEventListener("pointermove", moved, true);
        };
    };
    return (
        <div
            aria-label={only ? `Quote: ${only.text}` : item.name}
            className="happy-composer-attachments__item"
            data-happy-desktop-ui="composer-attachment"
            data-kind="quotes"
            data-open={held ? "" : undefined}
            onFocus={(event) => quoteCardFit(event.currentTarget)}
            onPointerEnter={(event) => quoteCardFit(event.currentTarget)}
            // Any press inside holds the list, so acting in it never closes it.
            onPointerDown={() => setHeld(true)}
            ref={holdRef}
            role="group"
        >
            <button
                aria-expanded={held}
                aria-haspopup="dialog"
                className="happy-composer-attachments__comments happy-composer-attachments__quotes-toggle"
                data-happy-desktop-ui="composer-attachment-quotes"
                // The chip itself toggles the hold, by pointer or by key.
                onClick={(event) => {
                    if (event.detail === 0) setHeld(!held);
                }}
                onPointerDown={(event) => {
                    event.stopPropagation();
                    setHeld(!held);
                }}
                type="button"
            >
                <Octicon name="quote" size={14} />
                <span
                    className="happy-composer-attachments__comments-label"
                    data-excerpt={only ? "" : undefined}
                >
                    {only ? only.text.replace(/\s+/gu, " ") : item.name}
                </span>
                {only?.comment ? (
                    <span
                        aria-label="With reply"
                        className="happy-composer-attachments__quote-replied"
                        role="img"
                    >
                        <Octicon name="comment" size={12} />
                    </span>
                ) : null}
            </button>
            {quotes.length > 0 ? (
                <div
                    aria-label="Quotes"
                    className="happy-composer-attachments__notes happy-composer-attachments__quote-card"
                    data-happy-desktop-ui="composer-attachment-quote-list"
                    role="dialog"
                    // Where focus goes when the quote that held it is deleted
                    // and no other is left to take it.
                    tabIndex={-1}
                >
                    <ol className="happy-composer-attachments__note-list">
                        {quotes.map((quote, index) => (
                            <li
                                className="happy-composer-attachments__note happy-composer-attachments__quote"
                                data-happy-desktop-ui="composer-attachment-quote"
                                key={quote.id}
                                {...composerQuoteSourceHover(quote.id, setAway)}
                            >
                                <div className="happy-composer-attachments__quote-head">
                                    <span className="happy-composer-attachments__quote-number">
                                        {String(index + 1)}
                                    </span>
                                    <span
                                        className="happy-composer-attachments__quote-text"
                                        data-code={quote.codeBlock ? "" : undefined}
                                    >
                                        {quote.text}
                                    </span>
                                    <span className="happy-composer-attachments__quote-actions">
                                        {away?.quoteId === quote.id ? (
                                            <ComposerQuoteSourceButton
                                                away={away}
                                                onRevealed={() => setAway(undefined)}
                                            />
                                        ) : null}
                                        {props.onEdit ? (
                                            <Button
                                                aria-label={`Edit quote ${String(index + 1)}`}
                                                icon="edit"
                                                iconOnly
                                                onClick={(event) => {
                                                    setHeld(false);
                                                    props.onEdit?.(
                                                        quote.id,
                                                        composerQuoteAnchorOf(event.currentTarget),
                                                    );
                                                }}
                                                size="small"
                                                variant="ghost"
                                            />
                                        ) : null}
                                        {props.onQuoteRemove ? (
                                            <Button
                                                aria-label={`Delete quote ${String(index + 1)}`}
                                                data-quote-action="delete"
                                                icon="trash"
                                                iconOnly
                                                onClick={(event) => {
                                                    // Focus stays in the list, on the quote that
                                                    // takes this one's place, so the list stays up.
                                                    const row = event.currentTarget.closest("li");
                                                    const next =
                                                        row?.nextElementSibling ??
                                                        row?.previousElementSibling;
                                                    (
                                                        next?.querySelector<HTMLElement>(
                                                            '[data-quote-action="delete"]',
                                                        ) ??
                                                        row?.closest<HTMLElement>('[role="dialog"]')
                                                    )?.focus();
                                                    props.onQuoteRemove?.(quote.id);
                                                }}
                                                size="small"
                                                variant="ghost"
                                            />
                                        ) : null}
                                    </span>
                                </div>
                                {quote.comment ? (
                                    <div className="happy-composer-attachments__note-text happy-composer-attachments__quote-comment">
                                        {quote.comment}
                                    </div>
                                ) : null}
                            </li>
                        ))}
                    </ol>
                </div>
            ) : null}
            {props.onRemove ? (
                <ComposerAttachmentRemoveButton
                    name={only ? "quote" : item.name}
                    onRemove={() => props.onRemove?.(item.id)}
                />
            ) : null}
        </div>
    );
}
