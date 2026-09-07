export type FolioBalanceSummary = {
  kind: "settled" | "due" | "credit" | "unavailable";
  label: string;
};
