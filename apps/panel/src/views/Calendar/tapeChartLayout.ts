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

export const getTapeChartFocusedScrollLeft = (dayIndex: number, dayCount: number, viewportWidth: number, dayWidth: number, labelWidth: number) => {
  if (dayIndex < 0 || dayCount <= 0 || viewportWidth <= 0) return 0;

  const visibleTimelineWidth = Math.max(dayWidth, viewportWidth - labelWidth);
  const centeredPosition = dayIndex * dayWidth - (visibleTimelineWidth - dayWidth) / 2;
  const maxScrollLeft = Math.max(0, labelWidth + dayCount * dayWidth - viewportWidth);
  return Math.min(maxScrollLeft, Math.max(0, centeredPosition));
};
