export type TapeChartLaneInput = {
  id: string;
  starts: number;
  ends: number;
  isCancelled: boolean;
};

export type TapeChartLanePlacement = TapeChartLaneInput & {
  lane: number;
};

export type TapeChartLaneLayout = {
  placements: TapeChartLanePlacement[];
  laneCount: number;
};
