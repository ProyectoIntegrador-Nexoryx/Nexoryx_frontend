import { useEffect, useRef, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  verifyBeforeUpdateEmail,
} from "firebase/auth";
import { Check, Pencil, Save, Trash2 } from "lucide-react";
import { useAnnounce } from "../../a11y/LiveAnnouncer";
import { useAuth } from "../../auth/AuthContext";
import { AVATARS } from "../../auth/avatars";
import ProfileFields, { type ProfileErrors, type ProfileValues } from "../../auth/components/ProfileFields";
import { useUsernameAvailability } from "../../auth/useUsernameAvailability";
import { normalizeUsername, validateEmail, validateName, validateUsername } from "../../auth/validation";
import { isEmailAvailable, updateProfile } from "../../services/userService";
import DeleteAccountModal from "./DeleteAccountModal";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import Modal from "../ui/Modal";
import { StudentCard } from "../StudentCard";
import { AvatarImage } from "../Avatar";

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  pageMode?: boolean;
}

const EMPTY_VALUES: ProfileValues = { firstName: "", lastName: "", username: "", avatarUrl: "" };

/** US-04: inspect and edit the signed-in user's profile. */
export default function ProfileModal({ open, onClose, pageMode = false }: ProfileModalProps) {
  const { profile, setProfile, firebaseUser } = useAuth();
  const announce = useAnnounce();
  const profileRef = useRef(profile);
  const firebaseUserRef = useRef(firebaseUser);
  const [values, setValues] = useState<ProfileValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(!pageMode);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [emailVerificationSent, setEmailVerificationSent] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const hasPasswordProvider = Boolean(firebaseUser?.providerData.some((provider) => provider.providerId === "password"));
  const hasGoogleProvider = Boolean(firebaseUser?.providerData.some((provider) => provider.providerId === "google.com"));
  const canChangeEmail = hasPasswordProvider || hasGoogleProvider;
  const currentEmail = firebaseUser?.email ?? profile?.email ?? "";
  const emailChanged = email.trim().toLowerCase() !== currentEmail.toLowerCase();
  const currentUsername = Boolean(profile && normalizeUsername(values.username) === profile.username);
  const availability = useUsernameAvailability(currentUsername ? "" : values.username);

  useEffect(() => {
    profileRef.current = profile;
    firebaseUserRef.current = firebaseUser;
  }, [profile, firebaseUser]);

  useEffect(() => {
    const savedProfile = profileRef.current;
    if (!open || !savedProfile) return;
    setValues({
      firstName: savedProfile.firstName,
      lastName: savedProfile.lastName,
      username: savedProfile.username,
      avatarUrl: savedProfile.avatarUrl,
    });
    setEmail(firebaseUserRef.current?.email ?? savedProfile.email ?? "");
    setPassword("");
    setPasswordError("");
    setEmailError("");
    setEmailVerificationSent("");
    setErrors({});
    setFormError("");
    setSaved(false);
  }, [open, profile?.uid]);

  const setField = (field: keyof ProfileValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
    setSaved(false);
    setPasswordError("");
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    setEmailError("");
    setEmailVerificationSent("");
    setPasswordError("");
    setFormError("");
    setSaved(false);
    if (value.trim().toLowerCase() === currentEmail.toLowerCase()) setPassword("");
  };

  const cancelPageEdit = () => {
    const savedProfile = profileRef.current;
    if (savedProfile) {
      setValues({ firstName: savedProfile.firstName, lastName: savedProfile.lastName, username: savedProfile.username, avatarUrl: savedProfile.avatarUrl });
      setEmail(firebaseUserRef.current?.email ?? savedProfile.email ?? "");
    }
    setErrors({});
    setFormError("");
    setEmailError("");
    setPasswordError("");
    setPassword("");
    setSaved(false);
    setEditing(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profile) return;

    if (emailChanged) {
      const nextEmailError = validateEmail(email);
      if (nextEmailError) {
        setEmailError(nextEmailError);
        return;
      }
      if (!canChangeEmail || !firebaseUser || !currentEmail) {
        setEmailError("Tu cuenta no tiene un método compatible para confirmar el cambio de correo.");
        return;
      }
      if (hasPasswordProvider && !password) {
        setPasswordError("Confirma tu contraseña para cambiar el correo.");
        return;
      }
    }

    const nextErrors: ProfileErrors = {
      firstName: validateName(values.firstName, "nombres"),
      lastName: validateName(values.lastName, "apellidos"),
      username:
        validateUsername(values.username) ??
        (!currentUsername && availability === "taken"
          ? "Ese nombre de usuario ya está en uso. Prueba con otro."
          : undefined),
    };
    setErrors(nextErrors);
    const firstInvalid = (Object.keys(nextErrors) as (keyof ProfileErrors)[]).find((field) => nextErrors[field]);
    if (firstInvalid) {
      const fieldRefs = { firstName: firstNameRef, lastName: lastNameRef, username: usernameRef };
      fieldRefs[firstInvalid as keyof typeof fieldRefs]?.current?.focus();
      return;
    }
    if (!currentUsername && availability === "checking") return;

    setPending(true);
    setFormError("");
    setSaved(false);
    try {
      if (emailChanged && firebaseUser) {
        if (!(await isEmailAvailable(email.trim()))) {
          setEmailError("Correo repetido, ya hay un usuario registrado con esa direccion");
          return;
        }
        if (hasPasswordProvider) {
          const credential = EmailAuthProvider.credential(currentEmail, password);
          await reauthenticateWithCredential(firebaseUser, credential);
        } else {
          await reauthenticateWithPopup(firebaseUser, new GoogleAuthProvider());
        }
        await verifyBeforeUpdateEmail(firebaseUser, email.trim(), {
          url: `${window.location.origin}/login`,
        });
        setEmailVerificationSent(email.trim());
      }
      const updated = await updateProfile({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        username: normalizeUsername(values.username),
        avatarUrl: values.avatarUrl,
      });
      setProfile(updated);
      setEmail(updated.email ?? currentEmail);
      setPassword("");
      setValues({
        firstName: updated.firstName,
        lastName: updated.lastName,
        username: updated.username,
        avatarUrl: updated.avatarUrl,
      });
      setSaved(true);
      if (pageMode) setEditing(false);
      announce(emailChanged
        ? "Perfil actualizado. Confirma el cambio de correo desde el enlace que te enviamos."
        : "Perfil actualizado correctamente.");
    } catch (error) {
      const errorCode = isAxiosError(error)
        ? error.response?.data?.code
        : (error as { code?: string }).code;
      if (errorCode === "username_taken") {
        setErrors((current) => ({ ...current, username: "Ese nombre de usuario se acaba de ocupar. Prueba con otro." }));
        usernameRef.current?.focus();
      } else if (errorCode === "email_taken" || ["auth/email-already-in-use", "auth/email-already-exists"].includes(errorCode ?? "")) {
        setEmailVerificationSent("");
        setEmailError("Correo repetido, ya hay un usuario registrado con esa direccion");
      } else if (["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials"].includes(errorCode ?? "")) {
        setPasswordError("La contraseña no coincide. Revísala e inténtalo de nuevo.");
      } else if (errorCode === "auth/requires-recent-login") {
        setPasswordError("Tu sesión necesita una nueva confirmación. Escribe tu contraseña e inténtalo otra vez.");
      } else {
        setFormError("No pudimos guardar los cambios. Revisa tu conexión e inténtalo de nuevo.");
        announce("No pudimos guardar los cambios del perfil. Inténtalo de nuevo.", "assertive");
      }
    } finally {
      setPending(false);
    }
  };

  const avatarExtraOption = profile && !AVATARS.some((avatar) => avatar.url === values.avatarUrl)
    ? { url: values.avatarUrl || profile.avatarUrl, label: "Avatar actual" }
    : undefined;
  const fieldAvailability = currentUsername ? "idle" : availability;
  const avatarIndex = AVATARS.findIndex((avatar) => avatar.url === values.avatarUrl);
  const cardAvatar = values.avatarUrl ? (avatarIndex >= 0 ? avatarIndex : values.avatarUrl) : null;

  return (
    <>
      <Modal
        open={open}
        title="Tu perfil"
        description="Consulta y actualiza la información que ven tus compañeros en NEXORYX."
        onClose={() => {
          if (!pending) onClose();
        }}
        className={pageMode ? "profile-page-dialog" : ""}
      >
        {profile && (
          <div className={pageMode ? "min-h-[calc(100dvh-8rem)] bg-paper px-1 pb-10 text-ink sm:px-5" : ""}>
          {pageMode && <div className="mx-auto mb-8 grid max-w-6xl gap-8 lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.15fr)] lg:items-start">
            <div className="lg:sticky lg:top-8"><StudentCard firstName={values.firstName} lastName={values.lastName} username={values.username} email={email} avatar={cardAvatar} /><p className="mt-4 text-sm text-ink-subtle">Así te ven las demás personas en las salas.</p></div>
            <div className="rounded-[28px] border-2 border-ink p-5 sm:p-8"><p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-subtle">Tu identidad en NEXORYX</p><h1 className="mt-2 font-display text-4xl font-extrabold">Mi perfil</h1><p className="mt-3 text-ink-subtle">Actualiza la información que ven tus compañeros en las salas.</p></div>
          </div>}
          {pageMode && !editing ? (
            <section aria-labelledby="profile-data-title" className="mx-auto max-w-6xl rounded-[28px] border-2 border-ink bg-paper p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 id="profile-data-title" className="font-display text-[1.8rem] font-bold">Tus datos</h2>
                <Button type="button" variant="secondary" onClick={() => { setSaved(false); setEditing(true); }}><Pencil aria-hidden="true" className="size-4" />Editar perfil</Button>
              </div>
              <dl className="mt-5 divide-y divide-line">
                {[["Nombres", values.firstName], ["Apellidos", values.lastName], ["Nombre de usuario", `@${values.username}`], ["Correo", profile.email ?? "No disponible"]].map(([label, value]) => (
                  <div key={label} className="grid gap-1 py-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-baseline">
                    <dt className="text-[0.92rem] text-muted">{label}</dt><dd className="break-words text-[1.15rem] font-semibold">{value}</dd>
                  </div>
                ))}
                <div className="grid items-center gap-1 py-4 sm:grid-cols-[200px_minmax(0,1fr)]"><dt className="text-[0.92rem] text-muted">Avatar</dt><dd>{values.avatarUrl && <AvatarImage src={values.avatarUrl} alt={`Avatar de ${values.firstName}`} size={56} className="size-14 rounded-full object-cover ring-2 ring-paper" />}</dd></div>
              </dl>
              {emailVerificationSent && <p role="status" className="mt-4 text-sm text-cyan">Enviamos un enlace de verificación a {emailVerificationSent}. El correo cambiará cuando lo confirmes.</p>}
              {saved && <p role="status" className="mt-4 flex items-center gap-2 text-sm text-cyan"><Check aria-hidden="true" className="size-4" />Cambios guardados correctamente.</p>}
            </section>
          ) : (
          <form onSubmit={(event) => void handleSubmit(event)} noValidate className={`mx-auto flex max-w-6xl flex-col gap-5 ${pageMode ? "rounded-[28px] border-2 border-ink bg-paper p-5 sm:p-8" : ""}`}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl border border-line bg-canvas/50 p-4 text-sm">
            <dt className="text-ink-subtle">Correo</dt>
            <dd className="truncate text-ink">{profile.email ?? "No disponible"}</dd>
            <dt className="text-ink-subtle">Miembro desde</dt>
            <dd className="text-ink">
              {profile.createdAt
                ? new Date(profile.createdAt).toLocaleDateString("es-CO", { dateStyle: "medium" })
                : "No disponible"}
            </dd>
          </dl>

          <FormField
            label="Correo electrónico"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => handleEmailChange(event.target.value)}
            error={emailError}
            hint={hasPasswordProvider
              ? "Cambiar el correo requiere confirmar tu contraseña."
              : hasGoogleProvider
                ? "Cambiar el correo requiere confirmar tu cuenta de Google."
                : "Tu cuenta no puede confirmar cambios de correo."}
            disabled={pending || !canChangeEmail}
          />

          {emailVerificationSent && (
            <p role="status" className="text-sm leading-5 text-cyan">
              Enviamos un enlace de verificación a {emailVerificationSent}. El correo de la cuenta cambiará cuando lo confirmes.
            </p>
          )}

          {emailChanged && hasPasswordProvider && (
            <FormField
              label="Confirma tu contraseña"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setPasswordError("");
              }}
              error={passwordError}
              required
              disabled={pending}
            />
          )}

          <ProfileFields
            values={values}
            errors={errors}
            availability={fieldAvailability}
            onChange={setField}
            avatarExtraOption={avatarExtraOption}
            refs={{ firstName: firstNameRef, lastName: lastNameRef, username: usernameRef }}
          />

          {formError && <p role="alert" className="text-sm leading-5 text-danger">{formError}</p>}
          {saved && (
            <p role="status" className="flex items-center gap-2 text-sm text-cyan">
              <Check aria-hidden="true" className="size-4" /> Cambios guardados correctamente.
            </p>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            {!pageMode && <Button
              type="button"
              variant="secondary"
              icon={Trash2}
              onClick={() => setDeleteOpen(true)}
              disabled={pending}
              className="sm:mr-auto sm:w-auto"
            >
              Eliminar cuenta
            </Button>}
            <button
              type="button"
              onClick={pageMode ? cancelPageEdit : onClose}
              disabled={pending}
              className="min-h-12 rounded-lg border border-line-field px-4 text-sm font-medium text-ink hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
            >
              Cancelar
            </button>
            <Button
              type="submit"
              loading={pending}
              loadingLabel="Guardando cambios…"
              icon={pending ? undefined : Save}
              disabled={!currentUsername && availability === "checking"}
              className="sm:w-auto"
            >
              Guardar cambios
            </Button>
          </div>
          </form>
          )}
          {pageMode && <section className="mx-auto mt-7 max-w-6xl rounded-[28px] bg-tomato-soft/50 p-6 sm:p-8"><h2 className="font-display text-xl font-bold">Zona delicada</h2><p className="mt-2 max-w-[60ch] text-sm text-ink-subtle">Eliminar tu cuenta borra tu perfil, libera tu nombre de usuario y elimina las salas que creaste con sus mensajes.</p><Button type="button" variant="secondary" icon={Trash2} onClick={() => setDeleteOpen(true)} disabled={pending} className="mt-4">Eliminar cuenta</Button></section>}
          </div>
        )}
      </Modal>
      <DeleteAccountModal open={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </>
  );
}
