import { EducationLevel } from "../../generated/prisma/enums";

/**
 * Valores de escolaridade aceitos pela API (contrato público).
 * O mapeamento para o enum EducationLevel do Prisma fica centralizado aqui.
 */
export const EDUCATION_VALUES = [
  "ensino-fundamental",
  "ensino-medio",
  "graduacao",
  "pos-graduacao",
] as const;

export type EducationValue = (typeof EDUCATION_VALUES)[number];

const EDUCATION_MAP: Record<EducationValue, EducationLevel> = {
  "ensino-fundamental": EducationLevel.ENSINO_FUNDAMENTAL,
  "ensino-medio": EducationLevel.ENSINO_MEDIO,
  graduacao: EducationLevel.GRADUACAO,
  "pos-graduacao": EducationLevel.POS_GRADUACAO,
};

/**
 * Converte o valor de escolaridade recebido no enum do Prisma.
 */
export function toEducationLevel(value: string): EducationLevel {
  const mapped = EDUCATION_MAP[value as EducationValue];
  if (!mapped) {
    throw new Error(`Escolaridade inválida: ${value}`);
  }
  return mapped;
}
