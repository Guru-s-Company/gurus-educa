import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import AuthCard from "./AuthCard";

describe("AuthCard", () => {
  it("renderiza cabeçalho, conteúdo e rodapé", () => {
    render(
      <AuthCard eyebrow="Bem-vindo de volta" title="Entrar" footer={<a href="/cadastro">Criar conta</a>}>
        <p>Formulário</p>
      </AuthCard>,
    );

    expect(screen.getByText("Bem-vindo de volta")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.getByText("Formulário")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Criar conta" })).toBeInTheDocument();
  });

  it("reserva o espaço do mascote", () => {
    const { container } = render(
      <AuthCard title="Entrar">
        <p>Formulário</p>
      </AuthCard>,
    );

    const slot = container.querySelector('[data-slot="mascote"]');
    expect(slot).toBeInTheDocument();
    expect(slot).toHaveAttribute("aria-hidden", "true");
    expect(slot).toBeEmptyDOMElement();
  });

  it("renderiza o mascote quando fornecido", () => {
    const { container } = render(
      <AuthCard title="Entrar" mascot={<svg data-testid="mascote-svg" />}>
        <p>Formulário</p>
      </AuthCard>,
    );

    expect(screen.getByTestId("mascote-svg")).toBeInTheDocument();
    expect(
      container.querySelector('[data-slot="mascote"]'),
    ).not.toBeEmptyDOMElement();
  });

  it("posiciona o mascote conforme o lado informado", () => {
    const { container: right } = render(
      <AuthCard title="Entrar" mascotSide="right">
        <p>Formulário</p>
      </AuthCard>,
    );
    expect(right.querySelector(".auth-card")).toHaveClass("auth-card--mascot-right");

    const { container: left } = render(
      <AuthCard title="Cadastro" variant="register" mascotSide="left">
        <p>Formulário</p>
      </AuthCard>,
    );
    expect(left.querySelector(".auth-card")).toHaveClass(
      "auth-card--mascot-left",
      "auth-card--register",
    );
  });
});
