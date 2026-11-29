import { isAxiosError } from "axios";
import { api } from "../lib/api";

/** Same shape as RoomDto in backend-api (src/rooms/dto/room.dto.ts). */
export interface Room {
  id: string;
  name: string;
  description: string | null;
  ownerUid: string;
  memberCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CreateRoomInput {
  name: string;
}

export interface UpdateRoomInput {
  name: string;
}

/** Mirrors ROOM_NAME_MAX_LENGTH in the API (src/rooms/rooms.constants.ts). */
export const ROOM_NAME_MAX_LENGTH = 60;
const ROOM_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export function validateRoomId(value: string): string | undefined {
  const roomId = value.trim();
  if (!roomId) return "Escribe el ID de la sala.";
  if (!ROOM_ID_PATTERN.test(roomId)) return "El ID solo puede contener letras, números, guiones y guiones bajos.";
  return undefined;
}

/** Client-side rules mirror the API so the error shows before any request (US-06). */
export function validateRoomName(value: string): string | undefined {
  const name = value.trim();
  if (!name) return "Escribe el nombre de tu sala.";
  if (name.length > ROOM_NAME_MAX_LENGTH) {
    const extra = name.length - ROOM_NAME_MAX_LENGTH;
    return `Usa ${ROOM_NAME_MAX_LENGTH} caracteres como máximo; quita ${extra}.`;
  }
  return undefined;
}

/**
 * Rooms the user owns or has joined, most recently updated first.
 * The backlog mentions GET /rooms/mine, but the API implements and documents GET /rooms,
 * so the frontend follows the real contract.
 */
export async function listMyRooms(): Promise<Room[]> {
  const { data } = await api.get<Room[]>("/rooms");
  // A misconfigured VITE_API_URL makes the host answer with index.html instead of JSON.
  if (!Array.isArray(data)) {
    throw new Error("Unexpected response from the API.");
  }
  return data;
}

/** Creates the room; the API makes the creator its owner and first participant. */
export async function createRoom(input: CreateRoomInput): Promise<Room> {
  const { data } = await api.post<Room>("/rooms", { name: input.name.trim() });
  if (typeof data !== "object" || data === null || typeof data.id !== "string") {
    throw new Error("Unexpected response from the API.");
  }
  return data;
}

/** Renames a room (owner only; 403 not_room_owner, 404 room_not_found). US-07. */
export async function updateRoom(roomId: string, input: CreateRoomInput): Promise<Room> {
  const { data } = await api.patch<Room>(`/rooms/${roomId}`, { name: input.name.trim() });
  if (typeof data !== "object" || data === null || typeof data.id !== "string") {
    throw new Error("Unexpected response from the API.");
  }
  return data;
}

/** Deletes the room with its participants and messages (owner only). US-07. */
export async function deleteRoom(roomId: string): Promise<void> {
  await api.delete(`/rooms/${roomId}`);
}

export async function getRoomOnlineCount(roomId: string): Promise<number> {
  const { data } = await api.get<{ count: number }>(`/rooms/${roomId}/online-count`);
  return data.count;
}

/** Fetches the shareable room details before opening its realtime connection. */
export async function getRoom(roomId: string): Promise<Room> {
  const { data } = await api.get<Room>(`/rooms/${encodeURIComponent(roomId)}`);
  return data;
}
/** Turns API and network failures into a message the user can act on. */
export function getRoomErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const code = (error.response?.data as { code?: string } | undefined)?.code;
    if (!error.response) {
      return "Sin conexión con el servidor. Revisa tu red e intenta de nuevo.";
    }
    if (error.response.status === 401) {
      return "Tu sesión expiró. Vuelve a iniciar sesión.";
    }
    if (error.response.status === 404) {
      return "No encontramos una sala con ese ID. Revisa el enlace e inténtalo de nuevo.";
    }
    if (error.response.status === 403) return "Solo el propietario puede administrar esta sala.";
    if (code === "profile_incomplete") {
      return "Completa tu perfil antes de usar tus salas.";
    }
    if (code === "not_room_owner") {
      return "Solo el anfitrión de la sala puede hacer eso.";
    }
    if (code === "room_not_found" || error.response.status === 404) {
      return "Esta sala ya no existe; fue eliminada por su anfitrión.";
    }
    if (error.response.status === 400) {
      return `Revisa el nombre de la sala: no puede quedar vacío ni superar los ${ROOM_NAME_MAX_LENGTH} caracteres.`;
    }
    if (error.response.status === 503) {
      return "No pudimos avisar a las personas de la sala, así que no la eliminamos. Inténtalo de nuevo en unos segundos.";
    }
  }
  return "No pudimos conectar con el servidor. Intenta de nuevo.";
}
