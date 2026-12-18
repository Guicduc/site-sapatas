export function calculateTubeInnerSpanMm(format, values = {}) {
  const constraint = format?.manufacturing?.tubeInnerSpan;

  if (!constraint) {
    return null;
  }

  const wallRaw = values[constraint.wallThicknessKey];
  if (wallRaw === "" || wallRaw === null || wallRaw === undefined) {
    return null;
  }

  const wallThickness = Number(wallRaw);
  const spans = constraint.sizeKeys.map((key) => {
    const sizeRaw = values[key];
    if (sizeRaw === "" || sizeRaw === null || sizeRaw === undefined) {
      return Number.NaN;
    }
    const size = Number(sizeRaw);
    const offset = Number(constraint.sizeOffsetsMm?.[key] || 0);
    return size + offset - wallThickness * 2;
  });

  if (!Number.isFinite(wallThickness) || spans.some((span) => !Number.isFinite(span))) {
    return null;
  }

  return Math.min(...spans);
}

export function validateManufacturingConstraints(format, values = {}) {
  const pinIssues = validatePinPlacement(format, values);
  const issues = validateScrewAndTubeConstraints(format, values);
  for (const parameter of format?.parameters || []) {
    if (parameter.unit !== "un" || (parameter.dependsOn && !values?.[parameter.dependsOn])) continue;
    const count = Number(values?.[parameter.key]);
    if (Number.isFinite(count) && !Number.isInteger(count)) {
      issues.push(`Informe um número inteiro para ${parameter.label}.`);
    }
  }
  return [...pinIssues, ...issues];
}

// Pinos de encaixe no fundo de um canal (sapata treno): a farpa precisa caber dentro do tubo e,
// com mais de um pino, sobra uma distancia minima entre eles. Os pinos ficam igualmente
// espacados no comprimento (1 pino no centro; 2 pinos em 1/3 e 2/3).
export function validatePinPlacement(format, values = {}) {
  const rule = format?.manufacturing?.pinPlacement;

  if (!rule || !isToggleEnabled(format, values, rule.toggleKey)) {
    return [];
  }

  const count = readNumber(values[rule.countKey]);
  const diameter = readNumber(values[rule.diameterKey]);
  const tubeWidth = readNumber(values[rule.tubeWidthKey]);
  const length = readNumber(values[rule.lengthKey]);
  const barbExtra = Number(rule.barbExtraMm || 0);
  const maxTubeWall = Number(rule.maxTubeWallMm || 0);
  const minPinGap = Number(rule.minPinGapMm || 0);
  const issues = [];

  if (diameter !== null && tubeWidth !== null &&
    diameter + barbExtra > tubeWidth - maxTubeWall * 2 + CONSTRAINT_TOLERANCE_MM) {
    const minimumWidth = roundUpToStep(diameter + barbExtra + maxTubeWall * 2, parameterStep(format, rule.tubeWidthKey));
    const maximumDiameter = roundDownToStep(tubeWidth - maxTubeWall * 2 - barbExtra, parameterStep(format, rule.diameterKey));
    const diameterMin = parameterMin(format, rule.diameterKey);
    const fixes = [`aumente a medida ${quotedLabel(format, rule.tubeWidthKey)} para pelo menos ${formatMm(minimumWidth)} mm`];
    if (diameterMin === null || maximumDiameter + CONSTRAINT_TOLERANCE_MM >= diameterMin) {
      fixes.push(`reduza a medida ${quotedLabel(format, rule.diameterKey)} para até ${formatMm(maximumDiameter)} mm`);
    }
    issues.push(
      `O pino de Ø${formatMm(diameter)} mm tem farpa de ${formatMm(diameter + barbExtra)} mm e não cabe dentro de um tubo de ${formatMm(tubeWidth)} mm de largura com parede de até ${formatMm(maxTubeWall)} mm. ${capitalize(joinOptions(fixes))}.`
    );
  }

  if (count !== null && count >= 2 && diameter !== null && length !== null &&
    length / (count + 1) + CONSTRAINT_TOLERANCE_MM < diameter + minPinGap) {
    const minimumLength = roundUpToStep((diameter + minPinGap) * (count + 1), parameterStep(format, rule.lengthKey));
    const maximumDiameter = roundDownToStep(length / (count + 1) - minPinGap, parameterStep(format, rule.diameterKey));
    const lengthMax = parameterMax(format, rule.lengthKey);
    const diameterMin = parameterMin(format, rule.diameterKey);
    const fixes = [];
    if (lengthMax === null || minimumLength <= lengthMax + CONSTRAINT_TOLERANCE_MM) {
      fixes.push(`aumente a medida ${quotedLabel(format, rule.lengthKey)} para pelo menos ${formatMm(minimumLength)} mm`);
    }
    if (diameterMin === null || maximumDiameter + CONSTRAINT_TOLERANCE_MM >= diameterMin) {
      fixes.push(`reduza a medida ${quotedLabel(format, rule.diameterKey)} para até ${formatMm(maximumDiameter)} mm`);
    }
    fixes.push(`use ${count - 1 === 1 ? "1 pino" : `${count - 1} pinos`}`);
    issues.push(
      `Com ${count} pinos de Ø${formatMm(diameter)} mm, uma sapata de ${formatMm(length)} mm deixa menos de ${formatMm(minPinGap)} mm entre os pinos. ${capitalize(joinOptions(fixes))}.`
    );
  }

  return issues;
}

