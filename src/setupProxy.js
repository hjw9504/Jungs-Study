const { createProxyMiddleware } = require("http-proxy-middleware");
const tabs = require("./app/tabs.json");
const routes = new Set(["/", "/login", ...tabs.map(tab => tab.path)]);

const isRoute = path => routes.has(path) || /^\/code\/[a-z0-9-]+$/.test(path) || /^\/(interview|glossary|memo)\/[1-9]\d*$/.test(path) ||
  /^\/(?:glossary\/)?(?:start|algo|cs|jvm|net|db|spring|test|auth|cache|msg|k8s|obs|ops|msa|arch|ai|practice|frontend|matrix)(?:\/[1-9]\d*)?$/.test(path) ||
  /^\/part\/[a-z0-9-]+(?:\/[1-9]\d*)?$/.test(path) ||
  /^\/(interview|glossary|memo)\/part\/[a-z0-9-]+$/.test(path);

module.exports = (app) => {
  const production = "https://jungs-auth.dev";
  const target = (process.env.STUDY_API_TARGET || production).replace(/\/+$/, "");
  app.use(
    "/api",
    createProxyMiddleware({
      target,
      changeOrigin: true,
      // Production serves /api directly. Custom backend URLs provide their own base path.
      ...(target !== production && { pathRewrite: { "^/api": "" } }),
    })
  );

  // Run before the development server rewrites unknown HTML paths to index.html.
  app.use((req, res, next) => {
    if (!["GET", "HEAD"].includes(req.method) || !req.accepts("html")) return next();
    const path = req.path;
    if (isRoute(path) || /^\/(?:static\/|api(?:\/|$)|idp\/result(?:\/|$)|ws$|__|[^/]+\.(?:svg|css|html|js|json|txt|ico)$)/.test(path)) return next();
    const trimmed = path.slice(0, -1);
    if (path.endsWith("/") && isRoute(trimmed))
      return res.redirect(302, trimmed + req.url.slice(path.length));
    // Deliver the compiled entry point with an HTTP error, keeping the requested URL.
    res.status(404);
    req.url = "/index.html";
    return next();
  });
};
