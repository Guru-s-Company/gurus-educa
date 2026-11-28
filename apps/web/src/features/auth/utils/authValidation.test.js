import { describe, expect, it } from "vitest";
import {
  formatCpf,
  formatPhone,
  mapApiFieldErrors,
  onlyDigits,
  validateCredentialsStep,
  validateCpf,
  validateEmail,
  validateLoginForm,
  validatePassword,
  validatePersonalStep,
  validatePhone,
} from "./authValidation";

describe("formatCpf", () => {
  it("aplica a máscara progressiva", () => {
    expect(formatCpf("12345678901")).toBe("123.456.789-01");
  });

  it("ignora caracteres não numéricos", () => {
    expect(formatCpf("123.456.789-01")).toBe("123.456.789-01");
  });

  it("limita a 11 dígitos", () => {
    expect(formatCpf("123456789012345")).toBe("123.456.789-01");
  });
});

describe("formatPhone", () => {
  it("formata celular com 11 dígitos", () => {
    expect(formatPhone("11987654321")).toBe("(11) 98765-4321");
  });

  it("formata telefone com 10 dígitos", () => {
    expect(formatPhone("1132654321")).toBe("(11) 3265-4321");
  });
});

describe("onlyDigits", () => {
  it("remove tudo que não for dígito", () => {
    expect(onlyDigits("(11) 98765-4321")).toBe("11987654321");
  });
});

describe("validateEmail", () => {
  it("exige email preenchido", () => {
    expect(validateEmail("")).toBe("Email é obrigatório");
  });

  it("recusa email malformado", () => {
    expect(validateEmail("email-invalido")).toBe("Email inválido");
  });

  it("aceita email válido", () => {
    expect(validateEmail("guru@example.com")).toBeNull();
  });
});

describe("validatePassword", () => {
  it("recusa senha fraca", () => {
    expect(validatePassword("123")).toBe("Senha deve atender a todos os requisitos");
  });

  it("recusa senha sem caractere especial", () => {
    expect(validatePassword("Senha1234")).toBe("Senha deve atender a todos os requisitos");
  });

  it("aceita senha forte", () => {
    expect(validatePassword("Senha@123")).toBeNull();
  });
});

describe("validateCpf / validatePhone", () => {
  it("recusa CPF com tamanho inválido", () => {
    expect(validateCpf("123")).toBe("CPF deve conter 11 dígitos");
  });

  it("aceita CPF com 11 dígitos", () => {
    expect(validateCpf("123.456.789-01")).toBeNull();
  });

  it("recusa telefone curto", () => {
    expect(validatePhone("1234")).toBe("Celular deve conter DDD + número (10 ou 11 dígitos)");
  });

  it("aceita telefone válido", () => {
    expect(validatePhone("(11) 98765-4321")).toBeNull();
  });
});

describe("validateCredentialsStep", () => {
  it("aponta cada campo inválido", () => {
    const errors = validateCredentialsStep({
      email: "invalido",
      password: "123",
      confirmPassword: "456",
    });

    expect(Object.keys(errors).sort()).toEqual(["confirmPassword", "email", "password"]);
  });

  it("não retorna erros com dados válidos", () => {
    const errors = validateCredentialsStep({
      email: "guru@example.com",
      password: "Senha@123",
      confirmPassword: "Senha@123",
    });

    expect(errors).toEqual({});
  });
});

describe("validatePersonalStep", () => {
  it("exige nome, cpf, celular e escolaridade", () => {
    const errors = validatePersonalStep({ fullName: "", cpf: "", phone: "", education: "" });

    expect(Object.keys(errors).sort()).toEqual(["cpf", "education", "fullName", "phone"]);
  });

  it("não retorna erros com dados válidos", () => {
    const errors = validatePersonalStep({
      fullName: "Cleiton Guru da Silva",
      cpf: "12345678901",
      phone: "11987654321",
      education: "graduacao",
    });

    expect(errors).toEqual({});
  });
});

describe("validateLoginForm", () => {
  it("exige email e senha", () => {
    expect(Object.keys(validateLoginForm({ email: "", password: "" })).sort()).toEqual([
      "email",
      "password",
    ]);
  });
});

describe("mapApiFieldErrors", () => {
  it("converte detalhes da API em erros por campo", () => {
    const errors = mapApiFieldErrors([
      { path: "email", message: "Email inválido" },
      { path: "confirmPassword", message: "Senhas não coincidem" },
    ]);

    expect(errors).toEqual({
      email: "Email inválido",
      confirmPassword: "Senhas não coincidem",
    });
  });

  it("ignora detalhes fora do formato esperado", () => {
    expect(mapApiFieldErrors(undefined)).toEqual({});
    expect(mapApiFieldErrors(["texto"])).toEqual({});
  });
});
