import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AvatarImage } from "../Avatar";
import { ChevronDown, Users } from "lucide-react";
import "./ParticipantsButton.css";

export interface RoomParticipant {
  id: string;
  name: string;
  avatarUrl?: string;
  isSelf?: boolean;
}

export function ParticipantsButton({ participants }: { participants: RoomParticipant[] }) {
  const [open, setOpen] = useState(false);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const panelId = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const positionPanel = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      if (!trigger) return;
      const margin = 12;
      const width = Math.min(280, window.innerWidth - margin * 2);
      const below = window.innerHeight - trigger.bottom - 8 - margin;
      const above = trigger.top - 8 - margin;
      const placeBelow = below >= Math.min(180, above);
      const maxHeight = Math.max(120, Math.min(320, placeBelow ? below : above));
      const panelHeight = Math.min(panelRef.current?.scrollHeight ?? 200, maxHeight);
      setPanelStyle({
        position: "fixed",
        left: Math.max(margin, Math.min(trigger.right - width, window.innerWidth - width - margin)),
        top: placeBelow ? trigger.bottom + 8 : Math.max(margin, trigger.top - panelHeight - 8),
        width,
        maxHeight,
      });
    };
    positionPanel();
    window.addEventListener("resize", positionPanel);
    window.addEventListener("scroll", positionPanel, true);
    return () => {
      window.removeEventListener("resize", positionPanel);
      window.removeEventListener("scroll", positionPanel, true);
    };
  }, [open, participants.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="participants-menu">
      <button ref={triggerRef} type="button" className="participants-trigger" aria-haspopup="true" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>
        <Users aria-hidden="true" size={17} />
        <span>{participants.length} en la mesa</span>
        <ChevronDown aria-hidden="true" className="participants-chevron" size={16} />
      </button>
      {open && createPortal(
        <section ref={panelRef} id={panelId} style={panelStyle} className="participants-panel" aria-label={`Participantes de la mesa (${participants.length})`}>
          <header className="participants-panel-header"><span>En la mesa</span><span>{participants.length}</span></header>
          <ul className="participants-list">
            {participants.map((participant) => (
              <li key={participant.id} className="participants-row">
                {participant.avatarUrl ? <AvatarImage src={participant.avatarUrl} className="participants-avatar" /> : <span className="participants-avatar participants-initials" aria-hidden="true">{participant.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>}
                <span className="participants-name">{participant.name}{participant.isSelf ? " (Tú)" : ""}</span>
              </li>
            ))}
          </ul>
        </section>, document.body
      )}
    </div>
  );
}
