import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, beforeEach, afterEach, vi } from "vitest";
import Login from "./Login.jsx";
import { API_URL } from "../lib/api.js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient();

function renderWithProviders(ui) {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        {ui}
      </QueryClientProvider>
    </MemoryRouter>
  );
}

const sinSesion = () => Promise.resolve({ ok: false, status: 401, json: async () => ({}) });

beforeEach(() => {
  localStorage.clear();
  // El guard de sesión consulta /auth/me/ al montar: por defecto, sin sesión.
  global.fetch = vi.fn().mockImplementation(sinSesion);
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("renderiza formulario de login con campos requeridos", () => {
  renderWithProviders(<Login />);
  expect(screen.getByLabelText("Correo")).toBeInTheDocument();
  expect(screen.getByLabelText("Contraseña")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /entrar/i })).toBeInTheDocument();
});

test("hace POST a /api/auth/login/ y no guarda tokens (cookies HttpOnly)", async () => {
  global.fetch.mockImplementation((url) =>
    String(url).includes("/auth/login/")
      ? Promise.resolve({ ok: true, json: async () => ({ detalle: "Sesión iniciada." }) })
      : sinSesion()
  );

  renderWithProviders(<Login />);

  fireEvent.change(screen.getByLabelText("Correo"), {
    target: { value: "test@test.com" },
  });
  fireEvent.change(screen.getByLabelText("Contraseña"), {
    target: { value: "Password123" },
  });
  fireEvent.click(screen.getByRole("button", { name: /entrar/i }));

  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalledWith(
      `${API_URL}/auth/login/`,
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: "test@test.com", contrasena: "Password123" }),
      })
    );
  });

  // La sesión vive en cookies HttpOnly: nada sensible queda en localStorage.
  expect(localStorage.getItem("access")).toBeNull();
  expect(localStorage.getItem("refresh")).toBeNull();
});

test("muestra error si credenciales inválidas", async () => {
  global.fetch.mockImplementation((url) =>
    String(url).includes("/auth/login/")
      ? Promise.resolve({ ok: false, json: async () => ({ detalle: "Credenciales inválidas." }) })
      : sinSesion()
  );

  renderWithProviders(<Login />);

  fireEvent.change(screen.getByLabelText("Correo"), {
    target: { value: "test@test.com" },
  });
  fireEvent.change(screen.getByLabelText("Contraseña"), {
    target: { value: "wrong" },
  });
  fireEvent.click(screen.getByRole("button", { name: /entrar/i }));

  await waitFor(() => {
    expect(screen.getByRole("alert")).toHaveTextContent("Credenciales inválidas.");
  });
});