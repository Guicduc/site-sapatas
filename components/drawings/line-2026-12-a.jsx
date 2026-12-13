"use client";

// Desenhos parametricos da linha 2026-12 (grupo A). Helpers vem de components/parametric-drawing.jsx.
// As pecas aparecem em uso (nao na orientacao de impressao) e na escala real em mm, uma unica
// escala por desenho. So detalhes de decimos de mm (labio, chanfro) sao desenhados exagerados.
// Geometria: Produtos/prototipos-benchmark/moveis/*.py e oficina/sola-nivelador.py.

import { useLayoutEffect, useRef, useState } from "react";

import {
  Dimension,
  DrawingNote,
  ViewTitle,
  baseBottomY,
  capsulePath,
  clamp,
  parameterMax,
  scaleReadableAxis,
  topViewY,
  viewLabelX
} from "@/components/parametric-drawing";

// Parede e sola fixas das capas (scripts do Grasshopper).
const WALL = 2.4;
const SOLE = 3;
// Parede presumida do tubo do cliente, so para desenhar o furo do tubo.
const TUBE_WALL = 1.5;
const CENTER_X = 380;
// Vista superior: cabe entre y=75 e y=265 (acima da divisao do desenho compacto, y=305).
const TOP_MAX_W = 230;
const TOP_MAX_H = 190;
// Corte: do piso (y=440) ate a borda, deixando o tubo sair por cima sem invadir a vista superior.
const SECTION_MAX_W = 230;
const SECTION_MAX_H = 118;
const TUBE_EXTENSION = 26;
const PREFERRED_SCALE = 7;
// Cotas verticais a esquerda precisam de x < 320 para o texto ficar do lado de fora.
const LEFT_DIMENSION_MAX_X = 300;
// Vista superior com cota vertical a esquerda: titulo acima da cota para nao encostar no texto.
const SIDE_TITLE_Y = 104;

// --- Helpers -------------------------------------------------------------------------------

// Valor exibido (o que o cliente digitou) e valor desenhado (limitado a faixa do parametro).
function readValue(format, values, key, fallback) {
  const parameter = format?.parameters?.find((item) => item.key === key);
  const raw = values?.[key];
  const parsed = raw === "" || raw === null || raw === undefined ? Number.NaN : Number(raw);
  const fallbackValue = Number(parameter?.defaultValue ?? parameter?.default ?? fallback);
  const shown = Number.isFinite(parsed) ? parsed : Number.isFinite(fallbackValue) ? fallbackValue : fallback;
  const min = Number(parameter?.min);
  const max = Number(parameter?.max);
  const value = clamp(
    shown,
    Number.isFinite(min) ? min : Number.NEGATIVE_INFINITY,
    Number.isFinite(max) ? max : Number.POSITIVE_INFINITY
  );

  return { shown, value };
}

function technicalValue(format, key, fallback) {
  const raw = Number(format?.variants?.[0]?.cad?.technicalDefaults?.[key]);
  return Number.isFinite(raw) ? raw : fallback;
}

function mm(value) {
  return `${Number(Number(value).toFixed(2))} mm`;
}

function degrees(value) {
  return `${Number(Number(value).toFixed(1))}°`;
}

// Maior escala (px/mm) que respeita todos os limites [px, mm].
function fitScale(preferred, ...limits) {
  return limits.reduce((scale, [px, size]) => (size > 0 ? Math.min(scale, px / size) : scale), preferred);
}

