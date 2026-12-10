import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import ActividadHeatmap from "./ActividadHeatmap.jsx";

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

describe("ActividadHeatmap", () => {
  it("suma los contratos de la ventana y expone el total accesible", () => {
    const hoy = new Date();
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);

    render(
      <ActividadHeatmap
        datos={[
          { fecha: iso(hoy), total: 3 },
          { fecha: iso(ayer), total: 2 },
        ]}
        dias={30}
      />,
    );

    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /5 contratos en los últimos 30 días/i })).toBeInTheDocument();
    expect(screen.getByText(/día más activo/i)).toBeInTheDocument();
  });

  it("con datos vacíos muestra 0 y no rompe", () => {
    render(<ActividadHeatmap datos={[]} dias={30} />);
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.queryByText(/día más activo/i)).not.toBeInTheDocument();
  });
});
