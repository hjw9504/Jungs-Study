const { createProxyMiddleware } = require("http-proxy-middleware");
const tabs = require("./app/tabs.json");
const routes = new Set(["/login", ...tabs.map(tab => tab.path)]);

module.exports = (app) => {
  app.use(
    "/api",
    createProxyMiddleware({
      target: process.env.STUDY_API_TARGET || "https://jungs-auth.dev/api",
      changeOrigin: true,
      pathRewrite: { "^/api": "" },
    })
  );

  // Run before the development server rewrites unknown HTML paths to index.html.
  app.use((req, res, next) => {
    if (!["GET", "HEAD"].includes(req.method) || !req.accepts("html")) return next();
    const path = req.path;
    if (routes.has(path) || /^\/(?:static\/|api(?:\/|$)|idp\/result(?:\/|$)|ws$|__|[^/]+\.(?:svg|css|html|js|json|txt|ico)$)/.test(path)) return next();
    const trimmed = path.slice(0, -1);
    if (path.endsWith("/") && routes.has(trimmed))
      return res.redirect(302, trimmed + req.url.slice(path.length));
    // Deliver the compiled entry point with an HTTP error, keeping the requested URL.
    res.status(404);
    req.url = "/index.html";
    return next();
  });
};
