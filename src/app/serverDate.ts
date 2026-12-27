const koreanDate = new Intl.DateTimeFormat("ko-KR", {timeZone: "Asia/Seoul"});

// The API sends UTC timestamps with either a space or T as the separator.
export function formatServerDate(value: string | number | null | undefined) {
  if (value == null || value === "") return "";
  let timestamp = value;
  if (typeof value === "string") {
    timestamp = value.trim().replace(" ", "T");
    if (/^\d{4}-\d{2}-\d{2}T/.test(timestamp) && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(timestamp))
      timestamp += "Z";
  }
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "" : koreanDate.format(date);
}
