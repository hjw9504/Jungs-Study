import {formatServerDate} from "./serverDate";

test.each([
  ["2026-12-31 14:59:59", "2026. 12. 31."],
  ["2026-12-31 15:00:00", "2027. 1. 1."],
  ["2026-12-31T15:00:00.000000", "2027. 1. 1."],
  ["2026-12-31T15:00:00Z", "2027. 1. 1."],
  ["2026-12-31T16:00:00+09:00", "2026. 12. 31."],
  ["2026-12-31", "2026. 12. 31."],
  [null, ""],
])("formats %s in Korea without applying an offset twice", (input, output) => {
  expect(formatServerDate(input)).toBe(output);
});
