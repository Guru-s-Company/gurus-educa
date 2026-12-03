function CommunityMembers({ count = 0 }) {
  return (
    <div className="community-server__active-members">
      <span className="community-server__online">
        {count} {count === 1 ? "membro" : "membros"}
      </span>
    </div>
  );
}

export default function CommunityHeader({
  title,
  isChat = false,
  channelName,
  memberCount = 0,
}) {
  return (
    <header
      className={
        isChat
          ? "community-server__header community-server__chat-header"
          : "community-server__header"
      }
    >
      {isChat ? (
        <div className="community-server__channel">
          <span># {channelName || "conversas"}</span>
        </div>
      ) : (
        <div>
          <p>Servidor da comunidade</p>
          <h1>{title}</h1>
        </div>
      )}

      <CommunityMembers count={memberCount} />
    </header>
  );
}
