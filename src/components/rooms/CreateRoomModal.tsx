import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useNavigate } from "react-router-dom";
import { useAnnounce } from "../../a11y/LiveAnnouncer";
import { useRooms } from "../../rooms/RoomsProvider";
import {
  createRoom,
  getRoomErrorMessage,
  ROOM_NAME_MAX_LENGTH,
  validateRoomName,
} from "../../services/roomService";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import Modal from "../ui/Modal";
import { RoomStamp } from "../RoomStamp";

const SUGGESTIONS = ["Cálculo II · Integrales", "Club de lectura", "Biología · Repaso"];

/**
 * US-06 create flow: validates the name, creates the room in the API and enters it as host.
 * Errors stay next to the field (WCAG 3.3.1/3.3.3) and every status change is announced.
 */
function CreateRoomModal() {
  const { createOpen, closeCreate, addRoom } = useRooms();
  const announce = useAnnounce();
  const navigate = useNavigate();

  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [requestError, setRequestError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!createOpen) {
      setName("");
      setError(undefined);
      setRequestError(undefined);
      setPending(false);
      return;
    }
    // The dialog takes focus when it opens; move it to the field on the next frame.
    const frame = requestAnimationFrame(() => nameRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [createOpen]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;

    const validationError = validateRoomName(name);
    setError(validationError);
    setRequestError(undefined);
    if (validationError) {
      announce(validationError, "assertive");
      nameRef.current?.focus();
      return;
    }

    setPending(true);
    try {
      const room = await createRoom({ name });
      addRoom(room);
      closeCreate();
      announce(`Sala «${room.name}» creada. Entraste como anfitrión.`);
      navigate(`/rooms/${room.id}`);
    } catch (cause) {
      const message = getRoomErrorMessage(cause);
      setRequestError(message);
      setPending(false);
      announce(message, "assertive");
    }
  };

  return (
    <Modal
      open={createOpen}
      title="Crear sala"
      description="Ponle un nombre que tu grupo reconozca: la materia y el tema, por ejemplo."
      onClose={closeCreate}
      className="dashboard-create-modal"
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-6">
        <div className="grid gap-7 md:grid-cols-[minmax(0,1fr)_220px]">
          <div className="flex flex-col gap-5">
            <FormField
              ref={nameRef}
              label="Nombre de la sala"
              hint={`Hasta ${ROOM_NAME_MAX_LENGTH} caracteres.`}
              labelAside={<span aria-hidden="true" className="text-xs text-muted">{name.trim().length}/{ROOM_NAME_MAX_LENGTH}</span>}
              error={error}
              required
              autoComplete="off"
              name="roomName"
              value={name}
              onChange={(event) => { setName(event.target.value); if (error) setError(undefined); }}
              className="create-room-field"
            />
            <div>
              <p className="mb-2 text-sm font-semibold text-ink-2">¿Sin ideas? Toma una:</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Sugerencias de nombre">
                {SUGGESTIONS.map((suggestion) => <button key={suggestion} type="button" onClick={() => { setName(suggestion); setError(undefined); nameRef.current?.focus(); }} className="min-h-10 rounded-full border border-line px-3.5 text-[0.9rem] font-medium text-ink-2 transition-colors hover:border-ink hover:text-ink">{suggestion}</button>)}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center rounded-[26px] bg-paper-2 p-5">
            <motion.div animate={pending ? { rotate: 360, scale: [1, 0.88, 1] } : { rotate: 0, scale: 1 }} transition={pending ? { duration: 1.6, ease: "easeInOut", repeat: Infinity } : { type: "spring", stiffness: 300, damping: 18 }}>
              <AnimatePresence mode="wait" initial={false}><motion.div key={name.trim().toLowerCase() || "nueva"} initial={{ scale: 0.75, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.75, opacity: 0 }}><RoomStamp name={name || "nueva"} size={132} /></motion.div></AnimatePresence>
            </motion.div>
            <p className="mt-3 text-center font-mono text-[0.72rem] text-muted">Sello creado con el nombre</p>
          </div>
        </div>

        {requestError && <p role="alert" className="rounded-xl border border-tomato/40 bg-tomato-soft px-4 py-3 text-sm leading-5 text-tomato-deep">{requestError}</p>}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={closeCreate} disabled={pending} className="create-room-cancel sm:w-auto">Cancelar</Button>
          <Button type="submit" loading={pending} loadingLabel="Creando sala…" className="create-room-submit sm:w-auto">Crear sala</Button>
        </div>
      </form>
    </Modal>
  );
}

export default CreateRoomModal;
