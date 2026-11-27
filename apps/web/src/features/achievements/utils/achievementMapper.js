/**
 * @file Domínio da feature Conquistas.
 *
 * Concentra os rótulos, a normalização do contrato e as funções puras
 * de estado/progresso, para que os componentes não dependam do formato
 * devolvido pelo backend.
 */

/**
 * @typedef {Object} Achievement
 * @property {string|number} id
 * @property {string} slug
 * @property {string} nome
 * @property {string} descricao
 * @property {"ESTUDO"|"CONSTANCIA"|"CRONOGRAMA"|"SOCIAL"} categoria
 * @property {"COMUM"|"RARA"|"EPICA"|"LENDARIA"} raridade
 * @property {"MARCO"|"ACUMULATIVA"|"SEQUENCIA"} tipo
 * @property {number} meta - Quantidade alvo para completar a conquista.
 * @property {number} progresso - Quantidade já conquistada.
 * @property {number} xp - XP concedido ao desbloquear.
 * @property {boolean} secreta
 * @property {string} icone - Nome do ícone (mapeado no componente).
 * @property {string|null} desbloqueadaEm - Data ISO ou null.
 * @property {boolean} fixada
 */

/**
 * @typedef {Object} AchievementsSummary
 * @property {number} nivel
 * @property {string} titulo
 * @property {number} xpAtual
 * @property {number} xpProximoNivel
 * @property {number} sequenciaDias
 * @property {number} totalDesbloqueadas
 * @property {number} total
 */

export const ACHIEVEMENT_STATE = Object.freeze({
  BLOQUEADA: "bloqueada",
  EM_PROGRESSO: "em_progresso",
  DESBLOQUEADA: "desbloqueada",
  SECRETA: "secreta",
});

export const ACHIEVEMENT_CATEGORY = Object.freeze({
  ESTUDO: "ESTUDO",
  CONSTANCIA: "CONSTANCIA",
  CRONOGRAMA: "CRONOGRAMA",
  SOCIAL: "SOCIAL",
});

export const ACHIEVEMENT_CATEGORY_LABELS = Object.freeze({
  ESTUDO: "Estudo",
  CONSTANCIA: "Constância",
  CRONOGRAMA: "Cronograma",
  SOCIAL: "Social",
});

export const ACHIEVEMENT_RARITY = Object.freeze({
  COMUM: "COMUM",
  RARA: "RARA",
  EPICA: "EPICA",
  LENDARIA: "LENDARIA",
});

export const ACHIEVEMENT_RARITY_LABELS = Object.freeze({
  COMUM: "Comum",
  RARA: "Rara",
  EPICA: "Épica",
  LENDARIA: "Lendária",
});

export const ACHIEVEMENT_TYPE = Object.freeze({
  MARCO: "MARCO",
  ACUMULATIVA: "ACUMULATIVA",
  SEQUENCIA: "SEQUENCIA",
});

export const ACHIEVEMENT_TYPE_LABELS = Object.freeze({
  MARCO: "Marco",
  ACUMULATIVA: "Acumulativa",
  SEQUENCIA: "Sequência",
});

export const ACHIEVEMENT_STATUS_FILTER = Object.freeze({
  TODAS: "TODAS",
  DESBLOQUEADAS: "DESBLOQUEADAS",
  EM_PROGRESSO: "EM_PROGRESSO",
});

export const ACHIEVEMENT_SORT = Object.freeze({
  RECENTES: "recentes",
  PROGRESSO: "progresso",
  XP: "xp",
  ALFABETICA: "alfabetica",
});

/**
 * Rótulo da categoria com fallback para o valor recebido.
 * @param {string} categoria
 * @returns {string}
 */
export function getCategoryLabel(categoria) {
  return ACHIEVEMENT_CATEGORY_LABELS[categoria] ?? "Conquistas";
}

/**
 * Rótulo da raridade com fallback para o valor recebido.
 * @param {string} raridade
 * @returns {string}
 */
