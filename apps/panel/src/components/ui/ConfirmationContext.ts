import { createContext } from "react";

import type { ConfirmationContextValue } from "./ConfirmationProvider.types.js";

export const ConfirmationContext = createContext<ConfirmationContextValue | null>(null);
