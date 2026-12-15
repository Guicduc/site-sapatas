import { MILLIMETERS_PER_INCH, parseFlexibleNumber } from "./measurement-units.js";
import { validateManufacturingConstraints } from "./product-constraints.js";

export function inchToMm(inches) {
  return Math.round(inches * MILLIMETERS_PER_INCH * 100) / 100;
}

// A ordem comercial do oblongo é altura x largura. O configurador usa X para a largura.
export function innerSpanText(format, values) {
  const inner = (size) => (size - 2 * values.paredeTubo).toLocaleString("pt-BR", {
    maximumFractionDigits: 2
  });
  if (values.diametroBase != null) return `${inner(values.diametroBase)} mm de diâmetro`;
  const { tamanhoBaseX: x, tamanhoBaseY: y } = values;
  const sides = format.slug === "oblongo" ? [y, x] : [x, y];
  return `${sides.map(inner).join(" x ")} mm`;
}

export function calculateTubeFit(format, inputs) {
  const values = {};
  for (const { key, label, min, max } of format.parameters) {
    const raw = inputs[key]?.trim();
    if (!raw) {
      // A conversão de polegadas não depende da espessura da parede.
      return values.diametroBase ? { diameter: values.diametroBase } : null;
    }
    // Uma fração de diâmetro sem sufixo, como 7/8, é uma medida comercial em polegadas.
    const inches = key === "diametroBase" && !/mm$/i.test(raw) &&
      (/["″]$|pol$/i.test(raw) || raw.includes("/"));
    if (!inches && !/^(?:\d+|\d*[.,]\d{1,2})\s*(?:mm)?$/i.test(raw)) {
      return { error: `Informe ${label.toLowerCase()} em milímetros, com até duas casas decimais.` };
    }
    const value = inches
      ? inchToMm(parseFlexibleNumber(raw.replace(/″$/, '"')))
      : Number(raw.replace(/mm$/i, "").replace(",", "."));
    if (!Number.isFinite(value) || value < min || value > max) {
      return { error: `${label} deve ficar entre ${min.toLocaleString("pt-BR")} e ${max.toLocaleString("pt-BR")} mm.` };
    }
    values[key] = value;
  }

  if (format.slug === "oblongo" && values.tamanhoBaseY >= values.tamanhoBaseX) {
    return { error: "No tubo oblongo, informe o lado maior na largura e o menor na altura." };
  }
  if (validateManufacturingConstraints(format, values).length) {
    return { error: `A ponteira precisa de pelo menos ${format.manufacturing.tubeInnerSpan.minimumMm} mm de vão interno. Confira as medidas do tubo.` };
  }
  return { values, diameter: values.diametroBase, span: innerSpanText(format, values) };
}
