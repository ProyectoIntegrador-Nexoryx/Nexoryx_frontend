import { AVATARS as REGISTRATION_AVATARS } from "../components/Avatar";

/** The API persists these paths; the UI renders them with the original registration illustrations. */
export const AVATARS = REGISTRATION_AVATARS.map((avatar, index) => ({
  url: `/avatars/avatar-${String(index + 1).padStart(2, "0")}.svg`,
  label: avatar.label,
}));

export const DEFAULT_AVATAR_URL = AVATARS[0].url;
