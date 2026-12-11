import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Copy, MessageSquare, Mic, MicOff, MonitorUp, MonitorX, PanelRightOpen, PhoneOff, Video, VideoOff } from "lucide-react";
import { useAnnounce } from "../a11y/LiveAnnouncer";
import { useAuth } from "../auth/AuthContext";
import VideoTile from "../components/call/VideoTile";
import { ParticipantsButton } from "../components/call/ParticipantsButton";
import { RoomStamp } from "../components/RoomStamp";
import ChatPanel from "../components/chat/ChatPanel";
import { useAnnounceMessages } from "../chat/useAnnounceMessages";
import { useChat } from "../chat/useChat";
import { usePersistentFlag } from "../hooks/usePersistentFlag";
import { BUTTON_BASE, BUTTON_VARIANTS } from "../components/ui/Button";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRooms } from "../rooms/RoomsProvider";
import { type MediaErrorCode, useMediaStream, useScreenShare } from "../rtc/useMediaStream";
import { cameraOf, screenOf, usePeers } from "../rtc/usePeers";
import { useRoomSocket } from "../rtc/useRoomSocket";
import { getRoom, getRoomErrorMessage, validateRoomId, type Room } from "../services/roomService";

const MEDIA_ERRORS: Record<MediaErrorCode, string> = {
  denied:
    "No diste permiso para el micrófono o la cámara, así que los demás no te ven o no te oyen. Para activarlo: toca el candado junto a la dirección de la página → Permisos (o Configuración del sitio) → Cámara y Micrófono → Permitir. Después pulsa «Volver a intentar».",
  not_found: "No encontramos micrófono o cámara en este dispositivo. Conéctalo y pulsa «Volver a intentar».",
  in_use: "Otra aplicación está usando el micrófono o la cámara.",
  insecure: "El navegador solo permite micrófono, cámara y pantalla en HTTPS.",
  unknown: "No se pudo abrir el micrófono o la cámara.",
};

const CONNECTION_ERRORS: Record<string, string> = {
  unauthorized: "Tu sesión expiró. Vuelve a iniciar sesión.",
  profile_incomplete: "Completa tu perfil para entrar a una sala.",
  service_unavailable: "El servidor de tiempo real no está disponible ahora.",
  room_not_found: "Esta sala no existe o fue eliminada.",
  invalid_payload: "El enlace de la sala no es válido.",
};

const CONTROL = "grid size-12 cursor-pointer place-items-center rounded-xl transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

async function copyRoomId(id: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(id);
      return true;
    }
    const field = document.createElement("textarea");
    field.value = id;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(field);
    return copied;
  } catch {
    return false;
  }
}

/**
 * Call of a room (TS-03): camera, microphone and screen of everyone, peer to peer. The page
 * owns the lifecycle: leaving or closing it stops the local tracks, destroys every peer and
 * closes the socket, so the others get participant:left.
 */
function RoomPage() {
  const { roomId = "" } = useParams();
  const location = useLocation();
  usePageTitle("Sala");
  const cachedRoom = (location.state as { room?: Room } | null)?.room;
  const [state, setState] = useState<{ id: string; room?: Room; error?: string }>({ id: "" });

  useEffect(() => {
    const id = roomId.trim();
    if (validateRoomId(id)) {
      setState({ id, error: "El enlace o ID de la sala no es válido." });
      return;
    }
    if (cachedRoom?.id === id) {
      setState({ id, room: cachedRoom });
      return;
    }
    let active = true;
    setState({ id });
    getRoom(id).then(
      (room) => active && setState({ id, room }),
      (error) => active && setState({ id, error: getRoomErrorMessage(error) }),
    );
    return () => {
      active = false;
    };
  }, [roomId, cachedRoom]);

  if (state.id !== roomId.trim() || (!state.room && !state.error)) {
    return <p role="status" className="redesign-room p-6 text-center text-ink-muted">Validando la sala…</p>;
  }
  if (state.error) {
    return (
      <div className="redesign-room mx-auto flex min-h-full max-w-2xl flex-col items-center gap-6 bg-paper px-5 pt-24 text-center text-ink">
        <RoomStamp name={roomId} size={96} />
        <h1 className="font-display text-3xl font-extrabold">No encontramos la sala</h1>
        <p role="alert" className="text-ink-subtle">{state.error}</p>
        <Link to="/dashboard" className={`${BUTTON_BASE} ${BUTTON_VARIANTS.secondary}`}>Volver al inicio</Link>
      </div>
    );
  }
  // Keyed by id: another room starts with a clean call and chat.
  return <RoomCall key={state.room!.id} room={state.room!} />;
}

