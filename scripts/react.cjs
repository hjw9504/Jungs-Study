const path = require("node:path");

const [command] = process.argv.splice(2, 1);
const modes = { start: "development", build: "production", test: "test" };
if (!Object.hasOwn(modes, command)) throw new Error("Unknown React command");

// react-scripts reads NODE_ENV when it first loads paths. Keep its dotenv
// precedence and variable expansion, changing only the base file location.
process.env.NODE_ENV = modes[command];
const paths = require("react-scripts/config/paths");
paths.dotenv = path.join(paths.appPath, "env", ".env");
// Monaco 0.58 vendors DOMPurify in its ESM tree. The npm override alone
// does not replace that file. Use the patched package for both builds.
if (command !== "test") {
  require("react-scripts/config/env");
  const file = require.resolve("react-scripts/config/webpack.config");
  const createConfig = require(file);
  require.cache[file].exports = (...args) => {
    const config = createConfig(...args);
    config.resolve.alias["./dompurify/dompurify.js$"] = require.resolve("dompurify");
    return config;
  };
}
require(`react-scripts/scripts/${command}`);
