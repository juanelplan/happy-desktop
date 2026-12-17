import { useState } from "react";
import { composerQuoteAnchorOf, type ComposerAttachmentQuote } from "./ComposerAttachmentPreviews";
import { ComposerAttachmentRemoveButton } from "./ComposerAttachmentRemoveButton";
import {
    ComposerQuoteSourceButton,
    composerQuoteSourceHover,
    type ComposerQuoteSourceAway,
} from "./ComposerQuoteSource";
import { quoteOverlayPlace, type QuoteAnchor } from "./quoteOverlayPlacement";
import { Octicon } from "./vectorIcons/VectorIcon";
import { WindowOverlay } from "./WindowOverlay";

export type ComposerQuotePillsProps = {
    quotes: readonly ComposerAttachmentQuote[];
    /** Opens the reply editor for one quote, over its pill. */
    onEdit?: (quoteId: string, anchor: QuoteAnchor) => void;
    onRemove?: (quoteId: string) => void;
    readOnly?: boolean;
};

/**
 * A draft's quotes as one pill each, in a strip of their own at the top of
 * the composer: the start of the passage and a mark when it carries a reply.
 * Under the pointer the whole of both shows over the pill, and taking the
 * pill opens the reply editor. Past about three rows the strip scrolls; what
 * floats over a pill is drawn on the window's overlay lane, so the strip's
 * edge never cuts it.
 */
export function ComposerQuotePills(props: ComposerQuotePillsProps) {
    const [pointed, setPointed] = useState<{
        readonly quote: ComposerAttachmentQuote;
        readonly anchor: QuoteAnchor;
    } | null>(null);
    const [away, setAway] = useState<ComposerQuoteSourceAway | undefined>(undefined);
    const preview =
        pointed === null ? undefined : props.quotes.find((quote) => quote.id === pointed.quote.id);
    return (
        <div
            aria-label="Quotes"
            className="happy-composer-quote-pills"
            role="group"
            data-happy-desktop-ui="composer-quote-pills"
            // What floats over a pill belongs where the pill was.
            onScroll={() => setPointed(null)}
        >
            <div className="happy-composer-quote-pills__list" role="list">
                {props.quotes.map((quote) => {
                    const excerpt = quote.text.replace(/\s+/gu, " ");
                    const hover = composerQuoteSourceHover(quote.id, setAway);
                    return (
                        <div
                            aria-label={`Quote: ${excerpt}`}
                            className="happy-composer-attachments__item"
                            data-happy-desktop-ui="composer-attachment"
                            data-kind="quote"
                            key={quote.id}
                            data-away={away?.quoteId === quote.id ? "" : undefined}
                            onPointerEnter={(event) => {
                                hover.onPointerEnter();
                                setPointed({
                                    quote,
                                    anchor: composerQuoteAnchorOf(event.currentTarget),
                                });
                            }}
                            onPointerLeave={() => {
                                hover.onPointerLeave();
                                setPointed(null);
                            }}
                            role="listitem"
                        >
                            <button
                                className="happy-composer-attachments__comments happy-composer-attachments__quote-pill"
                                data-happy-desktop-ui="composer-attachment-quote"
                                disabled={props.readOnly || !props.onEdit}
                                onClick={(event) => {
                                    setPointed(null);
                                    props.onEdit?.(
                                        quote.id,
                                        composerQuoteAnchorOf(event.currentTarget),
                                    );
                                }}
                                type="button"
                            >
                                <span className="happy-composer-attachments__quote-glyph">
                                    <Octicon name="quote" size={14} />
                                </span>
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
                            {/* Over the pill's own glyph, so offering it widens nothing. */}
                            {away?.quoteId === quote.id ? (
                                <ComposerQuoteSourceButton
                                    away={away}
                                    className="happy-composer-attachments__quote-source"
                                    onRevealed={() => setAway(undefined)}
                                />
                            ) : null}
                            {props.readOnly || !props.onRemove ? null : (
                                <ComposerAttachmentRemoveButton
                                    name="quote"
                                    onRemove={() => props.onRemove?.(quote.id)}
                                />
                            )}
                        </div>
                    );
                })}
            </div>
            {pointed !== null && preview ? (
                <WindowOverlay>
                    <div
                        className="happy-composer-quote-preview"
                        data-happy-desktop-ui="composer-attachment-quote-preview"
                        ref={(node) => {
                            if (node) quoteOverlayPlace(node, pointed.anchor, "above");
                        }}
                        role="tooltip"
                    >
                        <div
                            className="happy-composer-attachments__quote-text"
                            data-code={preview.codeBlock ? "" : undefined}
                            data-full=""
                        >
                            {preview.text}
                        </div>
                        {preview.comment ? (
                            <div className="happy-composer-attachments__note-text">
                                {preview.comment}
                            </div>
                        ) : null}
                    </div>
                </WindowOverlay>
            ) : null}
        </div>
    );
}