function RoomCall({ room }: { room: Room }) {
  const roomId = room.id;
  const navigate = useNavigate();
  const announce = useAnnounce();
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const copyTimer = useRef<number | undefined>(undefined);
  const { profile } = useAuth();

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);
  const handleCopyRoomId = async () => {
    const copied = await copyRoomId(room.id);
    setCopyStatus(copied ? "copied" : "failed");
    announce(copied ? `ID de «${room.name}» copiado al portapapeles.` : "No se pudo copiar el ID. Intenta de nuevo.", copied ? "polite" : "assertive");
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyStatus("idle"), 2500);
  };

  const camera = useMediaStream();
  const screen = useScreenShare();
  const [entered, setEntered] = useState(false);
  const { socket, status, error: socketError } = useRoomSocket(camera.ready && entered);
  const { participants, joined, joinError, selfBlocked, blockMedia } = usePeers({
    socket,
    roomId,
    localStream: camera.stream,
    localTracks: camera.tracks,
    screenStream: screen.stream,
    media: camera.media,
    enabled: camera.ready && entered,
    selfUid: profile?.uid,
  });

  // Owner block (Sprint 5): a blocked device is turned off here and cannot be turned on.
  const isOwner = room.ownerUid === profile?.uid;
  useEffect(() => {
    if (selfBlocked.audio && camera.media.audio) camera.setEnabled("audio", false);
    if (selfBlocked.video && camera.media.video) camera.setEnabled("video", false);
  }, [selfBlocked, camera]);
  const announceBlock = useRef(selfBlocked);
  useEffect(() => {
    const before = announceBlock.current;
    announceBlock.current = selfBlocked;
    if (selfBlocked.audio !== before.audio) {
      announce(selfBlocked.audio ? "El anfitrión bloqueó tu micrófono." : "El anfitrión desbloqueó tu micrófono.", "assertive");
    }
    if (selfBlocked.video !== before.video) {
      announce(selfBlocked.video ? "El anfitrión bloqueó tu cámara." : "El anfitrión desbloqueó tu cámara.", "assertive");
    }
  }, [selfBlocked, announce]);

  const moderate = async (uid: string, name: string, change: { audio?: boolean; video?: boolean }) => {
    const ack = await blockMedia(uid, change);
    const device = change.audio !== undefined ? "micrófono" : "cámara";
    const blocked = change.audio ?? change.video;
    announce(
      ack.ok
        ? `${blocked ? "Bloqueaste" : "Desbloqueaste"} ${device === "micrófono" ? "el micrófono" : "la cámara"} de ${name}.`
        : `No se pudo ${blocked ? "bloquear" : "desbloquear"} ${device === "micrófono" ? "el micrófono" : "la cámara"} de ${name}. Intenta de nuevo.`,
      ack.ok ? "polite" : "assertive",
    );
  };
  const { removeRoom, markVisited } = useRooms();

  // Inside the room: it joins "Salas a las que te uniste" (or moves first) without reloading the list.
  useEffect(() => {
    if (joined) markVisited(room);
  }, [joined, room, markVisited]);

  // US-10 / US-11: chat of the room over the same socket; history once room:join succeeded.
  const self = useMemo(
    () =>
      profile
        ? {
            uid: profile.uid,
            username: profile.username,
            firstName: profile.firstName,
            lastName: profile.lastName,
            avatarUrl: profile.avatarUrl,
          }
        : null,
    [profile],
  );
  const chat = useChat({ socket, roomId, joined, self });
  useAnnounceMessages(chat.messages, chat.historyStatus, profile?.uid);

  // Collapsible chat: while collapsed, a narrow bar counts the messages from others that arrived.
  const [chatOpen, setChatOpen] = usePersistentFlag("nexoryx.chatOpen", true);
  const [seenIncoming, setSeenIncoming] = useState(0);
  const unreadWhileCollapsed = chatOpen ? 0 : chat.incomingCount - seenIncoming;
  const collapseChat = () => {
    setSeenIncoming(chat.incomingCount);
    setChatOpen(false);
  };

  // US-07: the owner deleted the room; show a notice and go back to the dashboard.
  // The room also leaves the sidebar list here (the owner's tab does it on submit).
  const [deleted, setDeleted] = useState(false);
  const [deletedSeconds, setDeletedSeconds] = useState(15);
  useEffect(() => {
    if (!socket) return;
    let timer: number | undefined;
    let countdown: number | undefined;
    const onDeleted = () => {
      setDeleted(true);
      announce("El anfitrión eliminó la sala. Volverás al inicio en 15 segundos.", "assertive");
      removeRoom(roomId);
      const started = Date.now();
      countdown = window.setInterval(() => setDeletedSeconds(Math.max(0, 15 - Math.floor((Date.now() - started) / 1000))), 250);
      timer = window.setTimeout(() => navigate("/dashboard", { replace: true }), 15000);
    };
    socket.on("room:deleted", onDeleted);
    return () => {
      socket.off("room:deleted", onDeleted);
      window.clearTimeout(timer);
      window.clearInterval(countdown);
    };
  }, [socket, roomId, announce, navigate, removeRoom]);

  // Screen readers hear who comes and goes, without moving the focus.
  const known = useRef(new Map<string, string>());
  const presenceInitialized = useRef(false);
  const presenceTimer = useRef<number | undefined>(undefined);
  const [presenceNotice, setPresenceNotice] = useState("");
  useEffect(() => {
    if (!joined) {
      presenceInitialized.current = false;
      return;
    }
    const current = new Map(participants.map(({ socketId, user }) => [socketId, user.firstName]));
    if (!presenceInitialized.current) {
      known.current = current;
      presenceInitialized.current = true;
      return;
    }
    const entered = [...current].filter(([id]) => !known.current.has(id)).map(([, name]) => name);
    const left = [...known.current].filter(([id]) => !current.has(id)).map(([, name]) => name);
    if (entered.length || left.length) {
      const message = [
        entered.length && `${entered.join(", ")} entr\u00f3 a la llamada.`,
        left.length && `${left.join(", ")} sali\u00f3 de la llamada.`,
      ].filter(Boolean).join(" ");
      setPresenceNotice(message);
      announce(message);
      window.clearTimeout(presenceTimer.current);
      presenceTimer.current = window.setTimeout(() => setPresenceNotice(""), 5000);
    }
    known.current = current;
  }, [participants, joined, announce]);
  useEffect(() => () => window.clearTimeout(presenceTimer.current), []);

  const fatalError = (status === "rejected" && socketError) || joinError;
  if (fatalError) {
    return (
      <div className="redesign-room mx-auto flex min-h-full max-w-2xl flex-col items-center gap-6 bg-paper px-5 pt-24 text-center text-ink">
        <RoomStamp name={room.name} size={96} />
        <h1 className="font-display text-3xl font-extrabold">No pudiste entrar a la sala</h1>
        <p role="alert" className="text-ink-subtle">
          {CONNECTION_ERRORS[fatalError] ?? "Algo salió mal. Intenta de nuevo."}
        </p>
        <Link to="/dashboard" className={`${BUTTON_BASE} ${BUTTON_VARIANTS.secondary}`}>
          Volver al inicio
        </Link>
      </div>
    );
  }

  const selfName = profile ? `${profile.firstName} ${profile.lastName}` : "Tú";
  const roomParticipants = [
    ...(profile ? [{ id: profile.uid, name: selfName, avatarUrl: profile.avatarUrl, isSelf: true }] : []),
    ...participants.map(({ socketId, user }) => ({
      id: socketId,
      name: `${user.firstName} ${user.lastName}`.trim(),
      avatarUrl: user.avatarUrl,
    })),
  ];
  if (!entered) {
    return <RoomLobby room={room} name={selfName} camera={camera} onEnter={() => setEntered(true)} />;
  }
  const screens = [
    ...(screen.stream ? [{ id: "self-screen", stream: screen.stream, name: `${selfName} (Tú)` }] : []),
    ...participants.flatMap((participant) => {
      const stream = screenOf(participant);
      return stream ? [{ id: `${participant.socketId}-screen`, stream, name: participant.user.firstName }] : [];
    }),
  ];
  const connecting = !camera.ready || status === "connecting" || !joined;
  const mediaError = camera.error ?? screen.error;

  return (
    <div className="redesign-room flex min-h-full flex-col bg-paper text-ink lg:h-dvh lg:min-h-0 lg:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:overflow-hidden">
        <header className="room-header flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-4"><RoomStamp name={room.name} size={50} /><div className="min-w-0"><p className="flex flex-wrap items-center gap-x-1 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-ink-subtle"><span>Mesa de estudio ·</span><button type="button" onClick={() => void handleCopyRoomId()} aria-label={copyStatus === "copied" ? "ID copiado" : `Copiar ID de ${room.name}`} className="inline-flex min-h-8 items-center gap-1 rounded-md px-1 text-cobalt hover:bg-cobalt-soft/50 focus-visible:outline-2 focus-visible:outline-offset-1">{copyStatus === "copied" ? <><Check aria-hidden="true" className="size-3.5" />Copiado</> : copyStatus === "failed" ? "Error al copiar" : <><Copy aria-hidden="true" className="size-3.5" />Copiar ID</>}</button></p><h1 className="truncate font-display text-2xl font-extrabold">{room.name}</h1></div></div>
          {connecting ? <span className="text-sm text-ink-muted" aria-live="polite">Conectando…</span> : <ParticipantsButton participants={roomParticipants} />}
        </header>

        {presenceNotice && <p role="status" className="mx-5 mt-3 rounded-xl border border-line bg-paper-2 px-4 py-3 text-sm font-semibold">{presenceNotice}</p>}

        {deleted && (
          <p role="alert" className="mx-5 mt-4 rounded-2xl border border-tomato-deep/40 bg-tomato-soft/50 px-4 py-3 text-sm text-tomato-deep">
            El anfitrión eliminó esta sala. Volverás al inicio en {deletedSeconds} s.
          </p>
        )}

        {mediaError && (
          <div role="alert" className="mx-5 mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-tomato-deep/40 bg-tomato-soft/50 px-4 py-3 text-sm text-tomato-deep">
            <p className="min-w-0 flex-1 basis-[20rem]">
              {MEDIA_ERRORS[mediaError]} Mientras tanto puedes seguir usando el chat.
            </p>
            {camera.error && (
              <button
                type="button"
                onClick={() => void camera.retry()}
                className="min-h-10 shrink-0 cursor-pointer rounded-full border border-tomato-deep px-4 font-semibold hover:bg-tomato-soft"
              >
                Volver a intentar
              </button>
            )}
          </div>
        )}

        <div className="room-stage flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5">
          {screens.length > 0 && <div className="room-screen-stage grid w-full shrink-0 gap-4">{screens.map(({ id, stream, name }) => <VideoTile key={id} kind="screen" stream={stream} name={name} showVideo audioOn local={id === "self-screen"} />)}</div>}
          <section aria-label="Participantes" className="room-camera-grid grid min-h-[10rem] flex-1 content-start gap-4">
          <VideoTile
            local
            // Remounted when the camera track changes (e.g. recovered after a revoked permission).
            key={camera.tracks.video?.id ?? "no-camera"}
            stream={camera.stream}
            name={`${selfName} (Tú)`}
            avatarUrl={profile?.avatarUrl}
            showVideo={camera.media.video}
            audioOn={camera.media.audio}
            audioBlocked={selfBlocked.audio}
            videoBlocked={selfBlocked.video}
          />

          {participants.map((participant) => (
            <VideoTile
              key={participant.socketId}
              stream={cameraOf(participant)}
              name={`${participant.user.firstName} ${participant.user.lastName}`}
              avatarUrl={participant.user.avatarUrl}
              showVideo={participant.media.video}
              audioOn={participant.media.audio}
              audioBlocked={participant.blocked.audio}
              videoBlocked={participant.blocked.video}
              onModerate={
                isOwner
                  ? (change) => void moderate(participant.user.uid, participant.user.firstName, change)
                  : undefined
              }
              showVolumeControl
              status={
                participant.connection === "failed"
                  ? "Sin conexión directa"
                  : participant.connection === "connecting"
                    ? "Conectando…"
                    : undefined
              }
            />
          ))}
          </section>
        </div>

        <div className="room-controls z-10 flex shrink-0 justify-center px-4 pb-4">
          <div
            role="group"
            aria-label="Controles de llamada"
            className="flex items-center gap-2 rounded-full border border-line bg-paper/95 p-2 shadow-[0_12px_32px_-12px_rgb(30_27_46/0.32)] backdrop-blur"
          >
            <button
              type="button"
              onClick={camera.toggleAudio}
              disabled={!camera.hasAudio || selfBlocked.audio}
              aria-pressed={!camera.media.audio}
              aria-label={
                selfBlocked.audio ? "Micrófono bloqueado por el anfitrión" : camera.media.audio ? "Silenciar micrófono" : "Activar micrófono"
              }
              title={selfBlocked.audio ? "Micrófono bloqueado por el anfitrión" : undefined}
              className={`${CONTROL} rounded-full ${camera.media.audio ? "bg-paper-2 text-ink" : "bg-tomato-soft text-tomato-deep"}`}
            >
              {camera.media.audio ? <Mic aria-hidden="true" className="size-5" /> : <MicOff aria-hidden="true" className="size-5" />}
            </button>
            <button
              type="button"
              onClick={camera.toggleVideo}
              disabled={!camera.hasVideo || selfBlocked.video}
              aria-pressed={!camera.media.video}
              aria-label={
                selfBlocked.video ? "Cámara bloqueada por el anfitrión" : camera.media.video ? "Apagar cámara" : "Encender cámara"
              }
              title={selfBlocked.video ? "Cámara bloqueada por el anfitrión" : undefined}
              className={`${CONTROL} rounded-full ${camera.media.video ? "bg-paper-2 text-ink" : "bg-tomato-soft text-tomato-deep"}`}
            >
              {camera.media.video ? <Video aria-hidden="true" className="size-5" /> : <VideoOff aria-hidden="true" className="size-5" />}
            </button>
            <button
              type="button"
              onClick={screen.stream ? screen.stop : screen.start}
              disabled={!joined}
              aria-pressed={Boolean(screen.stream)}
              aria-label={screen.stream ? "Dejar de compartir pantalla" : "Compartir pantalla"}
              className={`${CONTROL} rounded-full ${screen.stream ? "bg-cobalt-soft text-cobalt" : "bg-paper-2 text-ink"}`}
            >
              {screen.stream ? <MonitorX aria-hidden="true" className="size-5" /> : <MonitorUp aria-hidden="true" className="size-5" />}
            </button>
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              aria-label="Salir de la llamada"
              className={`${CONTROL} w-16 rounded-full bg-tomato text-white`}
            >
              <PhoneOff aria-hidden="true" className="size-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Side panel on wide screens, below the call on narrow ones: chatting never interrupts the audio. */}
      <aside
        id="room-chat"
        aria-label="Chat"
        className={`room-chat min-h-[18rem] shrink-0 border-t border-line lg:min-h-0 lg:border-t-0 lg:border-l ${chatOpen ? "h-[32rem] lg:h-full lg:w-[22rem]" : "h-14 lg:h-full lg:w-16"}`}
      >
        {chatOpen ? (
          <ChatPanel chat={chat} selfUid={profile?.uid} onCollapse={() => collapseChat()} />
        ) : (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            aria-expanded={false}
            aria-controls="room-chat"
            aria-label={
              unreadWhileCollapsed > 0
                ? `Abrir chat, ${unreadWhileCollapsed} ${unreadWhileCollapsed === 1 ? "mensaje nuevo" : "mensajes nuevos"}`
                : "Abrir chat"
            }
            title="Abrir chat"
            className="flex size-full items-center justify-center gap-3 bg-panel text-ink-muted transition-colors duration-150 hover:bg-surface-raised hover:text-ink lg:flex-col lg:justify-start lg:pt-4"
          >
            <span className="relative">
              <MessageSquare aria-hidden="true" className="size-5 text-cyan" />
              {unreadWhileCollapsed > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-2.5 -right-3 grid h-5 min-w-5 place-items-center rounded-full bg-violet px-1 text-[11px] font-semibold text-on-violet"
                >
                  {unreadWhileCollapsed > 99 ? "99+" : unreadWhileCollapsed}
                </span>
              )}
            </span>
            <span className="text-sm font-medium lg:hidden">Chat de la sala</span>
            <PanelRightOpen aria-hidden="true" className="hidden size-[18px] lg:block" />
          </button>
        )}
      </aside>
    </div>
  );
}