export function getRarityLabel(raridade) {
  return ACHIEVEMENT_RARITY_LABELS[raridade] ?? "Comum";
}

/**
 * Rótulo do tipo com fallback para o valor recebido.
 * @param {string} tipo
 * @returns {string}
 */
export function getTypeLabel(tipo) {
  return ACHIEVEMENT_TYPE_LABELS[tipo] ?? "Marco";
}

/**
 * Define o estado visual e funcional de uma conquista.
 * Secretas só aparecem como tal enquanto não foram desbloqueadas.
 * @param {Achievement} achievement
 * @returns {"bloqueada"|"em_progresso"|"desbloqueada"|"secreta"}
 */
export function getEstado(achievement) {
  if (!achievement) {
    return ACHIEVEMENT_STATE.BLOQUEADA;
  }

  if (achievement.secreta && !achievement.desbloqueadaEm) {
    return ACHIEVEMENT_STATE.SECRETA;
  }

  if (achievement.desbloqueadaEm) {
    return ACHIEVEMENT_STATE.DESBLOQUEADA;
  }

  if (Number(achievement.progresso) > 0) {
    return ACHIEVEMENT_STATE.EM_PROGRESSO;
  }

  return ACHIEVEMENT_STATE.BLOQUEADA;
}

/**
 * Percentual concluído (0 a 100) de uma conquista.
 * @param {Achievement} achievement
 * @returns {number}
 */
export function getPercentual(achievement) {
  const meta = Number(achievement?.meta);
  const progresso = Number(achievement?.progresso);

  if (!Number.isFinite(meta) || meta <= 0) {
    return 0;
  }

  if (!Number.isFinite(progresso) || progresso <= 0) {
    return 0;
  }

  return Math.min(100, Math.round((progresso / meta) * 100));
}

/**
 * Texto do contador exibido no card ("8 / 10").
 * @param {Achievement} achievement
 * @returns {string}
 */
export function getProgressLabel(achievement) {
  const meta = Number(achievement?.meta) || 0;
  const progresso = Number(achievement?.progresso) || 0;

  return `${progresso} / ${meta}`;
}

/**
 * Data de desbloqueio em formato curto (dd/mm/aaaa).
 * @param {string|null} isoDate
 * @returns {string}
 */
export function getUnlockDateLabel(isoDate) {
  if (!isoDate) {
    return "";
  }

  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString("pt-BR");
}

/**
 * Normaliza uma conquista vinda da API ou do mock.
 * @param {unknown} raw
 * @returns {Achievement}
 */
export function normalizeAchievement(raw = {}) {
  return {
    ...raw,
    id: raw.id,
    slug: raw.slug ?? "",
    nome: raw.nome ?? "",
    descricao: raw.descricao ?? "",
    categoria: raw.categoria ?? ACHIEVEMENT_CATEGORY.ESTUDO,
    raridade: raw.raridade ?? ACHIEVEMENT_RARITY.COMUM,
    tipo: raw.tipo ?? ACHIEVEMENT_TYPE.MARCO,
    meta: Number(raw.meta) || 0,
    progresso: Number(raw.progresso) || 0,
    xp: Number(raw.xp) || 0,
    secreta: Boolean(raw.secreta),
    icone: raw.icone ?? "trophy",
    desbloqueadaEm: raw.desbloqueadaEm ?? null,
    fixada: Boolean(raw.fixada),
  };
}

/**
 * Normaliza o resumo do usuário.
 * @param {unknown} raw
 * @returns {AchievementsSummary}
 */
export function normalizeSummary(raw = {}) {
  return {
    nivel: Number(raw.nivel) || 0,
    titulo: raw.titulo ?? "Estudante",
    xpAtual: Number(raw.xpAtual) || 0,
    xpProximoNivel: Number(raw.xpProximoNivel) || 0,
    sequenciaDias: Number(raw.sequenciaDias) || 0,
    totalDesbloqueadas: Number(raw.totalDesbloqueadas) || 0,
    total: Number(raw.total) || 0,
  };
}