function pathFrom(points, close = true) {
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x} ${y}`).join(" ") + (close ? " Z" : "");
}

// Linha de ruptura em S entre dois pontos (tubo que continua alem do desenho).
function breakPath([x1, y1], [x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const wave = 7;

  return `C ${x1 + dx * 0.25 + nx * wave} ${y1 + dy * 0.25 + ny * wave}, ${x1 + dx * 0.75 - nx * wave} ${y1 + dy * 0.75 - ny * wave}, ${x2} ${y2}`;
}

// Arco SVG de p1 a p3 passando por p2 (equivale ao rg.Arc de tres pontos do Grasshopper).
function arcThrough(p1, p2, p3) {
  const [x1, y1] = p1;
  const [x2, y2] = p2;
  const [x3, y3] = p3;
  const d = 2 * (x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2));

  if (Math.abs(d) < 1e-9) {
    return `L ${x3} ${y3}`;
  }

  const s1 = x1 * x1 + y1 * y1;
  const s2 = x2 * x2 + y2 * y2;
  const s3 = x3 * x3 + y3 * y3;
  const ux = (s1 * (y2 - y3) + s2 * (y3 - y1) + s3 * (y1 - y2)) / d;
  const uy = (s1 * (x3 - x2) + s2 * (x1 - x3) + s3 * (x2 - x1)) / d;
  const radius = Math.hypot(x1 - ux, y1 - uy);
  // Na tela (y para baixo), giro positivo = horario = sweep 1.
  const sweep = (x2 - x1) * (y3 - y2) - (y2 - y1) * (x3 - x2) > 0 ? 1 : 0;
  const a1 = Math.atan2(y1 - uy, x1 - ux);
  const a3 = Math.atan2(y3 - uy, x3 - ux);
  const turn = Math.PI * 2;
  const travel = ((((sweep ? a3 - a1 : a1 - a3) % turn) + turn) % turn);

  return `A ${radius} ${radius} 0 ${travel > Math.PI ? 1 : 0} ${sweep} ${x3} ${y3}`;
}

// Secao revolucionada: meio perfil [raio, z] espelhado no eixo (pontos com raio 0 sao ignorados).
function revolvedSectionPath(halfProfile, toScreen) {
  const right = halfProfile.filter(([radius]) => radius > 0);
  const left = [...right].reverse().map(([radius, z]) => [-radius, z]);

  return pathFrom([...right, ...left].map(toScreen));
}

function ProjectionLine({ from, to }) {
  return <line className="technical-projection" x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />;
}

function CenterCross({ x, y, size }) {
  return (
    <>
      <line className="technical-centerline" x1={x - size} x2={x + size} y1={y} y2={y} />
      <line className="technical-centerline" x1={x} x2={x} y1={y - size} y2={y + size} />
    </>
  );
}

// O desenho compacto (mobile) e uma copia decorativa: fora da ordem de foco e do leitor de tela.
function useDecorativeCopy(ref) {
  const [decorative, setDecorative] = useState(false);

  useLayoutEffect(() => {
    setDecorative(Boolean(ref.current?.closest?.(".drawing-panel--compact")));
  }, [ref]);

  return decorative;
}

// Cota angular clicavel. Angulos em graus no sentido matematico (0 = direita, 90 = para cima).
// O arco e feito de segmentos <line> para herdar o estilo de .dimension (inclusive a cota ativa).
function AngleDimension({ cx, cy, radius, from, to, label, labelX, labelY, anchor = "start", paramKey, activeKey, onSelect }) {
  const ref = useRef(null);
  const decorative = useDecorativeCopy(ref);
  const active = activeKey === paramKey;
  const span = to - from;
  const inset = Math.sign(span) * Math.min(Math.abs(span) / 6, (7 / Math.max(radius, 1)) * (180 / Math.PI));
  const start = from + inset;
  const end = to - inset;
  const count = Math.max(2, Math.ceil(Math.abs(end - start) / 5));
  const points = Array.from({ length: count + 1 }, (_, index) => {
    const angle = ((start + ((end - start) * index) / count) * Math.PI) / 180;
    return [cx + radius * Math.cos(angle), cy - radius * Math.sin(angle)];
  });
  const drawArc = Math.abs(span) >= 2;
  const select = () => onSelect?.(paramKey);

  return (
    <g
      ref={ref}
      className={`dimension${active ? " is-active" : ""}`}
      role={decorative ? undefined : "button"}
      tabIndex={decorative ? -1 : 0}
      aria-label={decorative ? undefined : `Editar medida de ${label}`}
      onClick={select}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          select();
        }
      }}
    >
      {drawArc && points.slice(1).map((point, index) => (
        <line
          key={`arc-${index}`}
          x1={points[index][0]}
          y1={points[index][1]}
          x2={point[0]}
          y2={point[1]}
          markerStart={index === 0 ? "url(#arrow)" : undefined}
          markerEnd={index === count - 1 ? "url(#arrow)" : undefined}
        />
      ))}
      <text x={labelX} y={labelY} style={{ textAnchor: anchor }}>{label}</text>
    </g>
  );
}

// --- Capas externas (copo com sola de 3 mm e parede de 2,4 mm) ----------------------------

// Corte A-A do copo, simetrico, com a peca de encaixe (tubo/perfil) entrando ate a sola.
function CupSection({
  s,
  outerHalf,
  cavityHalf,
  tubeHalf,
  depth,
  depthShown,
  chamfer = 0,
  hollow,
  tubeLabel = "tubo",
  widthDimension,
  activeKey,
  onSelect
}) {
  const cx = CENTER_X;
  const floorY = baseBottomY;
  const rimY = floorY - (depth + SOLE) * s;
  const seatY = floorY - SOLE * s;
  const oL = cx - outerHalf * s;
  const oR = cx + outerHalf * s;
  const iL = cx - cavityHalf * s;
  const iR = cx + cavityHalf * s;
  const tL = cx - tubeHalf * s;
  const tR = cx + tubeHalf * s;
  const c = chamfer > 0 ? Math.max(2, chamfer * s) : 0;
  const tubeTopY = rimY - TUBE_EXTENSION;
  const tubeWall = clamp(TUBE_WALL * s, 4, Math.max(4, (tR - tL) * 0.2));
  const depthX = Math.min(oL - 34, LEFT_DIMENSION_MAX_X);
  const sectionPath = [
    `M ${oL + c} ${floorY}`,
    `H ${oR - c}`,
    `L ${oR} ${floorY - c}`,
    `V ${rimY}`,
    `H ${iR + c}`,
    `L ${iR} ${rimY + c}`,
    `V ${seatY}`,
    `H ${iL}`,
    `V ${rimY + c}`,
    `L ${iL - c} ${rimY}`,
    `H ${oL}`,
    `V ${floorY - c}`,
    "Z"
  ].join(" ");
  const tubePath = `M ${tL} ${tubeTopY} V ${seatY} H ${tR} V ${tubeTopY} ${breakPath([tR, tubeTopY], [tL, tubeTopY])} Z`;

  return (
    <g>
      <ViewTitle x={viewLabelX} y={floorY + 20} lines={["Corte", "A-A"]} />
      <line className="technical-datum" x1="132" x2="652" y1={floorY} y2={floorY} />
      <path className="void" d={tubePath} />
      {hollow && tR - tL > tubeWall * 3 && (
        <path
          className="technical-projection"
          fill="none"
          d={`M ${tL + tubeWall} ${tubeTopY + 4} V ${seatY} M ${tR - tubeWall} ${tubeTopY + 4} V ${seatY}`}
        />
      )}
      <path className="technical-section base-section" d={sectionPath} />
      <path className="section-hatch-fill" d={sectionPath} />
      <line className="technical-outline-heavy" x1={oL + c} x2={oR - c} y1={floorY} y2={floorY} />
      <line className="technical-centerline" x1={cx} x2={cx} y1={tubeTopY - 12} y2={floorY + 18} />
      <DrawingNote x={tR + 10} y={tubeTopY + 10} text={tubeLabel} muted />

      <ProjectionLine from={[iL, seatY]} to={[depthX - 6, seatY]} />
      <ProjectionLine from={[oL, rimY]} to={[depthX - 6, rimY]} />
      <Dimension x1={depthX} y1={seatY} x2={depthX} y2={rimY} label={mm(depthShown)} paramKey="profundidade" activeKey={activeKey} onSelect={onSelect} />

      {widthDimension && (
        <>
          <ProjectionLine from={[tL, seatY]} to={[tL, floorY + 45]} />
          <ProjectionLine from={[tR, seatY]} to={[tR, floorY + 45]} />
          <Dimension x1={tL} y1={floorY + 40} x2={tR} y2={floorY + 40} label={widthDimension.label} paramKey={widthDimension.key} activeKey={activeKey} onSelect={onSelect} />
        </>
      )}
    </g>
  );
}

function CapRound({ format, values, activeKey, onSelect }) {
  const diameter = readValue(format, values, "diametro", 25);
  const depth = readValue(format, values, "profundidade", 18);
  const folga = technicalValue(format, "folga", 0);
  const tubeR = diameter.value / 2;
  const cavityR = tubeR + folga;
  const outerR = cavityR + WALL;
  const s = fitScale(PREFERRED_SCALE, [TOP_MAX_W, outerR * 2], [TOP_MAX_H, outerR * 2], [SECTION_MAX_H, depth.value + SOLE]);
  const cx = CENTER_X;
  const cy = topViewY;
  const dimY = cy - outerR * s - 24;
  const tubeWall = clamp(TUBE_WALL * s, 4, tubeR * s * 0.4);

  return (
    <>
      <g>
        <ViewTitle x={viewLabelX} y={cy - 8} lines={["Vista", "superior"]} />
        <line className="technical-centerline" x1={cx} x2={cx} y1={cy - outerR * s - 12} y2={cy + outerR * s + 16} />
        <line className="technical-centerline" x1={cx - outerR * s - 16} x2={cx + outerR * s + 16} y1={cy} y2={cy} />
        <circle className="part" cx={cx} cy={cy} r={outerR * s} />
        <circle className="part muted" cx={cx} cy={cy} r={tubeR * s} />
        <circle className="void" cx={cx} cy={cy} r={Math.max(2, tubeR * s - tubeWall)} />
        <ProjectionLine from={[cx - tubeR * s, cy]} to={[cx - tubeR * s, dimY - 5]} />
        <ProjectionLine from={[cx + tubeR * s, cy]} to={[cx + tubeR * s, dimY - 5]} />
        <Dimension x1={cx - tubeR * s} y1={dimY} x2={cx + tubeR * s} y2={dimY} label={mm(diameter.shown)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      </g>
      <CupSection
        s={s}
        outerHalf={outerR}
        cavityHalf={cavityR}
        tubeHalf={tubeR}
        depth={depth.value}
        depthShown={depth.shown}
        chamfer={0.6}
        hollow
        widthDimension={{ key: "diametro", label: mm(diameter.shown) }}
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

function CapRect({ format, values, activeKey, onSelect }) {
  const width = readValue(format, values, "largura", 40);
  const second = readValue(format, values, "profundidadePerfil", 25);
  const depth = readValue(format, values, "profundidade", 18);
  const folga = technicalValue(format, "folga", 0.2);
  const offset = folga + WALL;
  const outerW = width.value + offset * 2;
  const outerH = second.value + offset * 2;
  const s = fitScale(
    PREFERRED_SCALE,
    [TOP_MAX_W, outerW],
    [TOP_MAX_H, outerH],
    [SECTION_MAX_W, outerW],
    [SECTION_MAX_H, depth.value + SOLE]
  );
  const cx = CENTER_X;
  const cy = topViewY;
  const tubeW = width.value * s;
  const tubeH = second.value * s;
  const hollow = width.value >= 10 && second.value >= 10;
  const tubeWall = clamp(TUBE_WALL * s, 4, Math.min(tubeW, tubeH) * 0.25);
  const outerLeft = cx - (outerW * s) / 2;
  const outerTop = cy - (outerH * s) / 2;
  const tubeLeft = cx - tubeW / 2;
  const tubeTop = cy - tubeH / 2;
  // Raio externo = 0,5 mm do canto interno + parede (script do Grasshopper).
  const outerRadius = Math.min((0.5 + WALL) * s, (outerH * s) / 2);
  const tubeRadius = Math.min(1 * s, tubeH / 2, tubeW / 2);
  const dimY = outerTop - 24;
  const sideX = Math.min(outerLeft - 30, LEFT_DIMENSION_MAX_X);

  return (
    <>
      <g>
        <ViewTitle x={viewLabelX} y={SIDE_TITLE_Y} lines={["Vista", "superior"]} />
        <line className="technical-centerline" x1={cx} x2={cx} y1={outerTop - 12} y2={outerTop + outerH * s + 16} />
        <line className="technical-centerline" x1={outerLeft - 16} x2={outerLeft + outerW * s + 16} y1={cy} y2={cy} />
        <rect className="part" x={outerLeft} y={outerTop} width={outerW * s} height={outerH * s} rx={outerRadius} />
        <rect className="part muted" x={tubeLeft} y={tubeTop} width={tubeW} height={tubeH} rx={tubeRadius} />
        {hollow && (
          <rect className="void" x={tubeLeft + tubeWall} y={tubeTop + tubeWall} width={tubeW - tubeWall * 2} height={tubeH - tubeWall * 2} rx={Math.max(0, tubeRadius - tubeWall / 2)} />
        )}
        <ProjectionLine from={[tubeLeft, tubeTop]} to={[tubeLeft, dimY - 5]} />
        <ProjectionLine from={[tubeLeft + tubeW, tubeTop]} to={[tubeLeft + tubeW, dimY - 5]} />
        <Dimension x1={tubeLeft} y1={dimY} x2={tubeLeft + tubeW} y2={dimY} label={mm(width.shown)} paramKey="largura" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[tubeLeft, tubeTop]} to={[sideX - 5, tubeTop]} />
        <ProjectionLine from={[tubeLeft, tubeTop + tubeH]} to={[sideX - 5, tubeTop + tubeH]} />
        <Dimension x1={sideX} y1={tubeTop} x2={sideX} y2={tubeTop + tubeH} label={mm(second.shown)} paramKey="profundidadePerfil" activeKey={activeKey} onSelect={onSelect} />
      </g>
      <CupSection
        s={s}
        outerHalf={outerW / 2}
        cavityHalf={width.value / 2 + folga}
        tubeHalf={width.value / 2}
        depth={depth.value}
        depthShown={depth.shown}
        hollow={hollow}
        tubeLabel={hollow ? "tubo" : "barra"}
        widthDimension={{ key: "largura", label: mm(width.shown) }}
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

function CapOblong({ format, values, activeKey, onSelect }) {
  const width = readValue(format, values, "largura", 20);
  const straight = readValue(format, values, "trechoReto", 20);
  const depth = readValue(format, values, "profundidade", 18);
  const folga = technicalValue(format, "folga", 0.2);
  const offset = folga + WALL;
  const tubeLength = width.value + straight.value;
  const outerW = tubeLength + offset * 2;
  const outerH = width.value + offset * 2;
  const s = fitScale(
    PREFERRED_SCALE,
    [TOP_MAX_W, outerW],
    [TOP_MAX_H, outerH],
    [SECTION_MAX_W, outerW],
    [SECTION_MAX_H, depth.value + SOLE]
  );
  const cx = CENTER_X;
  const cy = topViewY;
  const tubeWall = clamp(TUBE_WALL * s, 4, width.value * s * 0.25);
  const outerLeft = cx - (outerW * s) / 2;
  const outerTop = cy - (outerH * s) / 2;
  const tubeTop = cy - (width.value * s) / 2;
  const tubeBottom = cy + (width.value * s) / 2;
  const leftCenter = cx - (straight.value * s) / 2;
  const rightCenter = cx + (straight.value * s) / 2;
  const dimY = outerTop - 24;
  const sideX = Math.min(outerLeft - 30, LEFT_DIMENSION_MAX_X);

  return (
    <>
      <g>
        <ViewTitle x={viewLabelX} y={SIDE_TITLE_Y} lines={["Vista", "superior"]} />
        <line className="technical-centerline" x1={outerLeft - 16} x2={outerLeft + outerW * s + 16} y1={cy} y2={cy} />
        <path className="part" d={capsulePath(cx, cy, outerW * s, outerH * s)} />
        <path className="part muted" d={capsulePath(cx, cy, tubeLength * s, width.value * s)} />
        <path className="void" d={capsulePath(cx, cy, tubeLength * s - tubeWall * 2, width.value * s - tubeWall * 2)} />
        <CenterCross x={leftCenter} y={cy} size={8} />
        <CenterCross x={rightCenter} y={cy} size={8} />
        <ProjectionLine from={[leftCenter, cy - 10]} to={[leftCenter, dimY - 5]} />
        <ProjectionLine from={[rightCenter, cy - 10]} to={[rightCenter, dimY - 5]} />
        <Dimension x1={leftCenter} y1={dimY} x2={rightCenter} y2={dimY} label={mm(straight.shown)} paramKey="trechoReto" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[leftCenter, tubeTop]} to={[sideX - 5, tubeTop]} />
        <ProjectionLine from={[leftCenter, tubeBottom]} to={[sideX - 5, tubeBottom]} />
        <Dimension x1={sideX} y1={tubeTop} x2={sideX} y2={tubeBottom} label={mm(width.shown)} paramKey="largura" activeKey={activeKey} onSelect={onSelect} />
      </g>
      <CupSection
        s={s}
        outerHalf={outerW / 2}
        cavityHalf={tubeLength / 2 + folga}
        tubeHalf={tubeLength / 2}
        depth={depth.value}
        depthShown={depth.shown}
        hollow
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

function CapTriangle({ format, values, activeKey, onSelect }) {
  const side = readValue(format, values, "lado", 30);
  const depth = readValue(format, values, "profundidade", 18);
  const folga = technicalValue(format, "folga", 0.2);
  // Afastar cada face em "o" soma 2*o ao raio circunscrito (script do Grasshopper).
  const sideFor = (offset) => side.value + 2 * Math.sqrt(3) * offset;
  const outerSide = sideFor(folga + WALL);
  const outerCircum = outerSide / Math.sqrt(3);
  const s = fitScale(
    PREFERRED_SCALE,
    [TOP_MAX_W, outerSide],
    [TOP_MAX_H - 18, outerCircum * 1.5],
    [SECTION_MAX_W, (outerSide * 2) / 3],
    [SECTION_MAX_H, depth.value + SOLE]
  );
  const cx = CENTER_X;
  // Vertice para baixo: a face reta fica em cima, onde vai a cota do lado.
  const centroidY = topViewY - (outerCircum * s) / 4;
  const triangle = (sideLength) => {
    const circum = (sideLength / Math.sqrt(3)) * s;
    return [
      [cx - (sideLength * s) / 2, centroidY - circum / 2],
      [cx + (sideLength * s) / 2, centroidY - circum / 2],
      [cx, centroidY + circum]
    ];
  };
  const outer = triangle(outerSide);
  const tube = triangle(side.value);
  const hollow = side.value >= 20;
  const bore = triangle(Math.max(1, side.value - 2 * Math.sqrt(3) * Math.max(TUBE_WALL, 4 / s)));
  const dimY = outer[0][1] - 24;
  const cutHalf = (outerSide * s) / 2 + 20;

  return (
    <>
      <g>
        <ViewTitle x={viewLabelX} y={topViewY - 8} lines={["Vista", "superior"]} />
        <line className="technical-centerline" x1={cx} x2={cx} y1={outer[0][1] - 12} y2={outer[2][1] + 14} />
        <path className="part" d={pathFrom(outer)} />
        <path className="part muted" d={pathFrom(tube)} />
        {hollow && <path className="void" d={pathFrom(bore)} />}
        <line className="cut-line" x1={cx - cutHalf} x2={cx + cutHalf} y1={centroidY} y2={centroidY} />
        <DrawingNote x={cx - cutHalf - 6} y={centroidY + 4} text="A" anchor="end" />
        <DrawingNote x={cx + cutHalf + 6} y={centroidY + 4} text="A" />
        <ProjectionLine from={tube[0]} to={[tube[0][0], dimY - 5]} />
        <ProjectionLine from={tube[1]} to={[tube[1][0], dimY - 5]} />
        <Dimension x1={tube[0][0]} y1={dimY} x2={tube[1][0]} y2={dimY} label={mm(side.shown)} paramKey="lado" activeKey={activeKey} onSelect={onSelect} />
      </g>
      {/* Corte na altura do centroide: cada triangulo e cortado em 2/3 do lado. */}
      <CupSection
        s={s}
        outerHalf={outerSide / 3}
        cavityHalf={sideFor(folga) / 3}
        tubeHalf={side.value / 3}
        depth={depth.value}
        depthShown={depth.shown}
        hollow={hollow}
        tubeLabel="perfil"
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

// Perfil em L do script: abas a partir do canto, com o alivio diagonal na raiz.
function angleProfile({ abaX, abaY, thickness, relief, offset }) {
  const low = -offset;
  const x = abaX + offset;
  const y = abaY + offset;
  const inner = thickness + offset;
  const diagonal = Math.max(0, relief - (2 - Math.SQRT2) * offset);

  return [[low, low], [x, low], [x, inner], [inner + diagonal, inner], [inner, inner + diagonal], [inner, y], [low, y]];
}

function CapAngle({ format, values, activeKey, onSelect }) {
  const abaX = readValue(format, values, "abaX", 30);
  const abaY = readValue(format, values, "abaY", 25);
  const thickness = readValue(format, values, "espessuraPerfil", 3);
  const relief = readValue(format, values, "alivioRaiz", 3);
  const depth = readValue(format, values, "profundidade", 18);
  const folga = technicalValue(format, "folga", 0.2);
  const offset = folga + WALL;
  const outerW = abaX.value + offset * 2;
  const outerH = abaY.value + offset * 2;
  const s = fitScale(
    PREFERRED_SCALE,
    [TOP_MAX_W, outerW],
    [TOP_MAX_H, outerH],
    [SECTION_MAX_W, outerW],
    [SECTION_MAX_H, depth.value + SOLE]
  );
  // Canto do L em cima a esquerda: abas para a direita e para baixo; o vao livre fica embaixo a direita.
  const originX = CENTER_X - (outerW * s) / 2 + offset * s;
  const originY = topViewY - (outerH * s) / 2 + offset * s;
  const toScreen = ([x, y]) => [originX + x * s, originY + y * s];
  const shape = { abaX: abaX.value, abaY: abaY.value, thickness: thickness.value, relief: relief.value };
  const outer = angleProfile({ ...shape, offset }).map(toScreen);
  const cavity = angleProfile({ ...shape, offset: folga }).map(toScreen);
  const t = thickness.value;
  // Cantoneira laminada: raio de raiz menor que o alivio da capa.
  const rootRadius = Math.min(relief.value * 0.55, t) * s;
  const [px, py] = toScreen([0, 0]);
  const legX = px + abaX.value * s;
  const legY = py + abaY.value * s;
  const tS = t * s;
  const profilePath = [
    `M ${px} ${py}`,
    `H ${legX}`,
    `V ${py + tS}`,
    `H ${px + tS + rootRadius}`,
    `A ${rootRadius} ${rootRadius} 0 0 0 ${px + tS} ${py + tS + rootRadius}`,
    `V ${legY}`,
    `H ${px}`,
    "Z"
  ].join(" ");
  const outerTop = outer[0][1];
  const outerLeft = outer[0][0];
  const outerRight = outer[1][0];
  const dimY = outerTop - 24;
  const sideX = Math.min(outerLeft - 30, LEFT_DIMENSION_MAX_X);
  const thicknessX = outerRight + 22;
  // Cota do alivio: catetos do chanfre da cavidade, medidos na horizontal logo abaixo dele.
  const [reliefStartX, reliefTipY] = cavity[4];
  const reliefEndX = cavity[3][0];
  // Abaixo da face externa da primeira aba, para o texto nao encostar na casca.
  const reliefDimY = Math.max(reliefTipY + 16, py + (t + offset) * s + 28);

  return (
    <>
      <g>
        <ViewTitle x={viewLabelX} y={SIDE_TITLE_Y} lines={["Vista", "superior"]} />
        <path className="part" d={pathFrom(outer)} />
        <path className="void" d={pathFrom(cavity)} />
        <path className="part muted" d={profilePath} />

        <ProjectionLine from={[px, py]} to={[px, dimY - 5]} />
        <ProjectionLine from={[legX, py]} to={[legX, dimY - 5]} />
        <Dimension x1={px} y1={dimY} x2={legX} y2={dimY} label={mm(abaX.shown)} paramKey="abaX" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[px, py]} to={[sideX - 5, py]} />
        <ProjectionLine from={[px, legY]} to={[sideX - 5, legY]} />
        <Dimension x1={sideX} y1={py} x2={sideX} y2={legY} label={mm(abaY.shown)} paramKey="abaY" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[legX, py]} to={[thicknessX + 5, py]} />
        <ProjectionLine from={[legX, py + tS]} to={[thicknessX + 5, py + tS]} />
        <Dimension x1={thicknessX} y1={py} x2={thicknessX} y2={py + tS} label={mm(thickness.shown)} paramKey="espessuraPerfil" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[reliefStartX, reliefTipY]} to={[reliefStartX, reliefDimY + 5]} />
        <ProjectionLine from={cavity[3]} to={[reliefEndX, reliefDimY + 5]} />
        <Dimension x1={reliefStartX} y1={reliefDimY} x2={reliefEndX} y2={reliefDimY} label={mm(relief.shown)} paramKey="alivioRaiz" activeKey={activeKey} onSelect={onSelect} />
      </g>
      {/* Corte ao longo da primeira aba. */}
      <CupSection
        s={s}
        outerHalf={outerW / 2}
        cavityHalf={abaX.value / 2 + folga}
        tubeHalf={abaX.value / 2}
        depth={depth.value}
        depthShown={depth.shown}
        hollow={false}
        tubeLabel="cantoneira"
        widthDimension={{ key: "abaX", label: mm(abaX.shown) }}
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

// Ponteira inclinada: o tubo entra inclinado, cortado a 90 graus do proprio eixo; a sola fica
// plana no piso e a borda mais baixa do tubo fica 3 mm acima dele.
function CapInclined({ format, values, activeKey, onSelect }) {
  const diameter = readValue(format, values, "diametro", 25);
  const depth = readValue(format, values, "profundidade", 18);
  const angle = readValue(format, values, "angulo", 15);
  const folga = technicalValue(format, "folga", 0);
  const tubeR = diameter.value / 2;
  const r = tubeR + folga;
  const outerR = r + WALL;
  const theta = (angle.value * Math.PI) / 180;
  const sine = Math.sin(theta);
  const cosine = Math.cos(theta);
  const seatZ = SOLE + r * sine;
  // [x, z] em mm: distancia ao longo do eixo do tubo e deslocamento radial no plano do corte.
  const axisPoint = (distance, radial) => [distance * sine + radial * cosine, seatZ + distance * cosine - radial * sine];
  const floorPoint = (radial) => {
    const [x, z] = axisPoint(0, radial);
    return [x - (z * sine) / cosine, 0];
  };
  const d = depth.value;
  const outlineMm = [
    floorPoint(outerR),
    axisPoint(d, outerR),
    axisPoint(d, r + 0.6),
    axisPoint(d - 0.6, r),
    axisPoint(0, r),
    axisPoint(0, -r),
    axisPoint(d - 0.6, -r),
    axisPoint(d, -(r + 0.6)),
    axisPoint(d, -outerR),
    floorPoint(-outerR)
  ];
  const xs = outlineMm.map(([x]) => x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const tubeExtension = 56;
  // Altura util: piso (y=440) ate y~30, com o tubo saindo e o arco do angulo acima dele.
  const s = fitScale(9, [360, maxX - minX], [440 - 30 - tubeExtension - 34 - 24, seatZ + d]);
  const floorY = baseBottomY;
  const arcRadius = d * s + tubeExtension + 34;
  // Centraliza; a cota da profundidade (lado esquerdo) precisa de x < 320 para o texto sair por fora.
  const naturalOriginX = 390 - ((minX + maxX) / 2) * s;
  const radialLeft = [-cosine, -sine];
  const depthOffset = 24;
  const naturalDepthX = naturalOriginX + axisPoint(0, -outerR)[0] * s + radialLeft[0] * depthOffset;
  const originX = naturalOriginX - Math.max(0, naturalDepthX - LEFT_DIMENSION_MAX_X);
  const toScreen = ([x, z]) => [originX + x * s, floorY - z * s];
  const along = (distance, radial) => toScreen(axisPoint(distance, radial));
  const shift = ([x, y], amount) => [x + radialLeft[0] * amount, y + radialLeft[1] * amount];
  const outline = outlineMm.map(toScreen);
  const tubeLength = d + tubeExtension / s;
  const tubeCorners = [along(0, -tubeR), along(0, tubeR), along(tubeLength, tubeR), along(tubeLength, -tubeR)];
  const tubeWall = clamp(TUBE_WALL * s, 4, tubeR * s * 0.4);
  const innerA = tubeR - tubeWall / s;
  const vertex = along(0, 0);
  const depthStart = shift(along(0, -outerR), depthOffset);
  const depthEnd = shift(along(d, -outerR), depthOffset);
  const diameterDistance = d + 22 / s;
  const diameterStart = along(diameterDistance, -tubeR);
  const diameterEnd = along(diameterDistance, tubeR);
  const arcEnd = [vertex[0] + arcRadius * sine, vertex[1] - arcRadius * cosine];
  const axisTop = along((arcRadius + 12) / s, 0);
  const tubeLabelPoint = along(tubeLength - 8 / s, tubeR);

  return (
    <>
      <ViewTitle x={viewLabelX} y={floorY + 20} lines={["Corte", "A-A"]} />
      <line className="technical-datum" x1="132" x2="652" y1={floorY} y2={floorY} />
      <path className="void" d={`${pathFrom(tubeCorners, false)} ${breakPath(tubeCorners[3], tubeCorners[0])}`} />
      {innerA * s > 6 && (
        <path
          className="technical-projection"
          fill="none"
          d={`${pathFrom([along(0, -innerA), along(tubeLength - 4 / s, -innerA)], false)} ${pathFrom([along(0, innerA), along(tubeLength - 4 / s, innerA)], false)}`}
        />
      )}
      <path className="technical-section base-section" d={pathFrom(outline)} />
      <path className="section-hatch-fill" d={pathFrom(outline)} />
      <line className="technical-outline-heavy" x1={outline[9][0]} x2={outline[0][0]} y1={floorY} y2={floorY} />
      <line className="technical-centerline" x1={toScreen(floorPoint(0))[0]} y1={floorY} x2={axisTop[0]} y2={axisTop[1]} />
      <line className="technical-projection" x1={vertex[0]} y1={vertex[1]} x2={vertex[0]} y2={vertex[1] - arcRadius - 12} />
      <DrawingNote x={tubeLabelPoint[0] + 10} y={tubeLabelPoint[1] + 4} text="tubo" muted />
      <DrawingNote x={650} y={floorY - 8} text="piso" anchor="end" muted />

      <ProjectionLine from={along(0, -r)} to={shift(depthStart, 6)} />
      <ProjectionLine from={along(d, -outerR)} to={shift(depthEnd, 6)} />
      <Dimension x1={depthStart[0]} y1={depthStart[1]} x2={depthEnd[0]} y2={depthEnd[1]} label={mm(depth.shown)} paramKey="profundidade" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={diameterStart[0]} y1={diameterStart[1]} x2={diameterEnd[0]} y2={diameterEnd[1]} label={mm(diameter.shown)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      <AngleDimension
        cx={vertex[0]}
        cy={vertex[1]}
        radius={arcRadius}
        from={90}
        to={90 - angle.value}
        label={degrees(angle.shown)}
        labelX={arcEnd[0] + 12}
        labelY={arcEnd[1] + (angle.value < 8 ? 18 : 0)}
        paramKey="angulo"
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

// --- Treno com retencao para tubo redondo ----------------------------------------------------

function SledRoundClip({ format, values, activeKey, onSelect }) {
  const diameter = readValue(format, values, "diametro", 20);
  const length = readValue(format, values, "comprimento", 40);
  const thickness = readValue(format, values, "espessura", 2.4);
  const hug = readValue(format, values, "anguloRetencao", 22);
  // Perfil do script: furo = diametro + 0,3 mm; 3 mm de material sob o tubo; patim plano no piso.
  const r = diameter.value / 2 + 0.15;
  const esp = thickness.value;
  const outer = r + esp;
  const centerY = r + SOLE;
  const a = hug.value;
  const tipRadius = esp / 2;
  const midRadius = r + tipRadius;
  const rad = (value) => (value * Math.PI) / 180;
  const tipCenterTop = centerY + midRadius * Math.sin(rad(a)) + tipRadius;
  const tubeTopMm = centerY + diameter.value / 2;
  const s = fitScale(9, [228, outer * 2], [246, Math.max(tubeTopMm, tipCenterTop)]);
  const cx = 258;
  const floorY = 352;
  const toScreen = ([x, y]) => [cx + x * s, floorY - y * s];
  const onCircle = (radius, angle) => toScreen([radius * Math.cos(rad(angle)), centerY + radius * Math.sin(rad(angle))]);
  const tipMid = (sign) => {
    const theta = rad(a);
    const x = midRadius * Math.cos(theta) - tipRadius * Math.sin(theta);
    const y = centerY + midRadius * Math.sin(theta) + tipRadius * Math.cos(theta);
    return toScreen([sign * x, y]);
  };
  const leftInner = onCircle(r, 180 - a);
  const rightInner = onCircle(r, a);
  const rightTip = onCircle(outer, a);
  const leftTip = onCircle(outer, 180 - a);
  const rightFlank = onCircle(outer, -35);
  const leftFlank = onCircle(outer, 215);
  const rightFoot = toScreen([0.64 * outer, 0]);
  const leftFoot = toScreen([-0.64 * outer, 0]);
  const sectionPath = [
    `M ${leftInner[0]} ${leftInner[1]}`,
    arcThrough(leftInner, onCircle(r, 270), rightInner),
    arcThrough(rightInner, tipMid(1), rightTip),
    arcThrough(rightTip, onCircle(outer, 0), rightFlank),
    `L ${rightFoot[0]} ${rightFoot[1]}`,
    `L ${leftFoot[0]} ${leftFoot[1]}`,
    `L ${leftFlank[0]} ${leftFlank[1]}`,
    arcThrough(leftFlank, onCircle(outer, 180), leftTip),
    arcThrough(leftTip, tipMid(-1), leftInner),
    "Z"
  ].join(" ");
  const [, cy] = toScreen([0, centerY]);
  const tubeR = (diameter.value / 2) * s;
  const tubeWall = clamp(TUBE_WALL * s, 4, tubeR * 0.35);
  const clipTopY = floorY - tipCenterTop * s;
  const tubeTopY = cy - tubeR;
  const tubeBottomY = cy + tubeR;

  const sideLength = scaleReadableAxis(length.value, {
    maxValue: parameterMax(format, "comprimento", 65),
    maxSize: 178,
    minSize: 96,
    curve: 40
  });
  const sideLeft = 476;
  const sideRight = sideLeft + sideLength;
  const sideCx = (sideLeft + sideRight) / 2;
  const overhang = 22;
  const boreBottomY = cy + r * s;
  // Tubo visivel na vista lateral: as pontas fora do treno e a faixa acima das garras.
  const sideTubePath = [
    `M ${sideLeft - overhang} ${tubeTopY}`,
    `H ${sideRight + overhang}`,
    breakPath([sideRight + overhang, tubeTopY], [sideRight + overhang, tubeBottomY]),
    `H ${sideRight}`,
    `V ${clipTopY}`,
    `H ${sideLeft}`,
    `V ${tubeBottomY}`,
    `H ${sideLeft - overhang}`,
    breakPath([sideLeft - overhang, tubeBottomY], [sideLeft - overhang, tubeTopY])
  ].join(" ");

  const dimensionY = floorY + 40;
  const titleY = floorY + 80;
  const arcRadius = outer * s + 18;
  const arcEnd = [cx + arcRadius * Math.cos(rad(a)), cy - arcRadius * Math.sin(rad(a))];
  const rayEnd = [cx + (arcRadius + 8) * Math.cos(rad(a)), cy - (arcRadius + 8) * Math.sin(rad(a))];

  return (
    <>
      <ViewTitle x={cx} y={titleY} lines={["Vista", "de seção"]} />
      <ViewTitle x={sideCx} y={titleY} lines={["Vista", "lateral"]} />
      <line className="technical-datum" x1="132" x2="652" y1={floorY} y2={floorY} />

      <line className="technical-centerline" x1={cx} x2={cx} y1={tubeTopY - 14} y2={floorY + 16} />
      <circle className="void" cx={cx} cy={cy} r={tubeR} />
      {tubeR - tubeWall > 4 && <circle className="technical-projection" fill="none" cx={cx} cy={cy} r={tubeR - tubeWall} />}
      <path className="technical-section base-section" d={sectionPath} />
      <path className="section-hatch-fill" d={sectionPath} />
      <line className="technical-outline-heavy" x1={leftFoot[0]} x2={rightFoot[0]} y1={floorY} y2={floorY} />
      <line className="technical-centerline" x1={cx - outer * s - 14} x2={cx + arcRadius + 8} y1={cy} y2={cy} />
      <line className="technical-projection" x1={cx} y1={cy} x2={rayEnd[0]} y2={rayEnd[1]} />
      <DrawingNote x={cx} y={cy - Math.min(tubeR * 0.35, 24) + 4} text="tubo" anchor="middle" muted />

      <ProjectionLine from={[cx - tubeR, cy]} to={[cx - tubeR, dimensionY + 5]} />
      <ProjectionLine from={[cx + tubeR, cy]} to={[cx + tubeR, dimensionY + 5]} />
      <Dimension x1={cx - tubeR} y1={dimensionY} x2={cx + tubeR} y2={dimensionY} label={mm(diameter.shown)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={cx - r * s} y1={cy + 16} x2={cx - outer * s} y2={cy + 16} label={mm(thickness.shown)} paramKey="espessura" activeKey={activeKey} onSelect={onSelect} />
      <AngleDimension
        cx={cx}
        cy={cy}
        radius={arcRadius}
        from={0}
        to={a}
        label={degrees(hug.shown)}
        labelX={arcEnd[0] + 10}
        labelY={arcEnd[1] - 2}
        paramKey="anguloRetencao"
        activeKey={activeKey}
        onSelect={onSelect}
      />

      <path className="void" d={sideTubePath} />
      <rect className="part" x={sideLeft} y={clipTopY} width={sideLength} height={floorY - clipTopY} rx="2" />
      <line className="technical-hidden" x1={sideLeft} x2={sideRight} y1={boreBottomY} y2={boreBottomY} />
      <line className="technical-centerline" x1={sideLeft - overhang - 8} x2={sideRight + overhang + 8} y1={cy} y2={cy} />
      <line className="technical-outline-heavy" x1={sideLeft + 2} x2={sideRight - 2} y1={floorY} y2={floorY} />
      <Dimension x1={sideLeft} y1={dimensionY} x2={sideRight} y2={dimensionY} label={mm(length.shown)} paramKey="comprimento" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

// --- Pecas revolucionadas (capa sobre sapata, sola de nivelador, base de feltro) -------------

// Pecas baixas: altura do corte esticada (ate maxStretch) quando ficaria fina demais para ler.
function verticalScale(s, heightMm, minPx = 44, maxStretch = 1.8) {
  return s * clamp(minPx / Math.max(heightMm * s, 0.1), 1, maxStretch);
}

function GlideCap({ format, values, activeKey, onSelect }) {
  const diameter = readValue(format, values, "diametro", 26);
  const glideHeight = readValue(format, values, "alturaGlide", 9);
  const retention = readValue(format, values, "retencao", 0.8);
  // Script: vao com folga radial de 0,2 mm, sola 3 mm, parede 2,4 mm e labio acima do ombro.
  const r = diameter.value / 2 + 0.2;
  const outerR = r + WALL;
  const shoulder = SOLE + glideHeight.value;
  const s = fitScale(PREFERRED_SCALE, [TOP_MAX_W, outerR * 2], [TOP_MAX_H, outerR * 2], [96, shoulder + 1.6]);
  // O avanco do labio (0,5-1 mm) some na escala: desenhado entre 5 e 13 px.
  const lip = Math.max(retention.value, (5 + ((retention.value - 0.5) / 0.5) * 8) / s);
  const lipChamfer = Math.max(0.6, 3 / s);
  const tip = r - lip;
  const height = shoulder + lip + lipChamfer;
  const sv = verticalScale(s, height);
  const cx = CENTER_X;
  const floorY = baseBottomY;
  const toScreen = ([radius, z]) => [cx + radius * s, floorY - z * sv];
  const outerChamfer = Math.max(0.6, 2 / s);
  const halfProfile = [
    [outerR - outerChamfer, 0],
    [outerR, outerChamfer * (s / sv)],
    [outerR, height],
    [tip + lipChamfer, height],
    [tip, height - lipChamfer * (s / sv)],
    [r, shoulder],
    [r, SOLE]
  ];
  const sectionPath = revolvedSectionPath(halfProfile, toScreen);
  const glideR = diameter.value / 2;
  const neckR = Math.min(glideR * 0.6, tip - 1.2);
  const [, soleY] = toScreen([0, SOLE]);
  const [, shoulderY] = toScreen([0, shoulder]);
  const [, rimY] = toScreen([0, height]);
  const neckTopY = rimY - 34;
  const bodyRadius = Math.min(1.2 * s, (soleY - shoulderY) / 2, 6);
  const glidePath = [
    `M ${cx - neckR * s} ${neckTopY}`,
    `V ${shoulderY}`,
    `H ${cx - glideR * s}`,
    `V ${soleY - bodyRadius}`,
    `Q ${cx - glideR * s} ${soleY} ${cx - glideR * s + bodyRadius} ${soleY}`,
    `H ${cx + glideR * s - bodyRadius}`,
    `Q ${cx + glideR * s} ${soleY} ${cx + glideR * s} ${soleY - bodyRadius}`,
    `V ${shoulderY}`,
    `H ${cx + neckR * s}`,
    `V ${neckTopY}`,
    breakPath([cx + neckR * s, neckTopY], [cx - neckR * s, neckTopY])
  ].join(" ");
  const outerLeft = cx - outerR * s;
  const heightX = Math.min(outerLeft - 34, LEFT_DIMENSION_MAX_X);
  const retentionY = rimY - 16;
  const tipPoint = toScreen([tip, height - lipChamfer * (s / sv)]);

  const topCy = topViewY;
  const topDimY = topCy - outerR * s - 24;

  return (
    <>
      <g>
        <ViewTitle x={viewLabelX} y={topCy - 8} lines={["Vista", "superior"]} />
        <line className="technical-centerline" x1={cx} x2={cx} y1={topCy - outerR * s - 12} y2={topCy + outerR * s + 16} />
        <line className="technical-centerline" x1={cx - outerR * s - 16} x2={cx + outerR * s + 16} y1={topCy} y2={topCy} />
        <circle className="part" cx={cx} cy={topCy} r={outerR * s} />
        <circle className="part muted" cx={cx} cy={topCy} r={tip * s} />
        <circle className="technical-hidden" cx={cx} cy={topCy} r={glideR * s} />
        <circle className="void" cx={cx} cy={topCy} r={neckR * s} />
        <ProjectionLine from={[cx - glideR * s, topCy]} to={[cx - glideR * s, topDimY - 5]} />
        <ProjectionLine from={[cx + glideR * s, topCy]} to={[cx + glideR * s, topDimY - 5]} />
        <Dimension x1={cx - glideR * s} y1={topDimY} x2={cx + glideR * s} y2={topDimY} label={mm(diameter.shown)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      </g>
      <g>
        <ViewTitle x={viewLabelX} y={floorY + 20} lines={["Corte", "A-A"]} />
        <line className="technical-datum" x1="132" x2="652" y1={floorY} y2={floorY} />
        <path className="void" d={glidePath} />
        <path className="technical-section base-section" d={sectionPath} />
        <path className="section-hatch-fill" d={sectionPath} />
        <line className="technical-outline-heavy" x1={cx - (outerR - outerChamfer) * s} x2={cx + (outerR - outerChamfer) * s} y1={floorY} y2={floorY} />
        <line className="technical-centerline" x1={cx} x2={cx} y1={neckTopY - 12} y2={floorY + 18} />
        <DrawingNote x={cx - neckR * s - 10} y={neckTopY + 10} text="sapata" anchor="end" muted />

        <ProjectionLine from={[cx - r * s, soleY]} to={[heightX - 6, soleY]} />
        <ProjectionLine from={[cx - r * s, shoulderY]} to={[heightX - 6, shoulderY]} />
        <Dimension x1={heightX} y1={soleY} x2={heightX} y2={shoulderY} label={mm(glideHeight.shown)} paramKey="alturaGlide" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={tipPoint} to={[tipPoint[0], retentionY - 5]} />
        <ProjectionLine from={[cx + r * s, shoulderY]} to={[cx + r * s, retentionY - 5]} />
        <Dimension x1={tipPoint[0]} y1={retentionY} x2={cx + r * s} y2={retentionY} label={mm(retention.shown)} paramKey="retencao" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[cx - glideR * s, soleY]} to={[cx - glideR * s, floorY + 45]} />
        <ProjectionLine from={[cx + glideR * s, soleY]} to={[cx + glideR * s, floorY + 45]} />
        <Dimension x1={cx - glideR * s} y1={floorY + 40} x2={cx + glideR * s} y2={floorY + 40} label={mm(diameter.shown)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      </g>
    </>
  );
}

function LevelerSole({ format, values, activeKey, onSelect }) {
  const diameter = readValue(format, values, "diametro", 32);
  const rimHeight = readValue(format, values, "alturaAro", 5);
  const thickness = readValue(format, values, "espessura", 3);
  // Script: aro com 2 mm de parede e labio de 0,5 mm de interferencia no topo.
  const R = diameter.value / 2;
  const esp = thickness.value;
  const top = esp + rimHeight.value;
  const outerR = R + 2;
  const s = fitScale(PREFERRED_SCALE, [TOP_MAX_W, outerR * 2], [TOP_MAX_H, outerR * 2], [96, top]);
  const sv = verticalScale(s, top, 64, 2);
  const cx = CENTER_X;
  const floorY = baseBottomY;
  const toScreen = ([radius, z]) => [cx + radius * s, floorY - z * sv];
  const lip = Math.max(0.5, 4 / s);
  const chamfer = Math.max(0.6, 2 / s);
  const lipBand = Math.min(1, rimHeight.value / 2);
  const halfProfile = [
    [outerR - chamfer, 0],
    [outerR, Math.min(chamfer, top / 4)],
    [outerR, top - Math.min(chamfer, top / 4)],
    [outerR - chamfer, top],
    [R, top],
    [R - lip, top - lipBand / 2],
    [R, top - lipBand],
    [R, esp]
  ];
  const sectionPath = revolvedSectionPath(halfProfile, toScreen);
  const [, soleY] = toScreen([0, esp]);
  const [, topY] = toScreen([0, top]);
  const [, discTopY] = toScreen([0, top - lipBand]);
  const hubR = R * 0.42;
  const studR = clamp(R * 0.24, 3, 6);
  const hubTopY = discTopY - Math.min(2 * sv, 12);
  const studTopY = topY - 40;
  const discRadius = Math.min(4, (soleY - discTopY) / 2);
  const levelerPath = [
    `M ${cx - studR * s} ${studTopY}`,
    `V ${hubTopY}`,
    `H ${cx - hubR * s}`,
    `L ${cx - (hubR + 2) * s} ${discTopY}`,
    `H ${cx - R * s}`,
    `V ${soleY - discRadius}`,
    `Q ${cx - R * s} ${soleY} ${cx - R * s + discRadius} ${soleY}`,
    `H ${cx + R * s - discRadius}`,
    `Q ${cx + R * s} ${soleY} ${cx + R * s} ${soleY - discRadius}`,
    `V ${discTopY}`,
    `H ${cx + (hubR + 2) * s}`,
    `L ${cx + hubR * s} ${hubTopY}`,
    `H ${cx + studR * s}`,
    `V ${studTopY}`,
    breakPath([cx + studR * s, studTopY], [cx - studR * s, studTopY])
  ].join(" ");
  const outerLeft = cx - outerR * s;
  const outerRight = cx + outerR * s;
  const rimX = Math.min(outerLeft - 34, LEFT_DIMENSION_MAX_X);
  const thicknessX = outerRight + 26;

  const topCy = topViewY;
  const topDimY = topCy - outerR * s - 24;

  return (
    <>
      <g>
        <ViewTitle x={viewLabelX} y={topCy - 8} lines={["Vista", "superior"]} />
        <line className="technical-centerline" x1={cx} x2={cx} y1={topCy - outerR * s - 12} y2={topCy + outerR * s + 16} />
        <line className="technical-centerline" x1={cx - outerR * s - 16} x2={cx + outerR * s + 16} y1={topCy} y2={topCy} />
        <circle className="part" cx={cx} cy={topCy} r={outerR * s} />
        <circle className="part muted" cx={cx} cy={topCy} r={(R - lip) * s} />
        <circle className="technical-hidden" cx={cx} cy={topCy} r={R * s} />
        <circle className="part muted" cx={cx} cy={topCy} r={(hubR + 2) * s} />
        <circle className="void" cx={cx} cy={topCy} r={studR * s} />
        <ProjectionLine from={[cx - R * s, topCy]} to={[cx - R * s, topDimY - 5]} />
        <ProjectionLine from={[cx + R * s, topCy]} to={[cx + R * s, topDimY - 5]} />
        <Dimension x1={cx - R * s} y1={topDimY} x2={cx + R * s} y2={topDimY} label={mm(diameter.shown)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      </g>
      <g>
        <ViewTitle x={viewLabelX} y={floorY + 20} lines={["Corte", "A-A"]} />
        <line className="technical-datum" x1="132" x2="652" y1={floorY} y2={floorY} />
        <path className="void" d={levelerPath} />
        <path className="technical-section base-section" d={sectionPath} />
        <path className="section-hatch-fill" d={sectionPath} />
        <line className="technical-outline-heavy" x1={cx - (outerR - chamfer) * s} x2={cx + (outerR - chamfer) * s} y1={floorY} y2={floorY} />
        <line className="technical-centerline" x1={cx} x2={cx} y1={studTopY - 12} y2={floorY + 18} />
        <DrawingNote x={cx + studR * s + 10} y={studTopY + 10} text="nivelador" muted />

        <ProjectionLine from={[cx - R * s, soleY]} to={[rimX - 6, soleY]} />
        <ProjectionLine from={[outerLeft, topY]} to={[rimX - 6, topY]} />
        <Dimension x1={rimX} y1={soleY} x2={rimX} y2={topY} label={mm(rimHeight.shown)} paramKey="alturaAro" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[cx + R * s, soleY]} to={[thicknessX + 6, soleY]} />
        <ProjectionLine from={[outerRight, floorY]} to={[thicknessX + 6, floorY]} />
        <Dimension x1={thicknessX} y1={floorY} x2={thicknessX} y2={soleY} label={mm(thickness.shown)} paramKey="espessura" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[cx - R * s, soleY]} to={[cx - R * s, floorY + 45]} />
        <ProjectionLine from={[cx + R * s, soleY]} to={[cx + R * s, floorY + 45]} />
        <Dimension x1={cx - R * s} y1={floorY + 40} x2={cx + R * s} y2={floorY + 40} label={mm(diameter.shown)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      </g>
    </>
  );
}

// Base de feltro em uso: a face plana vai aparafusada sob o movel e o feltro adesivo, mais grosso
// que o alojamento, toca o piso. Vista inferior mostra a face do feltro.
function FeltBase({ format, values, activeKey, onSelect }) {
  const feltDiameter = readValue(format, values, "diametroFeltro", 24);
  const pocketDepth = readValue(format, values, "rebaixo", 1.2);
  const screwDiameter = readValue(format, values, "diametroParafuso", 4);
  // Script: alojamento +0,2 mm no raio, aba de 2 mm, furo +0,2 mm e escareado de 90 graus.
  const r = feltDiameter.value / 2 + 0.2;
  const outerR = r + 2;
  const hole = screwDiameter.value / 2 + 0.2;
  const head = screwDiameter.value + 0.3;
  const bed = head - hole + 1.8;
  const top = bed + pocketDepth.value;
  // Espessura do feltro presumida: mais grosso que o alojamento, como pede a nota de montagem.
  const feltThickness = Math.max(3, pocketDepth.value + 1.2);
  const totalHeight = bed + feltThickness;
  const s = fitScale(PREFERRED_SCALE, [TOP_MAX_W, outerR * 2], [TOP_MAX_H, outerR * 2], [80, totalHeight]);
  const sv = verticalScale(s, totalHeight, 72, 2);
  const cx = CENTER_X;
  const floorY = baseBottomY;
  // z cresce para baixo: z = 0 na face presa ao movel.
  const mountY = floorY - totalHeight * sv;
  const toScreen = ([radius, z]) => [cx + radius * s, mountY + z * sv];
  const chamfer = Math.max(0.6, 2 / s);
  const halfProfile = [
    [hole, 0],
    [outerR - chamfer, 0],
    [outerR, Math.min(chamfer, top / 3) * (s / sv)],
    [outerR, top],
    [r, top],
    [r, bed],
    [head, bed],
    [hole, 1.8],
    [hole, 0]
  ];
  const rightPart = halfProfile.map(toScreen);
  const leftPart = halfProfile.map(([radius, z]) => toScreen([-radius, z]));
  const sectionPath = `${pathFrom(rightPart)} ${pathFrom(leftPart)}`;
  const [, bedY] = toScreen([0, bed]);
  const [, topY] = toScreen([0, top]);
  const [, sinkY] = toScreen([0, 1.8]);
  const shankR = screwDiameter.value / 2;
  const headR = head - 0.15;
  const furnitureTop = mountY - 40;
  const shankTopY = mountY - 36;
  const screwPath = [
    `M ${cx - shankR * s} ${shankTopY}`,
    `V ${sinkY + (bedY - sinkY) * ((hole - shankR) / Math.max(head - hole, 0.1))}`,
    `L ${cx - headR * s} ${bedY}`,
    `H ${cx + headR * s}`,
    `L ${cx + shankR * s} ${sinkY + (bedY - sinkY) * ((hole - shankR) / Math.max(head - hole, 0.1))}`,
    `V ${shankTopY}`,
    breakPath([cx + shankR * s, shankTopY], [cx - shankR * s, shankTopY])
  ].join(" ");
  const feltR = feltDiameter.value / 2;
  const outerLeft = cx - outerR * s;
  const outerRight = cx + outerR * s;
  const pocketX = outerRight + 24;
  const furnitureLeft = outerLeft - 34;
  const furnitureRight = outerRight + 34;
  const screwDimY = mountY - 18;

  const topCy = topViewY;
  const topDimY = topCy - outerR * s - 24;

  return (
    <>
      <g>
        <ViewTitle x={viewLabelX} y={topCy - 8} lines={["Vista", "inferior"]} />
        <line className="technical-centerline" x1={cx} x2={cx} y1={topCy - outerR * s - 12} y2={topCy + outerR * s + 16} />
        <line className="technical-centerline" x1={cx - outerR * s - 16} x2={cx + outerR * s + 16} y1={topCy} y2={topCy} />
        <circle className="part" cx={cx} cy={topCy} r={outerR * s} />
        <circle className="part muted" cx={cx} cy={topCy} r={feltR * s} />
        <circle className="technical-hidden" cx={cx} cy={topCy} r={head * s} />
        <circle className="technical-hidden" cx={cx} cy={topCy} r={hole * s} />
        <DrawingNote x={cx} y={topCy + feltR * s * 0.62 + 5} text="feltro" anchor="middle" muted />
        <ProjectionLine from={[cx - feltR * s, topCy]} to={[cx - feltR * s, topDimY - 5]} />
        <ProjectionLine from={[cx + feltR * s, topCy]} to={[cx + feltR * s, topDimY - 5]} />
        <Dimension x1={cx - feltR * s} y1={topDimY} x2={cx + feltR * s} y2={topDimY} label={mm(feltDiameter.shown)} paramKey="diametroFeltro" activeKey={activeKey} onSelect={onSelect} />
      </g>
      <g>
        <ViewTitle x={viewLabelX} y={floorY + 20} lines={["Corte", "A-A"]} />
        <line className="technical-datum" x1="132" x2="652" y1={floorY} y2={floorY} />
        <rect className="part muted" x={furnitureLeft} y={furnitureTop} width={furnitureRight - furnitureLeft} height={mountY - furnitureTop} />
        <rect className="section-hatch-fill" x={furnitureLeft} y={furnitureTop} width={furnitureRight - furnitureLeft} height={mountY - furnitureTop} />
        <DrawingNote x={furnitureLeft + 8} y={furnitureTop + 24} text="móvel" muted />
        <path className="void" d={screwPath} />
        <rect className="part muted" x={cx - feltR * s} y={bedY} width={feltR * 2 * s} height={floorY - bedY} rx="2" />
        <path className="technical-section base-section" d={sectionPath} />
        <path className="section-hatch-fill" d={sectionPath} />
        <line className="technical-outline-heavy" x1={cx - feltR * s + 2} x2={cx + feltR * s - 2} y1={floorY} y2={floorY} />
        <line className="technical-centerline" x1={cx} x2={cx} y1={furnitureTop - 10} y2={floorY + 18} />
        <DrawingNote x={outerLeft - 8} y={floorY - 6} text="feltro" anchor="end" muted />

        <Dimension x1={cx - shankR * s} y1={screwDimY} x2={cx + shankR * s} y2={screwDimY} label={mm(screwDiameter.shown)} paramKey="diametroParafuso" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[cx + r * s, bedY]} to={[pocketX + 6, bedY]} />
        <ProjectionLine from={[outerRight, topY]} to={[pocketX + 6, topY]} />
        <Dimension x1={pocketX} y1={bedY} x2={pocketX} y2={topY} label={mm(pocketDepth.shown)} paramKey="rebaixo" activeKey={activeKey} onSelect={onSelect} />
        <ProjectionLine from={[cx - feltR * s, floorY]} to={[cx - feltR * s, floorY + 45]} />
        <ProjectionLine from={[cx + feltR * s, floorY]} to={[cx + feltR * s, floorY + 45]} />
        <Dimension x1={cx - feltR * s} y1={floorY + 40} x2={cx + feltR * s} y2={floorY + 40} label={mm(feltDiameter.shown)} paramKey="diametroFeltro" activeKey={activeKey} onSelect={onSelect} />
      </g>
    </>
  );
}

export const lineRenderersA = Object.freeze({
  "cap-round": CapRound,
  "cap-rect": CapRect,
  "cap-oblong": CapOblong,
  "cap-triangle": CapTriangle,
  "cap-angle": CapAngle,
  "cap-inclined": CapInclined,
  "sled-round-clip": SledRoundClip,
  "glide-cap": GlideCap,
  "leveler-sole": LevelerSole,
  "felt-base": FeltBase
});

// Desenho de vista unica (ponteira inclinada) e vistas lado a lado (treno) ficam inteiros no compacto.
export const lineSideBySideA = Object.freeze(["cap-inclined", "sled-round-clip"]);
