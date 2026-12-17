import { expect, it, vi } from "vitest";
import { UserError } from "../types.js";
import type { HappyAgentChatSnapshot, HappyAgentChatStore } from "./happyAgentChatStore.js";
import type { HappyAgentChatHandle, HappyAgentWorkspaceClient } from "./happyAgentClient.js";
import type { HappyAgentSessionListSnapshot } from "./happyAgentSessionListStore.js";
import type {
    HappyAgentGroupId,
    HappyAgentProjectId,
    HappyAgentSessionId,
} from "./happyAgentTypes.js";
import {
    happyAgentWorkspaceMemoryStoreCreate,
    type HappyAgentWorkspaceMemoryStore,
} from "./happyAgentWorkspaceMemory.js";
import { happyAgentWorkspaceStoreCreate } from "./happyAgentWorkspaceStore.js";

/**
 * Quotes waiting in a draft are written down so a lost window gets them back,
 * until the send carrying them leaves the composer: from then on the outbox
 * owns that message, and only a refusal puts the quotes back.
 */

const PROJECT = "prj_quotes" as HappyAgentProjectId;
const GROUP = PROJECT as unknown as HappyAgentGroupId;
const CONVERSATION = "ses_quotes" as HappyAgentSessionId;

function inert(): unknown {
    return new Proxy(() => undefined, {
        get: (_target, property) =>
            property === "then"
                ? undefined
                : property === Symbol.iterator
                  ? function* () {}
                  : inert(),
        apply: () => undefined,
    });
}

function workspaceCreate(
    memory: HappyAgentWorkspaceMemoryStore,
    messageSend: HappyAgentChatStore["messageSend"],
) {
    const list = {
        projects: {
            type: "ready",
            value: [
                {
                    id: PROJECT,
                    path: "/work/quotes",
                    displayPath: "~/quotes",
                    name: "quotes",
                    orderKey: "a",
                    kind: "regular",
                    lifecycle: { phase: "ready" },
                    worktrees: [],
                    activity: "idle",
                    updatedAt: 1,
                    conversations: [
                        {
                            id: CONVERSATION,
                            title: "Quotes",
                            subtitle: "~/quotes",
                            updatedAt: 1,
                            activity: "idle",
                            participants: [],
                        },
                    ],
                },
            ],
        },
        bots: [],
        botsCreating: [],
        archivedSessions: [],
        catalogRevision: 1,
        sessionCreateFailures: new Map(),
        worktreeCreateFailures: new Map(),
        projectCreateFailures: new Map(),
        subtaskFailures: new Map(),
        tasks: [],
        taskDirectory: [],
        tasksArchived: [],
        tasksJoining: new Set(),
        taskFailures: new Map(),
    } as unknown as HappyAgentSessionListSnapshot;
    const snapshot = {
        sessionId: CONVERSATION,
        ready: true,
        session: { type: "loading" },
        entries: [],
        slashCommands: [],
        runStatus: "idle",
        queuedMessages: [],
        requestSubmissions: [],
        requestSelections: new Map(),
        tasks: [],
        subagents: [],
        backgroundProcesses: [],
        detachedBackgroundProcessIds: new Set(),
        expandedTurnIds: new Set(),
    } as unknown as HappyAgentChatSnapshot;
    const chat = new Proxy(
        {
            get: () => snapshot,
            subscribe: () => () => undefined,
            messageSend,
            draftSet: () => Promise.resolve(),
        } as Record<PropertyKey, unknown>,
        { get: (target, property) => (property in target ? target[property] : inert()) },
    ) as unknown as HappyAgentChatStore;
    const loading = { type: "loading" } as const;
    const client = new Proxy(
        {
            memory,
            models: {
                get: () => loading,
                load: () => new Promise(() => undefined),
                subscribe: () => () => undefined,
            },
            sessionList: () =>
                new Proxy(
                    { get: () => list, subscribe: () => () => undefined },
                    {
                        get: (target, property) =>
                            property in target ? target[property as keyof typeof target] : inert(),
                    },
                ),
            chat: (): Promise<HappyAgentChatHandle> =>
                Promise.resolve({ store: chat, [Symbol.dispose]: () => undefined }),
            openInTargetsRead: () => new Promise(() => undefined),
            workspaceFilesSubscribe: () => () => undefined,
        } as Record<PropertyKey, unknown>,
        { get: (target, property) => (property in target ? target[property] : inert()) },
    ) as unknown as HappyAgentWorkspaceClient;
    const workspace = happyAgentWorkspaceStoreCreate(client);
    const unsubscribe = workspace.subscribe(() => undefined);
    workspace.conversationOpen(CONVERSATION, GROUP);
    const attachments = () => {
        const conversation = workspace.get().conversation;
        return conversation.type === "ready" ? conversation.value.composer.get().attachments : [];
    };
    return { workspace, unsubscribe, attachments };
}

