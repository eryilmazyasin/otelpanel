import { BedDouble, Building2, CalendarCheck2, CalendarDays, ChartColumn, ChevronDown, ClipboardList, DoorOpen, History, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Sparkles, UserCog, UsersRound, WalletCards, X } from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { logout } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { RoleLabelMap } from "../../types.js";
import type { NavigationGroup } from "./AppLayout.types.js";

const roleLabels: RoleLabelMap = {
  owner: "İşletme sahibi",
  manager: "Yönetici",
  reception: "Resepsiyon",
  housekeeping: "Kat hizmetleri",
};

const navigationGroups: NavigationGroup[] = [
  {
    id: "front-office",
    label: "Ön büro",
    items: [
      { to: "/calendar", label: "Takvim", icon: CalendarDays },
      { to: "/reservations", label: "Rezervasyonlar", icon: ClipboardList, roles: ["owner", "manager", "reception"] },
      { to: "/operations", label: "Operasyon", icon: CalendarCheck2, roles: ["owner", "manager", "reception"] },
      { to: "/guests", label: "Misafirler", icon: UsersRound, roles: ["owner", "manager", "reception"] },
    ],
  },
  {
    id: "property",
    label: "Tesis",
    items: [
      { to: "/housekeeping", label: "Kat hizmetleri", icon: Sparkles },
      { to: "/settings/rooms", label: "Odalar", icon: DoorOpen, roles: ["owner", "manager"] },
    ],
  },
  {
    id: "finance",
    label: "Finans ve rapor",
    items: [
      { to: "/cashier", label: "Kasa", icon: WalletCards, roles: ["owner", "manager", "reception"] },
      { to: "/reports", label: "Raporlar", icon: ChartColumn, roles: ["owner", "manager"] },
    ],
  },
  {
    id: "management",
    label: "Yönetim",
    items: [
      { to: "/settings/properties", label: "Tesis ayarları", icon: Building2, roles: ["owner"] },
      { to: "/settings/team", label: "Ekip", icon: UserCog, roles: ["owner"] },
      { to: "/settings/activity", label: "İşlem geçmişi", icon: History, roles: ["owner"] },
    ],
  },
];

