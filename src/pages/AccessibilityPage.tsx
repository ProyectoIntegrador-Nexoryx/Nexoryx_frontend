import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import SkipLink from "../a11y/SkipLink";
import { useRouteFocus } from "../a11y/useRouteFocus";
import { useAuth } from "../auth/AuthContext";
import BrandMark from "../components/BrandMark";
import Layout from "../components/Layout";
import { usePageTitle } from "../hooks/usePageTitle";

const SECTIONS = [
  {
    title: "Teclado, de principio a fin",
    body: "El enlace Saltar al contenido enfoca la zona principal. Los diálogos usan el control nativo de teclado para cerrarse con Esc y devolver el foco a quien los abrió.",
  },
  {
    title: "Anuncios sin mover tu foco",
    body: "Las regiones en vivo compartidas anuncian estados, errores y mensajes nuevos mientras sigues en el control que estabas usando.",
  },
  {
    title: "Formularios que explican",
    body: "Los campos tienen etiquetas visibles y muestran errores junto al dato que debes corregir. Los formularios usan atributos de autocompletado para admitir gestores de contraseñas.",
  },
  {
    title: "Estados que no dependen del color",
    body: "Los controles de micrófono, cámara y pantalla compartida comunican su acción y estado con etiquetas accesibles y aria-pressed.",
  },
  {
    title: "Movimiento con respeto",
    body: "La hoja de estilos reduce las animaciones cuando el sistema operativo tiene activada la preferencia de movimiento reducido.",
  },
  {
    title: "Diseño adaptable",
    body: "Las páginas reorganizan sus secciones en pantallas pequeñas y conservan controles con foco visible.",
  },
];

function AccessibilityContent() {
  return (
    <div className="redesign-accessibility min-h-full bg-paper text-ink">
      <div className="mx-auto w-full max-w-[1360px] px-5 pb-24 pt-4 sm:px-8 md:pt-10 lg:px-12">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-tomato-deep">Declaración de accesibilidad</p>
        <h1 className="mt-3 max-w-[16ch] font-display text-[clamp(2.4rem,5.5vw,4.6rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
          Una mesa donde cabe todo el mundo.
        </h1>
        <p className="mt-6 max-w-[60ch] text-lg leading-relaxed text-ink-2">
          Queremos que puedas estudiar y participar en NEXORYX usando el dispositivo y las herramientas que prefieras. Estas son las funciones de accesibilidad presentes en la interfaz.
        </p>
        <ol className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-2">
          {SECTIONS.map((section, index) => (
            <li key={section.title} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-4 border-t-[1.5px] border-ink pt-5">
              <span className="font-mono text-base text-tomato-deep" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h2 className="font-display text-[1.45rem] font-bold leading-tight">{section.title}</h2>
                <p className="mt-2 leading-relaxed text-ink-2">{section.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-16 rounded-[24px] bg-paper-2 p-6 text-base text-ink-2">
          ¿Encontraste una barrera? Contacta al equipo de NEXORYX desde los canales de soporte de tu organización.
        </p>
      </div>
    </div>
  );
}

function PublicAccessibilityPage() {
  const mainRef = useRef<HTMLElement>(null);
  useRouteFocus(mainRef);
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <SkipLink targetRef={mainRef} />
      <header className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-5 py-6 sm:px-8 lg:px-12">
        <Link to="/" aria-label="NEXORYX, inicio" className="rounded-lg"><BrandMark /></Link>
        <Link to="/login" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
          <ArrowLeft size={18} aria-hidden="true" /> Volver al inicio de sesión
        </Link>
      </header>
      <main id="main-content" ref={mainRef} tabIndex={-1}>
        <AccessibilityContent />
      </main>
    </div>
  );
}

export default function AccessibilityPage() {
  const { status } = useAuth();
  usePageTitle("Accesibilidad");
  return status === "ready" ? <Layout><AccessibilityContent /></Layout> : <PublicAccessibilityPage />;
}
