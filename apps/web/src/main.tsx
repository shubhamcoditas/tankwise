import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@coditas-ai/sunset-ui/styles.css";
import "@coditas-ai/sunset-ui/base.css";
import "./app.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
