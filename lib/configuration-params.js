export const SHARE_COLOR_PARAM = "cor";
export const SHARE_QUANTITY_PARAM = "quantidade";

/** Opções comuns aos links de compartilhamento e edição. As medidas ficam em mm. */
export function buildConfigurationParams({ format, values = {}, color, defaultColor, quantity }) {
  const params = new URLSearchParams();

  if (format?.slug) {
    params.set("formato", format.slug);
  }

  for (const parameter of format?.parameters || []) {
    if (parameter.fixed) continue;
    const value = values[parameter.key];

    if (parameter.type === "boolean") {
      params.set(parameter.key, isOptionEnabled(value) ? "1" : "0");
      continue;
    }

    if (parameter.dependsOn && !isOptionEnabled(values[parameter.dependsOn])) {
      continue;
    }

    if (value !== undefined && value !== null && value !== "" && Number.isFinite(Number(value))) {
      params.set(parameter.key, String(value));
    }
  }

  if (color && color !== defaultColor) {
    params.set(SHARE_COLOR_PARAM, color);
  }

  const wholeQuantity = Math.trunc(Number(quantity));
  if (Number.isFinite(wholeQuantity) && wholeQuantity > 1) {
    params.set(SHARE_QUANTITY_PARAM, String(wholeQuantity));
  }

  return params;
}

export function isOptionEnabled(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}
