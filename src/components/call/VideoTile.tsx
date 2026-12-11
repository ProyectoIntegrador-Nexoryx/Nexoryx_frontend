import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { ShieldBan, Lock, Maximize2, Mic, MicOff, MonitorUp, Video, VideoOff, Volume2, VolumeX } from "lucide-react";
import { AvatarImage } from "../Avatar";

interface VideoTileProps {
  stream: MediaStream | null;
  name: string;
  avatarUrl?: string;
  /** False shows the avatar instead of the picture (camera off or not connected yet). */
  showVideo: boolean;
  audioOn: boolean;
  /** The local tile is muted so the user does not hear themself, and mirrored like a mirror. */
  local?: boolean;
  kind?: "camera" | "screen";
  /** Short status under the name, e.g. "Conectando…". */
  status?: string;
  showVolumeControl?: boolean;
  /** Microphone/camera blocked for everyone by the room owner: padlock instead of the crossed icon. */
  audioBlocked?: boolean;
  videoBlocked?: boolean;
  /** Present only for the room owner on someone else's tile: block or unblock for everyone. */
  onModerate?: (change: { audio?: boolean; video?: boolean }) => void;
}

/** Device icon with a padlock: blocked by the owner (red), unlike the grey crossed icon of "turned off by the user". */
function BlockedIcon({ kind, label }: { kind: "audio" | "video"; label: string }) {
  const Icon = kind === "audio" ? Mic : Video;
  return (
    <span role="img" aria-label={label} title={label} className="relative inline-flex shrink-0 text-danger">
      <Icon aria-hidden="true" className="size-4" />
      <Lock aria-hidden="true" className="absolute -right-1.5 -bottom-1 size-2.5" strokeWidth={3} />
    </span>
  );
}

/**
 * One stream in the DOM. The <video> stays mounted while the camera is off, so the remote audio
 * keeps playing. If the browser blocks autoplay with sound, a button asks for the click it needs.
 */
