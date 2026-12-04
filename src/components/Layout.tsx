import { useMemo, useRef, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Accessibility, LayoutGrid, LogOut, UserRound } from "lucide-react";
import { motion } from "motion/react";
import SkipLink from "../a11y/SkipLink";
import { useRouteFocus } from "../a11y/useRouteFocus";
import { useAuth } from "../auth/AuthContext";
import { LOGIN_PATH } from "../auth/PrivateRoute";
import { RoomsProvider } from "../rooms/RoomsProvider";
import CreateRoomModal from "./rooms/CreateRoomModal";
import DeleteRoomModal from "./rooms/DeleteRoomModal";
import EditRoomModal from "./rooms/EditRoomModal";
import JoinRoomModal from "./rooms/JoinRoomModal";
import SystemStatusPill from "./SystemStatusPill";
import { Symbol } from "./brand/Symbol";

const NAV = [
  { key: "dashboard", label: "Mesas", href: "/dashboard", icon: LayoutGrid },
  { key: "perfil", label: "Perfil", href: "/perfil", icon: UserRound },
  { key: "accesibilidad", label: "Acceso", href: "/accesibilidad", icon: Accessibility },
] as const;

function LayoutShell({ children }: { children?: ReactNode }) {
  const mainRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, signOut } = useAuth();
  useRouteFocus(mainRef);

  const active = useMemo(() => {
    if (location.pathname === "/perfil") return "perfil";
    if (location.pathname === "/accesibilidad") return "accesibilidad";
    return "dashboard";
  }, [location.pathname]);

  const handleSignOut = async () => {
    await signOut();
    navigate(LOGIN_PATH, { replace: true });
  };

  const nav = (mobile = false) => (
    <ul className={mobile ? "grid grid-cols-4" : "mt-8 flex w-full flex-col gap-2"}>
      {NAV.map(({ key, label, href, icon: Icon }) => {
        const on = active === key;
        return (
          <li key={key} className={!mobile ? "relative" : undefined}>
            <Link
              to={href}
              aria-current={on ? "page" : undefined}
              className={mobile
                ? `relative mx-1 flex h-14 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold ${on ? "text-ink" : "text-paper/75"}`
                : `relative ml-3 flex h-[72px] flex-col items-center justify-center gap-1.5 rounded-l-[20px] text-[0.8rem] font-semibold transition-colors ${on ? "text-ink" : "text-paper/75 hover:text-paper"}`}
            >
              {on && <motion.span layoutId={mobile ? "mobile-shell-tab" : "desktop-shell-tab"} className={`absolute inset-0 ${mobile ? "rounded-2xl" : "inset-y-0 left-0 rounded-l-[20px]"} bg-paper`} aria-hidden="true" />}
              <Icon size={mobile ? 21 : 22} aria-hidden="true" className="relative" strokeWidth={on ? 2.4 : 2} />
              <span className="relative">{label}</span>
            </Link>
          </li>
        );
      })}
      {mobile && <li><button type="button" onClick={() => void handleSignOut()} aria-label="Cerrar sesión" className="mx-1 flex h-14 w-[calc(100%-0.5rem)] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold text-paper/75"><LogOut size={21} aria-hidden="true" />Salir</button></li>}
    </ul>
  );

  return (
    <div className="redesign-shell min-h-dvh bg-paper text-ink md:pl-[104px]">
      <SkipLink targetRef={mainRef} />

      <nav aria-label="Principal" className="fixed inset-y-0 left-0 z-40 hidden w-[104px] flex-col items-center bg-ink pb-5 pt-6 text-paper md:flex">
        <Link to="/dashboard" aria-label="NEXORYX, ir a mis mesas" className="grid h-14 w-14 place-items-center rounded-2xl hover:bg-paper/10">
          <Symbol size={40} tone="light" />
        </Link>
        <div className="mt-6 flex flex-col gap-3" aria-hidden="true">{[0, 1, 2].map((ring) => <span key={ring} className="h-2.5 w-2.5 rounded-full bg-paper/25" />)}</div>
        {nav()}
        <div className="mt-auto flex flex-col items-center gap-3">
          {profile && <Link to="/perfil" aria-label={`Tu perfil, ${profile.firstName}`} className="rounded-full ring-2 ring-paper/30 hover:ring-sun"><img src={profile.avatarUrl} alt="" width={48} height={48} referrerPolicy="no-referrer" className="size-12 rounded-full object-cover" /></Link>}
          <button type="button" onClick={() => void handleSignOut()} aria-label="Cerrar sesión" className="flex h-14 w-[76px] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold text-paper/75 hover:bg-paper/10 hover:text-paper"><LogOut size={20} aria-hidden="true" />Salir</button>
        </div>
      </nav>

      <header className="flex items-center justify-between gap-4 px-5 pb-2 pt-5 md:hidden">
        <Link to="/dashboard" aria-label="NEXORYX, ir a mis mesas" className="flex items-center gap-2"><Symbol size={32} /><span className="font-display text-xl font-extrabold tracking-[-0.03em]">nexoryx</span></Link>
        <SystemStatusPill />
        {profile && <Link to="/perfil" aria-label={`Tu perfil, ${profile.firstName}`} className="rounded-full"><img src={profile.avatarUrl} alt="" width={42} height={42} referrerPolicy="no-referrer" className="size-[42px] rounded-full object-cover" /></Link>}
      </header>

      <nav aria-label="Principal (móvil)" className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-ink px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 md:hidden">
        {nav(true)}
      </nav>

      <main id="main-content" ref={mainRef} tabIndex={-1} className="min-h-[calc(100dvh-5rem)] pb-24 focus:outline-none md:min-h-dvh md:pb-0">
        {children ?? <Outlet />}
      </main>

      {/* Real room actions remain available from the Dashboard screen. */}
      <CreateRoomModal />
      <EditRoomModal />
      <DeleteRoomModal />
      <JoinRoomModal />
    </div>
  );
}

/** Signed-in shell and the shared room provider used by dashboard and calls. */
export default function Layout({ children }: { children?: ReactNode }) {
  return <RoomsProvider><LayoutShell>{children}</LayoutShell></RoomsProvider>;
}
