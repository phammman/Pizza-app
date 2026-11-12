import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { syncSocketAuth } from "./services/socket.js";

const localClientOrigins = new Set(
  [5173, 5174, 5175, 5176].map((port) => `http://localhost:${port}`),
);
const configuredClientOrigin = import.meta.env.VITE_CLIENT_ORIGIN
  ? new URL(import.meta.env.VITE_CLIENT_ORIGIN).origin
  : null;

async function initializeAdminApp() {
  if (window.opener) {
    await new Promise((resolve) => {
      const timeout = window.setTimeout(() => {
        window.removeEventListener("message", receiveHandoff);
        resolve();
      }, 10000);

      const receiveHandoff = (event) => {
        const { type, token, user } = event.data || {};
        if (
          (event.origin !== configuredClientOrigin &&
            !localClientOrigins.has(event.origin)) ||
          event.source !== window.opener ||
          type !== "admin-auth-handoff" ||
          typeof token !== "string" ||
          !user ||
          !["admin", "manager", "staff"].includes(user.role)
        ) {
          return;
        }

        localStorage.setItem("token", token);
        localStorage.setItem("user", JSON.stringify(user));
        event.source.postMessage(
          { type: "admin-auth-handoff-complete" },
          event.origin,
        );
        window.clearTimeout(timeout);
        window.removeEventListener("message", receiveHandoff);
        resolve();
      };

      window.addEventListener("message", receiveHandoff);
      // This request contains no credentials; the reply is origin- and window-validated.
      window.opener.postMessage(
        { type: "admin-auth-handoff-request" },
        "*",
      );
    });
  }

  syncSocketAuth();
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

initializeAdminApp();
