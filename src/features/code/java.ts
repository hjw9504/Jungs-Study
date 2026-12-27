import type {SyntaxNode} from "@lezer/common";
import {parser} from "@lezer/java";

// Interpret only the classroom subset. Java source never enters the host JS engine.
const skipped = new Set(["(", ")", "{", "}", "[", "]", ";", ",", ":", ".", "LineComment", "BlockComment"]);
function children(node: SyntaxNode) {
  const nodes: SyntaxNode[] = [];
  for (let n = node.firstChild; n; n = n.nextSibling)
    if (!skipped.has(n.name)) nodes.push(n);
  return nodes;
}

type Data = {int: number; double: number; boolean: boolean; String: string; "int[]": number[]};
type Value<K extends keyof Data = keyof Data> = {type: K; data: Data[K]};
const value = <K extends keyof Data>(type: K, data: Data[K]): Value<K> => ({type, data});
const integer = (n: number) => value("int", n | 0);
const bool = (b: boolean) => value("boolean", b);
const display = (v: Value) => v.type === "double" && Number.isInteger(v.data) ? v.data + ".0" : String(v.data);
function check(ok: unknown, message = "지원하지 않는 문법 또는 자료형입니다."): asserts ok {
  if (!ok) throw new Error(message);
}
function convert<K extends keyof Data>(type: K, v: Value): Value<K>;
function convert(type: string, v: Value): Value;
function convert(type: string, v: Value): Value {
  if (type === "double" && v.type === "int") return value(type, Number(v.data));
  check(type === v.type, type + " 타입에 " + v.type + " 값을 넣을 수 없습니다.");
  return v;
}
function binary(left: Value, op: string, right: Value): Value {
  const a = left.data, b = right.data;
  if (op === "+" && [left.type, right.type].includes("String")) {
    const s = display(left) + display(right);
    check(s.length <= 8192, "문자열이 너무 깁니다.");
    return value("String", s);
  }
  if (op === "==") return bool(a === b);
  if (op === "!=") return bool(a !== b);
  check(typeof a === "number" && typeof b === "number");
  const ints = left.type === "int" && right.type === "int";
  const number = (n: number) => ints ? integer(n) : value("double", n);
  if (ints && (op === "/" || op === "%")) check(b !== 0, "0으로 나눌 수 없습니다.");
  switch (op) {
    case "+": return number(a + b);
    case "-": return number(a - b);
    case "*": return number(ints ? Math.imul(a, b) : a * b);
    case "/": return number(a / b);
    case "%": return number(a % b);
    case "<": return bool(a < b);
    case ">": return bool(a > b);
    case "<=": return bool(a <= b);
    case ">=": return bool(a >= b);
    default: throw new Error("지원하지 않는 연산자 " + op);
  }
}

