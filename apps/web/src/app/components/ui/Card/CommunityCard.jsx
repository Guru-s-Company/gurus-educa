import "./CommunityCard.css";
import Dot from "./Dot";
import { Link } from "react-router-dom";

export default function CommunityCard({
  community,
  joinStatus,
  onJoin,
  joining = false,
}) {
  const { id, title, description, memberCount, channelCount, isMember, joinPolicy } = community;
  const imageUrl = community.imageUrl;

  return (
    <article className="community-card">
      <div className="community-card__header">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            className="community-card__image"
            loading="lazy"
            decoding="async"
            width="320"
            height="180"
          />
        ) : (
          <span className="community-card__image-placeholder" aria-hidden="true">
            {title.slice(0, 1).toUpperCase()}
          </span>
        )}
      </div>
      <div className="community-card__divider">
        <span className="community-card__icon" aria-hidden="true">
          {title.slice(0, 1).toUpperCase()}
        </span>
        <div className="community-card__divider-line" />
      </div>
      <div className="community-card__content">
        <h3 className="community-card__title">{title}</h3>
        <p className="community-card__description">{description}</p>
      </div>
      <div className="community-card__footer">
        <div className="community-card__meta">
          <div className="community-card__item">
            <Dot variant="online" />
            <span>{new Intl.NumberFormat("pt-BR").format(memberCount)} membros</span>
          </div>
          <div className="community-card__item">
            <Dot variant="member" />
            <span>{channelCount} canais</span>
          </div>
        </div>
      </div>
      {isMember ? (
        <Link className="community-card__action" to={`/comunidades/${id}`}>
          Abrir comunidade
        </Link>
      ) : joinStatus === "pending" ? (
        <span className="community-card__action" role="status">
          Solicitação enviada
        </span>
      ) : joinPolicy === "INVITE_ONLY" ? (
        <span className="community-card__action community-card__action--disabled">
          Apenas por convite
        </span>
      ) : (
        <button
          className="community-card__action"
          type="button"
          onClick={() => onJoin(community)}
          disabled={joining}
        >
          {joining
            ? "Processando..."
            : joinPolicy === "APPROVAL"
              ? "Solicitar entrada"
              : "Entrar na comunidade"}
        </button>
      )}
    </article>
  );
}