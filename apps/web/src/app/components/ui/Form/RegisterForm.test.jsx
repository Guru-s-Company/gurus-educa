import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RegisterForm from "./RegisterForm";

const WAIT = { timeout: 3000 };

/**
 * @param {HTMLElement} container
 */
function getInputByName(container, name) {
  return container.querySelector(`[name="${name}"]`);
}

/**
 * Preenche a etapa de credenciais e avança para a etapa 2.
 */
async function advanceToPersonalStep(user) {
  await user.type(screen.getByLabelText("Email"), "guru@example.com");
  await user.type(screen.getByLabelText("Senha"), "Senha@123");
  await user.type(screen.getByLabelText("Confirmar senha"), "Senha@123");
  await user.click(screen.getByRole("button", { name: "Prosseguir" }));

  await waitFor(() => {
    expect(screen.getByRole("img", { name: "Etapa 2 de 2" })).toBeInTheDocument();
  }, WAIT);
}

describe("RegisterForm", () => {
  it("não avança quando a etapa 1 tem erros", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<RegisterForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Email"), "email-invalido");
    await user.click(screen.getByRole("button", { name: "Prosseguir" }));

    expect(await screen.findByText("Email inválido")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Etapa 1 de 2" })).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("exige confirmação de senha igual à senha", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<RegisterForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Email"), "guru@example.com");
    await user.type(screen.getByLabelText("Senha"), "Senha@123");
    await user.type(screen.getByLabelText("Confirmar senha"), "Outra@123");
    await user.click(screen.getByRole("button", { name: "Prosseguir" }));

    expect(await screen.findByText("Senhas não coincidem")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("mostra os requisitos de senha em tooltip e sinaliza os atendidos", async () => {
    const user = userEvent.setup();

    render(<RegisterForm onSubmit={vi.fn()} />);

    const tooltip = screen.getByRole("button", { name: "Requisitos da senha" });
    expect(tooltip).toBeInTheDocument();

    // Os requisitos ficam no tooltip, sem ocupar o fluxo do card.
    expect(screen.getByRole("tooltip")).toHaveTextContent("Pelo menos 8 caracteres");
    expect(document.querySelector(".register-form__requirements")).toBeNull();

    await user.type(screen.getByLabelText("Senha"), "Senha@123");

    await waitFor(() => {
      const satisfied = document.querySelectorAll(
        ".register-form__requirements-list li.is-satisfied",
      );
      expect(satisfied).toHaveLength(5);
    }, WAIT);
  });

  it("envia os dados no contrato da API e normaliza documentos", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    const { container } = render(<RegisterForm onSubmit={onSubmit} />);

    await advanceToPersonalStep(user);

    await user.type(screen.getByLabelText("Nome Completo"), "Cleiton Guru da Silva");
    await user.type(getInputByName(container, "cpf"), "12345678901");
    await user.type(getInputByName(container, "phone"), "11987654321");
    await user.click(screen.getByRole("combobox", { name: /Escolaridade/ }));
    await user.click(screen.getByRole("option", { name: "Graduação" }));
    await user.click(screen.getByRole("button", { name: "Cadastrar" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    }, WAIT);

    expect(onSubmit).toHaveBeenCalledWith({
      email: "guru@example.com",
      password: "Senha@123",
      confirmPassword: "Senha@123",
      fullName: "Cleiton Guru da Silva",
      cpf: "12345678901",
      phone: "11987654321",
      education: "graduacao",
    });
  });

  it("não envia quando faltam dados na etapa 2", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<RegisterForm onSubmit={onSubmit} />);

    await advanceToPersonalStep(user);
    await user.click(screen.getByRole("button", { name: "Cadastrar" }));

    expect(await screen.findByText("Nome completo é obrigatório")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("impede submissões duplicadas enquanto o envio está em andamento", async () => {
    const onSubmit = vi.fn();

    const { container } = render(<RegisterForm onSubmit={onSubmit} isSubmitting />);

    const button = container.querySelector('button[type="submit"]');
    expect(button).toBeDisabled();
    expect(container.querySelector("form")).toHaveAttribute("aria-busy", "true");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("exibe os erros devolvidos pela API", () => {
    render(
      <RegisterForm
        onSubmit={vi.fn()}
        fieldErrors={{ email: "Email já cadastrado", password: "Senha fraca" }}
      />,
    );

    expect(screen.getByText("Email já cadastrado")).toBeInTheDocument();
    expect(screen.getByText("Senha fraca")).toBeInTheDocument();
  });
});
