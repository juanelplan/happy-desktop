import { useState, useSyncExternalStore } from "react";
import {
    COMPOSER_MESSAGE_QUOTES_ATTACHMENT_ID,
    composerQuoteRefusal,
    composerStoreCreate,
    happyAgentQuotesTextAppend,
    type ComposerAttachment,
    type ComposerStore,
} from "happy-desktop-state";
import { AgentTraceRow } from "../../src/AgentTraceRow";
import { ConversationDock } from "../../src/ConversationDock";
import { plainTextMessageFixtures } from "../../src/fixtures/plainTextMessages";
import { Message } from "../../src/Message";
import { MESSAGE_QUOTE_SHORTCUT, MessageQuoteSelection } from "../../src/MessageQuoteSelection";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-408";

const agentAnswer = `The quote flow has three parts:

1. **Select** words inside one message. A selection that crosses into another message, or into a tool call, offers nothing.
2. **Quote** them from the pill that appears over the selection, and write an optional reply.
3. **Send**: every quote goes out as a Markdown blockquote with its reply under it.

The serializer is one pure function on the shared send path:

\`\`\`ts
function quotesAppend(
    text: string,
    quotes: readonly Quote[],
) {
    const out = quotes.map(quoteBlock);
    return [...out, text]
        .filter(Boolean)
        .join("\\n\\n");
}
\`\`\`

Local and Happy Cloud conversations both read plain Markdown, so neither needs anything new.`;

const followUp = `Two things to check before this ships:

- A reply must stand a blank line below its quote. Without it CommonMark reads the reply as part of the quote.
- Long replies should grow the editor to about seven lines and then scroll inside it, with the button still on the last line.`;

const noop = () => undefined;

/** The pane widths quotes are judged at: a full chat, and a split pane or small window. */
const PANE_WIDTHS = { wide: 720, narrow: 420 } as const;

/** A draft with more quotes than the strip shows, beside files and review notes. */
const WAITING_ATTACHMENTS: readonly ComposerAttachment[] = [
    {
        kind: "workspaceFile",
        id: "waiting:pdf",
        name: "quote-reply-spec.pdf",
        size: 184_320,
        mediaType: "application/pdf",
        file: new File([""], "quote-reply-spec.pdf", { type: "application/pdf" }),
    },
    {
        kind: "reviewComments",
        id: "waiting:review",
        comments: [
            {
                path: "packages/happy-desktop-ui/src/ComposerQuoteRows.tsx",
                lineNumber: 42,
                side: "additions",
                text: "Keep the reply in the primary colour.",
                stale: false,
            },
        ],
    },
    {
        kind: "messageQuotes",
        id: COMPOSER_MESSAGE_QUOTES_ATTACHMENT_ID,
        quotes: [
            {
                id: "w1",
                text: "Select words inside one message.",
                comment: "Can a selection start in the author line?",
            },
            {
                id: "w2",
                text: "const out = quotes.map(quoteBlock);",
                codeBlock: true,
                language: "ts",
                comment: "Why map and not flatMap?",
            },
            { id: "w3", text: "Local and Happy Cloud conversations both read plain Markdown." },
            {
                id: "w4",
                text: "A reply must stand a blank line below its quote. Without it CommonMark reads the reply as part of the quote.",
                comment: "Covered by the serializer test.",
            },
            { id: "w5", text: "Long replies should grow the editor to about seven lines." },
            {
                id: "w6",
                text: "Every quote goes out as a Markdown blockquote with its reply under it.",
                comment: "And the main text after all of them.",
            },
        ],
    },
];

const waiting = composerStoreCreate("blueprint-quote-reply-waiting", {
    attachments: WAITING_ATTACHMENTS,
}).getState();

