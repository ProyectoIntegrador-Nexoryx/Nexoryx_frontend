import { useEffect, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "@fontsource/dm-mono/400.css";
import { COMPLETE_PROFILE_PATH } from "../auth/PrivateRoute";
import LoginForm from "../auth/components/LoginForm";
import RecoverPasswordForm from "../auth/components/RecoverPasswordForm";
import SkipLink from "../a11y/SkipLink";
import { useRouteFocus } from "../a11y/useRouteFocus";
import { Wordmark } from "../components/brand/Symbol";
import { TableArt, type ArtMood } from "../art/TableArt";
import { useAuth } from "../auth/AuthContext";
import SystemStatusPill from "../components/SystemStatusPill";
import { usePageTitle } from "../hooks/usePageTitle";

type View = "login" | "recover";

/** Sign in with the original Firebase flows inside the new study-table composition. */
function AuthPage() {
  const { status, firebaseUser, refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [view, setView] = useState<View>("login");
  const [email, setEmail] = useState("");
  const [mood, setMood] = useState<ArtMood>("idle");
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const mainRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousView = useRef(view);

  usePageTitle(view === "login" ? "Iniciar sesión" : "Restablecer contraseña");
  useRouteFocus(mainRef);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? "/dashboard";

  useEffect(() => {
    if (status === "ready") {
      navigate(from, { replace: true });
    } else if (status === "needs-profile") {
      navigate(COMPLETE_PROFILE_PATH, { replace: true, state: { from: { pathname: from } } });
    }
  }, [status, from, navigate]);

  useEffect(() => {
    if (previousView.current !== view) {
      previousView.current = view;
      headingRef.current?.focus();
    }
  }, [view]);

  const resolvingSession = status === "loading" && !firebaseUser;

  return (
    <MotionConfig reducedMotion="user">
      <div className="redesign-auth relative min-h-[100dvh] overflow-x-clip">
        <SkipLink targetRef={mainRef} />
        <main id="main-content" ref={mainRef} tabIndex={-1} className="relative min-h-[100dvh]">
          <div className="relative flex flex-col px-5 pb-10 pt-6 sm:px-10 lg:static lg:min-h-[max(100dvh,800px)] lg:w-[min(600px,46vw)] lg:px-[clamp(32px,5vw,80px)] lg:pb-8 lg:pt-8">
            <header className="relative z-10 flex items-center justify-between">
              <Wordmark />
              <SystemStatusPill />
            </header>

            <div className="relative z-10 mt-10 sm:mt-14 lg:mt-auto lg:pt-10">
              <h1 style={{ fontVariationSettings: "'wdth' 84" }} className="font-display text-[clamp(2.6rem,9.5vw,3.4rem)] font-extrabold leading-[0.95] tracking-[-0.035em] lg:text-[clamp(3rem,4.6vw,4.6rem)]">
                <span className="block">Hay un <span className="text-tomato">sitio</span></span>
                <span className="block">libre en la mesa.</span>
              </h1>
              <p className="mt-5 max-w-[34ch] text-[1.08rem] leading-relaxed text-ink-2 lg:text-[1.12rem]">
                Salas de estudio con cámara, chat y pantalla compartida. Siéntate, saluda y aprende en compañía.
              </p>
            </div>

            <div className="relative left-1/2 -mb-[22%] mt-2 aspect-square w-[min(112vw,640px)] max-w-none -translate-x-1/2 sm:-mb-[18%] lg:absolute lg:left-[calc(60vw-min(62.5vh,50vw,660px))] lg:top-[calc(50%-min(62.5vh,50vw,660px))] lg:m-0 lg:w-[min(125vh,100vw)] lg:max-w-[1320px] lg:translate-x-0">
              <TableArt mood={mood} seatAngle={wide ? 180 : 90} className="h-full w-full" />
            </div>

            <section aria-labelledby={view === "login" ? "login-title" : "recover-title"} className="relative z-10 mx-auto w-full max-w-[480px] lg:mx-0 lg:mt-8 lg:w-[min(460px,100%)]">
              <div className="absolute -top-[13px] left-7 z-10 rounded-full bg-ink px-3.5 py-1.5 font-mono text-[0.74rem] uppercase tracking-[0.14em] text-paper">
                Sitio nº 6 · libre
              </div>
              <div className="rounded-[30px] border-[1.5px] border-ink bg-paper px-6 pb-6 pt-8 sm:px-8 sm:pb-8">
                {status === "unconfigured" ? (
                  <p role="alert" className="text-sm text-danger">La autenticación no está configurada en este entorno.</p>
                ) : resolvingSession ? (
                  <p role="status" className="py-16 text-center text-sm text-ink-muted">Cargando tu sesión…</p>
                ) : (
                  <>
                    {status === "error" && (
                      <div role="alert" className="mb-6 rounded-2xl bg-tomato-soft px-4 py-3 text-sm text-ink">
                        <p>No pudimos cargar tu perfil.</p>
                        <div className="mt-2 flex gap-4">
                          <button type="button" onClick={() => void refreshProfile()} className="font-semibold underline underline-offset-4">Reintentar</button>
                          <button type="button" onClick={() => void signOut()} className="underline underline-offset-4">Cerrar sesión</button>
                        </div>
                      </div>
                    )}
                    {view === "login" ? (
                      <>
                        <LoginForm
                          email={email}
                          onEmailChange={setEmail}
                          onForgotPassword={() => setView("recover")}
                          onRegister={() => navigate("/registro", { state: location.state })}
                          onFieldFocus={(field) => setMood(field ?? "idle")}
                          headingRef={headingRef}
                        />
                      </>
                    ) : (
                      <RecoverPasswordForm
                        email={email}
                        onEmailChange={setEmail}
                        onBack={() => setView("login")}
                        headingRef={headingRef}
                      />
                    )}
                  </>
                )}
              </div>

              {view === "login" && (
                <div className="mt-4 flex flex-wrap items-center justify-end gap-3 px-2 text-sm text-ink-2">
                  <a href="/accesibilidad" className="inline-flex min-h-11 items-center gap-1 font-semibold text-cobalt underline underline-offset-4">
                    Accesibilidad <ArrowRight aria-hidden="true" className="size-4" />
                  </a>
                </div>
              )}
            </section>

          </div>
        </main>
      </div>
    </MotionConfig>
  );
}

export default AuthPage;
