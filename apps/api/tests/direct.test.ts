import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import {
  addOrganizationMember,
  authenticatedRequest,
  createTestOrganization,
  createTestUser,
} from "./helpers";
import { app } from "../src/server";

describe("Direct conversation routes", () => {
  it("enforces privacy and supports persistent one-to-one messages", async () => {
    const sender = await createTestUser({ name: "Direct Sender" });
    const recipient = await createTestUser({ name: "Direct Recipient" });

    await prisma.user.update({
      where: { id: recipient.id },
      data: { privacySettings: { allowDirectMessages: "none" } },
    });

    const search = await authenticatedRequest(app, sender.accessToken)
      .get("/conversations/users")
      .query({ search: "Direct Recipient" });
    expect(search.status).toBe(200);
    expect(search.body.data).toEqual([]);

    const create = await authenticatedRequest(app, sender.accessToken)
      .post("/conversations")
      .send({ targetUserId: recipient.id });
    expect(create.status).toBe(403);

    await prisma.user.update({
      where: { id: recipient.id },
      data: { privacySettings: { allowDirectMessages: "organization" } },
    });

    const denied = await authenticatedRequest(app, sender.accessToken)
      .post("/conversations")
      .send({ targetUserId: recipient.id });
    expect(denied.status).toBe(403);

    const organization = await createTestOrganization(sender.id);
    await addOrganizationMember(organization.id, sender.id);
    await addOrganizationMember(organization.id, recipient.id);

    const created = await authenticatedRequest(app, sender.accessToken)
      .post("/conversations")
      .send({ targetUserId: recipient.id });
    expect(created.status).toBe(201);
    expect(created.body.otherUser.id).toBe(recipient.id);

    const conversationId = created.body.id;

    const createdMessage = await authenticatedRequest(app, sender.accessToken)
      .post(`/conversations/${conversationId}/messages`)
      .send({ content: "Olá!" });
    expect(createdMessage.status).toBe(201);

    const deniedEdit = await authenticatedRequest(app, recipient.accessToken)
      .patch(`/conversations/${conversationId}/messages/${createdMessage.body.id}`)
      .send({ content: "Alteração indevida" });
    expect(deniedEdit.status).toBe(403);

    const removed = await authenticatedRequest(app, sender.accessToken)
      .delete(`/conversations/${conversationId}/messages/${createdMessage.body.id}`);
    expect(removed.status).toBe(204);

    const messages = await authenticatedRequest(app, recipient.accessToken)
      .get(`/conversations/${conversationId}/messages`);
    expect(messages.status).toBe(200);
    expect(messages.body.data).toEqual([]);
  });
});
