import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App.jsx";

const queryClient = new QueryClient({
  defaultOptions: {
    // P0: 1 reintento (no 3) + sin refetch agresivo. Qué: evita tormenta 401 con token expirado 1h.
    // Fix 429: no reintentar en 429 (throttle anon 200/min aún puede saturar con 10 req por clic), deja que TanStack muestre error sin duplicar.
    queries: { retry: (failureCount, error) => (error?.status === 429 ? false : failureCount < 1), refetchOnWindowFocus: false },
  },
});

// El manejo de 401 (refresh single-flight + reintento) vive en authFetch
// (lib/api.js). Antes se parcheaba window.fetch aquí: frágil y global.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
