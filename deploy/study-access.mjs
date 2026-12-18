// Nginx njs handler for the private React chunks.
async function authorize(r) {
  r.headersOut["Cache-Control"] = "private, no-store";
  if (!r.variables.cookie_accessToken) return r.return(401);
  try {
    const res = await r.subrequest("/_study_verify", { method: "POST", body: "{}" });
    if (res.status === 401 || res.status === 403) return r.return(401);
    if (res.status !== 200) return r.return(503);
    const result = JSON.parse(res.responseText);
    if (result.error_code !== 0 || result.result_data === false) return r.return(401);
    r.internalRedirect("@study_content");
  } catch {
    r.return(503);
  }
}

export default { authorize };
