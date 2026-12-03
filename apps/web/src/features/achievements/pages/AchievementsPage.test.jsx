import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AchievementsPage from "./AchievementsPage";

const mockUseAchievements = vi.hoisted(() => vi.fn());

vi.mock("../hooks/useAchievements", () => ({
  useAchievements: mockUseAchievements,
}));

vi.mock("../components/AchievementsSummary", () => ({ default: () => null }));
vi.mock("../components/AchievementsStats", () => ({ default: () => null }));
vi.mock("../components/NextAchievement", () => ({ default: () => null }));
vi.mock("../components/AchievementGrid", () => ({ default: () => null }));
vi.mock("../components/AchievementState", () => ({ default: () => null }));
vi.mock("../components/AchievementModal", () => ({ default: () => null }));
vi.mock("../components/AchievementToast", () => ({ default: () => null }));

describe("AchievementsPage", () => {
  afterEach(() => cleanup());

  it("renders the category, status and sorting filters", () => {
    mockUseAchievements.mockReturnValue({
      data: { conquistas: [], resumo: { total: 0 }, vitrine: [] },
      filteredAchievements: [],
      nextAchievement: null,
      vitrineAchievements: [],
      totalDesbloqueadas: 0,
      status: "success",
      error: null,
      filters: { categoria: "TODAS", status: "TODAS", ordenacao: "recentes" },
      updateFilters: vi.fn(),
      resetFilters: vi.fn(),
      togglePin: vi.fn(),
      reload: vi.fn(),
    });

    render(<AchievementsPage />);

    expect(screen.getByRole("group", { name: "Filtrar por categoria" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Filtrar por situação" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Ordenar por/ })).toBeInTheDocument();
  });
});
