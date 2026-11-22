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
            <Avatar name={message.author} tone={["pink", "blue", "purple"][index % 3]} size="sm" />
            <span><strong>{message.author}</strong><small>{message.content}</small></span>
            <time>{formatRelativeTime(message.createdAt)}</time>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
