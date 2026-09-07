import { useContext } from "react";

import { ConfirmationContext } from "./ConfirmationContext.js";

export const useConfirmDialog = () => {
  const context = useContext(ConfirmationContext);
  if (!context) throw new Error("useConfirmDialog must be used within ConfirmationProvider");
  return context.confirm;
};
