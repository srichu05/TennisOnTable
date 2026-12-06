import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/clerk-react";
import App from "./App.tsx";
import "./index.css";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const isValidKey =
  typeof PUBLISHABLE_KEY === "string" &&
  PUBLISHABLE_KEY.trim().length > 0 &&
  PUBLISHABLE_KEY !== "your_clerk_publishable_key";

function MissingClerkConfig() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="max-w-md w-full rounded-xl border bg-card p-6 shadow-sm space-y-3 text-center">
        <h1 className="text-xl font-bold">Clerk Configuration Required</h1>
        <p className="text-sm text-muted-foreground">
          Set <code className="px-1.5 py-0.5 rounded bg-muted">VITE_CLERK_PUBLISHABLE_KEY</code> in your
          frontend <code className="px-1.5 py-0.5 rounded bg-muted">.env</code> file and restart the dev server.
        </p>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  isValidKey ? (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/login">
      <App />
    </ClerkProvider>
  ) : (
    <MissingClerkConfig />
  )
);
