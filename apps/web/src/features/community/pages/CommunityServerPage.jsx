import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../app/providers/AuthContext";
import { menuItems } from "../mocks/communityMocks";
import { communityService } from "../services/communityService";
import { useMessages } from "../hooks/useMessages";
import CommunityHeader from "../components/CommunityHeader";
import CommunitySidebar from "../components/CommunitySidebar";
import MessageComposer from "../components/MessageComposer";
import LessonsPage from "../../lessons/pages/LessonsPage";
import AttendancePage from "../../attendance/pages/AttendancePage";
import AttendanceSessionPage from "../../attendance/pages/AttendanceSessionPage";
import "./CommunityServerPage.css";
import Message from "../../../app/components/ui/Message/Message";
import Schedule from "../../../app/components/ui/Schedule/Schedule";
import CommunityContents from "../components/CommunityContents";

export default function CommunityServerPage() {
  const { communityId } = useParams();
  const { accessToken, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSection = searchParams.get("secao");
  const requestedChannelId = searchParams.get("canal");
  const selectedSessionId = searchParams.get("chamada");
  const [community, setCommunity] = useState(null);
  const [communityStatus, setCommunityStatus] = useState("loading");
  const [communityError, setCommunityError] = useState(null);
  const [selectedMenu, setSelectedMenu] = useState(
    menuItems.some((item) => item.id === requestedSection)
      ? requestedSection
      : menuItems[0].id,
  );
  const {
    channel,
    messages,
    status: messagesStatus,
    error: messagesError,
    addMessage,
    reload: reloadMessages,
  } = useMessages(communityId, selectedMenu === "chat", requestedChannelId);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadCommunity() {
      setCommunityStatus("loading");
      setCommunityError(null);
      try {
        const result = await communityService.getById(
          communityId,
          accessToken,
          { signal: controller.signal },
        );
        if (active) {
          setCommunity(result);
          setCommunityStatus("success");
        }
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setCommunityError(requestError);
          setCommunityStatus("error");
        }
      }
    }

    loadCommunity();
    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, communityId]);

  function handleSelectMenu(menuId) {
    setSelectedMenu(menuId);

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("chamada");
    if (menuId === menuItems[0].id) {
      nextParams.delete("secao");
    } else {
      nextParams.set("secao", menuId);
    }
    if (menuId !== "chat") {
      nextParams.delete("canal");
    }

    setSearchParams(nextParams, { replace: true });
  }

  if (communityStatus === "loading") {
    return <section className="community-server" role="status">Carregando comunidade...</section>;
  }

  if (communityStatus === "error") {
    return (
      <section className="community-server">
        <p role="alert">{communityError?.message || "Não foi possível carregar a comunidade."}</p>
        <Link to="/comunidades">Voltar para comunidades</Link>
      </section>
    );
  }

  return (
    <section className="community-server">
      <CommunitySidebar selectedMenu={selectedMenu} onSelectMenu={handleSelectMenu} />
      {selectedMenu === "schedule" ? (
        <>
          <CommunityHeader title={community.title} memberCount={community.memberCount} />
          <main className="community-server__content community-server__schedule-content">
            <Schedule />
          </main>
        </>
      ) : selectedMenu === "chat" ? (
        <>
          <CommunityHeader
            title={community.title}
            isChat
            channelName={channel?.name}
            memberCount={community.memberCount}
          />
          <main className="community-server__content community-server__chat-content">
            <div className="community-server__messages" aria-live="polite" aria-busy={messagesStatus === "loading"}>
              {messagesStatus === "loading" && <p role="status">Carregando mensagens...</p>}
              {messagesStatus === "error" && (
                <div className="community-server__message-error" role="alert">
                  <p>{messagesError?.message || "Não foi possível carregar as mensagens."}</p>
                  <button type="button" onClick={reloadMessages}>Tentar novamente</button>
                </div>
              )}
              {messagesStatus === "success" && messages.length === 0 && (
                <p>Nenhuma mensagem neste canal ainda.</p>
              )}
              {messagesStatus === "success" && messages.map((currentMessage) => (
                <Message
                  key={currentMessage.id}
                  message={currentMessage}
                  currentUserId={String(user?.id ?? "")}
                />
              ))}
            </div>
            {messagesStatus === "success" && (
              <MessageComposer onSend={addMessage} />
            )}
          </main>
        </>
      ) : selectedMenu === "calls" ? (
        <>
          <CommunityHeader title={community.title} memberCount={community.memberCount} />
          <main className="community-server__content community-server__attendance-content">
            {selectedSessionId ? <AttendanceSessionPage /> : <AttendancePage />}
          </main>
        </>
      ) : selectedMenu === "classes" ? (
        <>
          <CommunityHeader title={community.title} memberCount={community.memberCount} />
          <main className="community-server__content community-server__lessons-content">
            <LessonsPage embedded community={community} />
          </main>
        </>
      ) : selectedMenu === "content" ? (
        <>
          <CommunityHeader title={community.title} memberCount={community.memberCount} />
          <main className="community-server__content community-server__contents-content">
            <CommunityContents />
          </main>
        </>
      ) : (
        <>
          <CommunityHeader title={community.title} memberCount={community.memberCount} />
          <main className="community-server__content">
            <h2>Bem-vindo ao servidor</h2>
            <p>Este é o espaço para conversar, compartilhar conhecimento e colaborar com outros estudantes.</p>
          </main>
        </>
      )}
    </section>
  );
}
