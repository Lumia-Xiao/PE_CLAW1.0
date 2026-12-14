import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
import "./theme.css";
import "./workspace.css";
import "./auth.css";
import "./results.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
