"use client";

import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";

import { resolveVariant } from "@/lib/client-configurator-data";
import { MEASUREMENT_SYSTEMS, formatMeasurement, getParameterMeasurementSystem } from "@/lib/measurement-units";
import { lineRenderersA, lineSideBySideA } from "@/components/drawings/line-2026-12-a";
import { lineRenderersB, lineSideBySideB } from "@/components/drawings/line-2026-12-b";

export const canvasWidth = 720;
export const canvasHeight = 500;
const viewBox = `0 0 ${canvasWidth} ${canvasHeight}`;
export const viewLabelX = 62;
export const topViewY = 170;
export const baseBottomY = 440;
const MeasurementSystemContext = createContext(MEASUREMENT_SYSTEMS.METRIC);
// Copia decorativa (desenho compacto fixo no mobile): fora da ordem de foco e do leitor de tela.
const DecorativeContext = createContext(false);
// Parametros do formato: cotas de medidas finas continuam em mm no modo imperial.
const ParametersContext = createContext([]);

export function useDecorativeDrawing() {
  return useContext(DecorativeContext);
}
// Cotas horizontais mais curtas que isto levam o texto para fora da seta, sem cobrir o traco.
const SHORT_DIMENSION_LENGTH = 64;
// Desenho compacto: recorte da vista (superior ou frontal) que contem a cota em edicao, na
// mesma escala do desenho inteiro para o texto continuar legivel.
// A altura do recorte acompanha o conteudo da vista (entre o minimo e o maximo abaixo).
const COMPACT_VIEW_HEIGHT = 300;
const COMPACT_MIN_HEIGHT = 190;
const COMPACT_PADDING = 14;
const REGION_SPLIT_Y = 305;
const COMPACT_DEFAULT_BOX = Object.freeze({ y: canvasHeight - COMPACT_VIEW_HEIGHT, height: COMPACT_VIEW_HEIGHT });

const geometryRenderers = Object.freeze({
  "tube-round": TubeRound,
  "tube-round-spherical": TubeRoundSpherical,
  "tube-rect": TubeRect,
  "tube-oblong": TubeOblong,
  "base-round": BaseRound,
  "base-round-screw": BaseRoundScrew,
  "screw-round": BaseRoundScrew,
  "base-oblong": BaseOblong,
  "base-rect": BaseRect,
  "base-rect-screw": BaseRectScrew,
  "screw-square": BaseRectScrew,
  "base-u": BaseU,
  "base-u-rect": BaseURect,
  // Linha 2026-12: renderizadores em components/drawings/line-2026-12-{a,b}.jsx.
  ...lineRenderersA,
  ...lineRenderersB
});
// Vistas lado a lado ficam inteiras no desenho compacto; nas outras, so a vista com a cota ativa.
const SIDE_BY_SIDE_GEOMETRIES = new Set(["base-u", "base-u-rect", "base-oblong", ...lineSideBySideA, ...lineSideBySideB]);

export function getGeometryRenderer(type) {
  return geometryRenderers[type] || null;
}

export function ParametricDrawing({
  format,
  values,
  activeKey,
  measurementSystem = MEASUREMENT_SYSTEMS.METRIC,
  onSelectParameter,
  variant = "full"
}) {
  const type = format.drawingType;
  const GeometryDrawing = getGeometryRenderer(type);
  const compact = variant === "compact";
  const svgRef = useRef(null);
  const [compactBox, setCompactBox] = useState(COMPACT_DEFAULT_BOX);

  useLayoutEffect(() => {
    if (!compact) {
      return;
    }

    try {
      const svg = svgRef.current;
      const geometry = svg?.querySelector(".drawing-geometry");
      if (!geometry) {
        return;
      }

      const boxOf = (element) => {
        const box = element.getBBox();
        return box.width > 0 || box.height > 0 ? box : null;
      };
      const activeCenters = Array.from(svg.querySelectorAll(".dimension.is-active"))
        .map(boxOf)
        .filter(Boolean)
        .map((box) => box.y + box.height / 2);
      const stacked = !SIDE_BY_SIDE_GEOMETRIES.has(type);
      const region = !stacked
        ? "whole"
        : activeCenters.some((center) => center >= REGION_SPLIT_Y) || activeCenters.length === 0
          ? "front"
          : "top";
      const boxes = Array.from(geometry.children)
        .map(boxOf)
        .filter(Boolean)
        .filter((box) => {
          const center = box.y + box.height / 2;
          return region === "whole" || (region === "front" ? center >= REGION_SPLIT_Y : center < REGION_SPLIT_Y);
        });

      if (boxes.length === 0) {
        return;
      }

      let top = Math.min(...boxes.map((box) => box.y)) - COMPACT_PADDING;
      let bottom = Math.max(...boxes.map((box) => box.y + box.height)) + COMPACT_PADDING;

      const titleBoxes = Array.from(geometry.querySelectorAll(".drawing-view-title")).map(boxOf).filter(Boolean);

      // Titulo de vista cortado pela borda de cima: entra inteiro se couber, senao fica de fora.
      titleBoxes
        .filter((box) => box.y < top && box.y + box.height > top)
        .forEach((box) => {
          top = bottom - (box.y - 4) <= COMPACT_VIEW_HEIGHT ? box.y - 4 : box.y + box.height + 2;
        });

      let y = top;
      let height = bottom - top;

      if (height > COMPACT_VIEW_HEIGHT) {
        // Vista maior que o recorte: centraliza na cota em edicao.
        const focus = activeCenters.length > 0
          ? activeCenters.reduce((sum, center) => sum + center, 0) / activeCenters.length
          : (top + bottom) / 2;
        height = COMPACT_VIEW_HEIGHT;
        y = clamp(focus - height / 2, top, bottom - height);
      } else if (height < COMPACT_MIN_HEIGHT) {
        // Pouco conteudo: completa a altura minima para baixo primeiro (acima ficam outras vistas).
        const extra = COMPACT_MIN_HEIGHT - height;
        const below = Math.min(extra, Math.max(0, canvasHeight - bottom));
        y = top - (extra - below);
        height = COMPACT_MIN_HEIGHT;
      }

      y = clamp(y, 0, Math.max(0, canvasHeight - height));

      // Ultima conferencia: nenhum titulo de vista pela metade nas bordas.
      titleBoxes.forEach((box) => {
        if (box.y < y && box.y + box.height > y) {
          const nextY = box.y + box.height + 2;
          height -= nextY - y;
          y = nextY;
        }
        if (box.y < y + height && box.y + box.height > y + height) {
          height = box.y - 2 - y;
        }
      });

      y = Math.round(y);
      height = Math.round(Math.max(height, 120));
      setCompactBox((current) => (current.y === y && current.height === height ? current : { y, height }));
    } catch {
      // getBBox falha em SVG sem layout (ex.: oculto); mantem o recorte anterior.
    }
  }, [compact, type, activeKey, values, measurementSystem]);

  return (
    <MeasurementSystemContext.Provider value={measurementSystem}>
      <DecorativeContext.Provider value={compact}>
      <ParametersContext.Provider value={format.parameters || []}>
      <div className={`drawing-panel${compact ? " drawing-panel--compact" : ""}`}>
        <svg
          ref={svgRef}
          viewBox={compact ? `0 ${compactBox.y} ${canvasWidth} ${compactBox.height}` : viewBox}
          style={compact ? { aspectRatio: `${canvasWidth} / ${compactBox.height}` } : undefined}
          role={compact ? undefined : "img"}
          aria-label={compact ? undefined : `Vista cotada de ${format.name}`}
          focusable="false"
        >
        <defs>
          <pattern id="drawing-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 H 0 V 32" />
          </pattern>
          <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" />
          </marker>
          <pattern id="section-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M 0 0 V 8" />
          </pattern>
        </defs>
        <rect className="drawing-canvas-fill" width={canvasWidth} height={canvasHeight} />
        <path className="drawing-axis" d="M 82 440 H 652 M 132 44 V 472" />
        <circle className="drawing-node" cx="132" cy="440" r="4" />
        <circle className="drawing-node" cx="652" cy="440" r="4" />
        <circle className="drawing-node" cx="132" cy="44" r="4" />
        {GeometryDrawing && (
          <g className="drawing-geometry">
            <GeometryDrawing
              format={format}
              values={values}
              activeKey={activeKey}
              onSelect={onSelectParameter}
            />
          </g>
        )}
        </svg>
      </div>
      </ParametersContext.Provider>
      </DecorativeContext.Provider>
    </MeasurementSystemContext.Provider>
  );
}

