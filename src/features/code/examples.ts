// SPDX-License-Identifier: CC0-1.0
// Only the original example programs in this file are dedicated under CC0.
function java(body: string) {
  return "public class Main {\n    public static void main(String[] args) {\n" +
    body.split("\n").map(line => "        " + line).join("\n") + "\n    }\n}";
}

export const examples: Record<string, [string, string]> = {
  "even-sum": [java(`int[] numbers = {3, 4, 6, 7};
int total = 0;
for (int n : numbers) {
    if (n % 2 == 0) total += n;
}
System.out.println(total);`), "10"],
  unique: [`const ids = [12, 4, 12, 1, 4];
const unique = [...new Set(ids)];
unique.sort((a, b) => a - b);
console.log(unique.join(", "));`, "1, 4, 12"],
  "binary-search": [java(`int[] ids = {3, 7, 11, 15, 19};
int target = 15;
int low = 0;
int high = ids.length - 1;
int found = -1;
while (low <= high) {
    int mid = low + (high - low) / 2;
    if (ids[mid] == target) {
        found = mid;
        break;
    }
    if (ids[mid] < target) low = mid + 1;
    else high = mid - 1;
}
System.out.println(found);`), "3"],
  "group-orders": [`const orders = ["대기", "완료", "완료"];
const counts = orders.reduce((result, status) => {
  result[status] = (result[status] ?? 0) + 1;
  return result;
}, Object.create(null));
console.log(counts["완료"]);`, "2"],
  max: [java(`int[] times = {27, 108, 42, 91};
int longest = times[0];
for (int ms : times) {
    if (ms > longest) longest = ms;
}
System.out.println(longest + "ms");`), "108ms"],
  queue: [`const tasks = ["주문", "결제", "배송"];
while (tasks.length) {
  console.log(tasks.shift());
}`, "주문\n결제\n배송"],
  retry: [java(`int delay = 100;
for (int i = 0; i < 4; i++) {
    System.out.println(delay + "ms");
    delay *= 2;
}`), "100ms\n200ms\n400ms\n800ms"],
  lru: [`const cache = new Map();
for (const key of ["A", "B", "A", "C"]) {
  cache.delete(key);
  cache.set(key, true);
  if (cache.size > 2) cache.delete(cache.keys().next().value);
}
console.log([...cache.keys()].join(", "));`, "A, C"],
  fibonacci: [java(`int previous = 1;
int current = 1;
for (int step = 2; step <= 5; step++) {
    int next = previous + current;
    previous = current;
    current = next;
}
System.out.println(current);`), "8"],
  latency: [`const times = [30, 44, 11, 19, 87, 20];
const sorted = [...times].sort((a, b) => a - b);
const rank = Math.ceil(sorted.length * 0.95);
console.log(sorted[rank - 1] + "ms");`, "87ms"],
  capacity: [java(`int requestsPerSecond = 200;
double seconds = 0.25;
double active = requestsPerSecond * seconds;
System.out.println(active);`), "50.0"],
  cursor: [`const ids = [90, 71, 53, 32, 27, 19, 5];
const lastId = 32;
const next = ids.filter(id => id < lastId).slice(0, 2);
console.log(next.join(", "));`, "27, 19"],
};
