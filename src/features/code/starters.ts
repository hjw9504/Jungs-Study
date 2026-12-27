function starter(before: string, after: string) {
  return {source: before + after, cursor: before.length};
}

export const starters = {
  Java: starter(
    "// 코드를 입력하고 실행 또는 Ctrl+Enter를 입력해주세요.\npublic class Main {\n    public static void main(String[] args) {\n        ",
    "\n    }\n}"
  ),
  JavaScript: starter(
    "// 코드를 입력하고 실행 또는 Ctrl+Enter를 입력해주세요.\nfunction main() {\n  ",
    "\n}\n\nmain();"
  ),
};
