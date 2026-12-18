const { createProxyMiddleware } = require("http-proxy-middleware");
module.exports = (app) =>
  app.use(
    "/api",
    createProxyMiddleware({
      target: process.env.STUDY_API_TARGET || "https://jungs-auth.dev/api",
      changeOrigin: true,
      pathRewrite: { "^/api": "" },
    })
  );
