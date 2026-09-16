export type ActualStaySegmentRange = {
  startedOn: string;
  endedOn: string;
};

/** Returns unique occupied business dates from half-open actual stay segments. */
export const getActualStayDates = (segments: ReadonlyArray<ActualStaySegmentRange>) => {
  const dates = new Set<string>();
  for (const segment of segments) {
    const start = Date.parse(`${segment.startedOn}T00:00:00Z`);
    const end = Date.parse(`${segment.endedOn}T00:00:00Z`);
    for (let day = start; day < end; day += 86_400_000) {
      dates.add(new Date(day).toISOString().slice(0, 10));
    }
  }
  return [...dates].sort();
};