function storeCreate(): ComposerStore {
    let store: ComposerStore | undefined = undefined;
    store = composerStoreCreate("blueprint-quote-reply", {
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
 * composer as a row, beside the exact Markdown a send would carry.
 */
export function QuoteReplyPage() {
    const [store] = useState(storeCreate);
    const [transcript, setTranscript] = useState<HTMLElement | null>(null);
    const [sent, setSent] = useState<string | undefined>(undefined);
    const composer = useSyncExternalStore(store.subscribe, store.getState, store.getState);
    const markdown = happyAgentQuotesTextAppend(composer.text, composer.attachments);
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="Quote a passage of a message with an optional reply: select inside one message body, take the Quote pill (or press the shortcut), reply in the compact editor, and send the quotes as Markdown blockquotes. Waiting quotes are rows above the draft, and their passages stay marked in the transcript."
            title="Quote reply"
            width={1240}
        >
            <Specimen
                detail={`select text in a message · Quote or ${MESSAGE_QUOTE_SHORTCUT.caps} · Enter sends the reply, Shift+Enter breaks lines · a row opens its reply, × removes it · tool calls and cross-message selections are ignored`}
                label="Interactive"
                number="01"
                stage="app"
            >
                <div style={{ display: "flex", gap: "24px", alignItems: "flex-start" }}>
                    <div
                        ref={setTranscript}
                        style={{
                            display: "flex",
                            flex: "none",
                            flexDirection: "column",
                            width: `${String(PANE_WIDTHS.wide)}px`,
                            height: "760px",
                            overflow: "hidden",
                            background: "var(--surface)",
                            border: "1px solid var(--divider)",
                            borderRadius: "var(--happy-radius-md)",
                        }}
                    >
                        <div
                            // The transcript takes what the dock leaves: sized from
                            // nothing, so the dock keeps its own height.
                            style={{
                                display: "flex",
                                flex: "1 1 0",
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
                                    author="You"
                                    body="How would inline quote-reply work in the composer? Keep it small."
                                    bodyFormat="plain"
                                    own
                                    time="21:40"
                                />
                                <AgentTraceRow
                                    detail="packages/happy-desktop-ui/src/ComposerQuoteRows.tsx"
                                    entryCount={1}
                                    kind="tool"
                                    status="complete"
                                    title="Read ComposerQuoteRows.tsx"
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
                        onQuote={(capture) => store.getState().quoteAdd(capture)}
                        quoteRefusal={() => composerQuoteRefusal(store.getState())}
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
                        <MarkdownPane label="Would send" text={markdown} />
                        {sent === undefined ? null : <MarkdownPane label="Last sent" text={sent} />}
                    </div>
                </div>
            </Specimen>
            <Specimen
                detail="six quotes beside a file and review notes · three rows and the top of a fourth, then the strip scrolls · 420px and 720px panes"
                label="Waiting quotes · light, dark, midnight"
                number="02"
                stage="app"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                    {(["light", "dark", "midnight"] as const).map((mode) => (
                        <ThemeScope key={mode} mode={mode}>
                            <div
                                data-screen={`quotes-${mode}`}
                                style={{ display: "flex", gap: "24px", alignItems: "flex-end" }}
                            >
                                {(["narrow", "wide"] as const).map((width) => (
                                    <div
                                        key={width}
                                        style={{
                                            display: "flex",
                                            flex: "none",
                                            flexDirection: "column",
                                            width: `${String(PANE_WIDTHS[width])}px`,
                                            background: "var(--surface)",
                                            border: "1px solid var(--divider)",
                                            borderRadius: "var(--happy-radius-md)",
                                        }}
                                    >
                                        <ConversationDock
                                            composer={waiting}
                                            onComposerAttachmentRemove={noop}
                                            onComposerQuoteCommentUpdate={noop}
                                            onComposerQuoteRemove={noop}
                                            onComposerSend={noop}
                                            onComposerValueChange={noop}
                                        />
                                    </div>
                                ))}
                            </div>
                        </ThemeScope>
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="a sent quote reads as a quote in the bubble · own and incoming · the `>` markers drop, everything else stays as typed"
                label="Sent quotes · light, dark, midnight"
                number="03"
                stage="app"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                    {(["light", "dark", "midnight"] as const).map((mode) => (
                        <ThemeScope key={mode} mode={mode}>
                            <div
                                data-screen={`sent-quotes-${mode}`}
                                style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "16px",
                                    width: `${String(PANE_WIDTHS.wide)}px`,
                                    padding: "16px",
                                    background: "var(--surface)",
                                    border: "1px solid var(--divider)",
                                    borderRadius: "var(--happy-radius-md)",
                                }}
                            >
                                <Message
                                    author="You"
                                    body={plainTextMessageFixtures.quoted}
                                    bodyFormat="plain"
                                    own
                                    time="21:42"
                                />
                                <Message
                                    author="Maya Johnson"
                                    body={plainTextMessageFixtures.quoted}
                                    bodyFormat="plain"
                                    time="21:43"
                                />
                            </div>
                        </ThemeScope>
                    ))}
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