/**
 * Normaliza o payload completo (GET /achievements).
 * Aceita `{ resumo, vitrine, conquistas }` ou `{ data: { ... } }`.
 * @param {unknown} payload
 * @returns {{ resumo: AchievementsSummary, vitrine: (string|number)[], conquistas: Achievement[] }}
 */
export function normalizeAchievementsPayload(payload) {
  const source = payload?.data ?? payload ?? {};

  const vitrine = Array.isArray(source.vitrine) ? source.vitrine : [];
  const conquistas = Array.isArray(source.conquistas)
    ? source.conquistas.map(normalizeAchievement)
    : [];

  return {
    resumo: normalizeSummary(source.resumo),
    vitrine,
    conquistas: conquistas.map((achievement) => ({
      ...achievement,
      fixada: achievement.fixada || vitrine.includes(achievement.id),
    })),
  };
}

/**
 * Aplica categoria e situação aos filtros de display.
 * @param {Achievement[]} achievements
 * @param {{ categoria?: string, status?: string }} filters
 * @returns {Achievement[]}
 */
export function filterAchievements(achievements, filters = {}) {
  const { categoria = "TODAS", status = ACHIEVEMENT_STATUS_FILTER.TODAS } = filters;

  return achievements.filter((achievement) => {
    if (categoria !== "TODAS" && achievement.categoria !== categoria) {
      return false;
    }

    if (status === ACHIEVEMENT_STATUS_FILTER.DESBLOQUEADAS) {
      return getEstado(achievement) === ACHIEVEMENT_STATE.DESBLOQUEADA;
    }

    if (status === ACHIEVEMENT_STATUS_FILTER.EM_PROGRESSO) {
      return getEstado(achievement) === ACHIEVEMENT_STATE.EM_PROGRESSO;
    }

    return true;
  });
}

/**
 * Ordena as conquistas conforme a opção escolhida.
 * @param {Achievement[]} achievements
 * @param {string} sort
 * @returns {Achievement[]}
 */
export function sortAchievements(achievements, sort) {
  const list = [...achievements];

  switch (sort) {
    case ACHIEVEMENT_SORT.PROGRESSO:
      return list.sort((a, b) => getPercentual(b) - getPercentual(a));

    case ACHIEVEMENT_SORT.XP:
      return list.sort((a, b) => b.xp - a.xp);

    case ACHIEVEMENT_SORT.ALFABETICA:
      return list.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    case ACHIEVEMENT_SORT.RECENTES:
    default:
      return list.sort((a, b) => {
        const dateA = a.desbloqueadaEm ? new Date(a.desbloqueadaEm).getTime() : 0;
        const dateB = b.desbloqueadaEm ? new Date(b.desbloqueadaEm).getTime() : 0;

        return dateB - dateA;
      });
  }
}

/**
 * Conquista mais próxima de ser concluída: a de maior percentual entre as
 * em progresso. Sem em progresso, devolve a primeira bloqueada não secreta.
 * @param {Achievement[]} achievements
 * @returns {Achievement|null}
 */
export function getNextAchievement(achievements) {
  const emProgresso = achievements
    .filter((achievement) => getEstado(achievement) === ACHIEVEMENT_STATE.EM_PROGRESSO)
    .sort((a, b) => getPercentual(b) - getPercentual(a));

  if (emProgresso.length > 0) {
    return emProgresso[0];
  }

  const bloqueada = achievements.find(
    (achievement) => getEstado(achievement) === ACHIEVEMENT_STATE.BLOQUEADA,
  );

  return bloqueada ?? null;
}

/**
 * Vitrine resolvida: conquistas fixadas, na ordem da vitrine.
 * @param {Achievement[]} achievements
 * @param {(string|number)[]} vitrine
 * @returns {Achievement[]}
 */
export function getVitrineAchievements(achievements, vitrine) {
  return vitrine
    .map((id) => achievements.find((achievement) => achievement.id === id))
    .filter(Boolean);
}
