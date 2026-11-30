import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/fonts.css";
import "./styles/costume.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element #root not found");
}
const root = createRoot(container);
if (globalThis.matchMedia("(hover: none) and (pointer: coarse)").matches) {
  const { DesktopNotice } = await import("./features/title/desktop-notice");
  root.render(<StrictMode><DesktopNotice /></StrictMode>);
} else {
  const { App } = await import("./app");
  root.render(<StrictMode><div className="desktop-stage"><App /></div></StrictMode>);
}