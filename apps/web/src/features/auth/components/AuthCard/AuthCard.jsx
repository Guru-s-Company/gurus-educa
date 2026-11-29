import "./AuthCard.css";
import { cn } from "../../../../lib/helpers";

/**
 * @typedef {Object} AuthCardProps
 * @property {string} [eyebrow] - Texto curto acima do título.
 * @property {string} [title] - Título principal da view.
 * @property {"login" | "register"} [variant="login"] - Define o acento visual da view.
 * @property {"left" | "right"} [mascotSide="right"] - Lado do espaço reservado para o mascote.
 * @property {boolean} [bare=false] - Remove a moldura do painel (o filho traz o próprio card).
 * @property {React.ReactNode} [mascot] - SVG/ilustração do mascote (futuro).
 * @property {React.ReactNode} children - Conteúdo do formulário.
 * @property {React.ReactNode} [footer] - Conteúdo abaixo do formulário.
 * @property {string} [className] - Classes adicionais no contêiner.
 */

/**
 * Card compartilhado pelas views de login e cadastro.
 *
 * @param {AuthCardProps} props
 * @returns {JSX.Element}
 */
export default function AuthCard({
  eyebrow,
  title,
  variant = "login",
  mascotSide = "right",
  bare = false,
  mascot,
  children,
  footer,
  className,
}) {
  const containerClassName = cn(
    "auth-card",
    `auth-card--${variant}`,
    `auth-card--mascot-${mascotSide}`,
    bare && "auth-card--bare",
    className,
  );

  const hasHeader = Boolean(eyebrow || title);

  return (
    <section className={containerClassName}>
      <div className="auth-card__panel">
        {hasHeader && (
          <header className="auth-card__header">
            {eyebrow && <p className="auth-card__eyebrow">{eyebrow}</p>}
            {title && <h1 className="auth-card__title">{title}</h1>}
          </header>
        )}

        <div className="auth-card__content">{children}</div>

        {footer && <footer className="auth-card__footer">{footer}</footer>}
      </div>

      {/*
        Espaço reservado para a ilustração do mascote.
        Quando o SVG existir, basta passá-lo pela prop `mascot`.
      */}
      <div className="auth-card__mascot" aria-hidden="true" data-slot="mascote">
        {mascot ?? (
          <span className="auth-card__mascot-placeholder">
            <span className="auth-card__mascot-placeholder-title">
              Mascote do projeto
            </span>
            <span className="auth-card__mascot-placeholder-hint">
              SVG em breve
            </span>
          </span>
        )}
      </div>
    </section>
  );
}
