import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Sidebar from "./Sidebar";

function renderSidebar() {
  return render(
    <MemoryRouter>
      <Sidebar />
    </MemoryRouter>,
  );
}

describe("Sidebar", () => {
  it("expands when a navigation item is hovered and collapses after leaving", () => {
    const { container } = renderSidebar();
    const sidebar = container.querySelector("#sidebar");

    expect(sidebar).toHaveClass("collapsed");

    fireEvent.mouseEnter(screen.getByRole("link", { name: "Início" }));
    expect(sidebar).toHaveClass("expanded");

    fireEvent.mouseLeave(sidebar);
    expect(sidebar).toHaveClass("collapsed");
  });

  it("does not render a theme toggle", () => {
    renderSidebar();

    expect(
      screen.queryByRole("button", { name: /alternar para tema/i }),
    ).not.toBeInTheDocument();
  });
});
