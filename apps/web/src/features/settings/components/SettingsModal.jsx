import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  LoaderCircle,
  LogOut,
  Mail,
  Moon,
  Pencil,
  Save,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
  X,
  LayoutDashboard,
} from "lucide-react";
import InputField from "../../../app/components/ui/Field/InputField";
import { useAuth } from "../../../app/providers/AuthContext";
import { useTheme } from "../../../app/providers/ThemeContext";
import { SETTINGS_DEFAULTS } from "../services/settingsService";
import { useSettings } from "../hooks/useSettings";
import "./SettingsModal.css";

const BASE_SECTIONS = [
  { id: "appearance", label: "Aparência", icon: Settings },
  { id: "notifications", label: "Notificações", icon: Bell },
  { id: "study", label: "Estudo", icon: Clock },
  { id: "account", label: "Conta", icon: UserRound },
];

const ADMIN_SECTION = { id: "administration", label: "Administração", icon: LayoutDashboard };

const SUCCESS_MESSAGES = {
  notifications: "Preferências de notificação atualizadas.",
  study: "Preferências de estudo atualizadas.",
};

const ROLE_LABELS = {
  STUDENT: "Estudante",
  TEACHER: "Professor",
  ADMIN: "Administrador",
  SUPER_ADMIN: "Administrador global",
};

const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];

const MIN_DAILY_GOAL_MINUTES = 5;
const MAX_DAILY_GOAL_MINUTES = 480;

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatDate(value) {
  if (!value) return "Não informado";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Não informado";

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function SettingsSwitch({ id, label, checked, disabled, onChange }) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="settings-modal__switch"
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  );
}

