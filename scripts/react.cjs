const path = require("node:path");

const [command] = process.argv.splice(2, 1);
const modes = { start: "development", build: "production", test: "test" };
if (!Object.hasOwn(modes, command)) throw new Error("Unknown React command");

// react-scripts reads NODE_ENV when it first loads paths. Keep its dotenv
// precedence and variable expansion, changing only the base file location.
process.env.NODE_ENV = modes[command];
const paths = require("react-scripts/config/paths");
paths.dotenv = path.join(paths.appPath, "env", ".env");
require(`react-scripts/scripts/${command}`);
