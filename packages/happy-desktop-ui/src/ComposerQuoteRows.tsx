import { useState } from "react";
import type { ComposerAttachmentQuote } from "./ComposerAttachmentPreviews";
import {
    ComposerQuoteSourceButton,
    composerQuoteSourceHover,
    type ComposerQuoteSourceAway,
} from "./ComposerQuoteSource";
import { Icon } from "./Icon";
import type { QuoteAnchor } from "./quoteOverlayPlacement";
import { Octicon } from "./vectorIcons/VectorIcon";

export type ComposerQuoteRowsProps = {
    quotes: readonly ComposerAttachmentQuote[];
    /**
     * `inline` keeps each quote to one 32px line: the start of the passage,
     * then the reader's reply beside it, half the line each. `stacked` gives a quote with a reply
     * two lines, the passage over the reply, and one without a single line.
     */
    variant: "inline" | "stacked";
    /** Opens the reply editor for one quote, over its row. */
    onEdit?: (quoteId: string, anchor: QuoteAnchor) => void;
    onRemove?: (quoteId: string) => void;
    readOnly?: boolean;
};

/**
 * A draft's quotes as rows at the top of the composer. What the reader said
 * about each passage is what they wrote the quote for, so the reply reads in
 * the primary colour and the passage, there only to say which words it is
 * about, stays muted and short. Past about three rows the strip scrolls, so
 * the draft below always keeps its room.
 */
export function ComposerQuoteRows(props: ComposerQuoteRowsProps) {
    const [away, setAway] = useState<ComposerQuoteSourceAway | undefined>(undefined);
    return (
        <div
            aria-label="Quotes"
            className="happy-composer-quote-rows"
            data-happy-desktop-ui="composer-quote-rows"
            data-variant={props.variant}
            role="list"
        >
            <div className="happy-composer-quote-rows__list">
                {props.quotes.map((quote) => {
                    const excerpt = quote.text.replace(/\s+/gu, " ");
                    const reply = quote.comment?.replace(/\s+/gu, " ");
                    return (
                        <div
                            className="happy-composer-quote-rows__row"
                            data-happy-desktop-ui="composer-quote-row"
                            data-away={away?.quoteId === quote.id ? "" : undefined}
                            data-replied={reply ? "" : undefined}
                            key={quote.id}
                            role="listitem"
                            {...composerQuoteSourceHover(quote.id, setAway)}
                        >
                            <button
                                aria-label={`Quote: ${excerpt}${reply ? `. Reply: ${reply}` : ""}`}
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
                                <span className="happy-composer-quote-rows__body">
                                    <span
                                        className="happy-composer-quote-rows__text"
                                        data-code={quote.codeBlock ? "" : undefined}
                                    >
                                        {excerpt}
                                    </span>
                                    {reply ? (
                                        <>
                                            <span
                                                aria-hidden="true"
                                                className="happy-composer-quote-rows__separator"
                                            />
                                            <span className="happy-composer-quote-rows__reply">
                                                {reply}
                                            </span>
                                        </>
                                    ) : null}
                                </span>
                            </button>
                            {away?.quoteId === quote.id ? (
                                <ComposerQuoteSourceButton
                                    away={away}
                                    className="happy-composer-quote-rows__source"
                                    onRevealed={() => setAway(undefined)}
                                />
                            ) : null}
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
