import type { SessionContext } from "@otelpanel/contracts";
import { matchPath } from "react-router-dom";

export const shouldShowForcedPasswordChangeDialog = (session: SessionContext) => session.mustChangePassword;

// Keep protected deep links on the login screen; only unknown URLs should show 404 before login.
const knownPanelPaths = [
  "/", "/login", "/account", "/calendar", "/reservations", "/operations", "/cashier", "/guests", "/housekeeping", "/reports",
  "/settings/rooms", "/settings/properties", "/settings/team", "/settings/activity",
  "/folios/:folioId/statement", "/cashier/print", "/operations/print/:kind", "/reservations/print", "/reservations/:bookingId/confirmation",
];

export const isKnownPanelPath = (pathname: string) => knownPanelPaths.some((path) => matchPath({ path, end: true }, pathname));