export default function SettingsModal({ onClose, onOpenProfile }) {
  const { user, logout } = useAuth();
  const { theme, setTheme, reduceMotion, setReduceMotion } = useTheme();
  const { preferences, status, error: loadError, reload, updateSettings } = useSettings();
  const navigate = useNavigate();

  const dialogRef = useRef(null);
  const [activeSection, setActiveSection] = useState("appearance");
  const [notificationEdits, setNotificationEdits] = useState(null);
  const [studyEdits, setStudyEdits] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [savingSection, setSavingSection] = useState(null);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isBusy = Boolean(savingSection) || isLoggingOut;

  // A seção de Administração só aparece para contas autorizadas.
  const isAdmin = (user?.roles || []).some((role) => ADMIN_ROLES.includes(role));
  const sections = useMemo(
    () => (isAdmin ? [...BASE_SECTIONS, ADMIN_SECTION] : BASE_SECTIONS),
    [isAdmin],
  );

  const draft = useMemo(
    () => ({
      notifications:
        notificationEdits ??
        preferences?.notifications ??
        SETTINGS_DEFAULTS.notifications,
      study: studyEdits ?? preferences?.study ?? SETTINGS_DEFAULTS.study,
    }),
    [notificationEdits, preferences, studyEdits],
  );

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;

    document.body.style.overflow = "hidden";

    const activeTab = dialogRef.current?.querySelector('[role="tab"][aria-selected="true"]');
    activeTab?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;

      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape" && !isBusy) onClose();
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isBusy, onClose]);

  function handleDialogKeyDown(event) {
    if (event.key !== "Tab") return;

    const focusable = dialogRef.current?.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    );

    if (!focusable?.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleTabKeyDown(event) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    event.preventDefault();
    const currentIndex = sections.findIndex((section) => section.id === activeSection);
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = (currentIndex + direction + sections.length) % sections.length;
    const nextSection = sections[nextIndex];

    setActiveSection(nextSection.id);
    document.getElementById(`settings-tab-${nextSection.id}`)?.focus();
  }

  function isSectionDirty(section) {
    if (status !== "ready" || !preferences) return false;

    const values = section === "notifications"
      ? notificationEdits ?? preferences.notifications
      : studyEdits ?? preferences.study;

    if (!values) return false;

    return JSON.stringify(values) !== JSON.stringify(preferences[section]);
  }

  async function persistSection(section, values) {
    if (!values) return;

    setSavingSection(section);
    setFeedback(null);

    try {
      await updateSettings({ [section]: values });
      setFeedback({ section, type: "success", message: SUCCESS_MESSAGES[section] });
    } catch (requestError) {
      setFeedback({
        section,
        type: "error",
        message: requestError?.message || "Não foi possível salvar suas preferências.",
      });
    } finally {
      setSavingSection(null);
    }
  }

  function handleSaveNotifications() {
    void persistSection("notifications", notificationEdits ?? preferences?.notifications);
  }

  function handleSaveStudy() {
    const minutes = Number.parseInt(draft.study.dailyGoalMinutes, 10);

    if (!Number.isInteger(minutes) || minutes < MIN_DAILY_GOAL_MINUTES || minutes > MAX_DAILY_GOAL_MINUTES) {
      setFeedback({
        section: "study",
        type: "error",
        message: `Defina uma meta entre ${MIN_DAILY_GOAL_MINUTES} e ${MAX_DAILY_GOAL_MINUTES} minutos.`,
      });
      return;
    }

    if (draft.study.dailyReminder && !draft.study.reminderTime) {
      setFeedback({
        section: "study",
        type: "error",
        message: "Informe um horário para o lembrete diário.",
      });
      return;
    }

    void persistSection("study", {
      ...draft.study,
      dailyGoalMinutes: minutes,
    });
  }

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      await logout();
    } catch {
      // A sessão local é encerrada no `finally` do AuthProvider mesmo se a
      // requisição falhar; a navegação para o login acontece do mesmo modo.
    } finally {
      navigate("/login", { replace: true });
    }
  }

  const roleLabels = (user?.roles || []).map((role) => ROLE_LABELS[role] || role);

  const renderFeedback = (section) =>
    feedback?.section === section && (
      <p
        className={`settings-modal__feedback is-${feedback.type}`}
        role={feedback.type === "error" ? "alert" : "status"}
      >
        {feedback.type === "error" ? (
          <AlertCircle size={16} aria-hidden="true" />
        ) : (
          <CheckCircle2 size={16} aria-hidden="true" />
        )}
        {feedback.message}
      </p>
    );

  const renderSectionActions = (section) => (
    <div className="settings-modal__actions">
      <button
        type="button"
        className="settings-modal__button"
        onClick={() => {
          if (section === "notifications") {
            setNotificationEdits(null);
          } else {
            setStudyEdits(null);
          }
          setFeedback(null);
        }}
        disabled={!isSectionDirty(section) || isBusy}
      >
        Descartar alterações
      </button>
      <button
        type="button"
        className="settings-modal__button settings-modal__button--primary"
        onClick={() =>
          section === "notifications"
            ? handleSaveNotifications()
            : handleSaveStudy()
        }
        disabled={!isSectionDirty(section) || isBusy}
      >
        {savingSection === section ? (
          <LoaderCircle className="settings-modal__spinner" size={16} aria-hidden="true" />
        ) : (
          <Save size={16} aria-hidden="true" />
        )}
        {savingSection === section ? "Salvando..." : "Salvar alterações"}
      </button>
    </div>
  );

  return createPortal(
    <div
      className="settings-modal__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        aria-busy={isBusy}
        tabIndex={-1}
        onKeyDown={handleDialogKeyDown}
      >
        <header className="settings-modal__header">
          <div>
            <span className="settings-modal__eyebrow">PAINEL DE CONFIGURAÇÕES</span>
            <h2 id="settings-modal-title">Ajustes</h2>
            <p>Personalize o Guru&apos;s Educa para a sua rotina de estudos.</p>
          </div>

          <button
            className="settings-modal__close"
            type="button"
            aria-label="Fechar configurações"
            onClick={onClose}
            disabled={isBusy}
          >
            <X size={21} aria-hidden="true" />
          </button>
        </header>

        {status === "loading" || !draft ? (
          <div className="settings-modal__state" role="status">
            <LoaderCircle className="settings-modal__spinner" size={34} aria-hidden="true" />
            <strong>Carregando suas preferências</strong>
            <span>Estamos preparando seus ajustes.</span>
          </div>
        ) : status === "error" ? (
          <div className="settings-modal__state settings-modal__state--error">
            <AlertCircle size={34} aria-hidden="true" />
            <strong>Não foi possível abrir seus ajustes</strong>
            <span>{loadError?.message || "Ocorreu um erro ao consultar suas preferências."}</span>
            <button className="settings-modal__button settings-modal__button--primary" type="button" onClick={reload}>
              Tentar novamente
            </button>
          </div>
        ) : (
          <div className="settings-modal__body">
            <nav className="settings-modal__nav" aria-label="Seções de configurações">
              <div role="tablist" aria-label="Configurações" onKeyDown={handleTabKeyDown}>
                {sections.map((section) => {
                  const Icon = section.icon;
                  const isActive = activeSection === section.id;

                  return (
                    <button
                      key={section.id}
                      id={`settings-tab-${section.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`settings-panel-${section.id}`}
                      className={`settings-modal__tab${isActive ? " is-active" : ""}`}
                      onClick={() => {
                        setActiveSection(section.id);
                        setFeedback(null);
                      }}
                    >
                      <Icon size={18} aria-hidden="true" />
                      {section.label}
                    </button>
                  );
                })}
              </div>
            </nav>

            <div className="settings-modal__content">
              {activeSection === "appearance" && (
                <div
                  id="settings-panel-appearance"
                  role="tabpanel"
                  aria-labelledby="settings-tab-appearance"
                  className="settings-modal__panel"
                >
                  <div className="settings-modal__card">
                    <div className="settings-modal__card-header">
                      <h3>Tema do aplicativo</h3>
                      <p>Aplicado na hora e salvo neste dispositivo.</p>
                    </div>

                    <div className="settings-modal__segmented" role="group" aria-label="Tema do aplicativo">
                      <button
                        type="button"
                        className={`settings-modal__segment${theme === "light" ? " is-active" : ""}`}
                        aria-pressed={theme === "light"}
                        onClick={() => setTheme("light")}
                      >
                        <Sun size={16} aria-hidden="true" />
                        Claro
                      </button>
                      <button
                        type="button"
                        className={`settings-modal__segment${theme === "dark" ? " is-active" : ""}`}
                        aria-pressed={theme === "dark"}
                        onClick={() => setTheme("dark")}
                      >
                        <Moon size={16} aria-hidden="true" />
                        Escuro
                      </button>
                    </div>
                  </div>

                  <div className="settings-modal__card">
                    <div className="settings-modal__card-header">
                      <h3>Movimento e efeitos</h3>
                      <p>Reduza animações e transições em todo o aplicativo.</p>
                    </div>

                    <div className="settings-modal__row">
                      <div className="settings-modal__row-copy">
                        <strong id="settings-label-reduce-motion">Reduzir animações</strong>
                        <span>Mantém o conteúdo estável se você prefere menos movimento.</span>
                      </div>
                      <SettingsSwitch
                        id="settings-switch-reduce-motion"
                        label="Reduzir animações"
                        checked={Boolean(reduceMotion)}
                        disabled={isBusy}
                        onChange={setReduceMotion}
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeSection === "notifications" && (
                <div
                  id="settings-panel-notifications"
                  role="tabpanel"
                  aria-labelledby="settings-tab-notifications"
                  className="settings-modal__panel"
                >
                  <div className="settings-modal__card">
                    <div className="settings-modal__card-header">
                      <h3>Avisos do aplicativo</h3>
                      <p>Escolha o que chega até você dentro do Guru&apos;s Educa.</p>
                    </div>

                    <div className="settings-modal__row">
                      <div className="settings-modal__row-copy">
                        <strong id="settings-label-notify-lessons">Lembretes de aula</strong>
                        <span>Avisos quando uma aula agendada estiver começando.</span>
                      </div>
                      <SettingsSwitch
                        id="settings-switch-notify-lessons"
                        label="Lembretes de aula"
                        checked={Boolean(draft.notifications.lessons)}
                        disabled={isBusy}
                        onChange={(value) =>
                          setNotificationEdits((current) => ({
                            ...(current ?? preferences?.notifications ?? SETTINGS_DEFAULTS.notifications),
                            lessons: value,
                          }))
                        }
                      />
                    </div>

                    <div className="settings-modal__row">
                      <div className="settings-modal__row-copy">
                        <strong id="settings-label-notify-community">Mensagens da comunidade</strong>
                        <span>Novas mensagens nos seus servidores e conversas.</span>
                      </div>
                      <SettingsSwitch
                        id="settings-switch-notify-community"
                        label="Mensagens da comunidade"
                        checked={Boolean(draft.notifications.community)}
                        disabled={isBusy}
                        onChange={(value) =>
                          setNotificationEdits((current) => ({
                            ...(current ?? preferences?.notifications ?? SETTINGS_DEFAULTS.notifications),
                            community: value,
                          }))
                        }
                      />
                    </div>

                    <div className="settings-modal__row">
                      <div className="settings-modal__row-copy">
                        <strong id="settings-label-notify-achievements">Conquistas</strong>
                        <span>Celebre metas alcançadas e novas conquistas.</span>
                      </div>
                      <SettingsSwitch
                        id="settings-switch-notify-achievements"
                        label="Conquistas"
                        checked={Boolean(draft.notifications.achievements)}
                        disabled={isBusy}
                        onChange={(value) =>
                          setNotificationEdits((current) => ({
                            ...(current ?? preferences?.notifications ?? SETTINGS_DEFAULTS.notifications),
                            achievements: value,
                          }))
                        }
                      />
                    </div>

                    {renderFeedback("notifications")}
                    {renderSectionActions("notifications")}
                  </div>
                </div>
              )}

              {activeSection === "study" && (
                <div
                  id="settings-panel-study"
                  role="tabpanel"
                  aria-labelledby="settings-tab-study"
                  className="settings-modal__panel"
                >
                  <div className="settings-modal__card">
                    <div className="settings-modal__card-header">
                      <h3>Rotina de estudos</h3>
                      <p>Meta diária e lembrete para manter o ritmo de aprendizado.</p>
                    </div>

                    <div className="settings-modal__study-grid">
                      <InputField
                        id="settings-daily-goal"
                        label="Meta diária de estudos (minutos)"
                        name="dailyGoalMinutes"
                        type="number"
                        inputMode="numeric"
                        min={MIN_DAILY_GOAL_MINUTES}
                        max={MAX_DAILY_GOAL_MINUTES}
                        step={5}
                        autoComplete="off"
                        value={draft.study.dailyGoalMinutes}
                        onChange={(value) =>
                          setStudyEdits((current) => ({
                            ...(current ?? preferences?.study ?? SETTINGS_DEFAULTS.study),
                            dailyGoalMinutes: value,
                          }))
                        }
                        disabled={isBusy}
                        hint={`Entre ${MIN_DAILY_GOAL_MINUTES} e ${MAX_DAILY_GOAL_MINUTES} minutos por dia.`}
                      />

                      <div className="settings-modal__time-field">
                        <InputField
                          id="settings-reminder-time"
                          label="Horário do lembrete"
                          name="reminderTime"
                          type="time"
                          value={draft.study.reminderTime}
                          onChange={(value) =>
                            setStudyEdits((current) => ({
                              ...(current ?? preferences?.study ?? SETTINGS_DEFAULTS.study),
                              reminderTime: value,
                            }))
                          }
                          disabled={isBusy || !draft.study.dailyReminder}
                          hint="Disponível quando o lembrete diário está ligado."
                        />
                      </div>
                    </div>

                    <div className="settings-modal__row">
                      <div className="settings-modal__row-copy">
                        <strong id="settings-label-daily-reminder">Lembrete diário</strong>
                        <span>Avise para estudar no horário configurado.</span>
                      </div>
                      <SettingsSwitch
                        id="settings-switch-daily-reminder"
                        label="Lembrete diário"
                        checked={Boolean(draft.study.dailyReminder)}
                        disabled={isBusy}
                        onChange={(value) =>
                          setStudyEdits((current) => ({
                            ...(current ?? preferences?.study ?? SETTINGS_DEFAULTS.study),
                            dailyReminder: value,
                          }))
                        }
                      />
                    </div>

                    {renderFeedback("study")}
                    {renderSectionActions("study")}
                  </div>
                </div>
              )}

              {activeSection === "administration" && (
                <div
                  id="settings-panel-administration"
                  role="tabpanel"
                  aria-labelledby="settings-tab-administration"
                  className="settings-modal__panel"
                >
                  <div className="settings-modal__card">
                    <div className="settings-modal__card-header">
                      <h3>Administração da plataforma</h3>
                      <p>
                        Acesso exclusivo da Guru&apos;s Company para gerenciar usuários e
                        Comunidades do Guru&apos;s Educa.
                      </p>
                    </div>

                    <div className="settings-modal__identity">
                      <div className="settings-modal__avatar" aria-hidden="true">
                        <ShieldCheck size={26} />
                      </div>

                      <div className="settings-modal__identity-copy">
                        <h3>
                          {user?.isMasterAdmin
                            ? "Conta Mestra"
                            : "Operador administrativo"}
                        </h3>
                        <span className="settings-modal__email">
                          <Mail size={15} aria-hidden="true" />
                          {user?.email || "Sessão local sem autenticação ativa"}
                        </span>
                      </div>
                    </div>

                    <div className="settings-modal__actions settings-modal__actions--start">
                      <button
                        type="button"
                        className="settings-modal__button settings-modal__button--primary"
                        onClick={() => {
                          onClose();
                          navigate("/admin");
                        }}
                        disabled={isBusy}
                      >
                        <LayoutDashboard size={16} aria-hidden="true" />
                        Abrir painel administrativo
                      </button>
                    </div>

                    <p className="settings-modal__footer-hint">
                      O painel administrativo é acessível em computadores, notebooks e tablets.
                    </p>
                  </div>
                </div>
              )}

              {activeSection === "account" && (
                <div
                  id="settings-panel-account"
                  role="tabpanel"
                  aria-labelledby="settings-tab-account"
                  className="settings-modal__panel"
                >
                  <div className="settings-modal__card">
                    <div className="settings-modal__card-header">
                      <h3>Sua conta</h3>
                      <p>Resumo da identidade usada nas comunidades e turmas.</p>
                    </div>

                    <div className="settings-modal__identity">
                      <div className="settings-modal__avatar" aria-hidden="true">
                        {getInitials(user?.name) || <UserRound size={26} />}
                      </div>

                      <div className="settings-modal__identity-copy">
                        <h3>{user?.name || "Visitante"}</h3>
                        <span className="settings-modal__email">
                          <Mail size={15} aria-hidden="true" />
                          {user?.email || "Sessão local sem autenticação ativa"}
                        </span>
                        <div className="settings-modal__roles">
                          {roleLabels.length ? (
                            roleLabels.map((role) => (
                              <span className="settings-modal__role" key={role}>
                                {role}
                              </span>
                            ))
                          ) : (
                            <span className="settings-modal__role">Membro</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="settings-modal__metadata">
                      <div className="settings-modal__meta-item">
                        <CalendarDays size={17} aria-hidden="true" />
                        <span>
                          <small>Membro desde</small>
                          <strong>{formatDate(user?.createdAt)}</strong>
                        </span>
                      </div>
                      <div className="settings-modal__meta-item">
                        <ShieldCheck size={17} aria-hidden="true" />
                        <span>
                          <small>Identificação da conta</small>
                          <strong>{user?.id ? `#${user.id}` : "Não disponível"}</strong>
                        </span>
                      </div>
                    </div>

                    {onOpenProfile && (
                      <div className="settings-modal__actions settings-modal__actions--start">
                        <button
                          type="button"
                          className="settings-modal__button"
                          onClick={onOpenProfile}
                          disabled={isBusy}
                        >
                          <Pencil size={16} aria-hidden="true" />
                          Editar dados do perfil
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="settings-modal__card settings-modal__card--danger">
                    <div className="settings-modal__card-header">
                      <h3>Encerrar sessão</h3>
                      <p>Saia com segurança deste dispositivo. Suas preferências ficam salvas.</p>
                    </div>

                    {confirmingLogout ? (
                      <div className="settings-modal__confirm">
                        <p>Tem certeza que deseja encerrar sua sessão?</p>
                        <div className="settings-modal__actions">
                          <button
                            type="button"
                            className="settings-modal__button"
                            onClick={() => setConfirmingLogout(false)}
                            disabled={isBusy}
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            className="settings-modal__button settings-modal__button--danger"
                            onClick={handleLogout}
                            disabled={isBusy}
                          >
                            {isLoggingOut ? (
                              <LoaderCircle className="settings-modal__spinner" size={16} aria-hidden="true" />
                            ) : (
                              <LogOut size={16} aria-hidden="true" />
                            )}
                            {isLoggingOut ? "Saindo..." : "Sair agora"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="settings-modal__actions">
                        <button
                          type="button"
                          className="settings-modal__button settings-modal__button--danger"
                          onClick={() => setConfirmingLogout(true)}
                          disabled={isBusy}
                        >
                          <LogOut size={16} aria-hidden="true" />
                          Sair da conta
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <footer className="settings-modal__footer">
          <span className="settings-modal__footer-hint">
            Tema e movimento são aplicados na hora; o restante é salvo por seção.
          </span>
          <button
            className="settings-modal__button settings-modal__button--primary"
            type="button"
            onClick={onClose}
            disabled={isBusy}
          >
            Concluir
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
