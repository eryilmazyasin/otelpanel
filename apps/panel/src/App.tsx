import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { AuthBootstrap } from "./components/AuthBootstrap.js";
import { AppLayout } from "./components/layout/AppLayout.js";
import { ConfirmationProvider } from "./components/ui/ConfirmationProvider.js";
import { LoadingState } from "./components/ui/LoadingState.js";
import { useAuthStore } from "./store/auth.js";
import { LoginPage } from "./views/Login/LoginPage.js";
import { ForcedPasswordChangeDialog } from "./views/Account/ForcedPasswordChangeDialog.js";
import { NotFoundPage } from "./views/NotFound/NotFoundPage.js";
import { isKnownPanelPath, shouldShowForcedPasswordChangeDialog } from "./App.routes.js";

const AccountPage = lazy(() => import("./views/Account/AccountPage.js").then((module) => ({ default: module.AccountPage })));
const AuditPage = lazy(() => import("./views/Audit/AuditPage.js").then((module) => ({ default: module.AuditPage })));
const CalendarPage = lazy(() => import("./views/Calendar/CalendarPage.js").then((module) => ({ default: module.CalendarPage })));
const CashierPage = lazy(() => import("./views/Cashier/CashierPage.js").then((module) => ({ default: module.CashierPage })));
const CashierPrintPage = lazy(() => import("./views/Cashier/CashierPrintPage.js").then((module) => ({ default: module.CashierPrintPage })));
const CustomersPage = lazy(() => import("./views/Customers/CustomersPage.js").then((module) => ({ default: module.CustomersPage })));
const FolioStatementPage = lazy(() => import("./views/FolioStatement/FolioStatementPage.js").then((module) => ({ default: module.FolioStatementPage })));
const HousekeepingPage = lazy(() => import("./views/Housekeeping/HousekeepingPage.js").then((module) => ({ default: module.HousekeepingPage })));
const OperationsPage = lazy(() => import("./views/Operations/OperationsPage.js").then((module) => ({ default: module.OperationsPage })));
const OperationsPrintPage = lazy(() => import("./views/Operations/OperationsPrintPage.js").then((module) => ({ default: module.OperationsPrintPage })));
const PropertiesPage = lazy(() => import("./views/Properties/PropertiesPage.js").then((module) => ({ default: module.PropertiesPage })));
const ReservationsPage = lazy(() => import("./views/Reservations/ReservationsPage.js").then((module) => ({ default: module.ReservationsPage })));
const ReservationsPrintPage = lazy(() => import("./views/Reservations/ReservationsPrintPage.js").then((module) => ({ default: module.ReservationsPrintPage })));
const ReservationConfirmationPage = lazy(() => import("./views/Reservations/ReservationConfirmationPage.js").then((module) => ({ default: module.ReservationConfirmationPage })));
const ReportsPage = lazy(() => import("./views/Reports/ReportsPage.js").then((module) => ({ default: module.ReportsPage })));
const RoomsPage = lazy(() => import("./views/Rooms/RoomsPage.js").then((module) => ({ default: module.RoomsPage })));
const TeamPage = lazy(() => import("./views/Team/TeamPage.js").then((module) => ({ default: module.TeamPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, refetchOnWindowFocus: true, retry: 1 },
    mutations: { retry: false },
  },
});

function AppRoutes() {
  const session = useAuthStore((state) => state.session);
  const isBootstrapping = useAuthStore((state) => state.isBootstrapping);
  const location = useLocation();

  if (isBootstrapping) {
    return <LoadingState embedded className="min-h-screen" label="OtelPanel hazırlanıyor…" />;
  }
  if (!session) return isKnownPanelPath(location.pathname) ? <LoginPage /> : <NotFoundPage />;

  return (
    <Suspense fallback={<LoadingState embedded className="min-h-[50vh]" label="Ekran yükleniyor…" />}>
      <Routes>
        {shouldShowForcedPasswordChangeDialog(session) && (
          <Route element={<AppLayout />}>
            <Route path="*" element={<ForcedPasswordChangeDialog />} />
          </Route>
        )}
        {!shouldShowForcedPasswordChangeDialog(session) && <>
        <Route path="/" element={<Navigate to="/calendar" replace />} />
        <Route path="/login" element={<Navigate to="/calendar" replace />} />
        <Route path="/folios/:folioId/statement" element={session.role !== "housekeeping" ? <FolioStatementPage /> : <Navigate to="/housekeeping" replace />} />
        <Route path="/cashier/print" element={session.role !== "housekeeping" ? <CashierPrintPage /> : <Navigate to="/housekeeping" replace />} />
        <Route path="/operations/print/:kind" element={session.role !== "housekeeping" ? <OperationsPrintPage /> : <Navigate to="/housekeeping" replace />} />
        <Route path="/reservations/print" element={session.role !== "housekeeping" ? <ReservationsPrintPage /> : <Navigate to="/housekeeping" replace />} />
        <Route path="/reservations/:bookingId/confirmation" element={session.role !== "housekeeping" ? <ReservationConfirmationPage /> : <Navigate to="/housekeeping" replace />} />
        <Route element={<AppLayout />}>
          <Route path="/account" element={<AccountPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/reservations" element={session.role !== "housekeeping" ? <ReservationsPage /> : <Navigate to="/housekeeping" replace />} />
          <Route path="/operations" element={session.role !== "housekeeping" ? <OperationsPage /> : <Navigate to="/housekeeping" replace />} />
          <Route path="/cashier" element={session.role !== "housekeeping" ? <CashierPage /> : <Navigate to="/housekeeping" replace />} />
          <Route path="/guests" element={session.role !== "housekeeping" ? <CustomersPage /> : <Navigate to="/housekeeping" replace />} />
          <Route path="/housekeeping" element={<HousekeepingPage />} />
          <Route path="/reports" element={["owner", "manager"].includes(session.role) ? <ReportsPage /> : <Navigate to="/calendar" replace />} />
          <Route path="/settings/rooms" element={["owner", "manager"].includes(session.role) ? <RoomsPage /> : <Navigate to="/calendar" replace />} />
          <Route path="/settings/properties" element={session.role === "owner" ? <PropertiesPage /> : <Navigate to="/calendar" replace />} />
          <Route path="/settings/team" element={session.role === "owner" ? <TeamPage /> : <Navigate to="/calendar" replace />} />
          <Route path="/settings/activity" element={session.role === "owner" ? <AuditPage /> : <Navigate to="/calendar" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        </>}
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ConfirmationProvider>
          <AuthBootstrap />
          <AppRoutes />
        </ConfirmationProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
