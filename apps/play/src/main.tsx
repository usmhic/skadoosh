import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/geist";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { sound } from "./lib/sound";
import "./styles.css";

// Browsers only allow sound after a touch or key press; the first one switches it on.
sound.listenForUnlock();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
