const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Computes real 7-day calendar strip around the current week + `weekOffset` days.
 */
export function buildLiveCalendarWeek(weekOffset = 0) {
  const anchor = new Date();
  anchor.setDate(anchor.getDate() + weekOffset);

  const dayOfWeek = anchor.getDay(); // 0 = Sun
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMonday);

  const days = SHORT_DAYS.map((dayLabel, idx) => {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + idx);
    return {
      day: dayLabel,
      date: dt.getDate(),
      isoKey: dt.toISOString().slice(0, 10),
    };
  });

  const label = `${MONTH_NAMES[anchor.getMonth()]}, ${anchor.getFullYear()}`;
  const todayIso = new Date().toISOString().slice(0, 10);
  return { label, days, todayIso };
}
