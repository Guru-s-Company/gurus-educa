import { AccessToken } from "livekit-server-sdk";
import { env } from "../lib/env";
import { AppError, ForbiddenError, NotFoundError, UnauthorizedError } from "../lib/errors";
import { prisma } from "../lib/prisma";

export class CallService {
  async createToken(userId: number, conversationId: number) {
    if (!env.LIVEKIT_URL || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) {
      throw new AppError(
        "Chamadas não estão configuradas no servidor.",
        "CALLS_NOT_CONFIGURED",
        503,
      );
    }

    const conversation = await prisma.directConversation.findUnique({
      where: { id: conversationId },
      select: { userAId: true, userBId: true },
    });

    if (!conversation) {
      throw new NotFoundError("Conversa", conversationId);
    }

    if (conversation.userAId !== userId && conversation.userBId !== userId) {
      throw new ForbiddenError("Você não participa desta conversa");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, isActive: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError("Usuário inativo ou não encontrado");
    }

    const accessToken = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
      identity: String(user.id),
      name: user.name,
      ttl: "2h",
    });
    accessToken.addGrant({
      roomJoin: true,
      room: `direct-${conversationId}`,
      canPublish: true,
      canSubscribe: true,
    });

    return {
      serverUrl: env.LIVEKIT_URL,
      token: await accessToken.toJwt(),
    };
  }
}

export const callService = new CallService();
