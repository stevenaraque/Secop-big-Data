import { describe, expect, it } from "vitest";
import { dineroCorto, dineroExacto } from "./formato.js";

describe("dineroCorto", () => {
  it("compacta desde un billón para que no se desborde la tarjeta", () => {
    expect(dineroCorto(1.5e12)).toBe("$1,5 billones");
    expect(dineroCorto(1.234e12)).toBe("$1,23 billones");
  });

  it("muestra el valor completo con separador de miles por debajo de un billón", () => {
    expect(dineroCorto(1234567)).toBe("$1.234.567");
    expect(dineroCorto(999)).toBe("$999");
  });

  it("tolera null, undefined y valores no numéricos", () => {
    expect(dineroCorto(null)).toBe("$0");
    expect(dineroCorto(undefined)).toBe("$0");
    expect(dineroCorto("no es número")).toBe("$0");
    expect(dineroCorto(Infinity)).toBe("$0");
  });
});

describe("dineroExacto", () => {
  it("conserva centavos y el sufijo COP para el tooltip", () => {
    expect(dineroExacto(1234.5)).toBe("$1.234,5 COP");
    expect(dineroExacto(0)).toBe("$0 COP");
  });

  it("tolera null y valores no finitos", () => {
    expect(dineroExacto(null)).toBe("$0 COP");
    expect(dineroExacto(NaN)).toBe("$0 COP");
  });
});
