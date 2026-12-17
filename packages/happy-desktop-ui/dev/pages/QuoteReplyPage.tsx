import { useState, useSyncExternalStore } from "react";
import {
    composerQuoteRefusal,
    composerStoreCreate,
    happyAgentQuotesTextAppend,
    type ComposerAttachment,
    type ComposerStore,
} from "happy-desktop-state";
import { AgentTraceRow } from "../../src/AgentTraceRow";
import type { ComposerQuoteLayout } from "../../src/ComposerAttachmentPreviews";
import { ComposerModelControl } from "../../src/ComposerModelControl";
import { ComposerFooterBar, ConversationDock } from "../../src/ConversationDock";
import { HappyAgentSessionControls } from "../../src/HappyAgentSessionControls";
import { happyAgentComposerModelControlProps } from "../../src/happyAgentComposerModelControl";
import { Message } from "../../src/Message";
import { MESSAGE_QUOTE_SHORTCUT, MessageQuoteSelection } from "../../src/MessageQuoteSelection";
import { SegmentedControl } from "../../src/SegmentedControl";
import { Switch } from "../../src/Switch";
import { ComponentPage, Specimen } from "../kit";
import { happyAgentMenus } from "./happyAgentChatFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-405";

const agentAnswer = `The quote flow has three parts, and only the last one differs between the options:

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

const STORE_ID = "blueprint-quote-reply";

const noop = () => undefined;

/** The pane widths the layouts are judged at: a full chat, and a split pane or small window. */
const PANE_WIDTHS = { wide: 720, narrow: 420 } as const;

/** A window drawn in vector, so the sample needs no raster image of its own. */
const SAMPLE_IMAGE_URL = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120" viewBox="0 0 160 120"><rect width="160" height="120" fill="#dfe9f3"/><rect x="12" y="14" width="136" height="92" rx="8" fill="#ffffff"/><rect x="12" y="14" width="136" height="16" rx="8" fill="#2baccc"/><rect x="24" y="42" width="72" height="8" rx="4" fill="#c9d3dd"/><rect x="24" y="58" width="104" height="8" rx="4" fill="#c9d3dd"/><rect x="24" y="74" width="88" height="8" rx="4" fill="#c9d3dd"/></svg>`,
)}`;

const SAMPLE_ATTACHMENTS: readonly ComposerAttachment[] = [
    {
        kind: "inlineImage",
        id: "sample:image",
        name: "composer-before.svg",
        size: 2140,
        mediaType: "image/svg+xml",
        file: new File([""], "composer-before.svg", { type: "image/svg+xml" }),
        previewUrl: SAMPLE_IMAGE_URL,
    },
    {
        kind: "workspaceFile",
        id: "sample:pdf",
        name: "quote-reply-spec.pdf",
        size: 184_320,
        mediaType: "application/pdf",
        file: new File([""], "quote-reply-spec.pdf", { type: "application/pdf" }),
    },
    {
        kind: "reviewComments",
        id: "sample:review",
        comments: [
            {
                path: "packages/happy-desktop-ui/src/ComposerQuoteRows.tsx",
                lineNumber: 42,
                side: "additions",
                text: "Keep the reply in the primary colour.",
                stale: false,
            },
            {
                path: "packages/happy-desktop-ui/src/styles/quote-reply.css",
                lineNumber: 47,
                side: "additions",
                text: "This hover must be opaque.",
                stale: false,
            },
        ],
    },
];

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
 * composer in one of the four layouts, beside the exact Markdown a send would
 * carry.
 */
export function QuoteReplyPage() {
    const [store] = useState(storeCreate);
    const [layout, setLayout] = useState<ComposerQuoteLayout>("chip");
    const [paneWidth, setPaneWidth] = useState<keyof typeof PANE_WIDTHS>("wide");
    const [transcript, setTranscript] = useState<HTMLElement | null>(null);
    const [sent, setSent] = useState<string | undefined>(undefined);
    const composer = useSyncExternalStore(store.subscribe, store.getState, store.getState);
    const markdown = happyAgentQuotesTextAppend(composer.text, composer.attachments);
    const samples = composer.attachments.some((item) => item.id === SAMPLE_ATTACHMENTS[0]!.id);
    const samplesToggle = (on: boolean) => {
        for (const attachment of SAMPLE_ATTACHMENTS)
            if (on) store.getState().attachmentAdd(attachment);
            else store.getState().attachmentRemove(attachment.id);
    };
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="Quote a passage of a message with an optional reply: select inside one message body, take the Quote pill (or press the shortcut), reply in the compact editor, and send the quotes as Markdown blockquotes. Four composer layouts share one state model and one serializer; waiting quotes stay marked in the transcript."
            title="Quote reply"
            width={1240}
        >
            <Specimen
                detail={`select text in a message · Quote or ${MESSAGE_QUOTE_SHORTCUT.caps} · Enter sends the reply, Shift+Enter breaks lines · tool calls and cross-message selections are ignored`}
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
                            width: `${String(PANE_WIDTHS[paneWidth])}px`,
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
                            {...(samples
                                ? {
                                      composerControls: (
                                          <ComposerModelControl
                                              {...happyAgentComposerModelControlProps(
                                                  happyAgentMenus,
                                                  { onEffortChange: noop, onModelChange: noop },
                                              )}
                                          />
                                      ),
                                      composerFooterControl: (
                                          <ComposerFooterBar
                                              leading={
                                                  <HappyAgentSessionControls
                                                      fields={["permission", "tier"]}
                                                      menuPlacement="above"
                                                      menus={happyAgentMenus}
                                                      onEffortChange={noop}
                                                      onModelChange={noop}
                                                      onPermissionModeChange={noop}
                                                      onServiceTierChange={noop}
                                                      variant="ghost"
                                                  />
                                              }
                                          />
                                      ),
                                  }
                                : {})}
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
                        <SegmentedControl
                            aria-label="Composer layout"
                            onChange={(value) => setLayout(value as ComposerQuoteLayout)}
                            segments={[
                                { value: "chip", label: "A · One chip" },
                                { value: "inline", label: "B1 · Inline" },
                                { value: "stacked", label: "B2 · Stacked" },
                                { value: "pills", label: "C · Pills" },
                            ]}
                            value={layout}
                        />
                        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                            <SegmentedControl
                                aria-label="Pane width"
                                onChange={(value) =>
                                    setPaneWidth(value as keyof typeof PANE_WIDTHS)
                                }
                                segments={[
                                    { value: "wide", label: "Wide · 720" },
                                    { value: "narrow", label: "Narrow · 420" },
                                ]}
                                size="small"
                                value={paneWidth}
                            />
                            <Switch
                                checked={samples}
                                label="Sample attachments"
                                onChange={samplesToggle}
                                size="small"
                            />
                        </div>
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
