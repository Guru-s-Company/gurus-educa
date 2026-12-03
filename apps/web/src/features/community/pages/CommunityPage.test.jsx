import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CommunityPage from "./CommunityPage";
import { useAuth } from "../../../app/providers/AuthContext";
import { communityService } from "../services/communityService";

vi.mock("../../../app/providers/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/communityService", () => ({
  communityService: {
    list: vi.fn(),
    join: vi.fn(),
  },
}));

const memberCommunity = {
  id: 8,
  title: "Grupo de biologia",
  description: "Estudos de biologia",
  memberCount: 12,
  channelCount: 2,
  isMember: true,
};

function renderPage() {
  return render(
    <MemoryRouter>
      <CommunityPage />
    </MemoryRouter>,
  );
}

describe("CommunityPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ accessToken: "test-token" });
    communityService.list.mockResolvedValue([memberCommunity]);
    communityService.join.mockResolvedValue({ joined: true });
  });

  it("carrega comunidades da API e aplica a pesquisa", async () => {
    renderPage();

    expect(await screen.findByText("Grupo de biologia")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar comunidades" }), {
      target: { value: "biologia" },
    });

    await waitFor(() => {
      expect(communityService.list).toHaveBeenLastCalledWith(
        "test-token",
        expect.objectContaining({ mine: true, search: "biologia" }),
      );
    });
  });

  it("solicita entrada em comunidade pública e atualiza o card", async () => {
    communityService.list.mockResolvedValue([
      { ...memberCommunity, isMember: false, joinPolicy: "OPEN" },
    ]);
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Entrar na comunidade" }));

    await waitFor(() => {
      expect(communityService.join).toHaveBeenCalledWith(8, "test-token");
    });
    expect(await screen.findByRole("link", { name: "Abrir comunidade" })).toHaveAttribute(
      "href",
      "/comunidades/8",
    );
  });

  it("aplica o filtro de comunidades selecionado", async () => {
    const { container } = renderPage();

    fireEvent.click(
      screen.getByRole("button", { name: "Alternar para Explorar comunidades" }),
    );
    fireEvent.transitionEnd(
      container.querySelector(".community-page__transition-circle"),
      { propertyName: "clip-path" },
    );

    fireEvent.click(await screen.findByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "Populares" }));

    await waitFor(() => {
      expect(communityService.list).toHaveBeenLastCalledWith(
        "test-token",
        expect.objectContaining({ mine: false, search: "", sortBy: "members" }),
      );
    });
  });

  it("exibe um ícone de exploração no botão flutuante", () => {
    const { container } = renderPage();

    const toggle = screen.getByRole("button", {
      name: "Alternar para Explorar comunidades",
    });

    expect(toggle).not.toHaveTextContent("i");
    expect(toggle.querySelector("svg")).toHaveClass("lucide-compass");
    expect(toggle.parentElement).toHaveClass("community-page__mode-content");

    fireEvent.click(toggle);
    fireEvent.transitionEnd(
      container.querySelector(".community-page__transition-circle"),
      { propertyName: "clip-path" },
    );

    const returnToggle = screen.getByRole("button", {
      name: "Alternar para Minhas comunidades",
    });
    expect(returnToggle.querySelector("svg")).toHaveClass("lucide-users");
  });
});
