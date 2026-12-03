import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Paperclip, Phone, Plus, Search, Send, Trash2, Video } from "lucide-react";
import Avatar from "../../../app/components/ui/Avatar/Avatar";
import { useAuth } from "../../../app/providers/AuthContext";
import { useConversationMessages } from "../hooks/useConversationMessages";
import { useCallSignaling } from "../hooks/useCallSignaling";
import { useConversations } from "../hooks/useConversations";
import { conversationService } from "../services/conversationService";
import "./ConversationsPage.css";

const CallDialog = lazy(() => import("../components/CallDialog"));

function formatTime(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function MessageItem({ message, isOwn, onEdit, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(message.content || "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function saveEdit(event) {
    event.preventDefault();
    const nextContent = content.trim();
    if (!nextContent) return;
    if (await onEdit(message.id, nextContent)) setEditing(false);
  }

  async function confirmDelete() {
    setIsDeleting(true);
    try {
      if (await onDelete(message.id)) setConfirmingDelete(false);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <article className={`conversation-message ${isOwn ? "is-own" : ""}`}>
      {!isOwn && <Avatar name={message.author?.name || "Usuário"} size="sm" />}
      <div className="conversation-message__body">
        {!isOwn && <strong className="conversation-message__author">{message.author?.name}</strong>}
        {editing ? (
          <form className="conversation-message__edit" onSubmit={saveEdit}>
            <input
              aria-label="Editar mensagem"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              maxLength={10000}
              autoFocus
            />
            <button type="submit">Salvar</button>
            <button type="button" onClick={() => setEditing(false)}>Cancelar</button>
          </form>
        ) : (
          <>
            {message.content && <p>{message.content}</p>}
            {message.attachments?.map((attachment) => (
              <a
                className="conversation-message__attachment"
                href={attachment.downloadUrl}
                key={attachment.id}
                target="_blank"
                rel="noreferrer"
              >
                <Paperclip size={16} aria-hidden="true" />
                {attachment.originalName}
              </a>
            ))}
            <footer>
              {message.editedAt && <span>editada</span>}
              <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
              {isOwn && (
                <>
                  {message.content && (
                    <button type="button" onClick={() => setEditing(true)}>Editar</button>
                  )}
                  <button
                    type="button"
                    aria-label="Excluir mensagem"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <Trash2 size={14} />
                  </button>
                  {confirmingDelete && (
                    <span className="conversation-message__delete-confirmation" role="group" aria-label="Confirmar exclusão da mensagem">
                      <span>Excluir?</span>
                      <button
                        className="conversation-message__delete-confirm"
                        type="button"
                        onClick={confirmDelete}
                        disabled={isDeleting}
                      >
                        {isDeleting ? "Excluindo..." : "Confirmar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(false)}
                        disabled={isDeleting}
                      >
                        Cancelar
                      </button>
                    </span>
                  )}
                </>
              )}
            </footer>
          </>
        )}
      </div>
    </article>
  );
}

export default function ConversationsPage() {
  const { user, accessToken } = useAuth();
  const { conversations, status, error, reload } = useConversations(accessToken);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [conversationSearch, setConversationSearch] = useState("");
  const [isNewConversationOpen, setIsNewConversationOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userResults, setUserResults] = useState([]);
  const [userSearchStatus, setUserSearchStatus] = useState("idle");
  const [actionError, setActionError] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState(null);
  const [callSession, setCallSession] = useState(null);
  const callSessionRef = useRef(null);
  const callAttemptRef = useRef(0);
  const thread = useConversationMessages(selectedConversation?.id, accessToken);
  const threadMessages = thread.messages;
  const firstMessageId = threadMessages[0]?.id ?? null;
  const threadMessageCount = threadMessages.length;
  const messagesContainerRef = useRef(null);
  const previousMessagesRef = useRef({
    conversationId: null,
    firstMessageId: null,
    length: 0,
  });
  const historyScrollRef = useRef(null);
  const shouldStickToBottomRef = useRef(true);
  const fileInputRef = useRef(null);
  const newConversationTriggerRef = useRef(null);
  const newConversationDialogRef = useRef(null);
  const userSearchInputRef = useRef(null);
  const returnFocusRef = useRef(null);
  const callSignalingRef = useRef(null);
  const conversationsRef = useRef(conversations);

  const updateCallSession = useCallback((nextSession) => {
    callSessionRef.current = nextSession;
    setCallSession(nextSession);
  }, []);

  const handleIncomingCall = useCallback((incoming) => {
    if (callSessionRef.current) {
      callSignalingRef.current?.decline(incoming.conversationId).catch(setActionError);
      return;
    }

    const conversation = conversationsRef.current.find(
      (item) => item.id === incoming.conversationId,
    );
    if (conversation) setSelectedConversation(conversation);
    updateCallSession({
      conversationId: incoming.conversationId,
      callType: incoming.callType,
      direction: "incoming",
      phase: "incoming",
      remoteName: incoming.callerName,
    });
  }, [updateCallSession]);

  const handleRemoteCallEvent = useCallback((remoteEvent) => {
    const activeCall = callSessionRef.current;
    if (!activeCall || activeCall.conversationId !== remoteEvent.conversationId) return;

    if (remoteEvent.type === "declined") {
      setActionError(new Error(`${remoteEvent.declinerName} recusou a chamada.`));
    }
    callAttemptRef.current += 1;
    updateCallSession(null);
  }, [updateCallSession]);

  const callSignaling = useCallSignaling(accessToken, {
    onIncomingCall: handleIncomingCall,
    onRemoteCallEvent: handleRemoteCallEvent,
  });
  const {
    connectionError: callConnectionError,
    decline,
    end,
    invite,
    isConnected: isCallSignalingConnected,
  } = callSignaling;

  useEffect(() => {
    callSignalingRef.current = callSignaling;
  }, [callSignaling]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const handleRemoteJoined = useCallback(() => {
    const activeCall = callSessionRef.current;
    if (activeCall && !activeCall.remoteJoined) {
      updateCallSession({ ...activeCall, remoteJoined: true });
    }
  }, [updateCallSession]);

  function closeCall(notifyPeer = true) {
    const activeCall = callSessionRef.current;
    if (!activeCall) return;

    callAttemptRef.current += 1;
    updateCallSession(null);
    if (notifyPeer) {
      end(activeCall.conversationId).catch(setActionError);
    }
  }

  async function startCall(conversationId, callType, direction, remoteName) {
    const attempt = ++callAttemptRef.current;
    setActionError(null);
    updateCallSession({
      conversationId,
      callType,
      direction,
      phase: "loading",
      remoteName,
    });

    try {
      const credentials = await conversationService.createCallToken(conversationId, accessToken);
      if (attempt !== callAttemptRef.current) return;

      if (direction === "outgoing") {
        await invite(conversationId, callType);
        if (attempt !== callAttemptRef.current) {
          await end(conversationId);
          return;
        }
      }

      updateCallSession({
        conversationId,
        callType,
        direction,
        phase: "active",
        remoteName,
        remoteJoined: direction === "incoming",
        ...credentials,
      });
    } catch (requestError) {
      if (attempt === callAttemptRef.current) {
        updateCallSession(null);
        setActionError(requestError);
      } else if (direction === "outgoing") {
        end(conversationId).catch(setActionError);
      }
    }
  }

  async function acceptCall() {
    const incoming = callSessionRef.current;
    if (!incoming || incoming.phase !== "incoming") return;
    await startCall(
      incoming.conversationId,
      incoming.callType,
      "incoming",
      incoming.remoteName,
    );
  }

  async function declineCall() {
    const incoming = callSessionRef.current;
    if (!incoming || incoming.phase !== "incoming") return;
    try {
      await decline(incoming.conversationId);
      closeCall(false);
    } catch (requestError) {
      setActionError(requestError);
    }
  }

  function handleLiveKitError(callError) {
    setActionError(callError);
    closeCall();
  }

  useEffect(() => {
    if (
      callSession?.phase !== "active" ||
      callSession.direction !== "outgoing" ||
      callSession.remoteJoined
    ) {
      return undefined;
    }

    const { conversationId } = callSession;
    const timeout = setTimeout(() => {
      const activeCall = callSessionRef.current;
      if (
        activeCall?.conversationId !== conversationId ||
        activeCall.remoteJoined
      ) {
        return;
      }

      callAttemptRef.current += 1;
      updateCallSession(null);
      setActionError(new Error("A chamada não foi atendida."));
      end(conversationId).catch(setActionError);
    }, 45000);

    return () => clearTimeout(timeout);
  }, [callSession, end, updateCallSession]);

  const filteredConversations = useMemo(() => {
    const query = conversationSearch.trim().toLocaleLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) => {
      const lastMessage = conversation.messages?.[0]?.content || "";
      return `${conversation.otherUser.name} ${lastMessage}`.toLocaleLowerCase().includes(query);
    });
  }, [conversationSearch, conversations]);

  useEffect(() => {
    if (!isNewConversationOpen || userSearch.trim().length < 2) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setUserSearchStatus("loading");
      setActionError(null);
      try {
        const results = await conversationService.searchUsers(
          userSearch.trim(),
          accessToken,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) {
          setUserResults(results);
          setUserSearchStatus("success");
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setActionError(requestError);
          setUserSearchStatus("error");
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, isNewConversationOpen, userSearch]);

  useLayoutEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const previous = previousMessagesRef.current;
    const conversationChanged = previous.conversationId !== selectedConversation?.id;
    const historyScroll = historyScrollRef.current;

    if (conversationChanged) {
      historyScrollRef.current = null;
    }

    if (
      !conversationChanged &&
      historyScroll &&
      threadMessageCount > previous.length &&
      firstMessageId !== previous.firstMessageId
    ) {
      container.scrollTop = historyScroll.scrollTop + container.scrollHeight - historyScroll.scrollHeight;
      historyScrollRef.current = null;
      shouldStickToBottomRef.current = false;
    } else if (
      (conversationChanged || previous.length === 0) &&
      thread.status === "success" &&
      threadMessageCount > 0
    ) {
      container.scrollTop = container.scrollHeight;
      shouldStickToBottomRef.current = true;
    } else if (
      threadMessageCount > previous.length &&
      shouldStickToBottomRef.current
    ) {
      container.scrollTop = container.scrollHeight;
    }

    previousMessagesRef.current = {
      conversationId: selectedConversation?.id ?? null,
      firstMessageId,
      length: threadMessageCount,
    };
  }, [
    selectedConversation?.id,
    firstMessageId,
    threadMessageCount,
    threadMessages,
    thread.status,
  ]);

  useEffect(() => {
    if (!isNewConversationOpen) return undefined;

    const returnFocus = returnFocusRef.current;
    userSearchInputRef.current?.focus();
    return () => {
      if (returnFocus instanceof HTMLElement) returnFocus.focus();
    };
  }, [isNewConversationOpen]);

  function closeNewConversation() {
    if (isCreating) return;
    setIsNewConversationOpen(false);
    setUserSearch("");
    setUserResults([]);
  }

  function handleConversationDialogKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeNewConversation();
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = Array.from(
      newConversationDialogRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    ).filter(
      (element) =>
        window.getComputedStyle(element).display !== "none" &&
        window.getComputedStyle(element).visibility !== "hidden",
    );
    if (!focusable.length) {
      event.preventDefault();
      newConversationDialogRef.current?.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !newConversationDialogRef.current?.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !newConversationDialogRef.current?.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  async function loadOlderMessages() {
    const container = messagesContainerRef.current;
    if (!container) {
      await thread.loadOlder();
      return;
    }

    historyScrollRef.current = {
      scrollHeight: container.scrollHeight,
      scrollTop: container.scrollTop,
    };
    if (!(await thread.loadOlder())) historyScrollRef.current = null;
  }

  function handleMessagesScroll(event) {
    const container = event.currentTarget;
    shouldStickToBottomRef.current =
      container.scrollHeight - container.scrollTop - container.clientHeight < 96;
  }

  async function startConversation(targetUserId) {
    setIsCreating(true);
    setActionError(null);
    try {
      const conversation = await conversationService.create(targetUserId, accessToken);
      setSelectedConversation(conversation);
      setIsNewConversationOpen(false);
      setUserSearch("");
      reload();
    } catch (requestError) {
      setActionError(requestError);
    } finally {
      setIsCreating(false);
    }
  }

  async function submitMessage(event) {
    event.preventDefault();
    if (!draft.trim() && !file) return;
    setActionError(null);
    try {
      await thread.send(draft, file);
      setDraft("");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      reload();
    } catch (requestError) {
      setActionError(requestError);
    }
  }

  async function editMessage(messageId, content) {
    try {
      await thread.update(messageId, content);
      setActionError(null);
      return true;
    } catch (requestError) {
      setActionError(requestError);
      return false;
    }
  }

  async function deleteMessage(messageId) {
    try {
      await thread.remove(messageId);
      setActionError(null);
      return true;
    } catch (requestError) {
      setActionError(requestError);
      return false;
    }
  }

  return (
    <main className={`conversations-page ${selectedConversation ? "has-selection" : ""}`}>
      <header className="conversations-page__heading">
        <div className="conversations-page__heading-copy">
          <p className="conversations-page__eyebrow">Mensagens privadas</p>
          <h1 className="conversations-page__title">Conversas</h1>
        </div>
        <button
          ref={newConversationTriggerRef}
          className="conversations-page__new-button"
          type="button"
          onClick={() => {
            returnFocusRef.current = newConversationTriggerRef.current;
            setActionError(null);
            setUserResults([]);
            setUserSearchStatus("idle");
            setIsNewConversationOpen(true);
          }}
        >
          <Plus size={19} aria-hidden="true" />
          Nova conversa
        </button>
        <p className="conversations-page__subtitle">
          Continue suas conversas e mantenha contato.
        </p>
      </header>

      <div className="conversations-layout">
        <aside className="conversations-sidebar" aria-label="Lista de conversas">
          <label className="conversations-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={conversationSearch}
              onChange={(event) => setConversationSearch(event.target.value)}
              placeholder="Buscar conversas"
              aria-label="Buscar conversas"
            />
          </label>

          {status === "loading" && <p className="conversations-state">Carregando conversas...</p>}
          {status === "error" && (
            <div className="conversations-state is-error" role="alert">
              <p>{error?.message || "Não foi possível carregar as conversas."}</p>
              <button type="button" onClick={reload}>Tentar novamente</button>
            </div>
          )}
          {status === "success" && filteredConversations.length === 0 && (
            <p className="conversations-state">
              {conversationSearch ? "Nenhuma conversa encontrada." : "Suas conversas aparecerão aqui."}
            </p>
          )}
          <ul className="conversation-list">
            {filteredConversations.map((conversation) => {
              const lastMessage = conversation.messages?.[0];
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    className={`conversation-list__item ${selectedConversation?.id === conversation.id ? "is-active" : ""}`}
                    onClick={() => setSelectedConversation(conversation)}
                  >
                    <Avatar
                      name={conversation.otherUser.name}
                      imageUrl={conversation.otherUser.avatar}
                      size="md"
                    />
                    <span className="conversation-list__copy">
                      <strong>{conversation.otherUser.name}</strong>
                      <small>{lastMessage?.content || (lastMessage ? "Arquivo" : "Inicie a conversa")}</small>
                    </span>
                    {lastMessage && (
                      <time dateTime={lastMessage.createdAt}>{formatTime(lastMessage.createdAt)}</time>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="conversation-thread" aria-label="Conversa selecionada">
          {selectedConversation ? (
            <>
              <header className="conversation-thread__header">
                <button
                  type="button"
                  className="conversation-thread__back"
                  onClick={() => setSelectedConversation(null)}
                  aria-label="Voltar para a lista de conversas"
                >
                  <ArrowLeft size={20} />
                </button>
                <Avatar
                  name={selectedConversation.otherUser.name}
                  imageUrl={selectedConversation.otherUser.avatar}
                  size="md"
                />
                <div>
                  <h2>{selectedConversation.otherUser.name}</h2>
                  <span>Conversa privada</span>
                </div>
                <div className="conversation-thread__call-actions">
                  <button
                    className="conversation-thread__call-action"
                    type="button"
                    aria-label="Ligar por áudio"
                    title={isCallSignalingConnected ? "Ligar por áudio" : "Sinalização de chamadas indisponível"}
                    disabled={!isCallSignalingConnected || Boolean(callSession)}
                    onClick={() => startCall(
                      selectedConversation.id,
                      "AUDIO",
                      "outgoing",
                      selectedConversation.otherUser.name,
                    )}
                  >
                    <Phone size={18} aria-hidden="true" />
                  </button>
                  <button
                    className="conversation-thread__call-action"
                    type="button"
                    aria-label="Ligar por vídeo"
                    title={isCallSignalingConnected ? "Ligar por vídeo" : "Sinalização de chamadas indisponível"}
                    disabled={!isCallSignalingConnected || Boolean(callSession)}
                    onClick={() => startCall(
                      selectedConversation.id,
                      "VIDEO",
                      "outgoing",
                      selectedConversation.otherUser.name,
                    )}
                  >
                    <Video size={18} aria-hidden="true" />
                  </button>
                </div>
              </header>

              {callConnectionError && (
                <p className="conversation-call-connection-error" role="status">
                  Chamadas indisponíveis: {callConnectionError}
                </p>
              )}

              <div
                ref={messagesContainerRef}
                className="conversation-thread__messages"
                aria-live="polite"
                onScroll={handleMessagesScroll}
              >
                {thread.pagination?.hasNext && (
                  <button
                    className="conversation-thread__load-older"
                    type="button"
                    onClick={loadOlderMessages}
                    disabled={thread.isLoadingOlder}
                  >
                    {thread.isLoadingOlder ? "Carregando..." : "Carregar mensagens anteriores"}
                  </button>
                )}
                {thread.status === "loading" && <p className="conversations-state">Carregando mensagens...</p>}
                {thread.status === "error" && (
                  <p className="conversations-state is-error" role="alert">
                    {thread.error?.message || "Não foi possível carregar as mensagens."}
                  </p>
                )}
                {thread.status !== "error" && thread.error && (
                  <p className="conversations-state is-error" role="alert">{thread.error.message}</p>
                )}
                {thread.status === "success" && thread.messages.length === 0 && (
                  <p className="conversation-thread__empty">Envie uma mensagem para iniciar a conversa.</p>
                )}
                {thread.messages.map((message) => (
                  <MessageItem
                    key={message.id}
                    message={message}
                    isOwn={message.authorId === user?.id}
                    onEdit={editMessage}
                    onDelete={deleteMessage}
                  />
                ))}
              </div>

              {actionError && <p className="conversations-inline-error" role="alert">{actionError.message}</p>}
              <form className="conversation-composer" onSubmit={submitMessage}>
                {file && (
                  <div className="conversation-composer__file">
                    <Paperclip size={15} aria-hidden="true" />
                    <span>{file.name}</span>
                    <button type="button" onClick={() => {
                      setFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}>Remover</button>
                  </div>
                )}
                <div className="conversation-composer__controls">
                  <input
                    ref={fileInputRef}
                    className="conversation-composer__file-input"
                    type="file"
                    onChange={(event) => setFile(event.target.files?.[0] || null)}
                    aria-label="Selecionar arquivo para anexar"
                  />
                  <button
                    type="button"
                    className="conversation-composer__attach"
                    aria-label="Anexar arquivo"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Paperclip size={20} />
                  </button>
                  <textarea
                    rows="1"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Escreva uma mensagem..."
                    aria-label="Escreva uma mensagem"
                    maxLength={10000}
                  />
                  <button
                    className="conversation-composer__send"
                    type="submit"
                    disabled={!draft.trim() && !file}
                    aria-label="Enviar mensagem"
                  >
                    <Send size={18} />
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="conversation-thread__placeholder">
              <div aria-hidden="true"><Search size={34} /></div>
              <h2>Suas conversas, em um só lugar</h2>
              <p>Escolha uma conversa na lista ou inicie uma nova.</p>
            </div>
          )}
        </section>
      </div>

      {isNewConversationOpen && (
        <div className="conversation-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeNewConversation();
        }}>
          <section
            ref={newConversationDialogRef}
            className="conversation-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="conversation-modal-title"
            tabIndex={-1}
            onKeyDown={handleConversationDialogKeyDown}
          >
            <header>
              <div>
                <p>Conversas privadas</p>
                <h2 id="conversation-modal-title">Nova conversa</h2>
              </div>
              <button type="button" onClick={closeNewConversation} aria-label="Fechar" disabled={isCreating}>
                ×
              </button>
            </header>
            <label className="conversations-search">
              <Search size={18} aria-hidden="true" />
              <input
                ref={userSearchInputRef}
                type="search"
                value={userSearch}
                onChange={(event) => {
                  const value = event.target.value;
                  setUserSearch(value);
                  setUserResults([]);
                  setUserSearchStatus(value.trim().length >= 2 ? "loading" : "idle");
                }}
                placeholder="Pesquisar pelo nome"
                aria-label="Pesquisar usuários pelo nome"
              />
            </label>
            {actionError && <p className="conversations-inline-error" role="alert">{actionError.message}</p>}
            {userSearch.trim().length < 2 && (
              <p className="conversation-modal__hint">Digite pelo menos 2 caracteres para pesquisar.</p>
            )}
            {userSearchStatus === "loading" && <p className="conversations-state">Buscando usuários...</p>}
            {userSearchStatus === "error" && (
              <p className="conversations-state is-error" role="alert">Não foi possível pesquisar usuários.</p>
            )}
            {userSearchStatus === "success" && userResults.length === 0 && (
              <p className="conversations-state">Nenhum usuário disponível encontrado.</p>
            )}
            <ul className="conversation-user-results">
              {userResults.map((result) => (
                <li key={result.id}>
                  <button
                    type="button"
                    onClick={() => startConversation(result.id)}
                    disabled={isCreating}
                  >
                    <Avatar name={result.name} imageUrl={result.avatar} size="sm" />
                    <span>{result.name}</span>
                    {isCreating && <small>Abrindo...</small>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      {callSession && (
        <Suspense fallback={
          <div className="conversation-call-backdrop">
            <p className="conversation-call-dialog__status" role="status">
              Carregando interface da chamada...
            </p>
          </div>
        }>
          <CallDialog
            call={callSession}
            onAccept={acceptCall}
            onDecline={declineCall}
            onHangup={closeCall}
            onError={handleLiveKitError}
            onRemoteJoined={handleRemoteJoined}
          />
        </Suspense>
      )}
    </main>
  );
}