function TubeRound({ format, values, activeKey, onSelect }) {
  const baseDiameterValue = Number(values.diametroBase || 28);
  const baseHeightValue = Number(values.alturaBase || 6);
  const neckHeightValue = Number(values.alturaPescoco || 18);
  const wallValue = Number(values.paredeTubo || 1.5);
  const diameter = scaleRangeDimension(baseDiameterValue, {
    maxValue: parameterMax(format, "diametroBase", 150),
    maxSize: 230,
    minSize: 24,
    readableCurve: 40
  });
  const baseHeight = scaleBaseHeight(baseHeightValue);
  const neckHeight = clamp(neckHeightValue * 2.35, 34, 90);
  const wall = clamp(wallValue * 10, 4, Math.max(4, diameter * 0.22));
  const neckDiameter = Math.max(10, diameter - wall * 2);
  const ribWidth = Math.min(7, Math.max(4, wall * 0.55));
  const tubeInnerRadius = Math.max(5, diameter / 2 - wall);
  const innerDetailRadius = Math.max(3, tubeInnerRadius - 12);
  const topCx = 360;
  const topCy = topViewY;
  const frontCx = 360;
  const baseTopY = baseBottomY - baseHeight;
  const neckTopY = baseTopY - neckHeight;
  const baseLeft = frontCx - diameter / 2;
  const baseRight = frontCx + diameter / 2;
  const neckLeft = frontCx - neckDiameter / 2;
  const neckRight = frontCx + neckDiameter / 2;
  const bottomRadius = Math.min(baseHeight, 14);
  const ribCount = neckHeightValue <= 20 ? 3 : 4;
  const ribGap = neckHeight / (ribCount + 1);
  const basePath = roundedBaseSection(baseLeft, baseRight, baseTopY, baseBottomY, bottomRadius);
  const topTitleY = topCy - 8;
  const frontTitleY = baseBottomY + 20;

  return (
    <>
      <ViewTitle x={viewLabelX} y={topTitleY} lines={["Vista", "superior"]} />
      <ViewTitle x={viewLabelX} y={frontTitleY} lines={["Vista", "frontal"]} />

      <line className="technical-centerline" x1={topCx} x2={topCx} y1={topCy - diameter / 2 - 18} y2={topCy + diameter / 2 + 18} />
      <line className="technical-centerline" x1={topCx - diameter / 2 - 18} x2={topCx + diameter / 2 + 18} y1={topCy} y2={topCy} />
      <circle className="part" cx={topCx} cy={topCy} r={diameter / 2} />
      <circle className="part muted" cx={topCx} cy={topCy} r={tubeInnerRadius} />
      <circle className="void" cx={topCx} cy={topCy} r={innerDetailRadius} />
      <Dimension x1={topCx - diameter / 2} y1={topCy - diameter / 2 - 28} x2={topCx + diameter / 2} y2={topCy - diameter / 2 - 28} label={`${baseDiameterValue} mm`} paramKey="diametroBase" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={topCx + diameter / 2 - wall} y1={topCy + 18} x2={topCx + diameter / 2} y2={topCy + 18} label={`${wallValue} mm`} paramKey="paredeTubo" activeKey={activeKey} onSelect={onSelect} />

      <line className="technical-centerline" x1={frontCx} x2={frontCx} y1={neckTopY - 18} y2={baseBottomY + 20} />
      <line className="technical-datum" x1="132" x2="652" y1={baseBottomY} y2={baseBottomY} />
      <rect className="part" x={neckLeft} y={neckTopY} width={neckDiameter} height={neckHeight} rx="0" />
      <path className="section-hatch-fill" d={`M ${neckLeft + 5} ${neckTopY + 5} H ${neckRight - 5} V ${baseTopY - 5} H ${neckLeft + 5} Z`} />
      {Array.from({ length: ribCount }, (_, index) => {
        const ribY = neckTopY + ribGap * (index + 1);
        return (
          <rect
            className="part muted"
            key={ribY}
            x={neckLeft - ribWidth}
            y={ribY - 3}
            width={neckDiameter + ribWidth * 2}
            height="6"
            rx="3"
          />
        );
      })}
      <path className="part muted" d={basePath} />
      <line className="technical-outline-heavy" x1={baseLeft + bottomRadius} x2={baseRight - bottomRadius} y1={baseBottomY} y2={baseBottomY} />

      <Dimension x1={baseLeft} y1={baseBottomY + 40} x2={baseRight} y2={baseBottomY + 40} label={`${baseDiameterValue} mm`} paramKey="diametroBase" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={baseLeft - 48} y1={neckTopY} x2={baseLeft - 48} y2={baseTopY} label={`${neckHeightValue} mm`} paramKey="alturaPescoco" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={baseLeft - 48} y1={baseTopY} x2={baseLeft - 48} y2={baseBottomY} label={`${baseHeightValue} mm`} paramKey="alturaBase" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={neckRight} y1={neckTopY - 22} x2={neckRight + wall} y2={neckTopY - 22} label={`${wallValue} mm`} paramKey="paredeTubo" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

function TubeRoundSpherical({ format, values, activeKey, onSelect }) {
  const diameterValue = Number(values.diametroBase || 29);
  const wallValue = Number(values.paredeTubo || 2);
  const neckHeightValue = Number(values.alturaPescoco || 17);
  const diameter = scaleRangeDimension(diameterValue, {
    maxValue: parameterMax(format, "diametroBase", 150),
    maxSize: 230,
    minSize: 32,
    readableCurve: 40
  });
  const sectionScale = diameter / Math.max(diameterValue, 0.1);
  const wall = clamp(wallValue * sectionScale, 4, Math.max(4, diameter * 0.22));
  const innerDiameter = Math.max(10, diameter - wall * 2);
  const neckHeight = clamp(neckHeightValue * 2.8, 32, 98);
  const ribOutset = clamp(diameter * 0.045, 4, 7);
  const ribHeight = clamp(diameter * 0.035, 5, 8);
  const topCx = 360;
  const topCy = topViewY;
  const frontCx = 360;
  const radius = diameter / 2;
  const sphereBottomY = baseBottomY;
  const sphereEquatorY = sphereBottomY - radius;
  const neckTopY = sphereEquatorY - neckHeight;
  const neckLeft = frontCx - innerDiameter / 2;
  const neckRight = frontCx + innerDiameter / 2;
  const innerWall = Math.max(4, wall * 0.72);
  const innerLeft = neckLeft + innerWall;
  const innerRight = neckRight - innerWall;
  const ribCount = 3;
  const ribGap = neckHeight / (ribCount + 1);

  return (
    <>
      <ViewTitle x={viewLabelX} y={topCy - 8} lines={["Vista", "superior"]} />
      <ViewTitle x={viewLabelX} y={sphereBottomY + 20} lines={["Corte", "A-A"]} />

      <line className="technical-centerline" x1={topCx} x2={topCx} y1={topCy - radius - 20} y2={topCy + radius + 20} />
      <line className="technical-centerline" x1={topCx - radius - 20} x2={topCx + radius + 20} y1={topCy} y2={topCy} />
      <circle className="part" cx={topCx} cy={topCy} r={radius} />
      <circle className="part muted" cx={topCx} cy={topCy} r={innerDiameter / 2} />
      <circle className="void" cx={topCx} cy={topCy} r={Math.max(3, innerDiameter / 2 - innerWall)} />
      <Dimension x1={topCx - radius} y1={topCy - radius - 28} x2={topCx + radius} y2={topCy - radius - 28} label={`${diameterValue} mm`} paramKey="diametroBase" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={topCx + innerDiameter / 2} y1={topCy + 18} x2={topCx + radius} y2={topCy + 18} label={`${wallValue} mm`} paramKey="paredeTubo" activeKey={activeKey} onSelect={onSelect} />

      <line className="technical-centerline" x1={frontCx} x2={frontCx} y1={neckTopY - 20} y2={sphereBottomY + 18} />
      <path
        className="part muted"
        d={`M ${frontCx - radius} ${sphereEquatorY} A ${radius} ${radius} 0 0 0 ${frontCx + radius} ${sphereEquatorY} Z`}
      />
      <path
        className="section-hatch-fill"
        d={`M ${neckLeft} ${neckTopY} H ${innerLeft} V ${sphereEquatorY} H ${neckLeft} Z
            M ${innerRight} ${neckTopY} H ${neckRight} V ${sphereEquatorY} H ${innerRight} Z`}
      />
      <rect className="void" x={innerLeft} y={neckTopY} width={Math.max(2, innerRight - innerLeft)} height={neckHeight} />
      {Array.from({ length: ribCount }, (_, index) => {
        const ribY = neckTopY + ribGap * (index + 1);
        return (
          <rect
            className="part muted"
            key={ribY}
            x={neckLeft - ribOutset}
            y={ribY - ribHeight / 2}
            width={innerDiameter + ribOutset * 2}
            height={ribHeight}
            rx={ribHeight / 2}
          />
        );
      })}
      <line className="technical-outline-heavy" x1={frontCx - radius} x2={frontCx + radius} y1={sphereEquatorY} y2={sphereEquatorY} />
      <Dimension x1={frontCx - radius} y1={sphereBottomY + 40} x2={frontCx + radius} y2={sphereBottomY + 40} label={`${diameterValue} mm`} paramKey="diametroBase" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={frontCx - radius - 48} y1={neckTopY} x2={frontCx - radius - 48} y2={sphereEquatorY} label={`${neckHeightValue} mm`} paramKey="alturaPescoco" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

function TubeRect({ format, values, activeKey, onSelect }) {
  const sizeXValue = Number(values.tamanhoBaseX || 30);
  const sizeYValue = Number(values.tamanhoBaseY || 30);
  const baseHeightValue = Number(values.alturaBase || 6);
  const neckHeightValue = Number(values.alturaPescoco || 20);
  const wallValue = Number(values.paredeTubo || 1.5);
  const { width: sizeX, height: sizeY, scale: sectionScale } = scalePlanDimensions(sizeXValue, sizeYValue, {
    maxWidth: 230,
    maxHeight: 230,
    maxWidthValue: parameterMax(format, "tamanhoBaseX", 150),
    maxHeightValue: parameterMax(format, "tamanhoBaseY", 150),
    preferredScale: 3.15,
    minReadableSize: 24,
    readableCurve: 40
  });
  const baseHeight = scaleBaseHeight(baseHeightValue);
  const neckHeight = clamp(neckHeightValue * 2.35, 34, 90);
  const wall = clamp(wallValue * sectionScale, 4, Math.max(4, Math.min(sizeX, sizeY) * 0.22));
  const ribWidth = Math.min(7, Math.max(4, wall * 0.5));
  const topCx = 300;
  const topBottom = topViewY + sizeY / 2;
  const topTop = topBottom - sizeY;
  const topCy = topTop + sizeY / 2;
  const topLeft = topCx - sizeX / 2;
  const topRight = topCx + sizeX / 2;
  const innerLeft = topLeft + wall;
  const innerTop = topTop + wall;
  const innerWidth = Math.max(sizeX * 0.42, sizeX - wall * 2);
  const innerHeight = Math.max(sizeY * 0.42, sizeY - wall * 2);
  const coreInset = Math.min(12, innerWidth / 4, innerHeight / 4);
  const coreWidth = Math.max(4, innerWidth - coreInset * 2);
  const coreHeight = Math.max(4, innerHeight - coreInset * 2);
  const outerRadius = cornerRadius(sizeX, sizeY, { max: 10, ratio: 0.15 });
  const innerRadius = cornerRadius(innerWidth, innerHeight, { max: 7, ratio: 0.15 });
  const coreRadius = cornerRadius(coreWidth, coreHeight, { max: 4, ratio: 0.14 });
  const frontCx = 300;
  const sideCx = 585;
  const baseTopY = baseBottomY - baseHeight;
  const neckTopY = baseTopY - neckHeight;
  const frontLeft = frontCx - sizeX / 2;
  const frontRight = frontCx + sizeX / 2;
  const sideLeft = sideCx - sizeY / 2;
  const sideRight = sideCx + sizeY / 2;
  const frontNeckLeft = frontCx - innerWidth / 2;
  const frontNeckRight = frontCx + innerWidth / 2;
  const sideNeckLeft = sideCx - innerHeight / 2;
  const sideNeckRight = sideCx + innerHeight / 2;
  const frontBottomRadius = Math.min(baseHeight, sizeX / 2, 12);
  const sideBottomRadius = Math.min(baseHeight, sizeY / 2, 12);
  const ribCount = neckHeightValue <= 20 ? 3 : 4;
  const ribGap = neckHeight / (ribCount + 1);
  const frontPath = roundedBaseSection(frontLeft, frontRight, baseTopY, baseBottomY, frontBottomRadius);
  const sidePath = roundedBaseSection(sideLeft, sideRight, baseTopY, baseBottomY, sideBottomRadius);
  const topTitleY = topCy - 34;
  const frontTitleY = baseBottomY + 20;
  const sideTitleY = neckTopY - 52;

  return (
    <>
      <ViewTitle x={viewLabelX} y={topTitleY} lines={["Vista", "superior"]} />
      <ViewTitle x={viewLabelX} y={frontTitleY} lines={["Vista", "frontal"]} />
      <ViewTitle x={sideCx} y={sideTitleY} lines={["Vista", "lateral"]} />

      <line className="technical-centerline" x1={topCx} x2={topCx} y1={topTop - 18} y2={topBottom + 18} />
      <line className="technical-centerline" x1={topLeft - 18} x2={topRight + 18} y1={topCy} y2={topCy} />
      <rect className="part" x={topLeft} y={topTop} width={sizeX} height={sizeY} rx={outerRadius} />
      <rect className="part muted" x={innerLeft} y={innerTop} width={innerWidth} height={innerHeight} rx={innerRadius} />
      <rect className="void" x={innerLeft + coreInset} y={innerTop + coreInset} width={coreWidth} height={coreHeight} rx={coreRadius} />
      <Dimension x1={topLeft} y1={topTop - 28} x2={topRight} y2={topTop - 28} label={`${sizeXValue} mm`} paramKey="tamanhoBaseX" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={topLeft - 42} y1={topTop} x2={topLeft - 42} y2={topBottom} label={`${sizeYValue} mm`} paramKey="tamanhoBaseY" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={innerLeft} y1={topBottom + 18} x2={topLeft} y2={topBottom + 18} label={`${wallValue} mm`} paramKey="paredeTubo" activeKey={activeKey} onSelect={onSelect} />

      <line className="technical-centerline" x1={frontCx} x2={frontCx} y1={neckTopY - 18} y2={baseBottomY + 20} />
      <line className="technical-datum" x1="132" x2="652" y1={baseBottomY} y2={baseBottomY} />
      <rect className="part" x={frontNeckLeft} y={neckTopY} width={innerWidth} height={neckHeight} rx="0" />
      <path className="section-hatch-fill" d={`M ${frontNeckLeft + 5} ${neckTopY + 5} H ${frontNeckRight - 5} V ${baseTopY - 5} H ${frontNeckLeft + 5} Z`} />
      {Array.from({ length: ribCount }, (_, index) => {
        const ribY = neckTopY + ribGap * (index + 1);
        return <rect className="part muted" key={`front-${ribY}`} x={frontNeckLeft - ribWidth} y={ribY - 3} width={innerWidth + ribWidth * 2} height="6" rx="3" />;
      })}
      <path className="part muted" d={frontPath} />
      <line className="technical-outline-heavy" x1={frontLeft + frontBottomRadius} x2={frontRight - frontBottomRadius} y1={baseBottomY} y2={baseBottomY} />
      <Dimension x1={frontLeft} y1={baseBottomY + 40} x2={frontRight} y2={baseBottomY + 40} label={`${sizeXValue} mm`} paramKey="tamanhoBaseX" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={frontLeft - 48} y1={neckTopY} x2={frontLeft - 48} y2={baseTopY} label={`${neckHeightValue} mm`} paramKey="alturaPescoco" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={frontLeft - 48} y1={baseTopY} x2={frontLeft - 48} y2={baseBottomY} label={`${baseHeightValue} mm`} paramKey="alturaBase" activeKey={activeKey} onSelect={onSelect} />
      <line className="technical-centerline" x1={sideCx} x2={sideCx} y1={neckTopY - 18} y2={baseBottomY + 20} />
      <rect className="part" x={sideNeckLeft} y={neckTopY} width={innerHeight} height={neckHeight} rx="0" />
      <path className="section-hatch-fill" d={`M ${sideNeckLeft + 5} ${neckTopY + 5} H ${sideNeckRight - 5} V ${baseTopY - 5} H ${sideNeckLeft + 5} Z`} />
      {Array.from({ length: ribCount }, (_, index) => {
        const ribY = neckTopY + ribGap * (index + 1);
        return <rect className="part muted" key={`side-${ribY}`} x={sideNeckLeft - ribWidth} y={ribY - 3} width={innerHeight + ribWidth * 2} height="6" rx="3" />;
      })}
      <path className="part muted" d={sidePath} />
      <line className="technical-outline-heavy" x1={sideLeft + sideBottomRadius} x2={sideRight - sideBottomRadius} y1={baseBottomY} y2={baseBottomY} />
      <Dimension x1={sideLeft} y1={baseBottomY + 40} x2={sideRight} y2={baseBottomY + 40} label={`${sizeYValue} mm`} paramKey="tamanhoBaseY" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

function TubeOblong({ format, values, activeKey, onSelect }) {
  const sizeXValue = Number(values.tamanhoBaseX || 36);
  const sizeYValue = Number(values.tamanhoBaseY || 18);
  const baseHeightValue = Number(values.alturaBase || 6);
  const neckHeightValue = Number(values.alturaPescoco || 18);
  const wallValue = Number(values.paredeTubo || 1.5);
  const { width: sizeX, height: sizeY, scale: sectionScale } = scalePlanDimensions(sizeXValue, sizeYValue, {
    maxWidth: 230,
    maxHeight: 230,
    maxWidthValue: parameterMax(format, "tamanhoBaseX", 150),
    maxHeightValue: parameterMax(format, "tamanhoBaseY", 150),
    preferredScale: 3.2,
    minReadableSize: 24,
    readableCurve: 40
  });
  const baseHeight = scaleBaseHeight(baseHeightValue);
  const neckHeight = clamp(neckHeightValue * 2.35, 34, 90);
  const wall = clamp(wallValue * sectionScale, 4, Math.max(4, sizeY * 0.24));
  const ribWidth = Math.min(7, Math.max(4, wall * 0.5));
  const innerX = Math.max(sizeX * 0.42, sizeX - wall * 2);
  const innerY = Math.max(sizeY * 0.42, sizeY - wall * 2);
  const coreInset = Math.min(12, innerX / 4, innerY / 4);
  const topCx = 320;
  const topBottom = topViewY + sizeY / 2;
  const topTop = topBottom - sizeY;
  const topCy = topTop + sizeY / 2;
  const topLeft = topCx - sizeX / 2;
  const topRight = topCx + sizeX / 2;
  const frontCx = 320;
  const sideCx = 595;
  const baseTopY = baseBottomY - baseHeight;
  const neckTopY = baseTopY - neckHeight;
  const frontLeft = frontCx - sizeX / 2;
  const frontRight = frontCx + sizeX / 2;
  const sideLeft = sideCx - sizeY / 2;
  const sideRight = sideCx + sizeY / 2;
  const frontNeckLeft = frontCx - innerX / 2;
  const frontNeckRight = frontCx + innerX / 2;
  const sideNeckLeft = sideCx - innerY / 2;
  const sideNeckRight = sideCx + innerY / 2;
  const bottomRadius = Math.min(baseHeight, 12);
  const ribCount = neckHeightValue <= 20 ? 3 : 4;
  const ribGap = neckHeight / (ribCount + 1);
  const frontPath = roundedBaseSection(frontLeft, frontRight, baseTopY, baseBottomY, bottomRadius);
  const sidePath = roundedBaseSection(sideLeft, sideRight, baseTopY, baseBottomY, bottomRadius);
  const topTitleY = topCy - 34;
  const frontTitleY = baseBottomY + 20;
  const sideTitleY = neckTopY - 52;

  return (
    <>
      <ViewTitle x={viewLabelX} y={topTitleY} lines={["Vista", "superior"]} />
      <ViewTitle x={viewLabelX} y={frontTitleY} lines={["Vista", "frontal"]} />
      <ViewTitle x={sideCx} y={sideTitleY} lines={["Vista", "lateral"]} />

      <line className="technical-centerline" x1={topCx} x2={topCx} y1={topTop - 18} y2={topBottom + 18} />
      <line className="technical-centerline" x1={topLeft - 18} x2={topRight + 18} y1={topCy} y2={topCy} />
      <path className="part" d={capsulePath(topCx, topCy, sizeX, sizeY)} />
      <path className="part muted" d={capsulePath(topCx, topCy, innerX, innerY)} />
      <path className="void" d={capsulePath(topCx, topCy, Math.max(4, innerX - coreInset * 2), Math.max(4, innerY - coreInset * 2))} />
      <Dimension x1={topLeft} y1={topTop - 28} x2={topRight} y2={topTop - 28} label={`${sizeXValue} mm`} paramKey="tamanhoBaseX" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={topLeft - 42} y1={topTop} x2={topLeft - 42} y2={topBottom} label={`${sizeYValue} mm`} paramKey="tamanhoBaseY" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={topCx - innerX / 2} y1={topBottom + 18} x2={topLeft} y2={topBottom + 18} label={`${wallValue} mm`} paramKey="paredeTubo" activeKey={activeKey} onSelect={onSelect} />

      <line className="technical-centerline" x1={frontCx} x2={frontCx} y1={neckTopY - 18} y2={baseBottomY + 20} />
      <line className="technical-datum" x1="132" x2="652" y1={baseBottomY} y2={baseBottomY} />
      <rect className="part" x={frontNeckLeft} y={neckTopY} width={innerX} height={neckHeight} rx="0" />
      <path className="section-hatch-fill" d={`M ${frontNeckLeft + 5} ${neckTopY + 5} H ${frontNeckRight - 5} V ${baseTopY - 5} H ${frontNeckLeft + 5} Z`} />
      {Array.from({ length: ribCount }, (_, index) => {
        const ribY = neckTopY + ribGap * (index + 1);
        return <rect className="part muted" key={`front-ob-${ribY}`} x={frontNeckLeft - ribWidth} y={ribY - 3} width={innerX + ribWidth * 2} height="6" rx="3" />;
      })}
      <path className="part muted" d={frontPath} />
      <line className="technical-outline-heavy" x1={frontLeft + bottomRadius} x2={frontRight - bottomRadius} y1={baseBottomY} y2={baseBottomY} />
      <Dimension x1={frontLeft} y1={baseBottomY + 40} x2={frontRight} y2={baseBottomY + 40} label={`${sizeXValue} mm`} paramKey="tamanhoBaseX" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={frontLeft - 48} y1={neckTopY} x2={frontLeft - 48} y2={baseTopY} label={`${neckHeightValue} mm`} paramKey="alturaPescoco" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={frontLeft - 48} y1={baseTopY} x2={frontLeft - 48} y2={baseBottomY} label={`${baseHeightValue} mm`} paramKey="alturaBase" activeKey={activeKey} onSelect={onSelect} />

      <line className="technical-centerline" x1={sideCx} x2={sideCx} y1={neckTopY - 18} y2={baseBottomY + 20} />
      <rect className="part" x={sideNeckLeft} y={neckTopY} width={innerY} height={neckHeight} rx="0" />
      <path className="section-hatch-fill" d={`M ${sideNeckLeft + 5} ${neckTopY + 5} H ${sideNeckRight - 5} V ${baseTopY - 5} H ${sideNeckLeft + 5} Z`} />
      {Array.from({ length: ribCount }, (_, index) => {
        const ribY = neckTopY + ribGap * (index + 1);
        return <rect className="part muted" key={`side-ob-${ribY}`} x={sideNeckLeft - ribWidth} y={ribY - 3} width={innerY + ribWidth * 2} height="6" rx="3" />;
      })}
      <path className="part muted" d={sidePath} />
      <line className="technical-outline-heavy" x1={sideLeft + bottomRadius} x2={sideRight - bottomRadius} y1={baseBottomY} y2={baseBottomY} />
      <Dimension x1={sideLeft} y1={baseBottomY + 40} x2={sideRight} y2={baseBottomY + 40} label={`${sizeYValue} mm`} paramKey="tamanhoBaseY" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

function BaseRound({ format, values, activeKey, onSelect }) {
  const hasNeck = values.pescoco === true || values.pescoco === "true";
  const baseDiameterValue = Number(values.diametroBase ?? values.diametro ?? 28);
  const baseHeightValue = Number(values.alturaBase ?? values.altura ?? 6);
  const neckDiameterValue = Number(values.diametroPescoco ?? 8);
  const neckHeightValue = Number(values.alturaPescoco ?? 12);
  const diameterKey = values.diametroBase !== undefined ? "diametroBase" : "diametro";
  const diameter = scaleRangeDimension(baseDiameterValue, {
    maxValue: parameterMax(format, diameterKey, 150),
    maxSize: 230,
    minSize: 24,
    readableCurve: 40
  });
  const height = scaleBaseHeight(baseHeightValue, { scale: 6, max: 60 });
  const neckDiameter = clamp(neckDiameterValue * 4, 18, Math.max(20, diameter - 18));
  const neckHeight = clamp(neckHeightValue * 2.8, 24, 96);
  const topCx = 360;
  const topCy = topViewY;
  const frontCx = topCx;
  const baseTopY = baseBottomY - height;
  const sideLeft = frontCx - diameter / 2;
  const sideRight = frontCx + diameter / 2;
  const neckLeft = frontCx - neckDiameter / 2;
  const neckRight = frontCx + neckDiameter / 2;
  const neckTopY = baseTopY - neckHeight;
  const bottomRadius = Math.min(height, diameter / 2);
  const basePath = `
    M ${sideLeft} ${baseTopY}
    H ${sideRight}
    V ${baseBottomY - bottomRadius}
    Q ${sideRight} ${baseBottomY} ${sideRight - bottomRadius} ${baseBottomY}
    H ${sideLeft + bottomRadius}
    Q ${sideLeft} ${baseBottomY} ${sideLeft} ${baseBottomY - bottomRadius}
    Z`;
  const topTitleY = topCy - 8;
  const frontTitleY = baseBottomY + 20;

  return (
    <>
      <ViewTitle x={viewLabelX} y={topTitleY} lines={["Vista", "superior"]} />
      <ViewTitle x={viewLabelX} y={frontTitleY} lines={["Vista", "frontal"]} />

      <line className="technical-centerline" x1={topCx} x2={topCx} y1={topCy - diameter / 2 - 20} y2={topCy + diameter / 2 + 20} />
      <line className="technical-centerline" x1={topCx - diameter / 2 - 20} x2={topCx + diameter / 2 + 20} y1={topCy} y2={topCy} />
      <circle className="part" cx={topCx} cy={topCy} r={diameter / 2} />
      {hasNeck && (
        <>
          <circle className="void" cx={topCx} cy={topCy} r={neckDiameter / 2} />
          <Dimension x1={topCx - neckDiameter / 2} y1={topCy + 16} x2={topCx + neckDiameter / 2} y2={topCy + 16} label={`${neckDiameterValue} mm`} paramKey="diametroPescoco" activeKey={activeKey} onSelect={onSelect} />
        </>
      )}
      <Dimension x1={topCx - diameter / 2} y1={topCy - diameter / 2 - 28} x2={topCx + diameter / 2} y2={topCy - diameter / 2 - 28} label={`${baseDiameterValue} mm`} paramKey={values.diametroBase !== undefined ? "diametroBase" : "diametro"} activeKey={activeKey} onSelect={onSelect} />

      <line className="technical-centerline" x1={frontCx} x2={frontCx} y1={hasNeck ? neckTopY - 24 : baseTopY - 30} y2={baseBottomY + 24} />
      {hasNeck && (
        <>
          <rect className="part" x={neckLeft} y={neckTopY} width={neckDiameter} height={neckHeight} rx="0" />
          <path
            className="section-hatch-fill"
            d={`M ${neckLeft + 5} ${neckTopY + 5}
                H ${neckRight - 5}
                V ${baseTopY - 5}
                H ${neckLeft + 5}
                Z`}
          />
          <Dimension x1={neckLeft} y1={neckTopY - 24} x2={neckRight} y2={neckTopY - 24} label={`${neckDiameterValue} mm`} paramKey="diametroPescoco" activeKey={activeKey} onSelect={onSelect} />
          <Dimension x1={sideLeft - 48} y1={neckTopY} x2={sideLeft - 48} y2={baseTopY} label={`${values.alturaPescoco} mm`} paramKey="alturaPescoco" activeKey={activeKey} onSelect={onSelect} />
        </>
      )}

      <path className="part muted" d={basePath} />
      <line className="technical-outline-heavy" x1={sideLeft} x2={sideRight} y1={baseTopY} y2={baseTopY} />
      <line className="technical-outline-heavy" x1={sideLeft + bottomRadius} x2={sideRight - bottomRadius} y1={baseBottomY} y2={baseBottomY} />
      <Dimension x1={sideLeft - 48} y1={baseTopY} x2={sideLeft - 48} y2={baseBottomY} label={`${baseHeightValue} mm`} paramKey={values.alturaBase !== undefined ? "alturaBase" : "altura"} activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

function BaseRoundScrew({ format, values, activeKey, onSelect }) {
  const baseDiameterValue = Number(values.diametroBase ?? values.diametro ?? 28);
  const baseHeightValue = Number(values.alturaBase ?? values.altura ?? 6);
  const screwDiameterValue = Number(values.diametroParafuso ?? 3);
  const diameterKey = values.diametroBase !== undefined ? "diametroBase" : "diametro";
  const heightKey = values.alturaBase !== undefined ? "alturaBase" : "altura";
  const diameter = scaleRangeDimension(baseDiameterValue, {
    maxValue: parameterMax(format, diameterKey, 150),
    maxSize: 230,
    minSize: 24,
    readableCurve: 40
  });
  const height = scaleBaseHeight(baseHeightValue, { scale: 6, max: 60 });
  const holeDiameter = scaleFeatureProportionally(screwDiameterValue, baseDiameterValue, diameter);
  const countersinkDiameter = holeDiameter * 2;
  const topCx = 360;
  const topCy = topViewY;
  const frontCx = topCx;
  const baseTopY = baseBottomY - height;
  const sideLeft = frontCx - diameter / 2;
  const sideRight = frontCx + diameter / 2;
  const bottomRadius = Math.min(height, diameter / 2);
  const basePath = roundedBaseSection(sideLeft, sideRight, baseTopY, baseBottomY, bottomRadius);
  const countersinkDepth = Math.min(height, 1.5 * (height / Math.max(baseHeightValue, 0.1)));
  const holePath = countersunkHoleSection(
    frontCx,
    baseTopY,
    baseBottomY,
    holeDiameter,
    countersinkDiameter,
    countersinkDepth
  );

  return (
    <>
      <ViewTitle x={viewLabelX} y={topCy - 8} lines={["Vista", "superior"]} />
      <ViewTitle x={viewLabelX} y={baseBottomY + 20} lines={["Corte", "A-A"]} />

      <line className="technical-centerline" x1={topCx} x2={topCx} y1={topCy - diameter / 2 - 20} y2={topCy + diameter / 2 + 20} />
      <line className="technical-centerline" x1={topCx - diameter / 2 - 20} x2={topCx + diameter / 2 + 20} y1={topCy} y2={topCy} />
      <circle className="part" cx={topCx} cy={topCy} r={diameter / 2} />
      <circle className="cut-line" cx={topCx} cy={topCy} r={countersinkDiameter / 2} fill="none" />
      <circle className="void" cx={topCx} cy={topCy} r={holeDiameter / 2} />
      <Dimension x1={topCx - diameter / 2} y1={topCy - diameter / 2 - 28} x2={topCx + diameter / 2} y2={topCy - diameter / 2 - 28} label={`${baseDiameterValue} mm`} paramKey={diameterKey} activeKey={activeKey} onSelect={onSelect} />
      <ScrewFeatureCallout
        anchorX={topCx + holeDiameter / 2}
        anchorY={topCy - holeDiameter / 2}
        elbowX={500}
        elbowY={94}
        textX={508}
        textY={89}
        diameter={screwDiameterValue}
        paramKey="diametroParafuso"
        activeKey={activeKey}
        onSelect={onSelect}
      />

      <line className="technical-centerline" x1={frontCx} x2={frontCx} y1={baseTopY - 26} y2={baseBottomY + 24} />
      <path className="part muted" d={basePath} />
      <path className="section-hatch-fill" d={basePath} />
      <path className="void" d={holePath} />
      <line className="technical-outline-heavy" x1={sideLeft} x2={sideRight} y1={baseTopY} y2={baseTopY} />
      <line className="technical-outline-heavy" x1={sideLeft + bottomRadius} x2={frontCx - countersinkDiameter / 2} y1={baseBottomY} y2={baseBottomY} />
      <line className="technical-outline-heavy" x1={frontCx + countersinkDiameter / 2} x2={sideRight - bottomRadius} y1={baseBottomY} y2={baseBottomY} />
      <Dimension x1={sideLeft - 48} y1={baseTopY} x2={sideLeft - 48} y2={baseBottomY} label={`${baseHeightValue} mm`} paramKey={heightKey} activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

function BaseOblong({ format, values, activeKey, onSelect }) {
  const lengthValue = Number(values.comprimento || 50);
  const widthValue = Number(values.largura || 20);
  const { width: length, height: width } = scalePlanDimensions(lengthValue, widthValue, {
    maxWidth: 330,
    maxHeight: 150,
    maxWidthValue: parameterMax(format, "comprimento", 110),
    maxHeightValue: parameterMax(format, "largura", 42),
    preferredScale: 3.6,
    minWidth: 24,
    minHeight: 24
  });
  const height = clamp(Number(values.altura || 7) * 7, 28, 110);
  const holes = Number(values.distanciaFuros || 0);
  const left = 320 - length / 2;
  const right = 320 + length / 2;
  const top = 118;
  const sideTop = top + width;
  const bottom = sideTop + height;
  const holeOffset = clamp(holes * 1.5, 24, length / 2 - 24);

  return (
    <>
      <line className="technical-centerline" x1="320" x2="320" y1={top - 36} y2={bottom + 22} />
      <rect className="technical-section plug-section" x={left} y={top} width={length} height={width} rx={width / 2} />
      <rect className="technical-section base-section" x={left} y={sideTop} width={length} height={height} rx="18" />
      {holes > 0 && (
        <>
          <circle className="void" cx={320 - holeOffset} cy={top + width / 2} r="13" />
          <circle className="void" cx={320 + holeOffset} cy={top + width / 2} r="13" />
          <line className="technical-datum" x1={320 - holeOffset} x2={320 + holeOffset} y1={top + width / 2} y2={top + width / 2} />
        </>
      )}
      <Dimension x1={left} y1={top - 42} x2={right} y2={top - 42} label={`${values.comprimento} mm`} paramKey="comprimento" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={left - 42} y1={top} x2={left - 42} y2={sideTop} label={`${values.largura} mm`} paramKey="largura" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={right + 48} y1={sideTop} x2={right + 48} y2={bottom} label={`${values.altura} mm`} paramKey="altura" activeKey={activeKey} onSelect={onSelect} />
      {holes > 0 && <Dimension x1={320 - holeOffset} y1={bottom + 26} x2={320 + holeOffset} y2={bottom + 26} label={`${values.distanciaFuros} mm`} paramKey="distanciaFuros" activeKey={activeKey} onSelect={onSelect} />}
    </>
  );
}

function BaseRect({ format, values, activeKey, onSelect }) {
  const hasNeck = values.pescoco === true || values.pescoco === "true";
  const sizeXValue = Number(values.tamanhoBaseX || values.comprimento || 50);
  const sizeYValue = Number(values.tamanhoBaseY || values.largura || 50);
  const baseHeightValue = Number(values.alturaBase || values.altura || 7);
  const neckDiameterValue = Number(values.diametroPescoco || 8);
  const neckHeightValue = Number(values.alturaPescoco || 12);
  const sizeXKey = values.tamanhoBaseX !== undefined ? "tamanhoBaseX" : "comprimento";
  const sizeYKey = values.tamanhoBaseY !== undefined ? "tamanhoBaseY" : "largura";
  const { width: sizeX, height: sizeY } = scalePlanDimensions(sizeXValue, sizeYValue, {
    maxWidth: 230,
    maxHeight: 230,
    maxWidthValue: parameterMax(format, sizeXKey, 150),
    maxHeightValue: parameterMax(format, sizeYKey, 150),
    preferredScale: 3.1,
    minReadableSize: 24,
    readableCurve: 40
  });
  const baseHeight = scaleBaseHeight(baseHeightValue);
  const neckDiameter = clamp(neckDiameterValue * 4, 18, Math.max(20, Math.min(sizeX, sizeY) - 16));
  const neckHeight = clamp(neckHeightValue * 2.4, 24, 90);
  const radius = cornerRadius(sizeX, sizeY, { max: 10, ratio: 0.15 });
  const guideX = 145;
  const topCx = 300;
  const frontCx = 300;
  const sideCx = 585;
  const baseTopY = baseBottomY - baseHeight;
  const frontLeft = frontCx - sizeX / 2;
  const frontRight = frontCx + sizeX / 2;
  const sideLeft = sideCx - sizeY / 2;
  const sideRight = sideCx + sizeY / 2;
  const frontNeckLeft = frontCx - neckDiameter / 2;
  const frontNeckRight = frontCx + neckDiameter / 2;
  const sideNeckLeft = sideCx - neckDiameter / 2;
  const sideNeckRight = sideCx + neckDiameter / 2;
  const neckTopY = baseTopY - neckHeight;
  const frontBottomRadius = Math.min(baseHeight, sizeX / 2, 14);
  const sideBottomRadius = Math.min(baseHeight, sizeY / 2, 14);
  const topBottom = topViewY + sizeY / 2;
  const topTop = topBottom - sizeY;
  const topCy = topTop + sizeY / 2;
  const topLeft = topCx - sizeX / 2;
  const topRight = topCx + sizeX / 2;
  const frontPath = roundedBaseSection(frontLeft, frontRight, baseTopY, baseBottomY, frontBottomRadius);
  const sidePath = roundedBaseSection(sideLeft, sideRight, baseTopY, baseBottomY, sideBottomRadius);
  const topTitleY = topCy - 34;
  const frontTitleY = baseBottomY + 20;
  const sideTitleY = (hasNeck ? neckTopY - 36 : baseTopY - 24) - 42;

  return (
    <>
      <ViewTitle x={viewLabelX} y={topTitleY} lines={["Vista", "superior"]} />
      <ViewTitle x={viewLabelX} y={frontTitleY} lines={["Vista", "frontal"]} />
      <ViewTitle x={sideCx} y={sideTitleY} lines={["Vista", "lateral"]} />

      <line className="technical-centerline" x1={topCx} x2={topCx} y1={topTop - 20} y2={topBottom + 20} />
      <line className="technical-centerline" x1={topLeft - 20} x2={topRight + 20} y1={topCy} y2={topCy} />
      <rect className="part" x={topLeft} y={topTop} width={sizeX} height={sizeY} rx={radius} />
      {hasNeck && (
        <>
          <circle className="void" cx={topCx} cy={topCy} r={neckDiameter / 2} />
          <Dimension x1={topCx - neckDiameter / 2} y1={topCy + 15} x2={topCx + neckDiameter / 2} y2={topCy + 15} label={`${neckDiameterValue} mm`} paramKey="diametroPescoco" activeKey={activeKey} onSelect={onSelect} />
        </>
      )}
      <Dimension x1={topLeft} y1={topTop - 30} x2={topRight} y2={topTop - 30} label={`${sizeXValue} mm`} paramKey="tamanhoBaseX" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={guideX} y1={topTop} x2={guideX} y2={topBottom} label={`${sizeYValue} mm`} paramKey="tamanhoBaseY" activeKey={activeKey} onSelect={onSelect} />

      <line className="technical-centerline" x1={frontCx} x2={frontCx} y1={hasNeck ? neckTopY - 18 : baseTopY - 24} y2={baseBottomY + 20} />
      {hasNeck && (
        <>
          <rect className="part" x={frontNeckLeft} y={neckTopY} width={neckDiameter} height={neckHeight} rx="0" />
          <path className="section-hatch-fill" d={`M ${frontNeckLeft + 5} ${neckTopY + 5} H ${frontNeckRight - 5} V ${baseTopY - 5} H ${frontNeckLeft + 5} Z`} />
          <Dimension x1={frontNeckLeft} y1={neckTopY - 24} x2={frontNeckRight} y2={neckTopY - 24} label={`${neckDiameterValue} mm`} paramKey="diametroPescoco" activeKey={activeKey} onSelect={onSelect} />
          <Dimension x1={guideX} y1={neckTopY} x2={guideX} y2={baseTopY} label={`${neckHeightValue} mm`} paramKey="alturaPescoco" activeKey={activeKey} onSelect={onSelect} />
        </>
      )}
      <path className="part muted" d={frontPath} />
      <line className="technical-outline-heavy" x1={frontLeft} x2={frontRight} y1={baseTopY} y2={baseTopY} />
      <line className="technical-outline-heavy" x1={frontLeft + frontBottomRadius} x2={frontRight - frontBottomRadius} y1={baseBottomY} y2={baseBottomY} />
      <Dimension x1={frontLeft} y1={baseBottomY + 40} x2={frontRight} y2={baseBottomY + 40} label={`${sizeXValue} mm`} paramKey="tamanhoBaseX" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={guideX} y1={baseTopY} x2={guideX} y2={baseBottomY} label={`${baseHeightValue} mm`} paramKey="alturaBase" activeKey={activeKey} onSelect={onSelect} />

      <line className="technical-centerline" x1={sideCx} x2={sideCx} y1={hasNeck ? neckTopY - 18 : baseTopY - 24} y2={baseBottomY + 20} />
      {hasNeck && (
        <>
          <rect className="part" x={sideNeckLeft} y={neckTopY} width={neckDiameter} height={neckHeight} rx="0" />
          <path className="section-hatch-fill" d={`M ${sideNeckLeft + 5} ${neckTopY + 5} H ${sideNeckRight - 5} V ${baseTopY - 5} H ${sideNeckLeft + 5} Z`} />
          <Dimension x1={sideNeckLeft} y1={neckTopY - 24} x2={sideNeckRight} y2={neckTopY - 24} label={`${neckDiameterValue} mm`} paramKey="diametroPescoco" activeKey={activeKey} onSelect={onSelect} />
        </>
      )}
      <path className="part muted" d={sidePath} />
      <line className="technical-outline-heavy" x1={sideLeft} x2={sideRight} y1={baseTopY} y2={baseTopY} />
      <line className="technical-outline-heavy" x1={sideLeft + sideBottomRadius} x2={sideRight - sideBottomRadius} y1={baseBottomY} y2={baseBottomY} />
      <Dimension x1={sideLeft} y1={baseBottomY + 40} x2={sideRight} y2={baseBottomY + 40} label={`${sizeYValue} mm`} paramKey="tamanhoBaseY" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

function BaseRectScrew({ format, values, activeKey, onSelect }) {
  const sizeXValue = Number(values.tamanhoBaseX ?? values.comprimento ?? 50);
  const sizeYValue = Number(values.tamanhoBaseY ?? values.largura ?? 50);
  const baseHeightValue = Number(values.alturaBase ?? values.altura ?? 7);
  const screwDiameterValue = Number(values.diametroParafuso ?? 3);
  const sizeXKey = values.tamanhoBaseX !== undefined ? "tamanhoBaseX" : "comprimento";
  const sizeYKey = values.tamanhoBaseY !== undefined ? "tamanhoBaseY" : "largura";
  const heightKey = values.alturaBase !== undefined ? "alturaBase" : "altura";
  const { width: sizeX, height: sizeY } = scalePlanDimensions(sizeXValue, sizeYValue, {
    maxWidth: 230,
    maxHeight: 230,
    maxWidthValue: parameterMax(format, sizeXKey, 150),
    maxHeightValue: parameterMax(format, sizeYKey, 150),
    preferredScale: 3.1,
    minReadableSize: 24,
    readableCurve: 40
  });
  const baseHeight = scaleBaseHeight(baseHeightValue);
  const radius = cornerRadius(sizeX, sizeY, { max: 10, ratio: 0.15 });
  const planScale = Math.min(sizeX / Math.max(sizeXValue, 0.1), sizeY / Math.max(sizeYValue, 0.1));
  const holeDiameter = screwDiameterValue * planScale;
  const countersinkDiameter = holeDiameter * 2;
  const guideX = 145;
  const topCx = 300;
  const frontCx = 300;
  const sideCx = 585;
  const baseTopY = baseBottomY - baseHeight;
  const frontLeft = frontCx - sizeX / 2;
  const frontRight = frontCx + sizeX / 2;
  const sideLeft = sideCx - sizeY / 2;
  const sideRight = sideCx + sizeY / 2;
  const frontBottomRadius = Math.min(baseHeight, sizeX / 2, 14);
  const sideBottomRadius = Math.min(baseHeight, sizeY / 2, 14);
  const topBottom = topViewY + sizeY / 2;
  const topTop = topBottom - sizeY;
  const topCy = topTop + sizeY / 2;
  const topLeft = topCx - sizeX / 2;
  const topRight = topCx + sizeX / 2;
  const frontPath = roundedBaseSection(frontLeft, frontRight, baseTopY, baseBottomY, frontBottomRadius);
  const sidePath = roundedBaseSection(sideLeft, sideRight, baseTopY, baseBottomY, sideBottomRadius);
  const countersinkDepth = Math.min(baseHeight, 1.5 * (baseHeight / Math.max(baseHeightValue, 0.1)));
  const frontHolePath = countersunkHoleSection(
    frontCx,
    baseTopY,
    baseBottomY,
    holeDiameter,
    countersinkDiameter,
    countersinkDepth
  );
  const sideHolePath = countersunkHoleSection(
    sideCx,
    baseTopY,
    baseBottomY,
    holeDiameter,
    countersinkDiameter,
    countersinkDepth
  );

  return (
    <>
      <ViewTitle x={viewLabelX} y={topCy - 34} lines={["Vista", "superior"]} />
      <ViewTitle x={frontCx} y={baseBottomY + 48} lines={["Corte A-A"]} />
      <ViewTitle x={sideCx} y={baseBottomY + 48} lines={["Corte B-B"]} />

      <line className="technical-centerline" x1={topCx} x2={topCx} y1={topTop - 20} y2={topBottom + 20} />
      <line className="technical-centerline" x1={topLeft - 20} x2={topRight + 20} y1={topCy} y2={topCy} />
      <rect className="part" x={topLeft} y={topTop} width={sizeX} height={sizeY} rx={radius} />
      <circle className="cut-line" cx={topCx} cy={topCy} r={countersinkDiameter / 2} fill="none" />
      <circle className="void" cx={topCx} cy={topCy} r={holeDiameter / 2} />
      <Dimension x1={topLeft} y1={topTop - 30} x2={topRight} y2={topTop - 30} label={`${sizeXValue} mm`} paramKey={sizeXKey} activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={guideX} y1={topTop} x2={guideX} y2={topBottom} label={`${sizeYValue} mm`} paramKey={sizeYKey} activeKey={activeKey} onSelect={onSelect} />
      <ScrewFeatureCallout
        anchorX={topCx + holeDiameter / 2}
        anchorY={topCy - holeDiameter / 2}
        elbowX={448}
        elbowY={94}
        textX={456}
        textY={89}
        diameter={screwDiameterValue}
        paramKey="diametroParafuso"
        activeKey={activeKey}
        onSelect={onSelect}
      />

      <line className="technical-centerline" x1={frontCx} x2={frontCx} y1={baseTopY - 24} y2={baseBottomY + 20} />
      <path className="part muted" d={frontPath} />
      <path className="section-hatch-fill" d={frontPath} />
      <path className="void" d={frontHolePath} />
      <line className="technical-outline-heavy" x1={frontLeft} x2={frontRight} y1={baseTopY} y2={baseTopY} />
      <line className="technical-outline-heavy" x1={frontLeft + frontBottomRadius} x2={frontCx - countersinkDiameter / 2} y1={baseBottomY} y2={baseBottomY} />
      <line className="technical-outline-heavy" x1={frontCx + countersinkDiameter / 2} x2={frontRight - frontBottomRadius} y1={baseBottomY} y2={baseBottomY} />
      <Dimension x1={guideX} y1={baseTopY} x2={guideX} y2={baseBottomY} label={`${baseHeightValue} mm`} paramKey={heightKey} activeKey={activeKey} onSelect={onSelect} />

      <line className="technical-centerline" x1={sideCx} x2={sideCx} y1={baseTopY - 24} y2={baseBottomY + 20} />
      <path className="part muted" d={sidePath} />
      <path className="section-hatch-fill" d={sidePath} />
      <path className="void" d={sideHolePath} />
      <line className="technical-outline-heavy" x1={sideLeft} x2={sideRight} y1={baseTopY} y2={baseTopY} />
      <line className="technical-outline-heavy" x1={sideLeft + sideBottomRadius} x2={sideCx - countersinkDiameter / 2} y1={baseBottomY} y2={baseBottomY} />
      <line className="technical-outline-heavy" x1={sideCx + countersinkDiameter / 2} x2={sideRight - sideBottomRadius} y1={baseBottomY} y2={baseBottomY} />
    </>
  );
}

export function roundedBaseSection(left, right, top, bottom, bottomRadius) {
  return `
    M ${left} ${top}
    H ${right}
    V ${bottom - bottomRadius}
    Q ${right} ${bottom} ${right - bottomRadius} ${bottom}
    H ${left + bottomRadius}
    Q ${left} ${bottom} ${left} ${bottom - bottomRadius}
    Z`;
}

export function countersunkHoleSection(cx, top, bottom, shaftDiameter, countersinkDiameter, countersinkDepth) {
  const shaftHalf = shaftDiameter / 2;
  const countersinkHalf = countersinkDiameter / 2;
  const countersinkTop = bottom - countersinkDepth;

  return `
    M ${cx - shaftHalf} ${top}
    V ${countersinkTop}
    L ${cx - countersinkHalf} ${bottom}
    H ${cx + countersinkHalf}
    L ${cx + shaftHalf} ${countersinkTop}
    V ${top}
    Z`;
}

export function scaleFeatureProportionally(featureValue, referenceValue, referenceSize) {
  return (Number(featureValue) / Math.max(Number(referenceValue), 0.1)) * Number(referenceSize);
}

export function capsulePath(cx, cy, width, height) {
  const safeWidth = Math.max(0.1, Number(width || 0.1));
  const safeHeight = Math.max(0.1, Number(height || 0.1));

  if (safeWidth >= safeHeight) {
    const radius = safeHeight / 2;
    const left = cx - safeWidth / 2;
    const right = cx + safeWidth / 2;
    const top = cy - radius;
    const bottom = cy + radius;

    return `
      M ${left + radius} ${top}
      H ${right - radius}
      A ${radius} ${radius} 0 0 1 ${right - radius} ${bottom}
      H ${left + radius}
      A ${radius} ${radius} 0 0 1 ${left + radius} ${top}
      Z`;
  }

  const radius = safeWidth / 2;
  const left = cx - radius;
  const right = cx + radius;
  const top = cy - safeHeight / 2;
  const bottom = cy + safeHeight / 2;

  return `
    M ${left} ${top + radius}
    A ${radius} ${radius} 0 0 1 ${right} ${top + radius}
    V ${bottom - radius}
    A ${radius} ${radius} 0 0 1 ${left} ${bottom - radius}
    Z`;
}

export function scaleBaseHeight(value, { scale = 5.2, min = 8, max = 52 } = {}) {
  return clamp(Number(value || 0) * scale, min, max);
}

export function scaleRangeDimension(value, { maxValue, maxSize, minSize = 0, readableCurve = 0 }) {
  const safeValue = Math.max(0.1, Number(value || 0.1));
  const safeMaxValue = Math.max(safeValue, Number(maxValue || safeValue));

  if (readableCurve > 0) {
    return scaleReadableAxis(safeValue, {
      maxValue: safeMaxValue,
      maxSize,
      minSize,
      curve: readableCurve
    });
  }

  const scale = maxSize / safeMaxValue;

  return clamp(safeValue * scale, Math.min(minSize, maxSize), maxSize);
}

export function scalePlanDimensions(
  widthValue,
  heightValue,
  {
    maxWidth,
    maxHeight,
    maxWidthValue,
    maxHeightValue,
    preferredScale,
    minWidth = 0,
    minHeight = 0,
    minReadableSize = 0,
    readableCurve = 0
  }
) {
  const safeWidth = Math.max(0.1, Number(widthValue || 0.1));
  const safeHeight = Math.max(0.1, Number(heightValue || 0.1));
  const safeMaxWidthValue = Math.max(safeWidth, Number(maxWidthValue || safeWidth));
  const safeMaxHeightValue = Math.max(safeHeight, Number(maxHeightValue || safeHeight));

  if (readableCurve > 0) {
    const width = scaleReadableAxis(safeWidth, {
      maxValue: safeMaxWidthValue,
      maxSize: maxWidth,
      minSize: Math.max(minWidth, minReadableSize),
      curve: readableCurve
    });
    const height = scaleReadableAxis(safeHeight, {
      maxValue: safeMaxHeightValue,
      maxSize: maxHeight,
      minSize: Math.max(minHeight, minReadableSize),
      curve: readableCurve
    });

    return {
      width,
      height,
      scale: Math.min(width / safeWidth, height / safeHeight)
    };
  }

  const rangeScale = Math.min(
    preferredScale,
    maxWidth / safeMaxWidthValue,
    maxHeight / safeMaxHeightValue
  );

  return {
    width: clamp(safeWidth * rangeScale, Math.min(minWidth, maxWidth), maxWidth),
    height: clamp(safeHeight * rangeScale, Math.min(minHeight, maxHeight), maxHeight),
    scale: rangeScale
  };
}

export function scaleReadableAxis(value, { maxValue, maxSize, minSize, curve }) {
  const safeValue = Math.max(0.1, Number(value || 0.1));
  const safeMaxValue = Math.max(safeValue, Number(maxValue || safeValue));
  const denominator = 1 - Math.exp(-safeMaxValue / curve);
  const scaledValue = denominator > 0
    ? maxSize * ((1 - Math.exp(-safeValue / curve)) / denominator)
    : safeValue;

  return clamp(scaledValue, Math.min(minSize, maxSize), maxSize);
}

export function cornerRadius(width, height, { max, ratio }) {
  const shortestSide = Math.min(Number(width || 0), Number(height || 0));

  return Math.min(max, shortestSide / 2, shortestSide * ratio);
}

export function parameterMax(format, key, fallback) {
  return format?.parameters?.find((parameter) => parameter.key === key)?.max ?? fallback;
}

function BaseU({ format, values, activeKey, onSelect }) {
  const diameterValue = Number(values.diametro || values.profundidadeCanal || 8);
  const thicknessValue = Number(values.espessura || values.espessuraChapa || 1.5);
  const lengthValue = Number(values.comprimento || 25);
  const hasNeck = values.pescoco === true || values.pescoco === "true";
  const innerRadius = scaleReadableAxis(diameterValue, {
    maxValue: parameterMax(format, "diametro", 60),
    maxSize: 72,
    minSize: 34,
    curve: 22
  });
  const wall = scaleReadableAxis(thicknessValue, {
    maxValue: parameterMax(format, "espessura", 3),
    maxSize: 18,
    minSize: 7,
    curve: 1.4
  });
  const outerRadius = innerRadius + wall;
  const sectionCx = 238;
  const sectionCy = 224;
  const openingAngle = Math.PI * 0.29;
  const outerStartX = sectionCx - outerRadius * Math.cos(openingAngle);
  const outerStartY = sectionCy - outerRadius * Math.sin(openingAngle);
  const outerEndX = sectionCx + outerRadius * Math.cos(openingAngle);
  const outerEndY = outerStartY;
  const innerStartX = sectionCx - innerRadius * Math.cos(openingAngle);
  const innerStartY = sectionCy - innerRadius * Math.sin(openingAngle);
  const innerEndX = sectionCx + innerRadius * Math.cos(openingAngle);
  const innerEndY = innerStartY;
  const sectionBottom = sectionCy + outerRadius;
  const endRadius = wall / 2;
  const sectionPath = [
    `M ${outerStartX} ${outerStartY}`,
    `A ${outerRadius} ${outerRadius} 0 1 0 ${outerEndX} ${outerEndY}`,
    `A ${endRadius} ${endRadius} 0 0 0 ${innerEndX} ${innerEndY}`,
    `A ${innerRadius} ${innerRadius} 0 1 1 ${innerStartX} ${innerStartY}`,
    `A ${endRadius} ${endRadius} 0 0 0 ${outerStartX} ${outerStartY}`,
    "Z"
  ].join(" ");
  const sideLength = scaleReadableAxis(lengthValue, {
    maxValue: parameterMax(format, "comprimento", 100),
    maxSize: 212,
    minSize: 104,
    curve: 38
  });
  const sideLeft = 446;
  const sideRight = sideLeft + sideLength;
  const sideTop = sectionCy - outerRadius;
  const sideShoulder = sideTop + clamp(outerRadius * 0.38, 18, 34);
  const sideBottom = sectionBottom;
  const sidePath = [
    `M ${sideLeft} ${sideBottom}`,
    `L ${sideLeft} ${sideShoulder}`,
    `C ${sideLeft + 8} ${sideTop}, ${sideRight - 8} ${sideTop}, ${sideRight} ${sideShoulder}`,
    `L ${sideRight} ${sideBottom}`,
    "Z"
  ].join(" ");
  const stemWidth = clamp(innerRadius * 0.42, 22, 38);
  const stemTop = sectionCy;
  const stemBottom = sectionCy + innerRadius + wall * 0.65;
  const lengthDimensionY = sideBottom + 38;
  const diameterDimensionY = lengthDimensionY;
  const viewTitleY = lengthDimensionY + 38;
  const sectionGuideTop = Math.max(104, sectionCy - outerRadius - 18);
  const innerBottom = sectionCy + innerRadius;

  return (
    <>
      <ViewTitle x={sectionCx} y={viewTitleY} lines={["Vista", "de seção"]} />
      <ViewTitle x={(sideLeft + sideRight) / 2} y={viewTitleY} lines={["Vista", "lateral"]} />
      <line className="technical-centerline" x1={sectionCx} x2={sectionCx} y1={sectionGuideTop} y2={sectionBottom + 18} />
      {hasNeck && (
        <rect
          className="part muted"
          x={sectionCx - stemWidth / 2}
          y={stemTop}
          width={stemWidth}
          height={stemBottom - stemTop}
          rx="2"
        />
      )}
      <path className="technical-section base-section" d={sectionPath} />
      <path className="part" d={sidePath} />
      <path
        className="technical-hidden"
        d={`M ${sideLeft + wall} ${sideShoulder} C ${sideLeft + wall + 8} ${sideTop + wall}, ${sideRight - wall - 8} ${sideTop + wall}, ${sideRight - wall} ${sideShoulder}`}
      />
      <line className="technical-centerline" x1={sideLeft - 12} x2={sideRight + 12} y1={sectionCy} y2={sectionCy} />
      {hasNeck && (
        <>
          <line className="technical-hidden" x1={(sideLeft + sideRight - stemWidth) / 2} x2={(sideLeft + sideRight - stemWidth) / 2} y1={stemTop} y2={sideBottom - wall * 0.35} />
          <line className="technical-hidden" x1={(sideLeft + sideRight + stemWidth) / 2} x2={(sideLeft + sideRight + stemWidth) / 2} y1={stemTop} y2={sideBottom - wall * 0.35} />
        </>
      )}
      <line className="technical-projection" x1={sectionCx - innerRadius} x2={sectionCx - innerRadius} y1={sectionCy} y2={diameterDimensionY - 5} />
      <line className="technical-projection" x1={sectionCx + innerRadius} x2={sectionCx + innerRadius} y1={sectionCy} y2={diameterDimensionY - 5} />
      <Dimension x1={sectionCx - innerRadius} y1={diameterDimensionY} x2={sectionCx + innerRadius} y2={diameterDimensionY} label={`${diameterValue} mm`} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={sectionCx} y1={innerBottom} x2={sectionCx} y2={sectionBottom} label={`${thicknessValue} mm`} paramKey="espessura" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={sideLeft} y1={lengthDimensionY} x2={sideRight} y2={lengthDimensionY} label={`${lengthValue} mm`} paramKey="comprimento" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

// Perfil U de fundo reto para tubo quadrado/retangular (base treno). A cavidade e o tubo mais a
// folga fixa; os pinos ficam no fundo do canal, igualmente espacados no comprimento. Quantidade e
// diametro vem das medidas (quando o toggle esta ligado) ou de technicalDefaults da variante.
function BaseURect({ format, values, activeKey, onSelect }) {
  const sizeXValue = Number(values.tamanhoBaseX || 20);
  const sizeYValue = Number(values.tamanhoBaseY || 20);
  const lengthValue = Number(values.comprimento || 50);
  const thicknessValue = Number(values.espessura || 2);
  const technical = resolveVariant(format, values)?.cad?.technicalDefaults || {};
  const fitAllowanceMm = Number(technical.fitAllowanceMm ?? 0);
  const pinCount = Math.max(0, Math.round(Number(
    activeParameterValue(format, values, "quantidadePinos") ?? technical.quantidadePinos ?? 0
  ) || 0));
  const pinDiameterMm = Number(activeParameterValue(format, values, "diametroFuro") ?? technical.diametroFuro ?? 0) || 0;
  const pinHeightMm = Number(technical.pinHeightMm ?? 0);
  const pinParamKeys = ["diametroFuro", "quantidadePinos"];
  const { width: tubeWidth, height: tubeHeight, scale: sectionScale } = scalePlanDimensions(sizeXValue, sizeYValue, {
    maxWidth: 172,
    maxHeight: 164,
    maxWidthValue: parameterMax(format, "tamanhoBaseX", 60),
    maxHeightValue: parameterMax(format, "tamanhoBaseY", 60),
    minReadableSize: 58,
    readableCurve: 34
  });
  const wall = scaleReadableAxis(thicknessValue, {
    maxValue: parameterMax(format, "espessura", 4),
    maxSize: 20,
    minSize: 8,
    curve: 2.2
  });
  // A folga real (decimos de mm) some na escala; desenhada exagerada, so para ser vista.
  const gap = fitAllowanceMm > 0 ? 3 : 0;
  const pinWidth = clamp(pinDiameterMm * sectionScale, 8, 15);
  const pinHeight = clamp(pinHeightMm * sectionScale, 10, 18);
  const tubeCorner = cornerRadius(tubeWidth, tubeHeight, { max: 7, ratio: 0.12 });
  const tubeWallInset = clamp(Math.min(tubeWidth, tubeHeight) * 0.07, 4, 7);
  const floorY = 336;
  const innerFloorY = floorY - wall;
  const tubeBottom = innerFloorY;
  const tubeTop = tubeBottom - tubeHeight;
  // As paredes laterais terminam rente a face superior do tubo.
  const wallTop = tubeTop;
  const outerRadius = Math.min(4, wall);

  const sectionCx = 250;
  const tubeLeft = sectionCx - tubeWidth / 2;
  const tubeRight = sectionCx + tubeWidth / 2;
  const innerLeft = tubeLeft - gap;
  const innerRight = tubeRight + gap;
  const outerLeft = innerLeft - wall;
  const outerRight = innerRight + wall;
  const sectionPath = [
    `M ${outerLeft} ${wallTop}`,
    `V ${floorY - outerRadius}`,
    `Q ${outerLeft} ${floorY} ${outerLeft + outerRadius} ${floorY}`,
    `H ${outerRight - outerRadius}`,
    `Q ${outerRight} ${floorY} ${outerRight} ${floorY - outerRadius}`,
    `V ${wallTop}`,
    `H ${innerRight}`,
    `V ${innerFloorY}`,
    `H ${innerLeft}`,
    `V ${wallTop}`,
    "Z"
  ].join(" ");

  const sideLength = scaleReadableAxis(lengthValue, {
    maxValue: parameterMax(format, "comprimento", 100),
    maxSize: 206,
    minSize: 104,
    curve: 40
  });
  const sideLeft = 462;
  const sideRight = sideLeft + sideLength;
  const sideCx = (sideLeft + sideRight) / 2;
  const tubeOverhang = 26;
  const pinPositions = Array.from({ length: pinCount }, (_, index) => {
    return sideLeft + (sideLength * (index + 1)) / (pinCount + 1);
  });

  const dimensionY = floorY + 44;
  const viewTitleY = floorY + 84;
  const thicknessDimensionY = tubeTop + tubeHeight * 0.55;
  const pinNoteY = wallTop - 26;

  return (
    <>
      <ViewTitle x={sectionCx} y={viewTitleY} lines={["Vista", "de seção"]} />
      <ViewTitle x={sideCx} y={viewTitleY} lines={["Vista", "lateral"]} />

      <line className="technical-centerline" x1={sectionCx} x2={sectionCx} y1={wallTop - 2} y2={floorY + 16} />
      <rect className="void" x={tubeLeft} y={tubeTop} width={tubeWidth} height={tubeHeight} rx={tubeCorner} />
      <rect
        className="technical-projection"
        fill="none"
        x={tubeLeft + tubeWallInset}
        y={tubeTop + tubeWallInset}
        width={Math.max(4, tubeWidth - tubeWallInset * 2)}
        height={Math.max(4, tubeHeight - tubeWallInset * 2)}
        rx={Math.max(0, tubeCorner - tubeWallInset / 2)}
      />
      <DrawingNote x={sectionCx} y={tubeTop + tubeHeight * 0.4 + 4} text="tubo" anchor="middle" muted />
      {pinCount > 0 && (
        <path className="part" d={barbedPinPath(sectionCx, innerFloorY, pinWidth, pinHeight)} />
      )}
      <path className="technical-section base-section" d={sectionPath} />
      <path className="section-hatch-fill" d={sectionPath} />
      <line className="technical-outline-heavy" x1={outerLeft + outerRadius} x2={outerRight - outerRadius} y1={floorY} y2={floorY} />

      <line className="technical-projection" x1={tubeLeft} x2={tubeLeft} y1={tubeBottom} y2={dimensionY - 5} />
      <line className="technical-projection" x1={tubeRight} x2={tubeRight} y1={tubeBottom} y2={dimensionY - 5} />
      <Dimension x1={tubeLeft} y1={dimensionY} x2={tubeRight} y2={dimensionY} label={`${sizeXValue} mm`} paramKey="tamanhoBaseX" activeKey={activeKey} onSelect={onSelect} />
      <line className="technical-projection" x1={outerLeft - 34} x2={outerLeft} y1={tubeTop} y2={tubeTop} />
      <line className="technical-projection" x1={outerLeft - 34} x2={outerLeft} y1={tubeBottom} y2={tubeBottom} />
      <Dimension x1={outerLeft - 26} y1={tubeTop} x2={outerLeft - 26} y2={tubeBottom} label={`${sizeYValue} mm`} paramKey="tamanhoBaseY" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={innerRight} y1={thicknessDimensionY} x2={outerRight} y2={thicknessDimensionY} label={`${thicknessValue} mm`} paramKey="espessura" activeKey={activeKey} onSelect={onSelect} />

      {/* O tubo continua alem da sapata; dentro dela fica escondido pela parede lateral. */}
      <path
        className="void"
        d={`M ${sideLeft} ${tubeTop} H ${sideLeft - tubeOverhang} ${tubeBreakPath(sideLeft - tubeOverhang, tubeTop, tubeBottom)} H ${sideLeft}`}
      />
      <path
        className="void"
        d={`M ${sideRight} ${tubeTop} H ${sideRight + tubeOverhang} ${tubeBreakPath(sideRight + tubeOverhang, tubeTop, tubeBottom)} H ${sideRight}`}
      />
      <rect className="part" x={sideLeft} y={wallTop} width={sideLength} height={floorY - wallTop} rx={outerRadius} />
      <line className="technical-hidden" x1={sideLeft} x2={sideRight} y1={innerFloorY} y2={innerFloorY} />
      {pinPositions.map((pinX) => (
        <g key={`pin-${pinX}`}>
          <line className="technical-centerline" x1={pinX} x2={pinX} y1={innerFloorY - pinHeight - 10} y2={floorY + 10} />
          <path className="technical-hidden" d={barbedPinPath(pinX, innerFloorY, pinWidth, pinHeight)} />
        </g>
      ))}
      <line className="technical-outline-heavy" x1={sideLeft + outerRadius} x2={sideRight - outerRadius} y1={floorY} y2={floorY} />
      {pinCount > 0 && (
        <PinCallout
          x={sideLeft}
          y={pinNoteY}
          leader={`M ${pinPositions[0]} ${innerFloorY - pinHeight} V ${pinNoteY + 6}`}
          count={pinCount}
          diameter={pinDiameterMm}
          paramKeys={pinParamKeys}
          activeKey={activeKey}
          onSelect={onSelect}
        />
      )}
      <Dimension x1={sideLeft} y1={dimensionY} x2={sideRight} y2={dimensionY} label={`${lengthValue} mm`} paramKey="comprimento" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

// Pino com farpa: haste reta e cabeca conica mais larga, apoiado no fundo do canal.
export function barbedPinPath(cx, baseY, width, height) {
  const stem = width / 2;
  const barb = stem + Math.min(3, width * 0.22);
  const barbY = baseY - height * 0.55;
  const tipY = baseY - height;

  return [
    `M ${cx - stem} ${baseY}`,
    `V ${barbY}`,
    `L ${cx - barb} ${barbY}`,
    `L ${cx - stem * 0.45} ${tipY}`,
    `H ${cx + stem * 0.45}`,
    `L ${cx + barb} ${barbY}`,
    `L ${cx + stem} ${barbY}`,
    `V ${baseY}`
  ].join(" ");
}

// Linha de ruptura em S na ponta do tubo, que continua alem da sapata.
export function tubeBreakPath(x, fromY, toY) {
  const middle = (fromY + toY) / 2;
  const direction = toY > fromY ? 1 : -1;
  const quarter = Math.abs(toY - fromY) / 4;

  return `C ${x + 7} ${middle - direction * quarter}, ${x - 7} ${middle + direction * quarter}, ${x} ${toY}`;
}

// Valor de um parametro que esta ativo (sem dependsOn ou com o toggle ligado); senao null.
export function activeParameterValue(format, values, key) {
  const parameter = format?.parameters?.find((item) => item.key === key);
  if (!parameter || (parameter.dependsOn && !values?.[parameter.dependsOn])) {
    return null;
  }
  const raw = values?.[key] ?? parameter.defaultValue;
  return raw === "" || raw === null || raw === undefined ? null : raw;
}

// Chamada dos pinos (quantidade e diametro do furo): editavel, leva ao campo do diametro.
export function PinCallout({ x, y, leader, count, diameter, paramKeys, activeKey, onSelect }) {
  const measurementSystem = useContext(MeasurementSystemContext);
  const decorative = useContext(DecorativeContext);
  const displayDiameter = formatMeasurement(diameter, "mm", measurementSystem);
  const text = `${count} ${count === 1 ? "pino" : "pinos"} Ø${displayDiameter}`;
  const active = paramKeys.includes(activeKey);

  return (
    <g
      className={`dimension dimension--callout${active ? " is-active" : ""}`}
      role={decorative ? undefined : "button"}
      tabIndex={decorative ? -1 : 0}
      aria-label={decorative ? undefined : `Editar pinos: ${text}, para furo de ${displayDiameter}`}
      onClick={() => onSelect(paramKeys[0])}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          onSelect(paramKeys[0]);
        }
      }}
    >
      <path className="technical-projection" d={leader} fill="none" />
      <text x={x} y={y} style={{ textAnchor: "start" }}>{text}</text>
    </g>
  );
}

// Anotacao fixa do desenho (folga, tubo): nao e cota editavel.
export function DrawingNote({ x, y, text, anchor = "start", leader, muted = false }) {
  return (
    <g className={`drawing-note${muted ? " is-muted" : ""}`}>
      {leader && <path className="technical-projection" d={leader} fill="none" />}
      <text x={x} y={y} style={{ textAnchor: anchor }}>{text}</text>
    </g>
  );
}

export function ViewTitle({ x, y, lines, anchor = "middle" }) {
  return (
    <text className="drawing-view-title" x={x} y={y} style={{ textAnchor: anchor }}>
      {lines.map((line, index) => (
        <tspan key={line} x={x} dy={index === 0 ? 0 : "1.05em"}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

export function Dimension({ x1, y1, x2, y2, label, paramKey, activeKey, onSelect }) {
  const measurementSystem = useContext(MeasurementSystemContext);
  const decorative = useContext(DecorativeContext);
  const parameters = useContext(ParametersContext);
  const parameter = parameters.find((item) => item.key === paramKey);
  const active = !parameter?.fixed && activeKey === paramKey;
  const editable = !decorative && !parameter?.fixed;
  const displayLabel = formatDimensionLabel(label, getParameterMeasurementSystem(parameter, measurementSystem));
  const startX = Number(x1);
  const startY = Number(y1);
  const endX = Number(x2);
  const endY = Number(y2);
  const dx = endX - startX;
  const dy = endY - startY;
  const length = Math.hypot(dx, dy);
  const ux = length > 0 ? dx / length : 0;
  const uy = length > 0 ? dy / length : 0;
  const inset = Math.min(7, Math.max(0, length / 6));
  const lineX1 = startX + ux * inset;
  const lineY1 = startY + uy * inset;
  const lineX2 = endX - ux * inset;
  const lineY2 = endY - uy * inset;
  const vertical = Math.abs(dx) < Math.abs(dy);
  // Cota curta (parede, pino): o texto vai para fora da seta, no sentido da cota, em vez de
  // ficar em cima do desenho.
  const short = !vertical && length < SHORT_DIMENSION_LENGTH;
  const direction = dx < 0 ? -1 : 1;
  let labelX = (startX + endX) / 2;
  let labelY = (startY + endY) / 2 - 9;
  let textAnchor = "middle";

  if (vertical) {
    labelX = startX + (startX < 320 ? -16 : 16);
    labelY = (startY + endY) / 2 + 6;
    textAnchor = startX < 320 ? "end" : "start";
  } else if (short) {
    labelX = endX + direction * 12;
    labelY = endY + 7;
    textAnchor = direction > 0 ? "start" : "end";
  }

  return (
    <g
      className={`dimension${active ? " is-active" : ""}${short ? " is-short" : ""}`}
      style={editable ? undefined : { cursor: "default" }}
      role={editable ? "button" : undefined}
      tabIndex={editable ? 0 : undefined}
      aria-label={!editable ? undefined : `Editar medida de ${displayLabel}`}
      onClick={editable ? () => onSelect(paramKey) : undefined}
      onKeyDown={!editable ? undefined : (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(paramKey);
        }
      }}
    >
      {/* Cota de comprimento zero fica clicavel pelo texto, sem setas empilhadas. */}
      <line
        x1={lineX1}
        y1={lineY1}
        x2={lineX2}
        y2={lineY2}
        markerStart={length > 0 ? "url(#arrow)" : undefined}
        markerEnd={length > 0 ? "url(#arrow)" : undefined}
      />
      <text x={labelX} y={labelY} style={{ textAnchor }}>{displayLabel}</text>
    </g>
  );
}

function ScrewFeatureCallout({
  anchorX,
  anchorY,
  elbowX,
  elbowY,
  textX,
  textY,
  diameter,
  paramKey,
  activeKey,
  onSelect
}) {
  const measurementSystem = useContext(MeasurementSystemContext);
  const decorative = useContext(DecorativeContext);
  const displayDiameter = formatMeasurement(diameter, "mm", measurementSystem);
  const active = activeKey === paramKey;

  return (
    <g
      className={`dimension dimension--callout${active ? " is-active" : ""}`}
      role={decorative ? undefined : "button"}
      tabIndex={decorative ? -1 : 0}
      aria-label={decorative ? undefined : `Furo para parafuso de ${displayDiameter}`}
      onClick={() => onSelect(paramKey)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          onSelect(paramKey);
        }
      }}
    >
      <path
        className="technical-projection"
        d={`M ${anchorX} ${anchorY} L ${elbowX} ${elbowY} H ${textX + 176}`}
        fill="none"
      />
      <circle cx={anchorX} cy={anchorY} r="2.5" fill="#314044" />
      <text
        x={textX}
        y={textY}
        fill="#314044"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="12"
        fontWeight="700"
        style={{ textAnchor: "start" }}
      >
        Parafuso Ø{displayDiameter}
      </text>
    </g>
  );
}

export function formatDimensionLabel(label, measurementSystem) {
  const match = String(label).match(/^(-?\d+(?:\.\d+)?) mm$/);

  return match
    ? formatMeasurement(Number(match[1]), "mm", measurementSystem)
    : label;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
