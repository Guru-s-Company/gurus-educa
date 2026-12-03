import { Link } from "react-router-dom";
import DashboardCard from "../../../app/components/ui/DashboardCard/DashboardCard";
import Avatar from "../../../app/components/ui/Avatar/Avatar";
import { formatRelativeTime } from "../../../lib/formatRelativeTime";
import "./SideWidgets.css";

export default function RecentMessagesCard({ data = [], status, error, onRetry }) {
  return (
    <DashboardCard title="Mensagens recentes" count={data.filter((item) => item.unread).length} to="/comunidades" data={data} status={status} error={error} onRetry={onRetry} titleId="home-messages-title" className="side-card">
      <ul className="recent-messages">
        {data.slice(0, 3).map((message, index) => (
          <li key={message.id}>
            <Link
              className="recent-message__link"
              to={message.organizationId
                ? `/comunidades/${message.organizationId}?secao=chat${message.channelId ? `&canal=${message.channelId}` : ""}`
                : "/comunidades"}
              aria-label={`Abrir conversa ${message.organizationName}${message.channelName ? `, canal ${message.channelName}` : ""}`}
            >
              <Avatar name={message.author} tone={["pink", "blue", "purple"][index % 3]} size="sm" />
              <span>
                <strong>{message.author}</strong>
                <small>{message.organizationName}{message.channelName ? ` · #${message.channelName}` : ""}</small>
                <small>{message.content}</small>
              </span>
              <time>{formatRelativeTime(message.createdAt)}</time>
            </Link>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
