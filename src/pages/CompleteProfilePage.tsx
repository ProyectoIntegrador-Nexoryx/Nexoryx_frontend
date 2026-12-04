import { useRef, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { ArrowRight, CircleCheck, CircleX, LoaderCircle, LogOut } from "lucide-react";
import { motion } from "motion/react";
import { useNavigate } from "react-router-dom";
import SkipLink from "../a11y/SkipLink";
import { useRouteFocus } from "../a11y/useRouteFocus";
import { useAuth } from "../auth/AuthContext";
import { DEFAULT_AVATAR_URL, AVATARS } from "../auth/avatars";
import { getProfileSaveErrorMessage } from "../auth/authErrors";
import { useProfileForm } from "../auth/useProfileForm";
import { COMPLETE_PROFILE_PATH, LOGIN_PATH } from "../auth/PrivateRoute";
import { AvatarPicker as RedesignAvatarPicker } from "../auth/components/RedesignAvatarPicker";
import type { ProfileValues } from "../auth/components/ProfileFields";
import FormField from "../components/ui/FormField";
import Button from "../components/ui/Button";
import { Wordmark } from "../components/brand/Symbol";
import { StudentCard } from "../components/StudentCard";
import { usePageTitle } from "../hooks/usePageTitle";
import { createProfile } from "../services/userService";

/** Google gives one display name; first word as names, the rest as surnames (editable). */
function splitDisplayName(displayName: string | null): { firstName: string; lastName: string } {
  const [firstName = "", ...rest] = (displayName ?? "").trim().split(/\s+/);
  return { firstName, lastName: rest.join(" ") };
}

/** Completes the real Firebase account with a profile persisted through the existing API. */
function CompleteProfilePage() {
  usePageTitle("Completa tu perfil");
  const { firebaseUser, setProfile, refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const photoUrl = firebaseUser?.photoURL?.startsWith("https://") ? firebaseUser.photoURL : null;
  const profile = useProfileForm({
    ...splitDisplayName(firebaseUser?.displayName ?? null),
    username: "",
    avatarUrl: photoUrl ?? DEFAULT_AVATAR_URL,
  });
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  useRouteFocus(mainRef);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (profile.focusFirstError(profile.validate())) return;

    setPending(true);
    try {
      setProfile(await createProfile(profile.payload()));
    } catch (error) {
      if (isAxiosError(error) && error.response?.data?.code === "profile_exists") {
        await refreshProfile();
      } else if (!profile.applyApiError(error)) {
        setFormError(getProfileSaveErrorMessage(error));
      }
      setPending(false);
    }
  };

  const selectedAvatar = photoUrl && profile.values.avatarUrl === photoUrl
    ? -1
    : AVATARS.findIndex((avatar) => avatar.url === profile.values.avatarUrl);
  const cardAvatar: number | string = selectedAvatar === -1 && photoUrl ? photoUrl : Math.max(0, selectedAvatar);
  const updateField = (field: keyof ProfileValues, value: string) => {
    profile.setField(field, field === "username" ? value.toLowerCase() : value);
  };
  const availability = {
    checking: { icon: LoaderCircle, text: "Comprobando…", className: "text-muted", spin: true },
    available: { icon: CircleCheck, text: "Disponible", className: "text-moss", spin: false },
    taken: { icon: CircleX, text: "No disponible", className: "text-tomato-deep", spin: false },
    error: { icon: CircleX, text: "No se pudo comprobar", className: "text-muted", spin: false },
  }[profile.availability === "idle" ? "error" : profile.availability];

  const leaveAccount = async () => {
    await signOut();
    navigate(LOGIN_PATH, { replace: true });
  };

  return (
    <div className="redesign-auth min-h-[100dvh] lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <SkipLink targetRef={mainRef} />
      <section aria-label="Vista previa del carnet" className="relative overflow-hidden bg-paper-2 px-5 pb-8 pt-6 sm:px-10 lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:flex-col lg:px-[clamp(32px,5vw,80px)] lg:py-8">
        <div className="dotgrid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
        <div className="relative"><a href={LOGIN_PATH} aria-label="NEXORYX, volver a inicio de sesión" className="rounded-xl"><Wordmark /></a></div>
        <motion.div className="relative mx-auto mt-8 w-full max-w-[560px] lg:my-auto" initial={{ y: 50, rotate: -6, opacity: 0 }} animate={{ y: 0, rotate: -3, opacity: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
          <div className="hidden sm:block"><StudentCard firstName={profile.values.firstName} lastName={profile.values.lastName} username={profile.values.username} email={firebaseUser?.email ?? ""} avatar={cardAvatar} /></div>
          <div className="sm:hidden"><StudentCard firstName={profile.values.firstName} lastName={profile.values.lastName} username={profile.values.username} email={firebaseUser?.email ?? ""} avatar={cardAvatar} compact /></div>
        </motion.div>
      </section>

      <main id="main-content" ref={mainRef} tabIndex={-1} className="px-5 pb-16 pt-8 sm:px-10 lg:flex lg:flex-col lg:px-[clamp(32px,5vw,88px)] lg:py-8">
        <div className="mx-auto w-full max-w-[560px] lg:my-auto lg:py-10">
          <p className="inline-flex max-w-full items-center gap-2 rounded-full bg-paper-2 px-3 py-1.5 text-[0.88rem] font-medium">
            <span aria-hidden="true" className="font-bold text-[#4285f4]">G</span><span className="truncate">Conectaste {firebaseUser?.email ?? "tu cuenta de Google"}</span>
          </p>
          <p className="mt-6 font-mono text-xs font-medium uppercase tracking-[0.14em] text-muted">Último paso · obligatorio</p>
          <h1 className="mt-2 font-display text-[clamp(2.1rem,4vw,3.1rem)] font-extrabold leading-none tracking-[-0.03em]" style={{ fontVariationSettings: "'wdth' 86" }}>Elige cómo te llamarán</h1>
          <p className="mt-3 max-w-[46ch] text-[1.05rem] leading-relaxed text-ink-2">Trajimos tu nombre y foto desde Google. Solo falta un nombre de usuario único para que puedas entrar a las salas.</p>

          <form onSubmit={handleSubmit} noValidate className="mt-8 flex flex-col gap-6">
            <FormField
              ref={profile.refs.username}
              label="Nombre de usuario"
              required
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={profile.values.username}
              onChange={(event) => updateField("username", event.target.value)}
              error={profile.errors.username ?? (profile.availability === "taken" ? "Ese nombre de usuario ya está en uso. Prueba con otro." : undefined)}
              hint="De 3 a 20 caracteres: minúsculas, números o guion bajo."
              labelAside={<span role="status" className={`flex items-center gap-1 text-xs ${availability.className}`}>{profile.availability !== "idle" && <><availability.icon aria-hidden="true" className={`size-3.5 ${availability.spin ? "animate-spin" : ""}`} />{availability.text}</>}</span>}
              className="complete-profile-field"
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField ref={profile.refs.firstName} label="Nombres" required autoComplete="given-name" value={profile.values.firstName} onChange={(event) => updateField("firstName", event.target.value)} error={profile.errors.firstName} className="complete-profile-field" />
              <FormField ref={profile.refs.lastName} label="Apellidos" required autoComplete="family-name" value={profile.values.lastName} onChange={(event) => updateField("lastName", event.target.value)} error={profile.errors.lastName} className="complete-profile-field" />
            </div>
            <RedesignAvatarPicker id="complete-avatar" value={selectedAvatar < 0 && !photoUrl ? null : selectedAvatar} onChange={(index) => profile.setField("avatarUrl", index === -1 && photoUrl ? photoUrl : AVATARS[index]?.url ?? DEFAULT_AVATAR_URL)} googlePhotoUrl={photoUrl} />

            {formError && <p role="alert" className="rounded-2xl bg-tomato-soft px-4 py-3 text-sm text-tomato-deep">{formError}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Button type="button" variant="secondary" onClick={() => void leaveAccount()} className="complete-profile-cancel"><LogOut aria-hidden="true" className="size-4" />Cancelar y salir</Button>
              <Button type="submit" loading={pending} loadingLabel="Guardando perfil…" className="complete-profile-submit">Completar perfil<ArrowRight aria-hidden="true" className="size-4" /></Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

export default CompleteProfilePage;
