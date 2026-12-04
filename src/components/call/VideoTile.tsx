import { useEffect, useRef, useState } from "react";
import { Maximize2, MicOff, MonitorUp, Volume2, VolumeX } from "lucide-react";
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
}

/**
 * One stream in the DOM. The <video> stays mounted while the camera is off, so the remote audio
 * keeps playing. If the browser blocks autoplay with sound, a button asks for the click it needs.
 */
function VideoTile({ stream, name, avatarUrl, showVideo, audioOn, local = false, kind = "camera", status, showVolumeControl = false }: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [showFullscreen, setShowFullscreen] = useState(false);
  const hideTimer = useRef<number | undefined>(undefined);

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

  return (
    <figure
      onPointerEnter={isScreen ? showFullscreenControl : undefined}
      onPointerMove={isScreen ? showFullscreenControl : undefined}
      onFocus={isScreen ? showFullscreenControl : undefined}
      className={`group relative min-w-0 overflow-hidden rounded-2xl border border-line bg-panel ${isScreen ? "h-full w-full" : "aspect-video"}`}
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

      {showVolumeControl && !local && <div className="absolute right-2 bottom-12 z-10 flex items-center gap-2 rounded-full bg-[#1e1b2e]/90 px-2 py-1 text-white"><button type="button" onClick={() => setMuted((value) => !value)} aria-label={`${muted ? "Activar" : "Silenciar"} audio de ${name}`} aria-pressed={muted} className="grid size-9 place-items-center rounded-full"><span className="sr-only">{muted ? "Activar audio" : "Silenciar audio"}</span>{muted ? <VolumeX aria-hidden="true" className="size-4" /> : <Volume2 aria-hidden="true" className="size-4" />}</button><input type="range" min="0" max="1" step="0.05" value={muted ? 0 : volume} aria-label={`Volumen de ${name}`} onChange={(event) => { const value = Number(event.target.value); setVolume(value); setMuted(value === 0); }} className="w-20 accent-white" /></div>}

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
        {!isScreen && !audioOn && (
          <MicOff role="img" aria-label="Micrófono apagado" className="size-4 shrink-0 text-danger" />
        )}
        {status && <span className="shrink-0 text-xs text-ink-subtle">{status}</span>}
      </figcaption>
    </figure>
  );
}

export default VideoTile;

