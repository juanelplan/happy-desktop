import { Button } from "./Button";
import { quoteSourceFocus, quoteSourceReveal, quoteSourceWhere } from "./quoteSources";

/** Where a pointed-at quote's passage is, when it has scrolled out of view. */
export type ComposerQuoteSourceAway = {
    readonly quoteId: string;
    readonly where: "above" | "below";
};

/**
 * Pointer handlers for one quote in the composer: while it is pointed at, its
 * passage in the transcript is brightened, and `onAway` learns whether the
 * passage has scrolled out of view so the entry can offer to go to it.
 */
export function composerQuoteSourceHover(
    quoteId: string,
    onAway: (away: ComposerQuoteSourceAway | undefined) => void,
) {
    return {
        onPointerEnter: () => {
            quoteSourceFocus("pointer", quoteId);
            const where = quoteSourceWhere(quoteId);
            onAway(where === "above" || where === "below" ? { quoteId, where } : undefined);
        },
        onPointerLeave: () => {
            quoteSourceFocus("pointer", undefined);
            onAway(undefined);
        },
    };
}

/** Scrolls the transcript to a quote's passage, pointing the way it is. */
export function ComposerQuoteSourceButton(props: {
    away: ComposerQuoteSourceAway;
    className?: string;
    onRevealed?: () => void;
}) {
    return (
        <Button
            className={props.className}
            aria-label="Show the quoted passage"
            data-testid="composer-quote-source"
            icon={props.away.where === "above" ? "arrow-up" : "arrow-down"}
            iconOnly
            onClick={() => {
                quoteSourceReveal(props.away.quoteId);
                props.onRevealed?.();
            }}
            size="small"
            title="Show in chat"
            variant="ghost"
        />
    );
}