export function AppLayout() {
  const session = useAuthStore((state) => state.session);
  const setSession = useAuthStore((state) => state.setSession);
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  if (!session) return null;

  const visibleNavigationGroups = navigationGroups.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.roles || item.roles.includes(session.role)),
  })).filter((group) => group.items.length > 0);
  const visibleNavItems = visibleNavigationGroups.flatMap((group) => group.items);
  const mobilePrimaryPaths = new Set(["/calendar", "/reservations", "/operations", "/housekeeping"]);
  const mobilePrimaryItems = visibleNavItems.filter((item) => mobilePrimaryPaths.has(item.to));
  const mobileSecondaryGroups = visibleNavigationGroups.map((group) => ({
    ...group,
    items: group.items.filter((item) => !mobilePrimaryPaths.has(item.to)),
  })).filter((group) => group.items.length > 0);
  const hasActiveMobileSecondaryItem = mobileSecondaryGroups.some((group) => group.items.some((item) => location.pathname.startsWith(item.to)));

  const handleLogout = async () => {
    await logout().catch(() => undefined);
    setSession(null);
    navigate("/login");
  };

  return (
    <div className={cn("min-h-screen bg-[#f7f7f5] print:block print:bg-white lg:grid", isSidebarCollapsed ? "lg:grid-cols-[72px_1fr]" : "lg:grid-cols-[240px_1fr]")}>
      <aside className="print-hidden hidden bg-[#173f3b] text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:self-start lg:flex-col lg:overflow-hidden">
        <div className={cn("flex h-16 shrink-0 items-center gap-3 px-4", isSidebarCollapsed && "justify-center px-2")}>
          <div className="grid size-8 place-items-center rounded-lg bg-white text-teal-800"><BedDouble size={18} /></div>
          {!isSidebarCollapsed && <span className="font-semibold tracking-tight">OtelPanel</span>}
        </div>
        <nav className={cn("min-h-0 flex-1 overflow-y-auto py-3", isSidebarCollapsed ? "px-2" : "px-3")} aria-label="Ana menü">
          {visibleNavigationGroups.map((group) => {
            const links = <div className="space-y-1">
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} title={isSidebarCollapsed ? item.label : undefined} aria-label={isSidebarCollapsed ? item.label : undefined} className={({ isActive }) => cn(
                  "focus-ring relative flex h-10 items-center rounded-lg text-sm transition",
                  isSidebarCollapsed ? "justify-center px-2" : "gap-3 px-3",
                  isActive ? "bg-teal-50 text-teal-950 before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-r-full before:bg-teal-600" : "text-teal-50/75 hover:bg-white/10 hover:text-white",
                )}>
                  <item.icon size={17} className="shrink-0" />
                  {!isSidebarCollapsed && <span className="min-w-0 truncate">{item.label}</span>}
                </NavLink>
              ))}
            </div>;

            return isSidebarCollapsed
              ? <div key={group.id} role="group" aria-label={group.label} className="mb-2">{links}</div>
              : <details key={group.id} open className="group mb-3">
                  <summary className="focus-ring mb-1 flex cursor-pointer list-none items-center justify-between rounded-md px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-teal-100/60 hover:text-teal-50 [&::-webkit-details-marker]:hidden"><span>{group.label}</span><ChevronDown size={13} className="transition group-open:rotate-180" /></summary>
                  {links}
                </details>;
          })}
        </nav>
        <div className="shrink-0 space-y-1 p-3">
          <button type="button" onClick={() => setSidebarCollapsed((current) => !current)} title={isSidebarCollapsed ? "Menüyü genişlet" : "Menüyü daralt"} aria-label={isSidebarCollapsed ? "Menüyü genişlet" : "Menüyü daralt"} className={cn("focus-ring flex h-9 w-full items-center rounded-lg text-sm text-teal-50/75 hover:bg-white/10 hover:text-white", isSidebarCollapsed ? "justify-center" : "gap-3 px-3")}>
            {isSidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}{!isSidebarCollapsed && "Menüyü daralt"}
          </button>
          <button onClick={handleLogout} title={isSidebarCollapsed ? "Çıkış yap" : undefined} className={cn("focus-ring flex w-full items-center rounded-lg py-2 text-left text-sm text-teal-50/75 hover:bg-white/10 hover:text-white", isSidebarCollapsed ? "justify-center px-2" : "gap-3 px-3")}>
            <LogOut size={17} /> {!isSidebarCollapsed && "Çıkış yap"}
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="print-hidden flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-7">
          <div className="flex items-center gap-3 lg:hidden"><BedDouble className="text-teal-700" size={22} /><strong>OtelPanel</strong></div>
          <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 lg:flex">
            <Building2 size={16} className="text-teal-700" />
            <span className="text-sm font-medium text-slate-800">{session.property.name}</span>
          </div>
          <NavLink to="/account" aria-label="Hesabım" className="focus-ring ml-auto flex items-center gap-3 rounded-lg px-2 py-1 hover:bg-slate-50">
            <div className="text-right">
              <p className="m-0 text-sm font-medium text-slate-800">{session.user.name}</p>
              <p className="m-0 text-xs text-slate-500">{roleLabels[session.role]}</p>
            </div>
            <div className="grid size-9 place-items-center rounded-full bg-teal-100 text-sm font-semibold text-teal-800">
              {session.user.name.slice(0, 2).toUpperCase()}
            </div>
          </NavLink>
        </header>
        <main className="p-4 md:p-7 print:p-0"><Outlet /></main>
        {isMobileMenuOpen && <div className="fixed inset-0 z-30 bg-slate-950/25 lg:hidden" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />}
        {isMobileMenuOpen && <section id="mobile-navigation-menu" aria-label="Diğer sayfalar" className="print-hidden fixed inset-x-3 bottom-[76px] z-40 max-h-[70vh] overflow-y-auto rounded-2xl bg-white p-4 shadow-xl lg:hidden">
          <div className="mb-3 flex items-center justify-between"><div><strong className="text-sm font-semibold text-slate-900">Menü</strong><p className="mb-0 mt-0.5 text-xs text-slate-500">Diğer çalışma alanları</p></div><button type="button" onClick={() => setMobileMenuOpen(false)} className="focus-ring grid size-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Menüyü kapat"><X size={18} /></button></div>
          <div className="space-y-4">{mobileSecondaryGroups.map((group) => <div key={group.id}><p className="mb-1.5 mt-0 px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{group.label}</p><div className="grid grid-cols-2 gap-2">{group.items.map((item) => <NavLink key={item.to} to={item.to} onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => cn("focus-ring flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-medium", isActive ? "bg-teal-50 text-teal-800" : "bg-slate-50 text-slate-700 hover:bg-slate-100")}><item.icon size={17} />{item.label}</NavLink>)}</div></div>)}</div>
        </section>}
        <nav className="print-hidden fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white p-2 lg:hidden" aria-label="Mobil ana menü">
          {mobilePrimaryItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => cn(
              "focus-ring flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-2 text-[11px]",
              isActive ? "bg-teal-50 text-teal-800" : "text-slate-500",
            )}><item.icon size={18} />{item.label}</NavLink>
          ))}
          {mobileSecondaryGroups.length > 0 && <button type="button" aria-expanded={isMobileMenuOpen} aria-controls="mobile-navigation-menu" onClick={() => setMobileMenuOpen((current) => !current)} className={cn("focus-ring flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-2 text-[11px]", isMobileMenuOpen || hasActiveMobileSecondaryItem ? "bg-teal-50 text-teal-800" : "text-slate-500")}><Menu size={18} />Menü</button>}
        </nav>
      </div>
    </div>
  );
}
