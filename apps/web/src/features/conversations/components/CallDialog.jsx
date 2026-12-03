import { useEffect } from "react";
import {
  AudioConference,
  LiveKitRoom,
  useParticipants,
  VideoConference,
} from "@livekit/components-react";
import "@livekit/components-styles";
import "./CallDialog.css";

function RemoteParticipantWatcher({ onRemoteJoined }) {
  const participants = useParticipants();

  useEffect(() => {
    if (participants.length > 1) onRemoteJoined();
  }, [participants.length, onRemoteJoined]);

  return null;
}

export default function CallDialog({
  call,
  onAccept,
  onDecline,
  onHangup,
  onError,
  onRemoteJoined,
}) {
  const isIncoming = call.phase === "incoming";
  const isVideo = call.callType === "VIDEO";

  return (
    <div className="conversation-call-backdrop">
      <section
        className={`conversation-call-dialog ${call.phase === "active" ? "is-active" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={isIncoming ? "Chamada recebida" : "Chamada"}
      >
        {call.phase === "active" ? (
          <LiveKitRoom
            serverUrl={call.serverUrl}
            token={call.token}
            connect
            audio
            video={isVideo}
            onDisconnected={() => onHangup()}
            onError={onError}
          >
            <RemoteParticipantWatcher onRemoteJoined={onRemoteJoined} />
            {isVideo ? <VideoConference /> : <AudioConference />}
          </LiveKitRoom>
        ) : (
          <>
            <header>
              <p>{isIncoming ? "Chamada recebida" : isVideo ? "Chamada de vídeo" : "Chamada de áudio"}</p>
              <h2>{call.remoteName}</h2>
            </header>
            {call.phase === "loading" && (
              <p className="conversation-call-dialog__status">Conectando à chamada...</p>
            )}
            {isIncoming && (
              <p className="conversation-call-dialog__status">
                {call.callType === "VIDEO" ? "Chamada de vídeo" : "Chamada de áudio"}
              </p>
            )}
            <div className="conversation-call-dialog__actions">
              {isIncoming ? (
                <>
                  <button type="button" className="is-decline" onClick={onDecline}>
                    Recusar
                  </button>
                  <button type="button" className="is-accept" onClick={onAccept}>
                    Atender
                  </button>
                </>
              ) : (
                <button type="button" className="is-decline" onClick={onHangup}>
                  Cancelar chamada
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
