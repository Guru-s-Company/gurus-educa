import { useCallback, useEffect, useState } from "react";
import { conversationService } from "../services/conversationService";

const EMPTY_THREAD = {
  conversationId: null,
  messages: [],
  status: "idle",
  error: null,
  pagination: null,
  isLoadingOlder: false,
};

export function useConversationMessages(conversationId, accessToken) {
  const [threadState, setThreadState] = useState(EMPTY_THREAD);
  const isCurrentThread = threadState.conversationId === conversationId;
  const messages = isCurrentThread ? threadState.messages : EMPTY_THREAD.messages;
  const firstMessageId = messages[0]?.id;
  const status = !conversationId
    ? "idle"
    : isCurrentThread
      ? threadState.status
      : "loading";
  const error = isCurrentThread ? threadState.error : null;
  const pagination = isCurrentThread ? threadState.pagination : null;
  const isLoadingOlder = isCurrentThread && threadState.isLoadingOlder;

  const updateThread = useCallback((updates) => {
    setThreadState((current) => {
      const base = current.conversationId === conversationId
        ? current
        : { ...EMPTY_THREAD, conversationId, status: "loading" };
      return {
        ...base,
        ...(typeof updates === "function" ? updates(base) : updates),
        conversationId,
      };
    });
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId || !accessToken) return undefined;
    const controller = new AbortController();
    let active = true;

    conversationService.listMessages(conversationId, accessToken, { signal: controller.signal })
      .then((result) => {
        if (active) {
          setThreadState({
            ...EMPTY_THREAD,
            conversationId,
            messages: result.data,
            pagination: result.pagination,
            status: "success",
          });
        }
      })
      .catch((requestError) => {
        if (active && !controller.signal.aborted) {
          setThreadState({
            ...EMPTY_THREAD,
            conversationId,
            status: "error",
            error: requestError,
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, conversationId]);

  const load = useCallback(async () => {
    if (!conversationId || !accessToken) return;
    updateThread({ status: "loading", error: null });
    try {
      const result = await conversationService.listMessages(conversationId, accessToken);
      updateThread({
        messages: result.data,
        pagination: result.pagination,
        status: "success",
        error: null,
      });
    } catch (requestError) {
      updateThread({ status: "error", error: requestError });
    }
  }, [accessToken, conversationId, updateThread]);

  const loadOlder = useCallback(async () => {
    const before = firstMessageId;
    if (!before || !pagination?.hasNext || isLoadingOlder) return false;
    updateThread({ isLoadingOlder: true, error: null });
    try {
      const result = await conversationService.listMessages(conversationId, accessToken, { before });
      updateThread((current) => ({
        messages: [...result.data, ...current.messages],
        pagination: result.pagination,
        isLoadingOlder: false,
      }));
      return result.data.length > 0;
    } catch (requestError) {
      updateThread({ error: requestError, isLoadingOlder: false });
      return false;
    }
  }, [accessToken, conversationId, firstMessageId, isLoadingOlder, pagination, updateThread]);

  const send = useCallback(async (content, file) => {
    const message = await conversationService.createMessage(
      conversationId,
      { content: content.trim(), hasAttachment: Boolean(file) },
      accessToken,
    );

    if (file) {
      let upload;
      try {
        upload = await conversationService.createAttachmentUpload(
          conversationId,
          message.id,
          file,
          accessToken,
        );
        await conversationService.uploadAttachment(upload.uploadUrl, file);
      } catch (uploadError) {
        if (upload?.attachment?.id) {
          try {
            await conversationService.deleteAttachment(
              conversationId,
              message.id,
              upload.attachment.id,
              accessToken,
            );
          } catch (cleanupError) {
            console.error("Falha ao remover anexo após erro no envio:", cleanupError);
          }
        }
        try {
          await conversationService.deleteMessage(conversationId, message.id, accessToken);
        } catch (cleanupError) {
          console.error("Falha ao remover mensagem após erro no envio do anexo:", cleanupError);
        }
        throw uploadError;
      }
    }

    if (file) {
      await load();
    } else {
      updateThread((current) => ({ messages: [...current.messages, message] }));
    }
    return message;
  }, [accessToken, conversationId, load, updateThread]);

  const update = useCallback(async (messageId, content) => {
    const updated = await conversationService.updateMessage(
      conversationId,
      messageId,
      content,
      accessToken,
    );
    updateThread((current) => ({
      messages: current.messages.map((message) =>
        message.id === messageId ? { ...message, ...updated } : message,
      ),
    }));
  }, [accessToken, conversationId, updateThread]);

  const remove = useCallback(async (messageId) => {
    await conversationService.deleteMessage(conversationId, messageId, accessToken);
    updateThread((current) => ({
      messages: current.messages.filter((message) => message.id !== messageId),
    }));
  }, [accessToken, conversationId, updateThread]);

  return {
    messages,
    status,
    error,
    pagination,
    isLoadingOlder,
    loadOlder,
    send,
    update,
    remove,
    reload: load,
  };
}
