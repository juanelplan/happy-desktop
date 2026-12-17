import { useState, useSyncExternalStore } from "react";
import {
    COMPOSER_QUOTE_MAX_COUNT,
    composerStoreCreate,
    happyAgentQuotesTextAppend,
    type ComposerStore,
} from "happy-desktop-state";
import { AgentTraceRow } from "../../src/AgentTraceRow";
import type { ComposerQuoteLayout } from "../../src/ComposerAttachmentPreviews";
import { ConversationDock } from "../../src/ConversationDock";
import { Message } from "../../src/Message";
import { MessageQuoteSelection } from "../../src/MessageQuoteSelection";
import { SegmentedControl } from "../../src/SegmentedControl";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-405";

const agentAnswer = `The quote flow has three parts, and only the last one differs between the options:

1. **Select** words inside one message. A selection that crosses into another message, or into a tool call, offers nothing.
2. **Quote** them from the pill that appears over the selection, and write an optional reply.
3. **Send**: every quote goes out as a Markdown blockquote with its reply under it.

The serializer is one pure function on the shared send path:

\`\`\`ts
export function happyAgentQuotesTextAppend(text: string, attachments: readonly ComposerAttachment[]) {
    const blocks = quotes.map((quote) => quoteBlock(quote));
    return text.trim().length === 0 ? blocks.join("\\n\\n") : \`\${blocks.join("\\n\\n")}\\n\\n\${text}\`;
}
\`\`\`

Local and Happy Cloud conversations both read plain Markdown, so neither needs anything new.`;

const followUp = `Two things to check before this ships:

- A reply must stand a blank line below its quote. Without it CommonMark reads the reply as part of the quote.
- Long replies should grow the editor to about seven lines and then scroll inside it, with the button still on the last line.`;

const STORE_ID = "blueprint-quote-reply";

function storeCreate(): ComposerStore {
    let store: ComposerStore | undefined = undefined;
    store = composerStoreCreate(STORE_ID, {
        // A blueprint has no server: a send is confirmed at once, as a good
        // connection would.
        output: (event) => {
            if (event.type === "textSubmitted")
                queueMicrotask(() =>
                    store?.getState().composerInput({
                        type: "submissionConfirmed",
                        revision: event.revision,
                    }),
                );
        },
    });
    return store;
}

/**
 * The quote flow end to end against a real composer store: select a passage
 * in the transcript, take the Quote pill, reply, and see the quote wait in the
 * composer in one of the three layouts, beside the exact Markdown a send would
 * carry.
 */
export function QuoteReplyPage() {
    const [store] = useState(storeCreate);
    const [layout, setLayout] = useState<ComposerQuoteLayout>("chip");
    const [transcript, setTranscript] = useState<HTMLElement | null>(null);
    const [sent, setSent] = useState<string | undefined>(undefined);
    const composer = useSyncExternalStore(store.subscribe, store.getState, store.getState);
    const markdown = happyAgentQuotesTextAppend(composer.text, composer.attachments);
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="Quote a passage of a message with an optional reply: select inside one message body, take the Quote pill, reply in the compact editor, and send the quotes as Markdown blockquotes. Three composer layouts share one state model and one serializer."
            title="Quote reply"
            width={1240}
        >
            <Specimen
                detail="select text in a message · Quote · Enter sends the reply, Shift+Enter breaks lines · tool calls and cross-message selections are ignored"
                label="Interactive"
                number="01"
                stage="app"
            >
                <div style={{ display: "flex", gap: "24px", alignItems: "flex-start" }}>
                    <div
                        ref={setTranscript}
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            width: "720px",
                            height: "760px",
                            background: "var(--surface)",
                            border: "1px solid var(--divider)",
                            borderRadius: "var(--happy-radius-md)",
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                flex: "1 1 auto",
                                flexDirection: "column",
                                minHeight: 0,
                                overflowY: "auto",
                            }}
                        >
                            <div
                                style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "16px",
                                    padding: "16px",
                                }}
                            >
                                <Message
                                    author="Wooty"
                                    body="How would inline quote-reply work in the composer? Keep it small."
                                    bodyFormat="plain"
                                    own
                                    time="21:40"
                                />
                                <AgentTraceRow
                                    detail="packages/happy-desktop-ui/src/ComposerAttachmentPreviews.tsx"
                                    entryCount={1}
                                    kind="tool"
                                    status="complete"
                                    title="Read ComposerAttachmentPreviews.tsx"
                                    variant="row"
                                />
                                <Message
                                    agent
                                    author="Happy Agent"
                                    body={agentAnswer}
                                    initials="HA"
                                    time="21:41"
                                />
                                <Message
                                    agent
                                    author="Happy Agent"
                                    body={followUp}
                                    grouped
                                    initials="HA"
                                    time="21:41"
                                />
                            </div>
                        </div>
                        <ConversationDock
                            composer={composer}
                            composerQuoteLayout={layout}
                            onComposerAttachmentRemove={(id) =>
                                store.getState().attachmentRemove(id)
                            }
                            onComposerQuoteCommentUpdate={(id, comment) =>
                                store.getState().quoteCommentUpdate(id, comment)
                            }
                            onComposerQuoteRemove={(id) => store.getState().quoteRemove(id)}
                            onComposerSend={() => {
                                setSent(markdown);
                                store.getState().textSubmit();
                            }}
                            onComposerValueChange={(value) => store.getState().textUpdate(value)}
                        />
                    </div>
                    <MessageQuoteSelection
                        onQuote={(capture) =>
                            store.getState().quoteAdd({
                                ...capture,
                                id: `quote:${crypto.randomUUID()}`,
                            })
                        }
                        quotesFull={() =>
                            store
                                .getState()
                                .attachments.some(
                                    (attachment) =>
                                        attachment.kind === "messageQuotes" &&
                                        attachment.quotes.length >= COMPOSER_QUOTE_MAX_COUNT,
                                )
                        }
                        root={transcript}
                    />
                    <div
                        style={{
                            display: "flex",
                            flex: "1 1 auto",
                            flexDirection: "column",
                            gap: "16px",
                            minWidth: 0,
                        }}
                    >
                        <SegmentedControl
                            aria-label="Composer layout"
                            onChange={(value) => setLayout(value as ComposerQuoteLayout)}
                            segments={[
                                { value: "chip", label: "A · One chip" },
                                { value: "rows", label: "B · Rows" },
                                { value: "pills", label: "C · Pills" },
                            ]}
                            value={layout}
                        />
                        <MarkdownPane label="Would send" text={markdown} />
                        {sent === undefined ? null : <MarkdownPane label="Last sent" text={sent} />}
                    </div>
                </div>
            </Specimen>
        </ComponentPage>
    );
}

function MarkdownPane(props: { label: string; text: string }) {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 }}>
            <strong style={{ color: "var(--text)", fontSize: "13px" }}>{props.label}</strong>
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    minHeight: "120px",
                    maxHeight: "300px",
                    overflow: "auto",
                    background: "var(--surface)",
                    border: "1px solid var(--divider)",
                    borderRadius: "var(--happy-radius-sm)",
                }}
            >
                <pre
                    style={{
                        margin: 0,
                        padding: "12px",
                        color: "var(--text)",
                        fontFamily: "var(--happy-font-mono)",
                        fontSize: "12px",
                        lineHeight: "18px",
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                    }}
                >
                    {props.text.length === 0 ? "(empty)" : props.text}
                </pre>
            </div>
        </div>
    );
}
