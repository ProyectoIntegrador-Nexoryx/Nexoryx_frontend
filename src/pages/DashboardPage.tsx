import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle, ArrowRight, Check, Copy, LoaderCircle, Pencil, Plus,
  RotateCcw, Search, Trash2, Mic, Video, MonitorUp, SmilePlus,
} from "lucide-react";
import { useAnnounce } from "../a11y/LiveAnnouncer";
import { useAuth } from "../auth/AuthContext";
import SoonButton from "../components/ui/SoonButton";
import { RoomStamp } from "../components/RoomStamp";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRooms } from "../rooms/RoomsProvider";
import { getRoom, getRoomErrorMessage, getRoomOnlineCount, validateRoomId, type Room } from "../services/roomService";

const STEPS = [
  { title: "Crea una sala", text: "Ponle el nombre de la materia y el tema que van a estudiar." },
  { title: "Comparte el enlace", text: "Solo entra quien tenga el enlace y una cuenta de NEXORYX." },
  { title: "Estudien en tiempo real", text: "Chat con historial, voz, video y pantalla compartida en la misma sala." },
] as const;

const DOCK_CONTROLS = [
  { label: "Micrófono", story: "US-13", icon: Mic },
  { label: "Cámara", story: "US-13", icon: Video },
  { label: "Compartir pantalla", story: "US-14", icon: MonitorUp },
  { label: "Reacciones", story: "US-10", icon: SmilePlus },
] as const;

async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* use fallback */ }
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch { return false; }
}

type CopyState = { id: string; ok: boolean };
type JoinState = { kind: "idle" } | { kind: "searching" } | { kind: "found"; room: Room } | { kind: "error"; message: string };
type PresenceState = { kind: "loading" } | { kind: "ready"; activeRooms: number } | { kind: "error" };

function greeting() {
  const hour = new Date().getHours();
  return hour < 6 ? "Buenas noches" : hour < 13 ? "Buenos días" : hour < 20 ? "Buenas tardes" : "Buenas noches";
}

