import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Circle, CircleCheck, CircleX, LoaderCircle, Mail } from "lucide-react";
import { isAxiosError } from "axios";
import SkipLink from "../a11y/SkipLink";
import { useRouteFocus } from "../a11y/useRouteFocus";
import { useAuth } from "../auth/AuthContext";
import { registerWithEmail, signInWithGoogle } from "../auth/authActions";
import { EMAIL_IN_USE_MESSAGE, getAuthErrorCode, getAuthErrorMessage, getProfileSaveErrorMessage } from "../auth/authErrors";
import { DEFAULT_AVATAR_URL, AVATARS } from "../auth/avatars";
import { AvatarPicker as RedesignAvatarPicker } from "../auth/components/RedesignAvatarPicker";
import PasswordChecklist from "../auth/components/PasswordChecklist";
import type { ProfileValues } from "../auth/components/ProfileFields";
import FormField from "../components/ui/FormField";
import PasswordField from "../components/ui/PasswordField";
import Button from "../components/ui/Button";
import { Wordmark } from "../components/brand/Symbol";
import { StudentCard } from "../components/StudentCard";
import { useProfileForm } from "../auth/useProfileForm";
import { validateEmail, validatePassword } from "../auth/validation";
import { COMPLETE_PROFILE_PATH, LOGIN_PATH } from "../auth/PrivateRoute";
import { createProfile } from "../services/userService";
import { usePageTitle } from "../hooks/usePageTitle";

const STEPS = [
  { title: "¿Cómo te llamas?", lead: "Así te verán en la mesa. Tu username es único y sirve para que te encuentren." },
  { title: "Elige tu cara", lead: "Tu avatar aparece cuando tienes la cámara apagada. Puedes cambiarlo cuando quieras." },
  { title: "Tu llave de acceso", lead: "Con este correo y contraseña entrarás a NEXORYX. Puedes pegarla o usar tu gestor de contraseñas." },
] as const;

type AccountErrors = { email?: string; password?: string; confirm?: string };

