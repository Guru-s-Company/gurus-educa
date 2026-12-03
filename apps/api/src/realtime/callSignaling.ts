import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { z } from "zod";
import { verifyAccessToken } from "../lib/auth";
import { env } from "../lib/env";
import { ForbiddenError, NotFoundError, isAppError } from "../lib/errors";
import { logger } from "../lib/logger";
import { prisma } from "../lib/prisma";

type Acknowledgement = (response: {
  ok: boolean;
  code?: string;
  message?: string;
}) => void;

interface CallInvite {
  conversationId: number;
  callType: "AUDIO" | "VIDEO";
}

interface ConversationCallEvent {
  conversationId: number;
}

interface ServerToClientEvents {
  "calls:incoming": (call: CallInvite & { callerId: number; callerName: string }) => void;
  "calls:declined": (event: ConversationCallEvent & { declinerName: string }) => void;
  "calls:ended": (event: ConversationCallEvent & { userName: string }) => void;
}

interface ClientToServerEvents {
  "calls:invite": (call: CallInvite, acknowledge?: Acknowledgement) => void;
  "calls:decline": (event: ConversationCallEvent, acknowledge?: Acknowledgement) => void;
  "calls:end": (event: ConversationCallEvent, acknowledge?: Acknowledgement) => void;
}

interface SocketData {
  userId: number;
  userName: string;
  lastInviteAt?: number;
}

const callInviteSchema = z.object({
  conversationId: z.number().int().positive(),
  callType: z.enum(["AUDIO", "VIDEO"]),
});

const conversationEventSchema = z.object({
  conversationId: z.number().int().positive(),
});

export function attachCallSignaling(httpServer: HttpServer): Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
> {
  const allowedOrigins = env.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean);
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
    httpServer,
    {
      path: env.SOCKET_IO_PATH,
      cors: { origin: allowedOrigins, credentials: true },
    },
  );

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string" || !token) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      const payload = await verifyAccessToken(token);
      const userId = Number(payload.sub);
      if (!Number.isSafeInteger(userId) || userId <= 0) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, isActive: true },
      });
      if (!user?.isActive) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      socket.data.userId = user.id;
      socket.data.userName = user.name;
      next();
    } catch (error) {
      logger.warn({ err: error }, "Socket.IO authentication failed");
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (socket) => {
    const userRoom = `user:${socket.data.userId}`;
    socket.join(userRoom);

    socket.on("calls:invite", async (payload, acknowledge) => {
      const result = callInviteSchema.safeParse(payload);
      if (!result.success) {
        acknowledge?.({ ok: false, code: "VALIDATION_ERROR", message: "Dados de chamada inválidos." });
        return;
      }

      const now = Date.now();
      if (socket.data.lastInviteAt && now - socket.data.lastInviteAt < 3000) {
        acknowledge?.({ ok: false, code: "RATE_LIMITED", message: "Aguarde antes de iniciar outra chamada." });
        return;
      }
      socket.data.lastInviteAt = now;

      try {
        const conversation = await prisma.directConversation.findUnique({
          where: { id: result.data.conversationId },
          select: {
            userAId: true,
            userBId: true,
            userA: { select: { isActive: true } },
            userB: { select: { isActive: true } },
          },
        });

        if (!conversation) throw new NotFoundError("Conversa", result.data.conversationId);
        const isUserA = conversation.userAId === socket.data.userId;
        if (!isUserA && conversation.userBId !== socket.data.userId) {
          throw new ForbiddenError("Você não participa desta conversa");
        }

        const recipientId = isUserA ? conversation.userBId : conversation.userAId;
        const recipientIsActive = isUserA ? conversation.userB.isActive : conversation.userA.isActive;
        if (!recipientIsActive || (await io.in(`user:${recipientId}`).fetchSockets()).length === 0) {
          acknowledge?.({
            ok: false,
            code: "USER_OFFLINE",
            message: "A outra pessoa não está disponível para atender.",
          });
          return;
        }

        io.to(`user:${recipientId}`).emit("calls:incoming", {
          ...result.data,
          callerId: socket.data.userId,
          callerName: socket.data.userName,
        });
        acknowledge?.({ ok: true });
      } catch (error) {
        respondWithError(error, acknowledge, "Não foi possível iniciar a chamada.");
      }
    });

    socket.on("calls:decline", async (payload, acknowledge) => {
      await relayConversationEvent(
        io,
        socket.data,
        payload,
        acknowledge,
        "calls:declined",
      );
    });

    socket.on("calls:end", async (payload, acknowledge) => {
      await relayConversationEvent(
        io,
        socket.data,
        payload,
        acknowledge,
        "calls:ended",
      );
    });
  });

  return io;
}

async function relayConversationEvent(
  io: Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>,
  user: SocketData,
  payload: ConversationCallEvent,
  acknowledge: Acknowledgement | undefined,
  eventName: "calls:declined" | "calls:ended",
): Promise<void> {
  const result = conversationEventSchema.safeParse(payload);
  if (!result.success) {
    acknowledge?.({ ok: false, code: "VALIDATION_ERROR", message: "Dados de chamada inválidos." });
    return;
  }

  try {
    const conversation = await prisma.directConversation.findUnique({
      where: { id: result.data.conversationId },
      select: { userAId: true, userBId: true },
    });

    if (!conversation) throw new NotFoundError("Conversa", result.data.conversationId);
    const isUserA = conversation.userAId === user.userId;
    if (!isUserA && conversation.userBId !== user.userId) {
      throw new ForbiddenError("Você não participa desta conversa");
    }

    const recipientId = isUserA ? conversation.userBId : conversation.userAId;
    if (eventName === "calls:declined") {
      io.to(`user:${recipientId}`).emit("calls:declined", {
        conversationId: result.data.conversationId,
        declinerName: user.userName,
      });
    } else {
      io.to(`user:${recipientId}`).emit("calls:ended", {
        conversationId: result.data.conversationId,
        userName: user.userName,
      });
    }
    acknowledge?.({ ok: true });
  } catch (error) {
    respondWithError(error, acknowledge, "Não foi possível atualizar a chamada.");
  }
}

function respondWithError(
  error: unknown,
  acknowledge: Acknowledgement | undefined,
  fallbackMessage: string,
): void {
  if (isAppError(error)) {
    acknowledge?.({ ok: false, code: error.code, message: error.message });
    return;
  }

  logger.error({ err: error }, "Call signaling request failed");
  acknowledge?.({
    ok: false,
    code: "INTERNAL_ERROR",
    message: fallbackMessage,
  });
}
