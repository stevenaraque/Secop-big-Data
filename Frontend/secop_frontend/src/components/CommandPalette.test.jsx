import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import CommandPalette from "./CommandPalette.jsx";

function items() {
  return [
    { id: "sec-resumen", label: "Resumen", grupo: "Principal", onSelect: vi.fn() },
    { id: "depto-boyaca", label: "Boyacá", grupo: "Departamento", detalle: "12 contratos", onSelect: vi.fn() },
    { id: "acc-exportar", label: "Exportar CSV", grupo: "Acciones", onSelect: vi.fn() },
  ];
}

describe("CommandPalette", () => {
  it("no renderiza nada si está cerrada", () => {
    const { container } = render(<CommandPalette abierto={false} onCerrar={() => {}} items={items()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("filtra sin acentos y elige con teclado", () => {
    const lista = items();
    const onCerrar = vi.fn();
    render(<CommandPalette abierto onCerrar={onCerrar} items={lista} />);

    const input = screen.getByRole("textbox", { name: "Buscar" });
    fireEvent.change(input, { target: { value: "boyaca" } });

    expect(screen.getByRole("option", { name: /boyacá/i })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /exportar csv/i })).not.toBeInTheDocument();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(lista[1].onSelect).toHaveBeenCalledTimes(1);
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it("esc cierra la paleta", () => {
    const onCerrar = vi.fn();
    render(<CommandPalette abierto onCerrar={onCerrar} items={items()} />);
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Buscar" }), { key: "Escape" });
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });
});