const quote = { id: "quote:1", text: "A passage", comment: "About this" };

it("forgets a draft's quotes once its send leaves the composer", async () => {
    const memory = happyAgentWorkspaceMemoryStoreCreate();
    const messageSend = vi.fn<HappyAgentChatStore["messageSend"]>(() => Promise.resolve());
    const first = workspaceCreate(memory, messageSend);
    await vi.waitFor(() => expect(first.workspace.get().conversation.type).toBe("ready"));
    first.workspace.composerQuoteAdd(quote);
    expect(memory.quoteDraftRead(CONVERSATION)).toEqual([quote]);

    first.workspace.composerTextSubmit();
    await vi.waitFor(() => expect(first.attachments()).toEqual([]));
    expect(messageSend.mock.calls[0]?.[0]).toBe("> A passage\n\nAbout this");
    expect(memory.quoteDraftRead(CONVERSATION)).toBeUndefined();
    first.unsubscribe();

    // A window opened afterwards, as after a restart, finds no draft to recall.
    const second = workspaceCreate(memory, messageSend);
    await vi.waitFor(() => expect(second.workspace.get().conversation.type).toBe("ready"));
    expect(second.attachments()).toEqual([]);
    second.unsubscribe();
});

it("forgets quotes sent beside review notes, which are spent as the send settles", async () => {
    const memory = happyAgentWorkspaceMemoryStoreCreate();
    const messageSend = vi.fn<HappyAgentChatStore["messageSend"]>(() => Promise.resolve());
    const first = workspaceCreate(memory, messageSend);
    await vi.waitFor(() => expect(first.workspace.get().conversation.type).toBe("ready"));
    first.workspace.commentDraftOpen({ path: "src/a.ts", lineNumber: 1, side: "additions" });
    first.workspace.commentDraftUpdate("Rename this.");
    first.workspace.commentDraftSubmit();
    first.workspace.composerQuoteAdd(quote);
    expect(first.attachments().map((attachment) => attachment.kind)).toEqual([
        "reviewComments",
        "messageQuotes",
    ]);

    first.workspace.composerTextSubmit();
    await vi.waitFor(() => expect(messageSend).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(first.attachments()).toEqual([]));
    expect(memory.quoteDraftRead(CONVERSATION)).toBeUndefined();
    first.unsubscribe();

    const second = workspaceCreate(memory, messageSend);
    await vi.waitFor(() => expect(second.workspace.get().conversation.type).toBe("ready"));
    expect(second.attachments()).toEqual([]);
    second.unsubscribe();
});

it("puts a refused send's quotes back and writes them down again", async () => {
    const memory = happyAgentWorkspaceMemoryStoreCreate();
    let refuse: ((error: UserError) => void) | undefined = undefined;
    const { workspace, unsubscribe, attachments } = workspaceCreate(
        memory,
        (_text, _images, refused) => {
            refuse = refused;
            return Promise.resolve();
        },
    );
    await vi.waitFor(() => expect(workspace.get().conversation.type).toBe("ready"));
    workspace.composerQuoteAdd(quote);
    workspace.composerTextSubmit();
    await vi.waitFor(() => expect(memory.quoteDraftRead(CONVERSATION)).toBeUndefined());

    refuse!(new UserError("The host refused this message."));
    expect(attachments()).toEqual([
        expect.objectContaining({ kind: "messageQuotes", quotes: [quote] }),
    ]);
    expect(memory.quoteDraftRead(CONVERSATION)).toEqual([quote]);
    unsubscribe();
});