export function runJava(source: string): string {
  const tree = parser.parse(source);
  const text = (n: SyntaxNode) => source.slice(n.from, n.to);
  tree.iterate({enter(n) {
    check(!n.type.isError, source.slice(0, n.from).split("\n").length + "행 문법을 확인하세요.");
  }});
  const body = tree.topNode.getChild("ClassDeclaration")?.getChild("ClassBody");
  const method = body?.getChild("MethodDeclaration");
  check(body && method && children(body).length === 1 && children(tree.topNode).length === 1 &&
    /^public\s+static\s+void\s+main\s*\(\s*String\s*\[\s*\]\s+\w+\s*\)\s*\{/.test(text(method)),
    "한 클래스 안에 public static void main(String[] args) 메서드 하나만 작성해 주세요.");
  const scopes = [new Map<string, Value>()];
  let steps = 0, output = "";
  const stop = Symbol("break");
  function lookup(name: string) {
    const scope = scopes.find(s => s.has(name));
    check(scope, "선언되지 않은 변수 " + name);
    return scope;
  }
  function evaluate(node: SyntaxNode): Value {
    const result = run(node);
    check(result && result !== stop, "값을 반환하는 식이 필요합니다.");
    return result;
  }
  function condition(n: SyntaxNode): boolean {
    return convert("boolean", evaluate(n)).data;
  }
  function run(n: SyntaxNode): Value | typeof stop | undefined {
    check(++steps <= 50000, "실행 횟수 제한을 초과했습니다.");
    const nodes = children(n);
    const [a, b, c, , other] = nodes;
    switch (n.name) {
      case "Block": {
        scopes.unshift(new Map());
        const interrupted = nodes.some(child => run(child) === stop);
        scopes.shift();
        return interrupted ? stop : undefined;
      }
      case "LocalVariableDeclaration": {
        const type = text(a).replace(/\s/g, "");
        check(["String", "int", "double", "boolean", "int[]"].includes(type));
        for (const decl of nodes.slice(1)) {
          const [name, , init] = children(decl);
          check(init && !scopes.some(s => s.has(text(name))), "변수 이름과 초기값을 확인하세요.");
          scopes[0].set(text(name), convert(type, evaluate(init)));
        }
        return;
      }
      case "Identifier": return lookup(text(n)).get(text(n));
      case "IntegerLiteral": check(/^\d+$/.test(text(n))); return integer(Number(text(n)));
      case "FloatingPointLiteral": check(!Number.isNaN(Number(text(n)))); return value("double", Number(text(n)));
      case "StringLiteral": return value("String", JSON.parse(text(n)));
      case "BooleanLiteral": return bool(text(n) === "true");
      case "ArrayInitializer": return value("int[]", nodes.map(child => convert("int", evaluate(child)).data));
      case "ArrayAccess": {
        const array = convert("int[]", evaluate(a)).data, i = convert("int", evaluate(b)).data;
        check(i >= 0 && i < array.length, "배열 범위를 벗어났습니다.");
        return integer(array[i]);
      }
      case "FieldAccess": check(text(b) === "length"); return integer(convert("int[]", evaluate(a)).data.length);
      case "ParenthesizedExpression":
      case "ExpressionStatement": return run(a);
      case "UnaryExpression":
        if (text(a) === "!") return bool(!condition(b));
        check(text(a) === "-");
        return binary(integer(0), "-", evaluate(b));
      case "BinaryExpression":
        if (text(b) === "&&") return bool(condition(a) && condition(c));
        if (text(b) === "||") return bool(condition(a) || condition(c));
        return binary(evaluate(a), text(b), evaluate(c));
      case "AssignmentExpression":
      case "UpdateExpression": {
        check(a.name === "Identifier");
        const name = text(a), scope = lookup(name), old = scope.get(name);
        const op = text(b), rhs = c ? evaluate(c) : integer(1);
        check(old);
        const next = convert(old.type, op === "=" ? rhs : binary(old, op[0], rhs));
        scope.set(name, next);
        return c ? next : old;
      }
      case "IfStatement": return condition(b) ? run(c) : other && run(other);
      case "BreakStatement": return stop;
      case "WhileStatement":
        while (condition(b)) if (run(c) === stop) break;
        return;
      case "ForStatement": {
        const [init, test, step] = children(b);
        check(init && test && step && children(b).length === 3);
        scopes.unshift(new Map());
        for (run(init); condition(test); run(step)) if (run(c) === stop) break;
        scopes.shift();
        return;
      }
      case "EnhancedForStatement": {
        const [type, name, list] = children(b);
        check(text(type) === "int");
        for (const item of convert("int[]", evaluate(list)).data) {
          scopes.unshift(new Map([[text(name), integer(item)]]));
          const result = run(c);
          scopes.shift();
          if (result === stop) break;
        }
        return;
      }
      case "MethodInvocation": {
        check(text(a) === "System.out" && ["print", "println"].includes(text(b)),
          "System.out.print와 println만 지원합니다.");
        const args = children(c);
        check(args.length <= 1);
        if (args.length) output += display(evaluate(args[0]));
        if (text(b) === "println") output += "\n";
        check(output.length <= 8192, "출력 제한을 초과했습니다.");
        return;
      }
      default: throw new Error("지원하지 않는 Java 구문 · " + text(n).slice(0, 50));
    }
  }
  const block = method.getChild("Block");
  check(block);
  run(block);
  return output.replace(/\n$/, "");
}
