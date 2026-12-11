import { useCallback, useEffect, useRef, useState } from "react";

/**
 * - denied: the user or the browser blocked the permission.
 * - not_found: there is no microphone or camera.
 * - in_use: another app holds the device.
 * - insecure: getUserMedia needs HTTPS (or localhost).
 * - unknown: anything else.
 */
export type MediaErrorCode = "denied" | "not_found" | "in_use" | "insecure" | "unknown";

export function mediaErrorCode(error: unknown): MediaErrorCode {
  const name = (error as DOMException | null)?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "not_found";
  if (name === "NotReadableError" || name === "AbortError") return "in_use";
  return "unknown";
}

const CAMERA: MediaTrackConstraints = { width: { ideal: 1280 }, height: { ideal: 720 } };

export type MediaKind = "audio" | "video";

const CONSTRAINTS: Record<MediaKind, MediaStreamConstraints> = {
  audio: { audio: true },
  video: { video: CAMERA },
};

/** Permission names of the Permissions API for each kind (Chrome, Edge, Firefox, recent Safari). */
const PERMISSION: Record<MediaKind, string> = { audio: "microphone", video: "camera" };

function stopTracks(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

type Tracks = Record<MediaKind, MediaStreamTrack | null>;
type Errors = Record<MediaKind, MediaErrorCode | null>;

/**
 * Microphone and camera of this device, requested **separately**: denying or revoking one never
 * takes the other down. `ready` turns true once both first requests end, with or without tracks:
 * without them the user still joins and uses the chat.
 *
 * - `stream` is one stable MediaStream for the peers; tracks are added to it as they arrive.
 * - `tracks` changes whenever a track is gained, lost or replaced, so the peers can swap it.
 * - If the browser takes a permission away, that track ends and is dropped. When the permission
 *   comes back (Permissions API `change` event) or the user presses "Volver a intentar" (`retry`),
 *   the track is requested again, without reloading.
 * - Muting disables the track (the peers keep their connection) instead of stopping it.
 * Every track is stopped on unmount, so the camera light turns off when leaving the room.
 */
export function useMediaStream() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [tracks, setTracks] = useState<Tracks>({ audio: null, video: null });
  const [ready, setReady] = useState(false);
  const [errors, setErrors] = useState<Errors>({ audio: null, video: null });
  const [enabled, setEnabledState] = useState<Record<MediaKind, boolean>>({ audio: false, video: false });
  const streamRef = useRef<MediaStream | null>(null);
  const tracksRef = useRef<Tracks>({ audio: null, video: null });
  const unmounted = useRef(false);

  const setTrack = useCallback((kind: MediaKind, track: MediaStreamTrack | null) => {
    const previous = tracksRef.current[kind];
    if (previous) {
      streamRef.current?.removeTrack(previous);
      previous.stop();
    }
    if (track) {
      if (!streamRef.current) {
        streamRef.current = new MediaStream();
        setStream(streamRef.current);
      }
      streamRef.current.addTrack(track);
    }
    tracksRef.current = { ...tracksRef.current, [kind]: track };
    setTracks(tracksRef.current);
    setEnabledState((current) => ({ ...current, [kind]: track?.enabled ?? false }));
  }, []);

  /** Requests one kind; returns false when it could not be obtained. */
  const acquire = useCallback(
    async (kind: MediaKind): Promise<boolean> => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrors((current) => ({ ...current, [kind]: "insecure" }));
        return false;
      }
      try {
        const captured = await navigator.mediaDevices.getUserMedia(CONSTRAINTS[kind]);
        const track = kind === "audio" ? captured.getAudioTracks()[0] : captured.getVideoTracks()[0];
        if (unmounted.current || !track) {
          stopTracks(captured);
          return false;
        }
        // Permission revoked or device unplugged: drop the track; recovery requests it again.
        track.addEventListener("ended", () => {
          if (tracksRef.current[kind] !== track) return;
          setTrack(kind, null);
          setErrors((current) => ({ ...current, [kind]: "denied" }));
        });
        setTrack(kind, track);
        setErrors((current) => ({ ...current, [kind]: null }));
        return true;
      } catch (caught) {
        setErrors((current) => ({ ...current, [kind]: mediaErrorCode(caught) }));
        return false;
      }
    },
    [setTrack],
  );

  useEffect(() => {
    unmounted.current = false;
    void Promise.allSettled([acquire("audio"), acquire("video")]).then(() => {
      if (!unmounted.current) setReady(true);
    });

    // A permission granted again in the browser (padlock → Permitir) brings its track back.
    const statuses: { status: PermissionStatus; onChange: () => void }[] = [];
    (["audio", "video"] as const).forEach((kind) => {
      navigator.permissions
        ?.query({ name: PERMISSION[kind] as PermissionName })
        .then((status) => {
          if (unmounted.current) return;
          const onChange = () => {
            if (status.state === "granted" && !tracksRef.current[kind]) void acquire(kind);
          };
          status.addEventListener("change", onChange);
          statuses.push({ status, onChange });
        })
        .catch(() => {
          // This browser does not report that permission; "Volver a intentar" still works.
        });
    });

    return () => {
      unmounted.current = true;
      statuses.forEach(({ status, onChange }) => status.removeEventListener("change", onChange));
      stopTracks(streamRef.current);
      streamRef.current = null;
      tracksRef.current = { audio: null, video: null };
    };
  }, [acquire]);

  /** Turns a kind on or off for the others (track.enabled). The host's block uses it too. */
  const setEnabled = useCallback((kind: MediaKind, on: boolean) => {
    const track = tracksRef.current[kind];
    if (!track) return;
    track.enabled = on;
    setEnabledState((current) => ({ ...current, [kind]: on }));
  }, []);

  const toggleAudio = useCallback(() => setEnabled("audio", !tracksRef.current.audio?.enabled), [setEnabled]);
  const toggleVideo = useCallback(() => setEnabled("video", !tracksRef.current.video?.enabled), [setEnabled]);

  /** Asks again for whatever is missing (e.g. after allowing it in the padlock menu). */
  const retry = useCallback(async () => {
    const missing = (["audio", "video"] as const).filter((kind) => !tracksRef.current[kind]);
    await Promise.allSettled(missing.map((kind) => acquire(kind)));
  }, [acquire]);

  // The error to show: only for a kind that is still missing.
  const error = (!tracks.audio && errors.audio) || (!tracks.video && errors.video) || null;

  return {
    stream,
    tracks,
    ready,
    error,
    /** What the others see and hear: false when muted or when there is no such track. */
    media: { audio: Boolean(tracks.audio) && enabled.audio, video: Boolean(tracks.video) && enabled.video },
    hasAudio: Boolean(tracks.audio),
    hasVideo: Boolean(tracks.video),
    toggleAudio,
    toggleVideo,
    setEnabled,
    retry,
  };
}

/**
 * Screen sharing (getDisplayMedia). The browser's own "Stop sharing" button ends the track,
 * which stops sharing here too. Tracks are stopped on unmount.
 */
export function useScreenShare() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<MediaErrorCode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stop = useCallback(() => {
    stopTracks(streamRef.current);
    streamRef.current = null;
    setStream(null);
  }, []);

  const start = useCallback(async () => {
    if (streamRef.current) return;
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError("insecure");
      return;
    }
    try {
      const next = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      next.getVideoTracks()[0]?.addEventListener("ended", stop);
      streamRef.current = next;
      setStream(next);
      setError(null);
    } catch (caught) {
      // Closing the picker is a NotAllowedError too; it is a choice, not something to report.
      const code = mediaErrorCode(caught);
      setError(code === "denied" ? null : code);
    }
  }, [stop]);

  useEffect(() => () => stopTracks(streamRef.current), []);

  return { stream, error, start, stop };
}
