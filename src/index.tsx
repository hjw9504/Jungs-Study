import {createRoot} from "react-dom/client";
import App from "./app/App";
import {routeAt} from "./app/routes";
import CatalogLoader from "./features/study/CatalogLoader";

const container = document.getElementById("root");
if (!container) throw Error("Missing root element");
const root = createRoot(container);
const start = () => root.render(<App />);

// Resolve numeric aliases before auth normalizes the URL. Other screens can
// start independently and request the catalog on their first study visit.
const route = routeAt(window.location.pathname);
if (route?.public && /\/[1-9]\d*\/?$/.test(window.location.pathname)) {
  root.render(<CatalogLoader onReady={start} />);
} else {
  start();
}