function RoomLobby({
  room,
  name,
  camera,
  onEnter,
}: {
  room: Room;
  name: string;
  camera: ReturnType<typeof useMediaStream>;
  onEnter: () => void;
}) {
  return (
    <main className="redesign-room grid min-h-full content-center gap-8 bg-paper px-5 py-8 text-ink sm:px-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.85fr)] lg:gap-12 lg:px-12">
      <section aria-label="Vista previa de tu cámara" className="min-w-0">
        <Link to="/dashboard" className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-full pr-3 font-semibold text-ink-2 hover:text-ink">
          <ArrowLeft aria-hidden="true" size={18} /> Volver a mis mesas
        </Link>
        <VideoTile local key={camera.tracks.video?.id ?? "no-camera"} stream={camera.stream} name={`${name} (Tú)`} showVideo={camera.media.video} audioOn={camera.media.audio} />
        <div className="mt-5 flex flex-wrap gap-3" role="group" aria-label="Ajustes antes de entrar">
          <button type="button" onClick={camera.toggleAudio} disabled={!camera.hasAudio} aria-pressed={camera.media.audio} aria-label={`Micrófono ${camera.media.audio ? "activado" : "silenciado"}`} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-full px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${camera.media.audio ? "border border-ink bg-paper text-ink" : "bg-tomato text-white"}`}>
            {camera.media.audio ? <Mic aria-hidden="true" size={19} /> : <MicOff aria-hidden="true" size={19} />}<span>{camera.media.audio ? "Micrófono activado" : "Micrófono silenciado"}</span>
          </button>
          <button type="button" onClick={camera.toggleVideo} disabled={!camera.hasVideo} aria-pressed={camera.media.video} aria-label={`Cámara ${camera.media.video ? "encendida" : "apagada"}`} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-full px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${camera.media.video ? "border border-ink bg-paper text-ink" : "bg-tomato text-white"}`}>
            {camera.media.video ? <Video aria-hidden="true" size={19} /> : <VideoOff aria-hidden="true" size={19} />}<span>{camera.media.video ? "Cámara encendida" : "Cámara apagada"}</span>
          </button>
        </div>
      </section>
      <section aria-labelledby="lobby-title" className="flex flex-col lg:py-8">
        <span className="grid size-20 place-items-center rounded-[22px] bg-paper-2"><RoomStamp name={room.name} size={56} /></span>
        <p className="mt-6 font-mono text-xs uppercase tracking-[0.16em] text-tomato-deep">Antes de sentarte · {room.id}</p>
        <h1 id="lobby-title" className="mt-2 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-extrabold leading-[0.98]">{room.name}</h1>
        <p className="mt-4 max-w-[48ch] leading-relaxed text-ink-2">Revisa tu cámara y micrófono antes de entrar. Podrás continuar aunque no tengas dispositivos disponibles.</p>
        {!camera.ready && <p role="status" className="mt-5 text-sm text-ink-subtle">Preparando cámara y micrófono…</p>}
        {camera.error && (
          <div role="alert" className="mt-5 flex flex-col items-start gap-3 rounded-2xl bg-sun-soft p-4 text-sm text-ink">
            <p>{MEDIA_ERRORS[camera.error]} Puedes entrar y participar por el chat.</p>
            <button
              type="button"
              onClick={() => void camera.retry()}
              className="min-h-10 cursor-pointer rounded-full border border-ink px-4 font-semibold hover:bg-paper"
            >
              Volver a intentar
            </button>
          </div>
        )}
        <div className="mt-8 flex flex-col gap-3 lg:mt-auto">
          <button type="button" onClick={onEnter} disabled={!camera.ready} className="flex min-h-14 w-full items-center justify-between rounded-full bg-tomato px-6 font-bold text-white transition-colors hover:bg-tomato-deep disabled:cursor-wait disabled:opacity-50">
            {camera.error || (!camera.hasAudio && !camera.hasVideo) ? "Entrar solo con chat" : "Entrar a la sala"}<ArrowRight aria-hidden="true" size={20} />
          </button>
          <p className="text-center text-sm text-ink-subtle">Al entrar se conectarán el chat y las demás personas de la mesa.</p>
        </div>
      </section>
    </main>
  );
}

export default RoomPage;
