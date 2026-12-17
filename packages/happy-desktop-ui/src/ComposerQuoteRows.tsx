import { useState } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import type { QuoteAnchor } from "./quoteOverlayPlacement";
import { quoteSourceFocus, quoteSourceReveal, quoteSourceWhere } from "./quoteSources";
import { Octicon } from "./vectorIcons/VectorIcon";

/** One passage quoted from the transcript, waiting in a draft. */
export type ComposerQuote = {
    id: string;
    text: string;
    /** The reader's reply to this passage. */
    comment?: string;
    codeBlock?: boolean;
};

export type ComposerQuoteRowsProps = {
    quotes: readonly ComposerQuote[];
    /** Opens the reply editor for one quote, over its row. */
    onEdit?: (quoteId: string, anchor: QuoteAnchor) => void;
    onRemove?: (quoteId: string) => void;
    readOnly?: boolean;
};

/**
 * A draft's quotes as rows at the top of the composer. A quote with a reply
 * takes two lines, the passage over the reply; one without takes a single
 * line. What the reader said about each passage is what they wrote the quote
 * for, so the reply reads in the primary colour and the passage, there only to
 * say which words it is about, stays muted and short. Past about three rows
 * the strip scrolls, so the draft below always keeps its room.
 */
export function ComposerQuoteRows(props: ComposerQuoteRowsProps) {
    // The pointed-at quote whose passage has scrolled out of view, and which
    // way it went, so its row can offer to go to it.
    const [away, setAway] = useState<
        { readonly quoteId: string; readonly where: "above" | "below" } | undefined
    >(undefined);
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
                    const reply = quote.comment?.replace(/\s+/gu, " ");
                    return (
                        <div
                            className="happy-composer-quote-rows__row"
                            data-happy-desktop-ui="composer-quote-row"
                            data-away={away?.quoteId === quote.id ? "" : undefined}
                            data-replied={reply ? "" : undefined}
                            key={quote.id}
                            onPointerEnter={() => {
                                // Its passage in the transcript brightens while it is pointed at.
                                quoteSourceFocus("pointer", quote.id);
                                const where = quoteSourceWhere(quote.id);
                                setAway(
                                    where === "above" || where === "below"
                                        ? { quoteId: quote.id, where }
                                        : undefined,
                                );
                            }}
                            onPointerLeave={() => {
                                quoteSourceFocus("pointer", undefined);
                                setAway(undefined);
                            }}
                            role="listitem"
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
                                        <span className="happy-composer-quote-rows__reply">
                                            {reply}
                                        </span>
                                    ) : null}
                                </span>
                            </button>
                            {away?.quoteId === quote.id ? (
                                <Button
                                    aria-label="Show the quoted passage"
                                    className="happy-composer-quote-rows__source"
                                    icon={away.where === "above" ? "arrow-up" : "arrow-down"}
                                    iconOnly
                                    onClick={() => {
                                        quoteSourceReveal(quote.id);
                                        setAway(undefined);
                                    }}
                                    size="small"
                                    title="Show in chat"
                                    variant="ghost"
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
