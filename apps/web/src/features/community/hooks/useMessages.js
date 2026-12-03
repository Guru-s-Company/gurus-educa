import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../app/providers/AuthContext";
import { communityService } from "../services/communityService";

function mapMessage(message, user) {
  const author = message.author?.user ?? message.author;
  const authorId = author?.id == null ? "" : String(author.id);

  return {
    id: String(message.id),
    author: {
      id: authorId,
      name: author?.name ?? "Usuário",
    },
    content: message.content ?? "",
    attachments: [],
    createdAt: message.createdAt,
    editedAt: message.editedAt ?? undefined,
    type: authorId === String(user?.id) ? "sender" : "recipient",
    status: "sent",
  };
}

export function useMessages(organizationId, enabled = true, preferredChannelId = null) {
  const { accessToken, user } = useAuth();
  const [channel, setChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState(enabled ? "loading" : "idle");
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    async function loadMessages() {
      setStatus("loading");
      setError(null);

      try {
        const channels = await communityService.listChannels(
          organizationId,
          accessToken,
          { signal: controller.signal },
        );
        const selectedChannel =
          channels.find((item) => item.id === Number(preferredChannelId)) ??
          channels.find((item) => item.name.toLowerCase() === "geral") ??
          channels.find((item) => !item.isPrivate);

        if (!selectedChannel) {
          throw new Error("Esta comunidade ainda não possui um canal público.");
        }

        const result = await communityService.listMessages(
          organizationId,
          selectedChannel.id,
          accessToken,
          { signal: controller.signal },
        );

        if (active) {
          setChannel(selectedChannel);
          setMessages(result.map((message) => mapMessage(message, user)));
          setStatus("success");
        }
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setError(requestError);
          setStatus("error");
        }
      }
    }

    loadMessages();
    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, enabled, organizationId, preferredChannelId, reloadKey, user]);

  const addMessage = useCallback(
    async (content, attachments = []) => {
      if (attachments.length > 0) {
        throw new Error("O envio de anexos ainda não está disponível para mensagens da comunidade.");
      }
      if (!channel) {
        throw new Error("O canal ainda não está pronto para receber mensagens.");
      }

      const optimisticId = `local-${Date.now()}`;
      const optimisticMessage = {
        id: optimisticId,
        author: {
          id: String(user?.id ?? ""),
          name: user?.name ?? "Você",
        },
        content,
        attachments: [],
        createdAt: new Date().toISOString(),
        type: "sender",
        status: "sending",
      };

      setMessages((current) => [...current, optimisticMessage]);

      try {
        const savedMessage = await communityService.createMessage(
          organizationId,
          channel.id,
          content,
          accessToken,
        );
        const mappedMessage = mapMessage(savedMessage, user);
        setMessages((current) =>
          current.map((message) =>
            message.id === optimisticId ? mappedMessage : message,
          ),
        );
      } catch (requestError) {
        setMessages((current) =>
          current.map((message) =>
            message.id === optimisticId
              ? { ...message, status: "failed" }
              : message,
          ),
        );
        throw requestError;
      }
    },
    [accessToken, channel, organizationId, user],
  );

  return { channel, messages, status, error, addMessage, reload };
}
