import assert from "node:assert/strict";
import test from "node:test";
import study from "./study-access.mjs";

for (const [token, status, responseText, expected] of [
  ["", 200, '{"error_code":0}', 401],
  ["invalid", 200, '{"error_code":1}', 401],
  ["invalid", 200, '{"error_code":0,"result_data":false}', 401],
  ["expired", 403, "", 401],
  ["token", 500, "", 503],
  ["token", 200, "bad response", 503],
  ["token", 200, '{"error_code":0}', "@study_content"],
]) {
  test("authorize " + status + " " + responseText + " -> " + expected, async () => {
    const request = {
      variables: { cookie_accessToken: token },
      headersOut: {},
      subrequest: async () => ({ status, responseText }),
      return(code) { this.result = code; },
      internalRedirect(route) { this.result = route; },
    };
    await study.authorize(request);
    assert.equal(request.result, expected);
    assert.equal(request.headersOut["Cache-Control"], "private, no-store");
  });
}
