// Dates are shown in the browser's own time zone and locale.
const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

/** "14:03:22" */
export const formatClock = (date: Date) => date.toLocaleTimeString("en-GB", { hour12: false });
