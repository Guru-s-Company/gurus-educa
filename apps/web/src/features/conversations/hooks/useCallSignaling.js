import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { API_URL } from "../../../services/api/client";

const SOCKET_PATH = import.meta.env.VITE_SOCKET_IO_PATH || "/socket.io";

export function useCallSignaling(accessToken, eventHandlers) {
  const socketRef = useRef(null);
  const eventHandlersRef = useRef(eventHandlers);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(null);

  useEffect(() => {
    eventHandlersRef.current = eventHandlers;
  }, [eventHandlers]);

  useEffect(() => {
    if (!accessToken) return undefined;

    const socket = io(API_URL, {
      path: SOCKET_PATH,
      auth: { token: accessToken },
      withCredentials: true,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setIsConnected(true);
      setConnectionError(null);
    });
    socket.on("disconnect", () => setIsConnected(false));
    socket.on("connect_error", (error) => {
      setIsConnected(false);
      setConnectionError(error.message || "Não foi possível conectar à sinalização de chamadas.");
    });
    socket.on("calls:incoming", (call) => eventHandlersRef.current?.onIncomingCall?.(call));
    socket.on("calls:declined", (event) =>
      eventHandlersRef.current?.onRemoteCallEvent?.({ ...event, type: "declined" }),
    );
    socket.on("calls:ended", (event) =>
      eventHandlersRef.current?.onRemoteCallEvent?.({ ...event, type: "ended" }),
    );

    return () => {
      socketRef.current = null;
      socket.disconnect();
    };
  }, [accessToken]);

  const emitWithAcknowledgement = useCallback((eventName, payload) => {
    const socket = socketRef.current;
    if (!socket?.connected) {
      return Promise.reject(new Error("A conexão de chamadas não está disponível."));
    }

    return new Promise((resolve, reject) => {
      socket.timeout(5000).emit(eventName, payload, (timeoutError, response) => {
        if (timeoutError) {
          reject(new Error("A sinalização da chamada não respondeu."));
          return;
        }
        if (!response?.ok) {
          const error = new Error(response?.message || "Não foi possível concluir a chamada.");
          error.code = response?.code;
          reject(error);
          return;
        }
        resolve(response);
      });
    });
  }, []);

  const invite = useCallback(
    (conversationId, callType) =>
      emitWithAcknowledgement("calls:invite", { conversationId, callType }),
    [emitWithAcknowledgement],
  );

  const decline = useCallback(
    (conversationId) =>
      emitWithAcknowledgement("calls:decline", { conversationId }),
    [emitWithAcknowledgement],
  );

  const end = useCallback(
    (conversationId) =>
      emitWithAcknowledgement("calls:end", { conversationId }),
    [emitWithAcknowledgement],
  );

  return {
    isConnected,
    connectionError,
    invite,
    decline,
    end,
  };
}
