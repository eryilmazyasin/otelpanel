import type { TapeChartLaneInput, TapeChartLaneLayout } from "./tapeChartLayout.types.js";

export const getTapeChartLaneLayout = (items: TapeChartLaneInput[]): TapeChartLaneLayout => {
  const laneEnds: number[] = [];
  // Active records take the primary lane; cancelled records remain visible in secondary lanes when dates overlap.
  const orderedItems = [...items].sort((left, right) => (
    Number(left.isCancelled) - Number(right.isCancelled)
    || left.starts - right.starts
    || left.ends - right.ends
  ));
  const placements = orderedItems.map((item) => {
    const reusableLane = laneEnds.findIndex((end) => end <= item.starts);
    const lane = reusableLane === -1 ? laneEnds.length : reusableLane;
    laneEnds[lane] = item.ends;
    return { ...item, lane };
  });
  return { placements, laneCount: laneEnds.length };
};