/** Real dashboard: API-backed rooms, create/join/edit/delete and live operation notices. */
function DashboardPage() {
  usePageTitle("Mis mesas");
  const { profile } = useAuth();
  const announce = useAnnounce();
  const navigate = useNavigate();
  const { state, openCreate, reload, openEdit, openDelete, operationNotice, setOperationNotice } = useRooms();
  const [copyState, setCopyState] = useState<CopyState | null>(null);
  const [roomCode, setRoomCode] = useState("");
  const [joinState, setJoinState] = useState<JoinState>({ kind: "idle" });
  const joinInput = useRef<HTMLInputElement>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  const [noticeSeconds, setNoticeSeconds] = useState(15);
  const [presence, setPresence] = useState<PresenceState>({ kind: "loading" });

  useEffect(() => {
    if (!operationNotice) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, 15 - Math.floor((Date.now() - started) / 1000));
      setNoticeSeconds(remaining);
      if (remaining === 0) { setOperationNotice(null); window.clearInterval(timer); }
    }, 250);
    setNoticeSeconds(15);
    return () => window.clearInterval(timer);
  }, [operationNotice, setOperationNotice]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const handleCopy = async (room: Room) => {
    const ok = await copyToClipboard(room.id);
    window.clearTimeout(copyTimer.current);
    setCopyState({ id: room.id, ok });
    announce(ok ? `ID de «${room.name}» copiado al portapapeles.` : "No se pudo copiar el ID. Selecciónalo y cópialo manualmente.", ok ? "polite" : "assertive");
    copyTimer.current = window.setTimeout(() => setCopyState(null), 2500);
  };

  const handleJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const id = roomCode.trim();
    const validationError = validateRoomId(id);
    if (validationError) {
      setJoinState({ kind: "error", message: validationError });
      announce(validationError, "assertive");
      joinInput.current?.focus();
      return;
    }
    setJoinState({ kind: "searching" });
    announce("Buscando la sala…");
    try {
      const room = await getRoom(id);
      setJoinState({ kind: "found", room });
      announce(`Sala encontrada: ${room.name}.`);
    } catch (error) {
      const message = getRoomErrorMessage(error);
      setJoinState({ kind: "error", message });
      announce(message, "assertive");
      joinInput.current?.focus();
    }
  };

  const rooms = state.kind === "success" ? state.rooms : [];
  const ownedRooms = useMemo(() => rooms.filter((room) => room.ownerUid === profile?.uid), [rooms, profile?.uid]);
  const hasRooms = rooms.length > 0;
  const today = new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });

  useEffect(() => {
    if (state.kind !== "success") return;
    let current = true;
    setPresence({ kind: "loading" });
    void Promise.all(ownedRooms.map((room) => getRoomOnlineCount(room.id)))
      .then((counts) => {
        if (current) setPresence({ kind: "ready", activeRooms: counts.filter((count) => count > 0).length });
      })
      .catch(() => {
        if (current) setPresence({ kind: "error" });
      });
    return () => { current = false; };
  }, [state.kind, ownedRooms]);

  return (
    <div className="redesign-auth min-h-full bg-paper">
      {operationNotice && (
        <div role={operationNotice.kind === "error" ? "alert" : "status"} className={`fixed top-4 right-4 z-[60] w-[min(26rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border px-4 py-3 text-sm shadow-xl ${operationNotice.kind === "success" ? "border-moss/40 bg-paper text-ink" : "border-tomato/50 bg-paper text-tomato-deep"}`}>
          <p className="font-semibold">{operationNotice.message}</p>
          <p className="mt-1 text-xs text-muted">Este aviso se cierra en {noticeSeconds} s.</p>
          <span className="absolute inset-x-0 bottom-0 h-1 origin-left bg-tomato/70" style={{ transform: `scaleX(${noticeSeconds / 15})` }} aria-hidden="true" />
        </div>
      )}

      <div className="mx-auto w-full max-w-[1480px] px-5 pb-16 pt-6 sm:px-8 md:pt-10 lg:px-12 xl:px-16">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(360px,0.95fr)] lg:gap-10 xl:gap-14">
          <section aria-labelledby="dash-title" className="flex flex-col">
            <p className="font-mono text-xs font-medium uppercase tracking-[0.15em] text-muted capitalize">{today}</p>
            <h1 id="dash-title" className="mt-3 font-display text-[clamp(2.6rem,6vw,5.1rem)] font-extrabold leading-[0.92] tracking-[-0.04em]" style={{ fontVariationSettings: "'wdth' 82" }}>
              <span className="block">{greeting()},</span><span className="block text-tomato">{profile?.firstName}.</span>
            </h1>
            <p className="mt-5 max-w-[46ch] text-[1.1rem] leading-relaxed text-ink-2">
              {hasRooms ? <>Tienes <strong className="text-ink">{rooms.length} {rooms.length === 1 ? "mesa" : "mesas"}</strong> para estudiar. Entra a una o crea otra para tu grupo.</> : "Aún no tienes mesas. Pon la primera o únete con un código."}
            </p>

            <motion.button type="button" onClick={openCreate} whileHover={{ y: -2 }} whileTap={{ scale: 0.99 }} className="group relative mt-8 flex min-h-[140px] items-center gap-6 overflow-hidden rounded-[30px] bg-tomato px-6 py-6 text-left text-white lg:mt-auto">
              <span className="pointer-events-none absolute -right-10 -top-14 h-56 w-56 rounded-full bg-sun mix-blend-multiply transition-transform duration-500 group-hover:scale-110" aria-hidden="true" />
              <span className="relative grid size-[72px] shrink-0 place-items-center rounded-full bg-paper text-tomato" aria-hidden="true"><Plus size={36} strokeWidth={2.6} /></span>
              <span className="relative min-w-0">
                <span className="block font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-extrabold leading-tight tracking-[-0.02em]">Poner una mesa nueva</span>
                <span className="mt-1 block text-[1rem] text-white/90">Crea una sala y comparte su código con tu grupo.</span>
              </span>
            </motion.button>
          </section>

          <section aria-labelledby="join-title" className="relative">
            <div className="relative flex min-h-[350px] flex-col overflow-hidden rounded-[30px] bg-cobalt text-white">
              <div className="pointer-events-none absolute inset-x-0 top-[118px] flex items-center" aria-hidden="true"><span className="-ml-4 size-8 rounded-full bg-paper" /><span className="mx-3 h-0 flex-1 border-t-2 border-dashed border-white/35" /><span className="-mr-4 size-8 rounded-full bg-paper" /></div>
              <div className="flex h-[118px] items-start justify-between gap-4 px-7 pt-6">
                <div><p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-white/80">Entrada · invitación</p><h2 id="join-title" className="mt-1.5 font-display text-[1.7rem] font-bold leading-tight">¿Te pasaron un código?</h2></div>
                <span className="grid size-14 shrink-0 place-items-center rounded-full border-2 border-dashed border-white/45 text-sun"><Search aria-hidden="true" className="size-6" /></span>
              </div>
              <div className="flex flex-1 flex-col px-7 pb-7 pt-8">
                {joinState.kind === "found" ? (
                  <div className="flex flex-1 flex-col" role="status">
                    <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4"><span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-paper"><RoomStamp name={joinState.room.name} size={48} /></span><div className="min-w-0"><p className="font-mono text-[0.8rem] text-sun">{joinState.room.id}</p><p className="truncate font-display text-[1.3rem] font-bold leading-tight">{joinState.room.name}</p><p className="text-[0.92rem] text-white/80">{joinState.room.memberCount} {joinState.room.memberCount === 1 ? "miembro" : "miembros"}</p></div></div>
                    <div className="mt-auto flex flex-wrap gap-3 pt-6"><button type="button" onClick={() => navigate(`/rooms/${encodeURIComponent(joinState.room.id)}`, { state: { room: joinState.room } })} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-paper px-5 font-semibold text-ink">Entrar a la sala <ArrowRight aria-hidden="true" className="size-5" /></button><button type="button" onClick={() => { setJoinState({ kind: "idle" }); setRoomCode(""); }} className="min-h-12 rounded-full px-4 text-white hover:bg-white/10">Otro código</button></div>
                  </div>
                ) : (
                  <form onSubmit={(event) => void handleJoin(event)} noValidate className="flex flex-1 flex-col">
                    <label htmlFor="join-code" className="text-[0.95rem] font-semibold text-white">Código o ID de la sala</label>
                    <div className={`mt-2 flex items-center rounded-2xl border-2 bg-white/[0.08] transition-colors focus-within:bg-white/[0.14] ${joinState.kind === "error" ? "border-sun" : "border-white/40 focus-within:border-white"}`}>
                      <input ref={joinInput} id="join-code" value={roomCode} onChange={(event) => { setRoomCode(event.target.value); if (joinState.kind === "error") setJoinState({ kind: "idle" }); }} placeholder="Pega el ID aquí" autoComplete="off" spellCheck={false} disabled={joinState.kind === "searching"} aria-invalid={joinState.kind === "error" || undefined} aria-describedby={joinState.kind === "error" ? "join-error" : "join-hint"} className="join-code-input h-16 w-full min-w-0 bg-transparent px-5 font-mono text-[1.1rem] tracking-[0.04em] text-white placeholder:text-white/55 focus:outline-none" />
                    </div>
                    <AnimatePresence mode="wait" initial={false}>
                      {joinState.kind === "error" ? <motion.p key="error" id="join-error" role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex items-start gap-2 rounded-xl bg-sun px-3 py-2 text-[0.92rem] font-semibold text-ink"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{joinState.message}</motion.p> : <p key="hint" id="join-hint" className="mt-3 text-[0.92rem] text-white/80">{joinState.kind === "searching" ? "Buscando la sala en NEXORYX…" : "Pégalo tal cual: validamos el ID y te llevamos a la sala."}</p>}
                    </AnimatePresence>
                    <div className="mt-auto pt-6"><button type="submit" disabled={joinState.kind === "searching"} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-paper px-5 font-semibold text-ink disabled:opacity-70">{joinState.kind === "searching" ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Search className="size-5" aria-hidden="true" />}{joinState.kind === "searching" ? "Buscando…" : "Buscar sala"}</button></div>
                  </form>
                )}
              </div>
            </div>
          </section>
        </div>

        <section aria-labelledby="rooms-title" className="mt-16 lg:mt-20">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-[1.5px] border-ink pb-4">
            <div><h2 id="rooms-title" className="font-display text-[clamp(1.8rem,3vw,2.4rem)] font-extrabold tracking-[-0.03em]">Tus mesas</h2><p className="mt-1 text-[0.98rem] text-muted">Salas que creaste o a las que te uniste.</p></div>
            {state.kind === "success" && <span className="font-mono text-xs text-muted">{rooms.length} {rooms.length === 1 ? "sala" : "salas"}</span>}
          </div>

          {state.kind === "loading" && <ul className="mt-4 flex flex-col gap-2" aria-label="Cargando tus salas" aria-busy="true">{[0, 1, 2].map((item) => <li key={item} className="flex items-center gap-5 rounded-[24px] px-5 py-5"><span className="size-16 animate-pulse rounded-[18px] bg-paper-3" /><span className="flex-1"><span className="block h-5 w-1/2 animate-pulse rounded-full bg-paper-3" /><span className="mt-2.5 block h-3.5 w-1/4 animate-pulse rounded-full bg-paper-2" /></span></li>)}</ul>}

          {state.kind === "error" && <div className="mt-6 flex flex-col items-start gap-5 rounded-[28px] bg-tomato-soft/60 px-7 py-8 sm:flex-row sm:items-center" role="alert"><span className="grid size-16 shrink-0 place-items-center rounded-full bg-paper text-tomato"><AlertCircle aria-hidden="true" className="size-8" /></span><div className="flex-1"><h3 className="font-display text-[1.5rem] font-bold">No pudimos traer tus salas</h3><p className="mt-1 text-ink-2">{state.message} Tus salas siguen a salvo; puedes volver a intentarlo.</p></div><button type="button" onClick={() => void reload()} className="flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 font-semibold text-paper"><RotateCcw aria-hidden="true" className="size-4" />Reintentar</button></div>}

          {state.kind === "success" && rooms.length === 0 && <div className="mt-5 flex flex-col items-start gap-5 rounded-[28px] bg-paper-2 px-7 py-8 sm:flex-row sm:items-center"><span className="grid size-16 shrink-0 place-items-center rounded-[20px] bg-sun-soft text-ink"><RoomStamp name="Tu primera mesa" size={48} /></span><div className="flex-1"><h3 className="font-display text-[1.5rem] font-bold">Tu primera mesa empieza aquí</h3><p className="mt-1 text-ink-2">Crea una sala para tu grupo o pega un código arriba para unirte a una.</p></div><button type="button" onClick={openCreate} className="flex min-h-11 items-center gap-2 rounded-full bg-tomato px-5 font-semibold text-white"><Plus aria-hidden="true" className="size-5" />Crear sala</button></div>}

          {hasRooms && (
            <ul className="mt-4 flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {rooms.map((room, index) => {
                  const isOwner = room.ownerUid === profile?.uid;
                  return <motion.li key={room.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, height: 0 }} transition={{ delay: Math.min(index * 0.04, 0.28), duration: 0.36 }} className="group rounded-[24px] border border-transparent px-4 py-4 transition-colors hover:border-line hover:bg-paper-2/70 sm:px-5 lg:py-5">
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-cols-[auto_minmax(0,1fr)_auto]">
                      <span className="grid size-16 place-items-center rounded-[18px] bg-paper-2 transition-transform duration-500 group-hover:rotate-[8deg]"><RoomStamp name={room.name} size={44} /></span>
                      <div className="min-w-0"><h3 className="font-display text-[1.2rem] font-bold leading-tight"><Link to={`/rooms/${encodeURIComponent(room.id)}`} className="rounded-lg hover:text-tomato">{room.name}</Link></h3><p className="mt-1 text-sm text-muted">{room.memberCount} {room.memberCount === 1 ? "miembro" : "miembros"}{isOwner ? " · Anfitrión" : " · Te uniste"}</p><div className="mt-2 flex flex-wrap items-center gap-2"><code className="rounded-lg bg-paper-2 px-2.5 py-1.5 font-mono text-[0.84rem] tracking-[0.04em]">{room.id}</code><button type="button" onClick={() => void handleCopy(room)} aria-label={`${copyState?.id === room.id && copyState.ok ? "ID copiado" : "Copiar ID de"} ${room.name}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[0.9rem] font-semibold text-ink-2 hover:bg-ink/[0.07]">{copyState?.id === room.id ? copyState.ok ? <><Check className="size-4 text-moss" aria-hidden="true" />Copiado</> : "No se pudo copiar" : <><Copy className="size-4" aria-hidden="true" />Copiar ID</>}</button></div></div>
                      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:justify-end"><Link to={`/rooms/${encodeURIComponent(room.id)}`} className="flex min-h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-paper hover:bg-ink-2">Entrar<ArrowRight className="size-4" aria-hidden="true" /></Link>{isOwner && <><button type="button" onClick={() => openEdit(room)} aria-label={`Editar ${room.name}`} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-paper-2"><Pencil className="size-4" aria-hidden="true" /></button><button type="button" onClick={() => openDelete(room)} aria-label={`Eliminar ${room.name}`} className="grid size-10 place-items-center rounded-full text-tomato-deep hover:bg-tomato-soft"><Trash2 className="size-4" aria-hidden="true" /></button></>}</div>
                    </div>
                  </motion.li>;
                })}
              </AnimatePresence>
            </ul>
          )}
        </section>

        <section aria-labelledby="online-title" className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <h2 id="online-title" className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted">Actividad en tus salas</h2>
          <p role="status" className="inline-flex items-center gap-2 rounded-full border border-moss/30 bg-moss/5 px-3 py-2 text-sm">
            <span className={`size-2 rounded-full ${presence.kind === "ready" && presence.activeRooms ? "bg-moss" : "bg-muted"}`} aria-hidden="true" />
            {presence.kind === "loading" ? "Consultando presencia…" : presence.kind === "error" ? "No pudimos consultar la presencia." : presence.activeRooms ? `Hay personas conectadas en ${presence.activeRooms} ${presence.activeRooms === 1 ? "sala" : "salas"} que administras.` : "No hay personas conectadas en tus salas administradas ahora."}
          </p>
        </section>

        <section aria-labelledby="steps-title" className="mt-12 rounded-[28px] border border-line bg-paper-2/70 p-6 sm:p-7">
          <h2 id="steps-title" className="font-display text-[1.5rem] font-bold tracking-[-0.02em]">Cómo empezar</h2>
          <ol className="mt-5 grid gap-5 md:grid-cols-3">{STEPS.map((step, index) => <li key={step.title} className="flex gap-4"><span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-cobalt/40 font-display font-semibold text-cobalt">{index + 1}</span><div><h3 className="font-semibold">{step.title}</h3><p className="mt-1 text-sm leading-[22px] text-ink-2">{step.text}</p></div></li>)}</ol>
        </section>
      </div>

      <div className="sticky bottom-0 flex justify-center px-4 pb-4">
        <div role="group" aria-label="Controles de llamada" className="flex items-center gap-2 rounded-2xl border border-line bg-paper/90 p-2 shadow-[0_12px_32px_-12px_rgb(30_27_46/0.25)] backdrop-blur">
          {DOCK_CONTROLS.map(({ label, story, icon: Icon }) => <SoonButton key={label} label={label} story={story} className="grid size-11 place-items-center rounded-xl bg-paper-2 text-ink"><Icon aria-hidden="true" className="size-5" /></SoonButton>)}
          <p className="hidden px-3 text-xs text-muted sm:block">Disponibles dentro de una sala</p>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
