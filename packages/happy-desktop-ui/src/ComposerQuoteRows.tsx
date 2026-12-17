import type { ComposerAttachmentQuote } from "./ComposerAttachmentPreviews";
import { Icon } from "./Icon";
import type { QuoteAnchor } from "./quoteOverlayPlacement";
import { Octicon } from "./vectorIcons/VectorIcon";

export type ComposerQuoteRowsProps = {
    quotes: readonly ComposerAttachmentQuote[];
    /** Opens the reply editor for one quote, over its row. */
    onEdit?: (quoteId: string, anchor: QuoteAnchor) => void;
    onRemove?: (quoteId: string) => void;
    readOnly?: boolean;
};

/**
 * A draft's quotes as rows at the top of the composer, one line each: the
 * start of the passage, "With reply" when the reader answered it, and a
 * remove control. Every quote is readable at a glance without hovering; past
 * about four rows the strip scrolls so the draft below always keeps its room.
 */
export function ComposerQuoteRows(props: ComposerQuoteRowsProps) {
    return (
        <div
            aria-label="Quotes"
            className="happy-composer-quote-rows"
            data-happy-desktop-ui="composer-quote-rows"
            role="list"
        >
            <div className="happy-composer-quote-rows__list">
                {props.quotes.map((quote) => {
                    const excerpt = quote.text.replace(/\s+/gu, " ");
                    return (
                        <div
                            className="happy-composer-quote-rows__row"
                            data-happy-desktop-ui="composer-quote-row"
                            key={quote.id}
                            role="listitem"
                        >
                            <button
                                aria-label={`Quote: ${excerpt}${quote.comment ? ", with reply" : ""}`}
                                className="happy-composer-quote-rows__open"
                                disabled={props.readOnly || !props.onEdit}
                                onClick={(event) => {
                                    const rect = event.currentTarget.getBoundingClientRect();
                                    props.onEdit?.(quote.id, {
                                        top: rect.top,
                                        bottom: rect.bottom,
                                        left: rect.left,
                                        right: rect.right,
                                    });
                                }}
                                type="button"
                            >
                                <span className="happy-composer-quote-rows__icon">
                                    <Octicon name="quote" size={14} />
                                </span>
                                <span
                                    className="happy-composer-quote-rows__text"
                                    data-code={quote.codeBlock ? "" : undefined}
                                >
                                    {excerpt}
                                </span>
                                {quote.comment ? (
                                    <span className="happy-composer-quote-rows__reply">
                                        With reply
                                    </span>
                                ) : null}
                            </button>
                            {props.readOnly || !props.onRemove ? null : (
                                <button
                                    aria-label="Remove quote"
                                    className="happy-composer-quote-rows__remove"
                                    onClick={() => props.onRemove?.(quote.id)}
                                    type="button"
                                >
                                    <Icon name="close" size={12} />
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
