import type { SessionContext } from "@otelpanel/contracts";

export const shouldShowForcedPasswordChangeDialog = (session: SessionContext) => session.mustChangePassword;
