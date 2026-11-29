import { useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { useAnnounce } from "../../a11y/LiveAnnouncer";
import { useRooms } from "../../rooms/RoomsProvider";
import { deleteRoom, getRoomErrorMessage, getRoomOnlineCount } from "../../services/roomService";
import Button from "../ui/Button";
import Modal from "../ui/Modal";

/**
 * US-07 delete confirmation: explains that participants and messages go away too, and
 * requires an explicit submit (the destructive button is not the default focus target).
 * On success the room leaves the list immediately and everyone inside it gets room:deleted
 * from backend-realtime.
 */
function DeleteRoomModal() {
  const { deleting, closeDelete, removeRoom, setOperationNotice } = useRooms();
  const announce = useAnnounce();

  const [requestError, setRequestError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const [onlineCount, setOnlineCount] = useState<number | null>(null);
  const [errorSeconds, setErrorSeconds] = useState(15);

  useEffect(() => {
    if (!deleting) { setOnlineCount(null); return; }
    let active = true;
    getRoomOnlineCount(deleting.id).then((count) => active && setOnlineCount(count)).catch(() => {});
    return () => { active = false; };
  }, [deleting]);

  useEffect(() => {
    if (!requestError) return;
    setErrorSeconds(15);
    const started = Date.now();
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, 15 - Math.floor((Date.now() - started) / 1000));
      setErrorSeconds(remaining);
      if (remaining === 0) { setRequestError(undefined); window.clearInterval(interval); }
    }, 250);
    return () => window.clearInterval(interval);
  }, [requestError]);

  useEffect(() => {
    if (!deleting) {
      setRequestError(undefined);
      setPending(false);
    }
  }, [deleting]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!deleting || pending) return;

    setPending(true);
    try {
      await deleteRoom(deleting.id);
      const { name } = deleting;
      removeRoom(deleting.id);
      setOperationNotice({ kind: "success", message: `La sala «${name}» se eliminó correctamente.` });
      closeDelete();
      announce(`Sala «${name}» eliminada junto con sus mensajes y participantes.`);
    } catch (cause) {
      const message = getRoomErrorMessage(cause);
      setRequestError(message);
      setOperationNotice({ kind: "error", message });
      setPending(false);
      announce(message, "assertive");
    }
  };

  return (
    <Modal
      open={deleting !== null}
      title="¿Eliminar esta sala?"
      description={
        deleting
          ? `«${deleting.name}» se borrará para siempre, junto con su chat y sus participantes.`
          : undefined
      }
      onClose={closeDelete}
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex flex-col gap-5">
        <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm leading-5 text-danger">
          Esta acción no se puede deshacer. {onlineCount === null
            ? "Quienes estén dentro de la sala recibirán un aviso y volverán al dashboard."
            : `${onlineCount} ${onlineCount === 1 ? "persona está" : "personas están"} conectada${onlineCount === 1 ? "" : "s"}; recibirán un aviso y volverán al dashboard.`}
        </p>

        {requestError && (
          <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm leading-5 text-danger">
            {requestError} <span className="mt-1 block text-xs text-ink-muted">Este aviso se cierra en {errorSeconds} s. Puedes volver a intentarlo.</span>
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={closeDelete} disabled={pending} className="sm:w-auto">
            No, volver
          </Button>
          <Button
            type="submit"
            loading={pending}
            loadingLabel="Eliminando…"
            className="sm:w-auto"
            icon={Trash2}
          >
            Eliminar sala
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default DeleteRoomModal;
