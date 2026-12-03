import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "../../../app/providers/AuthContext";
import { communityService } from "../services/communityService";
import { useMessages } from "./useMessages";

vi.mock("../../../app/providers/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/communityService", () => ({
  communityService: {
    listChannels: vi.fn(),
    listMessages: vi.fn(),
    createMessage: vi.fn(),
  },
}));

describe("useMessages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      accessToken: "test-token",
      user: { id: 5, name: "Rafa" },
    });
    communityService.listChannels.mockResolvedValue([
      { id: 12, name: "geral", isPrivate: false },
    ]);
    communityService.listMessages.mockResolvedValue([]);
    communityService.createMessage.mockResolvedValue({
      id: 55,
      content: "Olá",
      createdAt: "2026-12-03T12:00:00.000Z",
      author: { user: { id: 5, name: "Rafa" } },
    });
  });

  it("carrega mensagens persistidas e envia para a API", async () => {
    const { result } = renderHook(() => useMessages("8"));

    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.channel).toMatchObject({ id: 12, name: "geral" });

    await act(async () => {
      await result.current.addMessage("Olá");
    });

    expect(communityService.createMessage).toHaveBeenCalledWith(
      "8",
      12,
      "Olá",
      "test-token",
    );
    expect(result.current.messages).toEqual([
      expect.objectContaining({ id: "55", content: "Olá", type: "sender", status: "sent" }),
    ]);
  });
});