function RegisterPage() {
  usePageTitle("Crear cuenta");
  const { status, firebaseUser, setProfile, refreshProfile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const checklistId = useId();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [avatar, setAvatar] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<AccountErrors>({});
  const [avatarError, setAvatarError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const profile = useProfileForm({ firstName: "", lastName: "", username: "", avatarUrl: DEFAULT_AVATAR_URL });
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? "/dashboard";
  useRouteFocus(mainRef);

  useEffect(() => {
    if (status === "ready") {
      navigate(from, { replace: true });
    } else if (status === "needs-profile" && firebaseUser && !accountCreated && !pending) {
      navigate(COMPLETE_PROFILE_PATH, { replace: true, state: { from: { pathname: from } } });
    }
  }, [status, firebaseUser, accountCreated, pending, from, navigate]);

  const go = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    window.setTimeout(() => headingRef.current?.focus(), 60);
  };

  const updateProfileField = (field: keyof ProfileValues, value: string) => {
    profile.setField(field, field === "username" ? value.toLowerCase() : value);
  };

  const validateStep = (current: number): boolean => {
    setFormError(null);
    if (current === 0) {
      return !profile.focusFirstError(profile.validate());
    }
    if (current === 1) {
      if (avatar === null) {
        setAvatarError("Elige un avatar para continuar.");
        window.setTimeout(() => document.querySelector<HTMLInputElement>("#reg-avatar input[type=radio]")?.focus(), 0);
        return false;
      }
      return true;
    }

    const profileErrors = profile.validate();
    if (profile.focusFirstError(profileErrors)) {
      go(0);
      window.setTimeout(() => profile.focusFirstError(profileErrors), 70);
      return false;
    }
    if (accountCreated) return true;

    const next: AccountErrors = {
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: !confirm ? "Repite la contraseña." : confirm !== password ? "Las contraseñas no coinciden." : undefined,
    };
    setErrors(next);
    if (next.email) {
      emailRef.current?.focus();
      return false;
    }
    if (next.password) {
      passwordRef.current?.focus();
      return false;
    }
    if (next.confirm) {
      confirmRef.current?.focus();
      return false;
    }
    return true;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (step < 2) {
      if (validateStep(step)) go(step + 1);
      return;
    }
    if (!validateStep(2)) return;

    setPending(true);
    setFormError(null);
    try {
      if (!accountCreated) {
        await registerWithEmail(email, password);
        setAccountCreated(true);
      }
    } catch (error) {
      const code = getAuthErrorCode(error);
      if (code === "auth/email-already-in-use") {
        setErrors({ email: EMAIL_IN_USE_MESSAGE });
        emailRef.current?.focus();
      } else if (code === "auth/weak-password") {
        setErrors({ password: getAuthErrorMessage(error) });
        passwordRef.current?.focus();
      } else {
        setFormError(getAuthErrorMessage(error));
      }
      setPending(false);
      return;
    }

    try {
      setProfile(await createProfile(profile.payload()));
    } catch (error) {
      if (isAxiosError(error) && error.response?.data?.code === "profile_exists") {
        await refreshProfile();
      } else if (profile.applyApiError(error)) {
        go(0);
        window.setTimeout(() => profile.refs.username.current?.focus(), 70);
      } else {
        setFormError(`Tu cuenta se creó, pero falta el perfil. ${getProfileSaveErrorMessage(error)}`);
      }
      setPending(false);
    }
  };

  const handleGoogle = async () => {
    setFormError(null);
    setGooglePending(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
      setGooglePending(false);
    }
  };

  const returnToLogin = async () => {
    if (accountCreated) await signOut();
    navigate(LOGIN_PATH, { replace: true, state: location.state });
  };

  const usernameStatus = profile.availability === "idle" ? null : ({
    checking: { icon: LoaderCircle, text: "Comprobando…", className: "text-ink-subtle", spin: true },
    available: { icon: CircleCheck, text: "Disponible", className: "text-cyan", spin: false },
    taken: { icon: CircleX, text: "No disponible", className: "text-danger", spin: false },
    error: { icon: CircleX, text: "No se pudo comprobar", className: "text-ink-subtle", spin: false },
  }[profile.availability]);

  return (
    <div className="redesign-auth min-h-[100dvh] lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <SkipLink targetRef={mainRef} />
      <section aria-label="Vista previa del carnet" className="relative overflow-hidden bg-paper-2 px-5 pb-8 pt-6 sm:px-10 lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:flex-col lg:px-[clamp(32px,5vw,80px)] lg:py-8">
        <div className="dotgrid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
        <div className="relative flex items-center justify-between gap-4">
          <a href="/" aria-label="NEXORYX, volver al inicio de sesión" className="rounded-xl"><Wordmark /></a>
          <button type="button" onClick={() => void returnToLogin()} className="rounded-xl text-[0.95rem] font-semibold text-ink underline decoration-2 underline-offset-4 lg:hidden">
            Iniciar sesión
          </button>
        </div>

        <div className="relative mx-auto mt-8 w-full max-w-[560px] lg:my-auto">
          <motion.div initial={{ y: 60, rotate: -8, opacity: 0 }} animate={{ y: 0, rotate: accountCreated ? 0 : -3, opacity: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
            <div className="hidden sm:block">
              <StudentCard firstName={profile.values.firstName} lastName={profile.values.lastName} username={profile.values.username} email={email} avatar={avatar} stamped={false} step={step + 1} />
            </div>
            <div className="sm:hidden">
              <StudentCard firstName={profile.values.firstName} lastName={profile.values.lastName} username={profile.values.username} email={email} avatar={avatar} stamped={false} compact />
            </div>
          </motion.div>
          <p className="mt-6 hidden max-w-[44ch] text-[1rem] leading-relaxed text-ink-2 lg:block">
            Tu carnet se imprime mientras escribes. Cuando lo selles, tendrás un sitio propio en cada mesa de NEXORYX.
          </p>
        </div>
      </section>

      <main id="main-content" ref={mainRef} tabIndex={-1} className="px-5 pb-16 pt-8 sm:px-10 lg:flex lg:flex-col lg:px-[clamp(32px,5vw,88px)] lg:py-8">
        <div className="hidden items-center justify-end gap-3 lg:flex">
          <span className="text-[0.95rem] text-muted">¿Ya tienes cuenta?</span>
          <Button type="button" variant="secondary" onClick={() => void returnToLogin()} className="register-login-button">Iniciar sesión</Button>
        </div>

        <div className="mx-auto w-full max-w-[560px] lg:my-auto lg:py-10">
          <h1 className="sr-only">Crear cuenta en NEXORYX</h1>
          <ol className="mb-8 grid grid-cols-3 gap-2" aria-label="Pasos del registro">
            {STEPS.map((item, index) => {
              const done = index < step || (status === "ready");
              const current = index === step;
              return (
                <li key={item.title} aria-current={current ? "step" : undefined} className="min-w-0">
                  <div className="relative h-1.5 overflow-hidden rounded-full bg-line">
                    <motion.div className="absolute inset-y-0 left-0 rounded-full bg-ink" initial={false} animate={{ width: done ? "100%" : current ? "35%" : "0%" }} transition={{ duration: 0.6 }} />
                  </div>
                  <p className={`mt-2.5 flex items-center gap-1.5 text-[0.85rem] font-semibold ${current || done ? "text-ink" : "text-muted"}`}>
                    {done ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : <Circle size={10} aria-hidden="true" />}
                    <span>{["Nombre", "Avatar", "Acceso"][index]}</span>
                    <span className="sr-only">{done ? "(completado)" : current ? "(actual)" : "(pendiente)"}</span>
                  </p>
                </li>
              );
            })}
          </ol>

          {status === "unconfigured" ? (
            <p role="alert" className="rounded-2xl bg-tomato-soft px-4 py-3 text-sm text-tomato-deep">La autenticación no está configurada en este entorno.</p>
          ) : status === "loading" && !firebaseUser ? (
            <p role="status" className="py-16 text-center text-sm text-muted"><LoaderCircle className="mr-2 inline size-4 animate-spin" />Cargando tu sesión…</p>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <AnimatePresence mode="wait" custom={direction} initial={false}>
                <motion.div key={step} custom={direction} initial={{ opacity: 0, x: direction * 48 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: direction * -48 }} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}>
                  <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-muted">Paso {String(step + 1).padStart(2, "0")} de 03</p>
                  <h2 ref={headingRef} tabIndex={-1} className="mt-2 font-display text-[clamp(2.1rem,4vw,3.1rem)] font-extrabold leading-none tracking-[-0.03em] focus:outline-none" style={{ fontVariationSettings: "'wdth' 86" }}>{STEPS[step].title}</h2>
                  <p className="mt-3 max-w-[46ch] text-[1.05rem] leading-relaxed text-ink-2">{STEPS[step].lead}</p>

                  <div className="mt-8 flex flex-col gap-5">
                    {step === 0 && (
                      <>
                        <div className="grid gap-5 sm:grid-cols-2">
                          <FormField ref={profile.refs.firstName} label="Nombres" required autoComplete="given-name" value={profile.values.firstName} onChange={(event) => updateProfileField("firstName", event.target.value)} error={profile.errors.firstName} />
                          <FormField ref={profile.refs.lastName} label="Apellidos" required autoComplete="family-name" value={profile.values.lastName} onChange={(event) => updateProfileField("lastName", event.target.value)} error={profile.errors.lastName} />
                        </div>
                        <FormField
                          ref={profile.refs.username}
                          label="Nombre de usuario"
                          required
                          autoComplete="username"
                          autoCapitalize="none"
                          spellCheck={false}
                          value={profile.values.username}
                          onChange={(event) => updateProfileField("username", event.target.value)}
                          error={profile.errors.username ?? (profile.availability === "taken" ? "Ese nombre de usuario ya está en uso. Prueba con otro." : undefined)}
                          hint="De 3 a 20 caracteres: minúsculas, números o guion bajo."
                          labelAside={
                            <span role="status" className={`flex items-center gap-1 text-xs ${usernameStatus?.className ?? ""}`}>
                              {usernameStatus && <><usernameStatus.icon aria-hidden="true" className={`size-3.5 ${usernameStatus.spin ? "animate-spin" : ""}`} />{usernameStatus.text}</>}
                            </span>
                          }
                        />
                      </>
                    )}

                    {step === 1 && (
                      <div id="reg-avatar" tabIndex={-1} className="focus:outline-none">
                        <RedesignAvatarPicker value={avatar} onChange={(value) => { setAvatar(value); setAvatarError(undefined); profile.setField("avatarUrl", AVATARS[value].url); }} error={avatarError} />
                      </div>
                    )}

                    {step === 2 && (
                      <>
                        <FormField
                          ref={emailRef}
                          label="Correo"
                          icon={Mail}
                          type="email"
                          required
                          autoComplete="email"
                          inputMode="email"
                          placeholder="nombre@universidad.edu"
                          value={email}
                          readOnly={accountCreated}
                          onChange={(event) => { setEmail(event.target.value); setErrors((current) => ({ ...current, email: undefined })); }}
                          error={errors.email}
                          hint={accountCreated ? "Tu cuenta ya se creó; solo falta completar el perfil." : errors.email === EMAIL_IN_USE_MESSAGE ? <button type="button" onClick={() => void returnToLogin()} className="rounded font-semibold text-cobalt underline underline-offset-4">Iniciar sesión con este correo</button> : undefined}
                        />
                        {!accountCreated && (
                          <>
                            <div className="flex flex-col gap-2">
                              <PasswordField ref={passwordRef} label="Contraseña" required autoComplete="new-password" value={password} onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: undefined })); }} error={errors.password} describedBy={checklistId} />
                              <PasswordChecklist id={checklistId} password={password} />
                            </div>
                            <PasswordField ref={confirmRef} label="Confirmar contraseña" required autoComplete="new-password" value={confirm} onChange={(event) => { setConfirm(event.target.value); setErrors((current) => ({ ...current, confirm: undefined })); }} error={errors.confirm} />
                          </>
                        )}
                      </>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>

              <div role="alert" className="empty:hidden">
                {formError && <p className="mt-5 rounded-2xl bg-tomato-soft px-4 py-3 text-sm text-tomato-deep">{formError}</p>}
              </div>

              <div className="mt-10 flex items-center gap-3">
                {step > 0 && <Button type="button" variant="secondary" onClick={() => go(step - 1)} className="w-auto px-5"><ArrowLeft aria-hidden="true" className="size-4" />Atrás</Button>}
                <Button type="submit" loading={pending} loadingLabel={accountCreated ? "Guardando perfil…" : "Creando tu cuenta…"} className="register-submit">
                  {accountCreated && step === 2 ? "Guardar perfil" : step === 2 ? "Crear cuenta" : "Continuar"}<ArrowRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </form>
          )}

          {step === 0 && !accountCreated && (
            <div className="mt-10 border-t border-line pt-7">
              <p className="mb-3 text-[0.95rem] text-muted">¿Prefieres no rellenar nada?</p>
              <Button type="button" variant="secondary" leading={<span aria-hidden="true" className="text-base font-bold text-[#4285f4]">G</span>} onClick={() => void handleGoogle()} loading={googlePending} disabled={status === "unconfigured"} className="register-google-button">
                Registrarme con Google
              </Button>
              {status === "error" && (
                <div role="alert" className="mt-5 rounded-2xl bg-tomato-soft px-4 py-3 text-sm text-tomato-deep">
                  <p>Iniciaste sesión, pero no pudimos cargar tu perfil.</p>
                  <div className="mt-2 flex gap-4"><button type="button" onClick={() => void refreshProfile()} className="font-semibold underline underline-offset-4">Reintentar</button><button type="button" onClick={() => void signOut()} className="underline underline-offset-4">Cerrar sesión</button></div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default RegisterPage;
