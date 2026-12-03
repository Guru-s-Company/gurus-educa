import { LoaderCircle } from "lucide-react";

/**
 * Cartão de indicador do Dashboard Administrativo.
 */
export default function AdminStatCard({ icon: Icon, label, value, hint, tone = "default" }) {
  return (
    <article className={`admin-stat admin-stat--${tone}`}>
      <span className="admin-stat__icon" aria-hidden="true">
        {Icon ? <Icon size={20} /> : null}
      </span>
      <span className="admin-stat__body">
        <span className="admin-stat__label">{label}</span>
        <strong className="admin-stat__value">{value}</strong>
        {hint ? <span className="admin-stat__hint">{hint}</span> : null}
      </span>
    </article>
  );
}

export function AdminStatCardSkeleton() {
  return (
    <article className="admin-stat" aria-hidden="true">
      <span className="admin-stat__icon">
        <LoaderCircle className="admin-spinner" size={20} />
      </span>
      <span className="admin-stat__body">
        <span className="admin-stat__label">&nbsp;</span>
        <strong className="admin-stat__value">&nbsp;</strong>
      </span>
    </article>
  );
}
