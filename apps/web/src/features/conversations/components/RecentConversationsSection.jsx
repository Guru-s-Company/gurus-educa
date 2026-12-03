import { Link } from "react-router-dom";
import Avatar from "../../../app/components/ui/Avatar/Avatar";
import DashboardCard from "../../../app/components/ui/DashboardCard/DashboardCard";
import { useAuth } from "../../../app/providers/AuthContext";
import { formatRelativeTime } from "../../../lib/formatRelativeTime";
import { useConversations } from "../hooks/useConversations";
import "./RecentConversationsSection.css";

export default function RecentConversationsSection() {
  const { accessToken, user } = useAuth();
  const { conversations, status, error, reload } = useConversations(accessToken);

  return (
    <DashboardCard
      title="Conversas recentes"
      count={conversations.length}
      to="/conversas"
      data={conversations}
      status={status}
      error={error}
      onRetry={reload}
      titleId="home-conversations-title"
      className="recent-conversations"
    >
      <ul className="recent-conversations__list">
        {conversations.slice(0, 3).map((conversation) => {
          const lastMessage = conversation.messages?.[0];
          return (
            <li className="recent-conversations__item" key={conversation.id}>
              <Avatar
                name={conversation.otherUser.name}
                imageUrl={conversation.otherUser.avatar}
                size="sm"
              />
              <Link to="/conversas" className="recent-conversations__copy">
                <strong>{conversation.otherUser.name}</strong>
                <span>
                  {lastMessage
                    ? `${lastMessage.authorId === user?.id ? "Você: " : ""}${lastMessage.content || "Arquivo"}`
                    : "Inicie a conversa"}
                </span>
              </Link>
              {lastMessage && (
                <time dateTime={lastMessage.createdAt}>
                  {formatRelativeTime(lastMessage.createdAt)}
                </time>
              )}
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}
