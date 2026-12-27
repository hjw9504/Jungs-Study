import { createRoot } from "react-dom/client";
import App from "./app/App";
const root = document.getElementById("root");
if (!root) throw Error("Missing root element");
createRoot(root).render(<App />);
