import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, beforeEach, afterEach, vi } from "vitest";
import Registro from "./Registro.jsx";
import { API_URL } from "../lib/api.js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient();

function renderWithProviders(ui) {
  return render(<MemoryRouter><QueryClientProvider client={queryClient}>{ui}</QueryClientProvider></MemoryRouter>);
}

const sinSesion = () => Promise.resolve({ ok: false, status: 401, json: async () => ({}) });
// El guard de sesión consulta /auth/me/ al montar: se ignoran sus llamadas.
const sinPostARegistro = () =>
  expect(global.fetch.mock.calls.some(([u]) => String(u).includes("/auth/register/"))).toBe(false);

beforeEach(() => {
  localStorage.clear();
  global.fetch = vi.fn().mockImplementation(sinSesion);
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("renderiza formulario de registro con 4 campos requeridos", async () => {
  renderWithProviders(<Registro />);
  // espera a que pase el checked loader (P0-1)
  await waitFor(() => expect(screen.getByLabelText("Nombre de usuario")).toBeInTheDocument());
  expect(screen.getByLabelText("Correo")).toBeInTheDocument();
  expect(screen.getByLabelText("Contraseña")).toBeInTheDocument();
  expect(screen.getByLabelText("Confirmar contraseña")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /crear cuenta/i })).toBeInTheDocument();
});

test("valida contraseñas no coinciden sin hacer POST", async () => {
  renderWithProviders(<Registro />);
  await waitFor(() => expect(screen.getByLabelText("Nombre de usuario")).toBeInTheDocument());

  fireEvent.change(screen.getByLabelText("Nombre de usuario"), { target: { value: "andina_sas" } });
  fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "test@empresa.com" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "Test1234A" } });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), { target: { value: "Otra1234A" } });
  fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

  await waitFor(() => {
    expect(screen.getAllByRole("alert")[0]).toHaveTextContent("Las contraseñas no coinciden");
  });
  sinPostARegistro();
});

test("hace POST a /api/auth/register/ y muestra ok al enviar válido", async () => {
  global.fetch.mockImplementation((url) =>
    String(url).includes("/auth/register/")
      ? Promise.resolve({ ok: true, json: async () => ({ detalle: "Si el correo no existía, cuenta creada; si ya existía, se envió notificación a tu email." }) })
      : sinSesion()
  );

  renderWithProviders(<Registro />);
  await waitFor(() => expect(screen.getByLabelText("Nombre de usuario")).toBeInTheDocument());

  fireEvent.change(screen.getByLabelText("Nombre de usuario"), { target: { value: "andina_sas" } });
  fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "test@empresa.com" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "Test1234A" } });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), { target: { value: "Test1234A" } });
  fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalledWith(
      `${API_URL}/auth/register/`,
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre_usuario: "andina_sas", correo: "test@empresa.com", contrasena: "Test1234A" }),
      })
    );
  });

  await waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent(/cuenta creada/i);
  });
});

test("muestra error si correo ya existe", async () => {
  global.fetch.mockImplementation((url) =>
    String(url).includes("/auth/register/")
      ? Promise.resolve({ ok: false, json: async () => ({ correo: ["El correo ya está registrado."] }) })
      : sinSesion()
  );

  renderWithProviders(<Registro />);
  await waitFor(() => expect(screen.getByLabelText("Nombre de usuario")).toBeInTheDocument());

  fireEvent.change(screen.getByLabelText("Nombre de usuario"), { target: { value: "andina_sas" } });
  fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "duplicado@empresa.com" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "Test1234A" } });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), { target: { value: "Test1234A" } });
  fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

  await waitFor(() => {
    expect(screen.getAllByRole("alert")[0]).toHaveTextContent("El correo ya está registrado");
  });
});

test("P1-3: rechaza común Password1 sin hacer POST", async () => {
  renderWithProviders(<Registro />);
  await waitFor(() => expect(screen.getByLabelText("Nombre de usuario")).toBeInTheDocument());

  fireEvent.change(screen.getByLabelText("Nombre de usuario"), { target: { value: "usuario_nuevo" } });
  fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "nuevo@empresa.com" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "Password1" } });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), { target: { value: "Password1" } });
  fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

  await waitFor(() => {
    expect(screen.getAllByRole("alert")[0]).toHaveTextContent("demasiado común");
  });
  sinPostARegistro();
});

test("P1-3: rechaza similar al usuario sin hacer POST", async () => {
  renderWithProviders(<Registro />);
  await waitFor(() => expect(screen.getByLabelText("Nombre de usuario")).toBeInTheDocument());

  fireEvent.change(screen.getByLabelText("Nombre de usuario"), { target: { value: "andina_sas" } });
  fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "otro@empresa.com" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "Andina_sas9X" } });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), { target: { value: "Andina_sas9X" } });
  fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

  await waitFor(() => {
    expect(screen.getAllByRole("alert")[0]).toHaveTextContent("demasiado similar");
  });
  sinPostARegistro();
});

test("P1-1: muestra mensaje 429 sin colgarse", async () => {
  global.fetch.mockImplementation((url) =>
    String(url).includes("/auth/register/")
      ? Promise.resolve({ ok: false, status: 429, json: async () => ({ detalle: "throttled" }) })
      : sinSesion()
  );

  renderWithProviders(<Registro />);
  await waitFor(() => expect(screen.getByLabelText("Nombre de usuario")).toBeInTheDocument());

  fireEvent.change(screen.getByLabelText("Nombre de usuario"), { target: { value: "andina_sas" } });
  fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "test@empresa.com" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "Test1234A" } });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), { target: { value: "Test1234A" } });
  fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

  await waitFor(() => {
    expect(screen.getAllByRole("alert")[0]).toHaveTextContent("Demasiados intentos");
  });
});
