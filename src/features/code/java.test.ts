import {runJava} from "./java";
import {catalog} from "./catalog";
import {examples} from "./examples";

test.each(catalog.filter(note => note.language === "Java"))("$id produces its expected output", ({id}) => {
  const [source, expected] = examples[id];
  expect(runJava(source)).toBe(expected);
});

const program = (body: string) => "class Main { public static void main(String[] args) {" + body + "}}";

test("Java execution has bounded steps, output and available calls", () => {
  expect(() => runJava(program("while(true) {}"))).toThrow(/실행 횟수/);
  expect(() => runJava(program('while(true) System.out.println("123456789");'))).toThrow(/출력 제한/);
  expect(() => runJava(program("System.exit(0);"))).toThrow(/지원/);
  expect(() => runJava(program("int n = ;"))).toThrow(/문법/);
});