function validateScrewAndTubeConstraints(format, values) {
  const screwIssues = [];
  const screw = format?.manufacturing?.screwClearance;

  if (screw) {
    const screwDiameterRaw = values[screw.screwDiameterKey];
    const screwDiameter = Number(
      screwDiameterRaw === "" || screwDiameterRaw === null || screwDiameterRaw === undefined
        ? screw.defaultScrewDiameterMm
        : screwDiameterRaw
    );
    const countersinkDiameter = screwDiameter * Number(screw.countersinkDiameterFactor || 1);
    const minimumWall = Number(screw.minimumWallMm || 0);
    const minimumSize = countersinkDiameter + minimumWall * 2;
    const sizes = screw.sizeKeys.map((key) => Number(values[key]));

    if (Number.isFinite(minimumSize) && sizes.some((size) => Number.isFinite(size) && size + 0.0001 < minimumSize)) {
      screwIssues.push(
        `A base precisa ter ao menos ${minimumSize} mm para manter ${minimumWall} mm de material ao redor do rebaixo do parafuso.`
      );
    }
  }

  const constraint = format?.manufacturing?.tubeInnerSpan;

  if (!constraint) {
    return screwIssues;
  }

  const innerSpan = calculateTubeInnerSpanMm(format, values);
  const minimum = Number(constraint.minimumMm || 0);

  if (innerSpan === null || innerSpan + 0.0001 >= minimum) {
    return screwIssues;
  }

  return [
    `A combinação entre tamanho e parede deixa menos de ${minimum} mm para o encaixe interno. Aumente o menor tamanho ou reduza a parede do tubo.`
  ];
}

export function isManufacturableConfiguration(format, values = {}) {
  return validateManufacturingConstraints(format, values).length === 0;
}

const CONSTRAINT_TOLERANCE_MM = 0.0001;

function isToggleEnabled(format, values, key) {
  if (!key) return true;
  const raw = values?.[key] ?? format?.parameters?.find((parameter) => parameter.key === key)?.defaultValue;
  return raw === true || raw === 1 || raw === "1" || raw === "true";
}

function readNumber(raw) {
  if (raw === "" || raw === null || raw === undefined) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function findParameter(format, key) {
  return format?.parameters?.find((parameter) => parameter.key === key);
}

function parameterStep(format, key) {
  return Number(findParameter(format, key)?.step) || 0.1;
}

function parameterMin(format, key) {
  return readNumber(findParameter(format, key)?.min);
}

function parameterMax(format, key) {
  return readNumber(findParameter(format, key)?.max);
}

function quotedLabel(format, key) {
  return `“${findParameter(format, key)?.label || key}”`;
}

function stepDecimals(step) {
  const text = String(step);
  return text.includes(".") ? text.split(".")[1].length : 0;
}

function roundUpToStep(value, step) {
  return Number((Math.ceil(value / step - 1e-6) * step).toFixed(stepDecimals(step)));
}

function roundDownToStep(value, step) {
  return Number((Math.floor(value / step + 1e-6) * step).toFixed(stepDecimals(step)));
}

function formatMm(value) {
  return String(Number(Number(value).toFixed(2))).replace(".", ",");
}

function joinOptions(options) {
  if (options.length <= 1) return options[0] || "";
  return `${options.slice(0, -1).join(", ")} ou ${options[options.length - 1]}`;
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
