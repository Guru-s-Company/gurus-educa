import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ConversationsPage from "./ConversationsPage";

const mockConversationService = vi.hoisted(() => ({
  list: vi.fn(),
  searchUsers: vi.fn(),
  create: vi.fn(),
  createCallToken: vi.fn(),
  listMessages: vi.fn(),
  createMessage: vi.fn(),
  updateMessage: vi.fn(),
  deleteMessage: vi.fn(),
  createAttachmentUpload: vi.fn(),
  uploadAttachment: vi.fn(),
  deleteAttachment: vi.fn(),
}));

const mockCallSignaling = vi.hoisted(() => ({
  isConnected: true,
  connectionError: null,
  incomingCall: null,
  remoteCallEvent: null,
  invite: vi.fn(),
  decline: vi.fn(),
  end: vi.fn(),
  handlers: null,
}));

vi.mock("../../../app/providers/AuthContext", () => ({
  useAuth: () => ({
    user: { id: 1, name: "Usuário atual" },
    accessToken: "token",
  }),
}));

vi.mock("../hooks/useCallSignaling", () => ({
  useCallSignaling: (_accessToken, handlers) => {
    mockCallSignaling.handlers = handlers;
    return mockCallSignaling;
  },
}));

vi.mock("../components/CallDialog", () => ({
  default: ({ call, onAccept, onDecline }) => (
    <div role="dialog">
      {call.phase === "incoming" ? (
        <>
          <span>Chamada recebida de {call.remoteName}</span>
          <button type="button" onClick={onAccept}>Atender</button>
          <button type="button" onClick={onDecline}>Recusar</button>
        </>
      ) : call.phase === "active" ? "Chamada em andamento" : "Chamada"}
    </div>
  ),
}));

vi.mock("../services/conversationService", () => ({
  conversationService: mockConversationService,
}));

const conversation = {
  id: 42,
  otherUser: { id: 2, name: "Ana" },
  messages: [],
};

function makeMessage(id, content) {
  return {
    id,
    content,
    authorId: 1,
    author: { name: "Usuário atual" },
    createdAt: "2025-01-01T12:00:00.000Z",
    attachments: [],
  };
}

async function selectConversation() {
  fireEvent.click(await screen.findByRole("button", { name: /Ana/ }));
}

describe("ConversationsPage", () => {
  beforeEach(() => {
    mockConversationService.list.mockResolvedValue([conversation]);
    mockConversationService.searchUsers.mockResolvedValue([]);
    mockConversationService.listMessages.mockResolvedValue({
      data: [makeMessage(11, "Mensagem recente")],
      pagination: { hasNext: true },
    });
    mockConversationService.deleteMessage.mockResolvedValue({});
    mockConversationService.createCallToken.mockResolvedValue({
      serverUrl: "wss://livekit.example.test",
      token: "livekit-token",
    });
    mockCallSignaling.invite.mockResolvedValue({ ok: true });
    mockCallSignaling.end.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("preserva a posição de leitura ao carregar mensagens anteriores", async () => {
    let resolveOlderMessages;
    let scrollHeight = 600;
    const olderMessages = new Promise((resolve) => {
      resolveOlderMessages = resolve;
    });
    mockConversationService.listMessages.mockImplementation((_id, _token, options) =>
      options?.before
        ? olderMessages
        : Promise.resolve({
            data: [makeMessage(11, "Mensagem recente")],
            pagination: { hasNext: true },
          }),
    );

    render(<ConversationsPage />);
    await selectConversation();
    await screen.findByText("Mensagem recente");

    const messageContainer = document.querySelector(".conversation-thread__messages");
    Object.defineProperties(messageContainer, {
      scrollHeight: { configurable: true, get: () => scrollHeight },
      clientHeight: { configurable: true, value: 200 },
      scrollTop: { configurable: true, writable: true, value: 120 },
    });
    fireEvent.scroll(messageContainer);
    fireEvent.click(screen.getByRole("button", { name: "Carregar mensagens anteriores" }));
    await waitFor(() => expect(mockConversationService.listMessages).toHaveBeenCalledTimes(2));

    scrollHeight = 1000;
    await act(async () => {
      resolveOlderMessages({
        data: [makeMessage(10, "Mensagem anterior")],
        pagination: { hasNext: false },
      });
    });

    expect(await screen.findByText("Mensagem anterior")).toBeInTheDocument();
    expect(messageContainer.scrollTop).toBe(520);
  });

  it("solicita confirmação antes de excluir uma mensagem", async () => {
    render(<ConversationsPage />);
    await selectConversation();
    await screen.findByText("Mensagem recente");

    fireEvent.click(screen.getByRole("button", { name: "Excluir mensagem" }));
    expect(screen.getByRole("group", { name: "Confirmar exclusão da mensagem" })).toBeInTheDocument();
    expect(mockConversationService.deleteMessage).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(mockConversationService.deleteMessage).toHaveBeenCalledWith(42, 11, "token"));
    expect(screen.queryByText("Mensagem recente")).not.toBeInTheDocument();
  });

  it("inicia uma chamada de áudio após obter credenciais e sinalizar o convite", async () => {
    render(<ConversationsPage />);
    await selectConversation();

    fireEvent.click(screen.getByRole("button", { name: "Ligar por áudio" }));

    await waitFor(() => {
      expect(mockConversationService.createCallToken).toHaveBeenCalledWith(42, "token");
      expect(mockCallSignaling.invite).toHaveBeenCalledWith(42, "AUDIO");
    });
    expect(await screen.findByText("Chamada em andamento")).toBeInTheDocument();
  });

  it("permite atender uma chamada recebida sem enviar um novo convite", async () => {
    render(<ConversationsPage />);
    await selectConversation();

    act(() => {
      mockCallSignaling.handlers.onIncomingCall({
        conversationId: 42,
        callType: "VIDEO",
        callerName: "Ana",
      });
    });

    expect(await screen.findByText("Chamada recebida de Ana")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Atender" }));

    await waitFor(() => {
      expect(mockConversationService.createCallToken).toHaveBeenCalledWith(42, "token");
    });
    expect(mockCallSignaling.invite).not.toHaveBeenCalled();
    expect(await screen.findByText("Chamada em andamento")).toBeInTheDocument();
  });

  it("prende o foco no modal de nova conversa e devolve ao gatilho ao fechar", async () => {
    render(<ConversationsPage />);
    const trigger = screen.getByRole("button", { name: "Nova conversa" });

    fireEvent.click(trigger);
    const searchInput = await screen.findByRole("searchbox", { name: "Pesquisar usuários pelo nome" });
    expect(searchInput).toHaveFocus();

    const closeButton = screen.getByRole("button", { name: "Fechar" });
    closeButton.focus();
    fireEvent.keyDown(closeButton, { key: "Tab", shiftKey: true });
    expect(searchInput).toHaveFocus();

    fireEvent.keyDown(searchInput, { key: "Escape" });
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