function VideoTile({
  stream,
  name,
  avatarUrl,
  showVideo,
  audioOn,
  local = false,
  kind = "camera",
  status,
  showVolumeControl = false,
  audioBlocked = false,
  videoBlocked = false,
  onModerate,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [showFullscreen, setShowFullscreen] = useState(false);
  const [moderationOpen, setModerationOpen] = useState(false);
  const moderationRef = useRef<HTMLDivElement>(null);
  // The moderation menu closes with Esc or when the focus leaves it.
  const closeMenuHandlers = {
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Escape") setModerationOpen(false);
    },
    onBlur: (event: FocusEvent) => {
      if (!moderationRef.current?.contains(event.relatedTarget)) setModerationOpen(false);
    },
  };
  const hideTimer = useRef<number | undefined>(undefined);
  const controlsTimer = useRef<number | undefined>(undefined);
  const [volumeDimmed, setVolumeDimmed] = useState(false);

  const showVolumeControls = () => {
    setVolumeDimmed(false);
    window.clearTimeout(controlsTimer.current);
    controlsTimer.current = window.setTimeout(() => setVolumeDimmed(true), 4000);
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    if (!stream) return;
    video.play().then(
      () => setBlocked(false),
      (error: DOMException) => setBlocked(error.name === "NotAllowedError"),
    );
  }, [stream]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = volume;
  }, [volume]);

  const isScreen = kind === "screen";
  const label = isScreen ? `Pantalla de ${name}` : name;
  const showFullscreenControl = () => {
    setShowFullscreen(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setShowFullscreen(false), 2500);
  };
  useEffect(() => () => window.clearTimeout(hideTimer.current), []);
  useEffect(() => {
    if (showVolumeControl) showVolumeControls();
    return () => window.clearTimeout(controlsTimer.current);
  }, [showVolumeControl, onModerate]);

  return (
    <figure
      onPointerEnter={isScreen ? showFullscreenControl : undefined}
      onPointerMove={isScreen ? showFullscreenControl : undefined}
      onFocus={isScreen ? showFullscreenControl : undefined}
      className={`group relative min-w-0 overflow-hidden rounded-2xl border border-line bg-panel ${isScreen ? "aspect-video w-full" : "aspect-video"}`}
    >
      {/* A live call has no caption file to load; captions of speech are out of scope (no transcription). */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={local || muted}
        aria-label={label}
        className={`size-full ${isScreen ? "object-contain" : "object-cover"} ${local && !isScreen ? "-scale-x-100" : ""} ${showVideo && stream ? "" : "opacity-0"}`}
      />

      {isScreen && <button type="button" aria-label={`Ver pantalla de ${name} en pantalla completa`} onClick={() => void videoRef.current?.requestFullscreen()} className={`absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-[#1e1b2e]/85 text-white transition-opacity focus-visible:opacity-100 ${showFullscreen ? "opacity-100" : "pointer-events-none opacity-0"}`}><Maximize2 aria-hidden="true" className="size-5" /></button>}

      {/* Volume of this participant, only for you (others keep hearing them). Vertical, in the corner. */}
      {showVolumeControl && !local && (
        <div onPointerDown={showVolumeControls} onFocus={showVolumeControls} onKeyDown={showVolumeControls} className={`absolute right-2 bottom-12 z-10 flex flex-col items-center gap-1 rounded-full bg-[#1e1b2e]/90 px-1 pt-3 pb-1 text-white transition-opacity duration-300 ${volumeDimmed ? "opacity-60" : "opacity-100"}`}>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={muted ? 0 : volume}
            aria-label={`Volumen de ${name}`}
            aria-orientation="vertical"
            onChange={(event) => {
              const value = Number(event.target.value);
              setVolume(value);
              setMuted(value === 0);
            }}
            // Vertical slider: writing-mode turns it, direction rtl puts the maximum at the top.
            className="h-20 w-5 cursor-pointer accent-white [direction:rtl] [writing-mode:vertical-lr]"
          />
          <button
            type="button"
            onClick={() => setMuted((value) => !value)}
            aria-label={`${muted ? "Activar" : "Silenciar"} audio de ${name}`}
            aria-pressed={muted}
            className="grid size-9 cursor-pointer place-items-center rounded-full"
          >
            {muted ? <VolumeX aria-hidden="true" className="size-4" /> : <Volume2 aria-hidden="true" className="size-4" />}
          </button>
        </div>
      )}

      {/* Owner only: block this participant's microphone/camera for everyone. */}
      {onModerate && !isScreen && (
        <div ref={moderationRef} className="absolute top-2 left-2 z-20">
          <button
            type="button"
            {...closeMenuHandlers}
            onClick={() => setModerationOpen((open) => !open)}
            aria-expanded={moderationOpen}
            aria-label={`Moderar a ${name}`}
            title={`Moderar a ${name}`}
            className="grid size-9 cursor-pointer place-items-center rounded-full bg-[#1e1b2e]/85 text-white"
          >
            <ShieldBan aria-hidden="true" className="size-4" />
          </button>
          {moderationOpen && (
            <div className="mt-1 flex w-60 flex-col rounded-xl border border-line bg-panel p-1 text-sm text-ink shadow-lg">
              <button
                type="button"
                {...closeMenuHandlers}
                onClick={() => {
                  onModerate({ audio: !audioBlocked });
                  setModerationOpen(false);
                }}
                className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-left hover:bg-surface-raised"
              >
                {audioBlocked ? <Mic aria-hidden="true" className="size-4" /> : <Lock aria-hidden="true" className="size-4" />}
                {audioBlocked ? "Desbloquear micrófono" : "Bloquear micrófono para todos"}
              </button>
              <button
                type="button"
                {...closeMenuHandlers}
                onClick={() => {
                  onModerate({ video: !videoBlocked });
                  setModerationOpen(false);
                }}
                className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-left hover:bg-surface-raised"
              >
                {videoBlocked ? <Video aria-hidden="true" className="size-4" /> : <Lock aria-hidden="true" className="size-4" />}
                {videoBlocked ? "Desbloquear cámara" : "Bloquear cámara para todos"}
              </button>
            </div>
          )}
        </div>
      )}

      {!(showVideo && stream) && (
        <div className="absolute inset-0 grid place-items-center">
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} size={80} className="size-20 rounded-full border border-line bg-surface-raised" />
          ) : (
            <span aria-hidden="true" className="grid size-20 place-items-center rounded-full bg-surface-raised font-display text-2xl">
              {name.charAt(0).toUpperCase()}
            </span>
          )}
        </div>
      )}

      {blocked && (
        <button
          type="button"
          onClick={() => videoRef.current?.play().then(() => setBlocked(false), () => undefined)}
          className="absolute inset-x-0 top-3 mx-auto flex w-fit items-center gap-2 rounded-lg bg-violet px-3 py-2 text-sm font-medium text-on-violet"
        >
          <Volume2 aria-hidden="true" className="size-4" />
          Activar audio de {name}
        </button>
      )}

      <figcaption className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-2 rounded-lg bg-canvas/80 px-2.5 py-1 text-sm backdrop-blur">
        {isScreen && <MonitorUp aria-hidden="true" className="size-4 shrink-0 text-cyan" />}
        <span className="truncate">{label}</span>
        {!isScreen &&
          (audioBlocked ? (
            <BlockedIcon kind="audio" label="Micrófono bloqueado por el anfitrión" />
          ) : (
            !audioOn && <MicOff role="img" aria-label="Micrófono apagado" className="size-4 shrink-0 text-ink-subtle" />
          ))}
        {!isScreen &&
          (videoBlocked ? (
            <BlockedIcon kind="video" label="Cámara bloqueada por el anfitrión" />
          ) : (
            !showVideo && <VideoOff role="img" aria-label="Cámara apagada" className="size-4 shrink-0 text-ink-subtle" />
          ))}
        {status && <span className="shrink-0 text-xs text-ink-subtle">{status}</span>}
      </figcaption>
    </figure>
  );
}

export default VideoTile;

