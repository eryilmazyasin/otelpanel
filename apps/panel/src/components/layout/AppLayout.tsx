import { BedDouble, Building2, CalendarCheck2, CalendarDays, ChartColumn, ClipboardList, DoorOpen, History, LogOut, Sparkles, UserCog, UsersRound, WalletCards } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { logout } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { RoleLabelMap } from "../../types.js";

const roleLabels: RoleLabelMap = {
  owner: "İşletme sahibi",
  manager: "Yönetici",
  reception: "Resepsiyon",
  housekeeping: "Kat hizmetleri",
};

const navItems = [
  { to: "/calendar", label: "Takvim", icon: CalendarDays },
];

const reservationNavItems = [
  { to: "/reservations", label: "Rezervasyonlar", icon: ClipboardList },
];

const customerNavItems = [
  { to: "/guests", label: "Misafirler", icon: UsersRound },
];

const operationsNavItems = [
  { to: "/operations", label: "Operasyon", icon: CalendarCheck2 },
  { to: "/cashier", label: "Kasa", icon: WalletCards },
];

const housekeepingNavItems = [
  { to: "/housekeeping", label: "Kat hizmetleri", icon: Sparkles },
];

const ownerNavItems = [
  { to: "/settings/properties", label: "Tesisler", icon: Building2 },
  { to: "/settings/team", label: "Ekip", icon: UserCog },
  { to: "/settings/activity", label: "İşlem geçmişi", icon: History },
];

const managementNavItems = [
  { to: "/reports", label: "Raporlar", icon: ChartColumn },
  { to: "/settings/rooms", label: "Odalar", icon: DoorOpen },
];

export function AppLayout() {
  const session = useAuthStore((state) => state.session);
  const setSession = useAuthStore((state) => state.setSession);
  const navigate = useNavigate();
  if (!session) return null;

  const visibleNavItems = [
    ...navItems,
    ...(session.role !== "housekeeping" ? reservationNavItems : []),
    ...(session.role !== "housekeeping" ? operationsNavItems : []),
    ...(session.role !== "housekeeping" ? customerNavItems : []),
    ...housekeepingNavItems,
    ...(["owner", "manager"].includes(session.role) ? managementNavItems : []),
    ...(session.role === "owner" ? ownerNavItems : []),
  ];

  const handleLogout = async () => {
    await logout().catch(() => undefined);
    setSession(null);
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-[#f7f7f5] lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="hidden border-r border-slate-200 bg-[#173f3b] text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:self-start lg:flex-col lg:overflow-hidden">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5">
          <div className="grid size-8 place-items-center rounded-lg bg-white text-teal-800"><BedDouble size={18} /></div>
          <span className="font-semibold tracking-tight">OtelPanel</span>
        </div>
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3 pt-5">
          {visibleNavItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => cn(
              "focus-ring flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition",
              isActive ? "bg-white text-teal-950" : "text-teal-50/80 hover:bg-white/10 hover:text-white",
            )}>
              <item.icon size={17} /> {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="shrink-0 border-t border-white/10 p-3">
          <button onClick={handleLogout} className="focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-teal-50/80 hover:bg-white/10">
            <LogOut size={17} /> Çıkış yap
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-7">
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
        <main className="p-4 md:p-7"><Outlet /></main>
        <nav className="fixed inset-x-0 bottom-0 z-30 flex overflow-x-auto border-t border-slate-200 bg-white p-2 lg:hidden">
          {visibleNavItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => cn(
              "focus-ring flex min-w-20 flex-1 flex-col items-center gap-1 rounded-lg py-2 text-xs",
              isActive ? "bg-teal-50 text-teal-800" : "text-slate-500",
            )}><item.icon size={18} />{item.label}</NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
