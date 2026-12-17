import { Fragment, useRef, type CSSProperties } from "react";
import { Button } from "./Button";
import { ComposerAttachmentRemoveButton } from "./ComposerAttachmentRemoveButton";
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
 * How a draft's quotes are drawn: `chip`, one pill saying how many with the
 * quotes listed under it; `pills`, one pill per quote; `rows`, a strip of
 * quote rows at the top of the composer (drawn by `ComposerQuoteRows`, so the
 * attachment strip leaves the quotes out).
 */
export type ComposerQuoteLayout = "chip" | "pills" | "rows";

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
    /** How quotes are drawn; `chip` when absent. */
    quoteLayout?: ComposerQuoteLayout;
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
    const layout = props.quoteLayout ?? "chip";
    return (
        <div
            className={["happy-composer-attachments", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="composer-attachments"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.items.map((item) =>
                item.kind === "quotes" && layout !== "chip" ? (
                    <Fragment key={item.id}>
                        {layout === "pills"
                            ? (item.quotes ?? []).map((quote) => (
                                  <ComposerQuotePill
                                      key={quote.id}
                                      onEdit={props.readOnly ? undefined : props.onQuoteEdit}
                                      onRemove={props.readOnly ? undefined : props.onQuoteRemove}
                                      quote={quote}
                                  />
                              ))
                            : null}
                    </Fragment>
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
                            item.kind === "comments" || item.kind === "quotes"
                                ? undefined
                                : item.detail
                                  ? `${item.name} · ${item.detail}`
                                  : item.name
                        }
                    >
                        {item.kind === "quotes" ? (
                            // A button, so a click holds the list open (it is shown
                            // while focus is inside the chip) as well as hovering.
                            <button
                                aria-haspopup="dialog"
                                className="happy-composer-attachments__comments happy-composer-attachments__quotes-toggle"
                                data-happy-desktop-ui="composer-attachment-quotes"
                                type="button"
                            >
                                <Octicon name="quote" size={14} />
                                <span className="happy-composer-attachments__comments-label">
                                    {item.name}
                                </span>
                            </button>
                        ) : item.kind === "comments" ? (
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
                        {item.kind === "quotes" && item.quotes && item.quotes.length > 0 ? (
                            <div
                                aria-label="Quotes"
                                className="happy-composer-attachments__notes happy-composer-attachments__quote-card"
                                data-happy-desktop-ui="composer-attachment-quote-list"
                                role="dialog"
                            >
                                <ol className="happy-composer-attachments__note-list">
                                    {item.quotes.map((quote, index) => (
                                        <li
                                            className="happy-composer-attachments__note happy-composer-attachments__quote"
                                            key={quote.id}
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
                                                {props.readOnly ? null : (
                                                    <span className="happy-composer-attachments__quote-actions">
                                                        {props.onQuoteEdit ? (
                                                            <Button
                                                                aria-label={`Edit quote ${String(index + 1)}`}
                                                                icon="edit"
                                                                iconOnly
                                                                onClick={(event) =>
                                                                    props.onQuoteEdit?.(
                                                                        quote.id,
                                                                        quoteAnchorOf(
                                                                            event.currentTarget,
                                                                        ),
                                                                    )
                                                                }
                                                                size="small"
                                                                variant="ghost"
                                                            />
                                                        ) : null}
                                                        {props.onQuoteRemove ? (
                                                            <Button
                                                                aria-label={`Delete quote ${String(index + 1)}`}
                                                                icon="trash"
                                                                iconOnly
                                                                onClick={() =>
                                                                    props.onQuoteRemove?.(quote.id)
                                                                }
                                                                size="small"
                                                                variant="ghost"
                                                            />
                                                        ) : null}
                                                    </span>
                                                )}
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
function quoteAnchorOf(element: Element): QuoteAnchor {
    const rect = (
        element.closest(".happy-composer-attachments__item") ?? element
    ).getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
}

/**
 * One quote as its own pill: the start of the passage, a mark when it carries
 * a reply, and the whole of both under the pointer. Taking the pill opens the
 * reply editor.
 */
function ComposerQuotePill(props: {
    quote: ComposerAttachmentQuote;
    onEdit?: (quoteId: string, anchor: QuoteAnchor) => void;
    onRemove?: (quoteId: string) => void;
}) {
    const quote = props.quote;
    const excerpt = quote.text.replace(/\s+/gu, " ");
    return (
        <div
            aria-label={`Quote: ${excerpt}`}
            className="happy-composer-attachments__item"
            data-happy-desktop-ui="composer-attachment"
            data-kind="quote"
            role="group"
        >
            <button
                className="happy-composer-attachments__comments happy-composer-attachments__quote-pill"
                data-happy-desktop-ui="composer-attachment-quote"
                disabled={!props.onEdit}
                onClick={(event) => props.onEdit?.(quote.id, quoteAnchorOf(event.currentTarget))}
                type="button"
            >
                <Octicon name="quote" size={14} />
                <span className="happy-composer-attachments__comments-label happy-composer-attachments__quote-excerpt">
                    {excerpt}
                </span>
                {quote.comment ? (
                    <span
                        aria-label="With reply"
                        className="happy-composer-attachments__quote-replied"
                        role="img"
                    >
                        <Octicon name="comment" size={12} />
                    </span>
                ) : null}
            </button>
            <div
                className="happy-composer-attachments__notes"
                data-happy-desktop-ui="composer-attachment-quote-preview"
                role="tooltip"
            >
                <div className="happy-composer-attachments__note-list">
                    <div className="happy-composer-attachments__note">
                        <div
                            className="happy-composer-attachments__quote-text"
                            data-code={quote.codeBlock ? "" : undefined}
                            data-full=""
                        >
                            {quote.text}
                        </div>
                        {quote.comment ? (
                            <div className="happy-composer-attachments__note-text happy-composer-attachments__quote-comment">
                                {quote.comment}
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
            {props.onRemove ? (
                <ComposerAttachmentRemoveButton
                    name="quote"
                    onRemove={() => props.onRemove?.(quote.id)}
                />
            ) : null}
        </div>
    );
}
