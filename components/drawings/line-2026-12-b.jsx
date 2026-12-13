"use client";

// Desenhos parametricos da linha 2026-12 (grupo B). Helpers vem de components/parametric-drawing.jsx.
// Pecas desenhadas em uso (nao na orientacao de impressao), com a peca vizinha em linha secundaria.
// Geometria de referencia: Produtos/prototipos-benchmark/{componentes,jardim-oficina}/*.py.
// As escalas sao legiveis (nao em escala real): cada medida cresce com o valor, dentro da faixa.

import {
  Dimension,
  DrawingNote,
  ViewTitle,
  capsulePath,
  clamp,
  tubeBreakPath,
  viewLabelX
} from "@/components/parametric-drawing";

// Desenhos empilhados: vista superior acima de y=305, corte/vista frontal abaixo.
const STACK_CX = 360;
const STACK_BOTTOM_Y = 444;
const STACK_DIM_Y = 476;
const STACK_TITLE_Y = 460;
const FLOOR_Y = 440;

// ---------------------------------------------------------------------------------------------
// Utilitarios locais

function parameterRange(format, key, fallbackMin, fallbackMax) {
  const parameter = format?.parameters?.find((item) => item.key === key);
  const min = Number(parameter?.min);
  const max = Number(parameter?.max);
  const safeMin = Number.isFinite(min) ? min : fallbackMin;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : Math.max(fallbackMax, safeMin + 1);
  return [safeMin, safeMax];
}

// Valor digitado (para o rotulo) e valor limitado a faixa do parametro (para a geometria).
function measure(format, values, key, fallback, fallbackMin, fallbackMax) {
  const [min, max] = parameterRange(format, key, fallbackMin, fallbackMax);
  const raw = values?.[key];
  let label = raw === "" || raw === null || raw === undefined || typeof raw === "boolean" ? NaN : Number(raw);
  if (!Number.isFinite(label)) {
    const defaultValue = Number(format?.parameters?.find((item) => item.key === key)?.defaultValue);
    label = Number.isFinite(defaultValue) ? defaultValue : fallback;
  }
  return { label, value: clamp(label, min, max), min, max };
}

// Escala legivel: minPx no minimo da faixa, maxPx no maximo, curva que favorece os valores baixos.
function span(item, minPx, maxPx, curve = 0) {
  const range = Math.max(item.max - item.min, 1e-6);
  const t = clamp((item.value - item.min) / range, 0, 1);
  const eased = curve > 0 ? (1 - Math.exp((-t * range) / curve)) / (1 - Math.exp(-range / curve)) : t;
  return minPx + (maxPx - minPx) * eased;
}

function mm(value) {
  return `${Number(Number(value).toFixed(2))} mm`;
}

function fmt(value) {
  return Number(Number(value).toFixed(2));
}

function polygon(points) {
  return `${points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${fmt(x)} ${fmt(y)}`).join(" ")} Z`;
}

// Meio perfil de revolucao (raio, y) espelhado nos dois lados do eixo.
function mirroredSections(cx, half) {
  return `${polygon(half.map(([r, y]) => [cx + r, y]))} ${polygon(half.map(([r, y]) => [cx - r, y]))}`;
}

// Perfil fechado simetrico: desce pelo lado direito e sobe pelo esquerdo.
function symmetricOutline(cx, half, middle = []) {
  const right = half.map(([r, y]) => [cx + r, y]);
  const left = [...half].reverse().map(([r, y]) => [cx - r, y]);
  return polygon([...right, ...middle, ...left]);
}

// Chapa cortada: borda limpa no furo (xInner) e linha de ruptura na outra ponta.
function slabPath(xInner, xOuter, top, bottom) {
  return `M ${fmt(xInner)} ${fmt(top)} H ${fmt(xOuter)} ${tubeBreakPath(fmt(xOuter), fmt(top), fmt(bottom))} H ${fmt(xInner)} Z`;
}

// Chapa inteira com ruptura nas duas pontas.
function plateBreakPath(x1, x2, top, bottom) {
  return `M ${fmt(x1)} ${fmt(top)} H ${fmt(x2)} ${tubeBreakPath(fmt(x2), fmt(top), fmt(bottom))} H ${fmt(x1)} ${tubeBreakPath(fmt(x1), fmt(bottom), fmt(top))} Z`;
}

// Ruptura horizontal (S) entre x1 e x2 na altura y, partindo de (x1, y).
function horizontalBreak(x1, x2, y) {
  const middle = (x1 + x2) / 2;
  const direction = x2 > x1 ? 1 : -1;
  const quarter = Math.abs(x2 - x1) / 4;
  return `C ${fmt(middle - direction * quarter)} ${fmt(y - 7)}, ${fmt(middle + direction * quarter)} ${fmt(y + 7)}, ${fmt(x2)} ${fmt(y)}`;
}

function Projection({ x1, y1, x2, y2 }) {
  return <line className="technical-projection" x1={fmt(x1)} y1={fmt(y1)} x2={fmt(x2)} y2={fmt(y2)} />;
}

function CenterCross({ cx, cy, radius }) {
  return (
    <>
      <line className="technical-centerline" x1={cx} x2={cx} y1={fmt(cy - radius - 16)} y2={fmt(cy + radius + 16)} />
      <line className="technical-centerline" x1={fmt(cx - radius - 16)} x2={fmt(cx + radius + 16)} y1={cy} y2={cy} />
    </>
  );
}

// Nome da peca vizinha: dentro da chapa quando cabe, senao logo acima da ponta esquerda.
function NeighborNote({ x, top, bottom, text }) {
  const inside = bottom - top >= 20;
  return <DrawingNote x={x} y={fmt(inside ? (top + bottom) / 2 + 4 : top - 6)} text={text} muted />;
}

// Painel cortado dos dois lados do furo, com o nome da peca na ponta esquerda.
function PanelSlabs({ cx, holeHalf, reach, top, bottom }) {
  return (
    <>
      <path className="void" d={`${slabPath(cx - holeHalf, cx - reach, top, bottom)} ${slabPath(cx + holeHalf, cx + reach, top, bottom)}`} />
      <NeighborNote x={fmt(cx - reach + 6)} top={top} bottom={bottom} text="painel" />
    </>
  );
}

// Cota radial curta na linha de centro da vista superior, com o texto para fora do circulo.
function RadialDimension({ cx, cy, from, to, label, paramKey, activeKey, onSelect }) {
  return <Dimension x1={cx + from} y1={cy} x2={cx + to} y2={cy} label={label} paramKey={paramKey} activeKey={activeKey} onSelect={onSelect} />;
}

// ---------------------------------------------------------------------------------------------
// Passa-fio (redondo e oblongo): corte com o painel, colar atravessando e labio de trava atras.

function grommetSection({ cx, holeHalf, wall, aba, panel, garra }) {
  const flange = 10;
  const lipBottom = STACK_BOTTOM_Y;
  const panelBottom = lipBottom - (garra + 2 + 12);
  const panelTop = panelBottom - panel;
  const flangeTop = panelTop - flange;
  const F = holeHalf;
  const rin = F - wall;
  const rf = F + aba;
  const half = [
    [rin, flangeTop],
    [rf, flangeTop],
    [rf, panelTop],
    [F, panelTop],
    [F, panelBottom],
    [F + garra, panelBottom + garra],
    [F + garra, panelBottom + garra + 2],
    [F - 1.5, lipBottom],
    [rin, lipBottom]
  ];

  return { path: mirroredSections(cx, half), flangeTop, panelTop, panelBottom, lipBottom, rin, rf, F };
}

// A cota da aba fica na vista superior; no corte ficam furo, painel e parede do colar.
function GrommetSectionView({ cx, section, hole, holeKey, thickness, wallValue, activeKey, onSelect }) {
  const { path, flangeTop, panelTop, panelBottom, lipBottom, rin, rf, F } = section;
  const reach = rf + 80;
  const panelMid = (panelTop + panelBottom) / 2;

  return (
    <>
      <ViewTitle x={viewLabelX} y={STACK_TITLE_Y} lines={["Corte", "A-A"]} />
      <line className="technical-centerline" x1={cx} x2={cx} y1={fmt(flangeTop - 24)} y2={fmt(lipBottom + 12)} />
      <PanelSlabs cx={cx} holeHalf={F} reach={reach} top={panelTop} bottom={panelBottom} />
      <path className="technical-section base-section" d={path} />
      <path className="section-hatch-fill" d={path} />

      <Projection x1={cx - F} y1={panelBottom} x2={cx - F} y2={STACK_DIM_Y + 5} />
      <Projection x1={cx + F} y1={panelBottom} x2={cx + F} y2={STACK_DIM_Y + 5} />
      {/* Parede do colar na altura do painel; o texto vai para a passagem livre (area vazia). */}
      <Dimension x1={cx + F} y1={panelMid} x2={cx + rin} y2={panelMid} label={mm(wallValue)} paramKey="parede" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={cx - reach - 16} y1={panelTop} x2={cx - reach - 16} y2={panelBottom} label={mm(thickness)} paramKey="espessuraChapa" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={cx - F} y1={STACK_DIM_Y} x2={cx + F} y2={STACK_DIM_Y} label={mm(hole)} paramKey={holeKey} activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

function grommetCommon(format, values) {
  const thickness = measure(format, values, "espessuraChapa", 3, 0.5, 25);
  const wall = measure(format, values, "parede", 1.6, 1.2, 3);
  const aba = measure(format, values, "abaLargura", 3, 1.5, 8);
  return {
    thickness,
    wall,
    aba,
    panelPx: span(thickness, 8, 108, 9),
    wallPx: span(wall, 8, 16, 2),
    abaPx: span(aba, 12, 34, 5)
  };
}

function GrommetRound({ format, values, activeKey, onSelect }) {
  const hole = measure(format, values, "diametroFuro", 20, 8, 60);
  const { thickness, wall, aba, panelPx, wallPx, abaPx } = grommetCommon(format, values);
  const F = span(hole, 70, 170, 28) / 2;
  const wallSafe = Math.min(wallPx, F - 14);
  const garra = 2.5 + clamp(0.03 * hole.value + 0.4, 0.6, 1.2) * 3;
  const cx = STACK_CX;
  const section = grommetSection({ cx, holeHalf: F, wall: wallSafe, aba: abaPx, panel: panelPx, garra });
  const cy = 158;
  const { rf, rin } = section;
  const noteY = cy + rf * 0.62 + 14;

  return (
    <>
      <ViewTitle x={viewLabelX} y={cy - 8} lines={["Vista", "superior"]} />
      <CenterCross cx={cx} cy={cy} radius={rf} />
      <circle className="part" cx={cx} cy={cy} r={fmt(rf)} />
      <circle className="technical-hidden" cx={cx} cy={cy} r={fmt(F)} />
      <circle className="void" cx={cx} cy={cy} r={fmt(rin)} />
      <DrawingNote
        x={fmt(cx + rf * 0.62 + 18)}
        y={fmt(noteY)}
        text="passagem livre"
        leader={`M ${fmt(cx + rf * 0.62 + 14)} ${fmt(noteY - 4)} L ${fmt(cx + rin * 0.5)} ${fmt(cy + rin * 0.5)}`}
      />
      <RadialDimension cx={cx} cy={cy} from={F} to={rf} label={mm(aba.label)} paramKey="abaLargura" activeKey={activeKey} onSelect={onSelect} />

      <GrommetSectionView
        cx={cx}
        section={section}
        hole={hole.label}
        holeKey="diametroFuro"
        thickness={thickness.label}
        wallValue={wall.label}
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

function GrommetOblong({ format, values, activeKey, onSelect }) {
  const width = measure(format, values, "larguraFuro", 16, 8, 30);
  const length = measure(format, values, "comprimentoFuro", 50, 30, 150);
  const { thickness, wall, aba, panelPx, wallPx, abaPx } = grommetCommon(format, values);
  const holeWidth = span(width, 64, 130, 16);
  const F = holeWidth / 2;
  const wallSafe = Math.min(wallPx, F - 14);
  const straight = { value: clamp(length.value - width.value, 0, 142), min: 0, max: 142 };
  const holeLength = holeWidth + span(straight, 0, 250, 50);
  const garra = 2.5 + clamp(0.03 * width.value + 0.4, 0.6, 1.2) * 3;
  const cx = STACK_CX;
  const section = grommetSection({ cx, holeHalf: F, wall: wallSafe, aba: abaPx, panel: panelPx, garra });
  const cy = 160;
  const outerLength = holeLength + abaPx * 2;
  const outerWidth = holeWidth + abaPx * 2;
  const passageLength = holeLength - wallSafe * 2;
  const passageWidth = holeWidth - wallSafe * 2;
  const lengthDimY = cy - outerWidth / 2 - 22;
  const widthDimX = cx + outerLength / 2 + 22;
  const flatEnd = cx + holeLength / 2 - F;
  // Aba cotada no trecho reto de cima (no centro quando o furo fica redondo).
  const abaDimX = cx + (holeLength / 2 - F) / 2;

  return (
    <>
      <ViewTitle x={viewLabelX} y={cy - 8} lines={["Vista", "superior"]} />
      <line className="technical-centerline" x1={fmt(cx - outerLength / 2 - 16)} x2={fmt(cx + outerLength / 2 + 16)} y1={cy} y2={cy} />
      <line className="technical-centerline" x1={cx} x2={cx} y1={fmt(cy - outerWidth / 2 - 12)} y2={fmt(cy + outerWidth / 2 + 12)} />
      <path className="part" d={capsulePath(cx, cy, outerLength, outerWidth)} />
      <path className="technical-hidden" d={capsulePath(cx, cy, holeLength, holeWidth)} />
      <path className="void" d={capsulePath(cx, cy, passageLength, passageWidth)} />
      <DrawingNote x={cx} y={fmt(cy + 5)} text="passagem livre" anchor="middle" />

      <Projection x1={cx - holeLength / 2} y1={cy} x2={cx - holeLength / 2} y2={lengthDimY - 5} />
      <Projection x1={cx + holeLength / 2} y1={cy} x2={cx + holeLength / 2} y2={lengthDimY - 5} />
      <Projection x1={flatEnd} y1={cy - F} x2={widthDimX + 5} y2={cy - F} />
      <Projection x1={flatEnd} y1={cy + F} x2={widthDimX + 5} y2={cy + F} />
      <Dimension x1={cx - holeLength / 2} y1={lengthDimY} x2={cx + holeLength / 2} y2={lengthDimY} label={mm(length.label)} paramKey="comprimentoFuro" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={widthDimX} y1={cy - F} x2={widthDimX} y2={cy + F} label={mm(width.label)} paramKey="larguraFuro" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={abaDimX} y1={cy - F} x2={abaDimX} y2={cy - F - abaPx} label={mm(aba.label)} paramKey="abaLargura" activeKey={activeKey} onSelect={onSelect} />

      <GrommetSectionView
        cx={cx}
        section={section}
        hole={width.label}
        holeKey="larguraFuro"
        thickness={thickness.label}
        wallValue={wall.label}
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Batente de pressao e tampao cego: cabeca na face visivel, encaixe atravessando o painel.

// Cotas do corte de batente/tampao (a aba da cabeca e cotada na vista superior).
function PanelHeadDimensions({ cx, F, rh, headTop, panelTop, panelBottom, reach, thickness, headValue, holeValue, activeKey, onSelect }) {
  return (
    <>
      <Projection x1={cx - F} y1={panelBottom} x2={cx - F} y2={STACK_DIM_Y + 5} />
      <Projection x1={cx + F} y1={panelBottom} x2={cx + F} y2={STACK_DIM_Y + 5} />
      <Dimension x1={cx + rh + 16} y1={headTop} x2={cx + rh + 16} y2={panelTop} label={mm(headValue)} paramKey="alturaCabeca" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={cx - reach - 16} y1={panelTop} x2={cx - reach - 16} y2={panelBottom} label={mm(thickness)} paramKey="espessuraChapa" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={cx - F} y1={STACK_DIM_Y} x2={cx + F} y2={STACK_DIM_Y} label={mm(holeValue)} paramKey="diametroFuro" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

function PanelBumper({ format, values, activeKey, onSelect }) {
  const hole = measure(format, values, "diametroFuro", 4, 3, 12);
  const thickness = measure(format, values, "espessuraChapa", 3, 0.5, 10);
  const aba = measure(format, values, "abaLargura", 3, 1.5, 9);
  const headHeight = measure(format, values, "alturaCabeca", 4, 1.5, 12);
  const cx = STACK_CX;
  const F = span(hole, 30, 76, 6) / 2;
  const abaPx = span(aba, 16, 56, 5);
  const head = span(headHeight, 12, 46, 6);
  const panel = span(thickness, 8, 46, 5);
  const garraMm = clamp(0.12 * hole.value + 0.2, 0.5, 1.4);
  const garra = clamp(2.5 + garraMm * 3, 4, 7);
  const entry = span({ value: clamp(hole.value, 2, 8), min: 2, max: 8 }, 14, 32, 4);
  const tip = STACK_BOTTOM_Y;
  const panelBottom = tip - (garra + 2 + entry);
  const panelTop = panelBottom - panel;
  const headTop = panelTop - head;
  const rh = F + abaPx;
  const coreMm = hole.value >= 5 ? hole.value / 2 - 1.2 : 0;
  const core = coreMm > 0 ? Math.min((F * coreMm) / (hole.value / 2), F - 5) : 0;
  const point = Math.max(0.55 * F, core + 4);
  const chamfer = Math.min(4, head * 0.3);
  const half = [
    [0, headTop],
    [rh - chamfer, headTop],
    [rh, headTop + chamfer],
    [rh, panelTop],
    [F, panelTop],
    [F, panelBottom],
    [F + garra, panelBottom + garra],
    [F + garra, panelBottom + garra + 2],
    [point, tip]
  ];
  const coreTop = panelTop + 2;
  const middle = core > 0
    ? [[cx + core, tip], [cx + core, coreTop], [cx - core, coreTop], [cx - core, tip]]
    : [];
  const sectionPath = symmetricOutline(cx, half.slice(1), middle);
  const reach = rh + 80;
  const cy = 165;

  return (
    <>
      <ViewTitle x={viewLabelX} y={cy - 8} lines={["Vista", "superior"]} />
      <CenterCross cx={cx} cy={cy} radius={rh} />
      <circle className="part" cx={cx} cy={cy} r={fmt(rh)} />
      <circle className="technical-hidden" cx={cx} cy={cy} r={fmt(F)} />
      <RadialDimension cx={cx} cy={cy} from={F} to={rh} label={mm(aba.label)} paramKey="abaLargura" activeKey={activeKey} onSelect={onSelect} />

      <ViewTitle x={viewLabelX} y={STACK_TITLE_Y} lines={["Corte", "A-A"]} />
      <line className="technical-centerline" x1={cx} x2={cx} y1={fmt(headTop - 24)} y2={fmt(tip + 12)} />
      <PanelSlabs cx={cx} holeHalf={F} reach={reach} top={panelTop} bottom={panelBottom} />
      <path className="technical-section base-section" d={sectionPath} />
      <path className="section-hatch-fill" d={sectionPath} />
      <PanelHeadDimensions
        cx={cx}
        F={F}
        rh={rh}
        headTop={headTop}
        panelTop={panelTop}
        panelBottom={panelBottom}
        reach={reach}
        thickness={thickness.label}
        headValue={headHeight.label}
        holeValue={hole.label}
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

function PanelPlug({ format, values, activeKey, onSelect }) {
  const hole = measure(format, values, "diametroFuro", 20, 6, 50);
  const thickness = measure(format, values, "espessuraChapa", 3, 0.5, 20);
  const aba = measure(format, values, "abaLargura", 2, 1, 6);
  const headHeight = measure(format, values, "alturaCabeca", 1.6, 1, 5);
  const cx = STACK_CX;
  const F = span(hole, 60, 170, 24) / 2;
  const abaPx = span(aba, 12, 32, 4);
  const head = span(headHeight, 10, 30, 3);
  const panel = span(thickness, 8, 84, 8);
  const garra = 2.5 + clamp(0.03 * hole.value + 0.4, 0.6, 1.2) * 3;
  const wall = clamp(clamp(0.08 * hole.value + 0.6, 1.2, 2.4) * 5, 7, 13);
  const lipBottom = STACK_BOTTOM_Y;
  const panelBottom = lipBottom - (garra + 2 + 12);
  const panelTop = panelBottom - panel;
  const headTop = panelTop - head;
  const rh = F + abaPx;
  const rin = F - wall;
  const chamfer = Math.min(3, head * 0.3);
  const half = [
    [rh - chamfer, headTop],
    [rh, headTop + chamfer],
    [rh, panelTop],
    [F, panelTop],
    [F, panelBottom],
    [F + garra, panelBottom + garra],
    [F + garra, panelBottom + garra + 2],
    [F - 1.5, lipBottom],
    [rin, lipBottom],
    [rin, panelTop]
  ];
  const sectionPath = symmetricOutline(cx, half);
  const reach = rh + 80;
  const cy = 160;

  return (
    <>
      <ViewTitle x={viewLabelX} y={cy - 8} lines={["Vista", "superior"]} />
      <CenterCross cx={cx} cy={cy} radius={rh} />
      <circle className="part" cx={cx} cy={cy} r={fmt(rh)} />
      <circle className="technical-hidden" cx={cx} cy={cy} r={fmt(F)} />
      <circle className="technical-hidden" cx={cx} cy={cy} r={fmt(rin)} />
      <RadialDimension cx={cx} cy={cy} from={F} to={rh} label={mm(aba.label)} paramKey="abaLargura" activeKey={activeKey} onSelect={onSelect} />

      <ViewTitle x={viewLabelX} y={STACK_TITLE_Y} lines={["Corte", "A-A"]} />
      <line className="technical-centerline" x1={cx} x2={cx} y1={fmt(headTop - 24)} y2={fmt(lipBottom + 12)} />
      <PanelSlabs cx={cx} holeHalf={F} reach={reach} top={panelTop} bottom={panelBottom} />
      <path className="technical-section base-section" d={sectionPath} />
      <path className="section-hatch-fill" d={sectionPath} />
      <PanelHeadDimensions
        cx={cx}
        F={F}
        rh={rh}
        headTop={headTop}
        panelTop={panelTop}
        panelBottom={panelBottom}
        reach={reach}
        thickness={thickness.label}
        headValue={headHeight.label}
        holeValue={hole.label}
        activeKey={activeKey}
        onSelect={onSelect}
      />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Bucha com flange (aba 0 = espacador liso): corte na chapa e vista superior.

function FlangeBushing({ format, values, activeKey, onSelect }) {
  const inner = measure(format, values, "diametroInterno", 8, 2, 40);
  const wall = measure(format, values, "parede", 2, 1, 8);
  const body = measure(format, values, "alturaCorpo", 10, 1, 60);
  const aba = measure(format, values, "abaLargura", 3, 0, 10);
  const abaThickness = measure(format, values, "abaEspessura", 1.5, 1, 6);
  const hasFlange = aba.value >= 0.05;
  const ri = span(inner, 36, 100, 16) / 2;
  const wallPx = span(wall, 12, 30, 4);
  const abaPx = hasFlange ? span(aba, 10, 30, 5) : 0;
  const flange = hasFlange ? span(abaThickness, 10, 24, 3) : 0;
  const bodyPx = span(body, 40, 190, 22);
  const ro = ri + wallPx;
  const rf = ro + abaPx;
  const cx = 280;
  const midY = 230;
  const top = midY - (flange + bodyPx) / 2;
  const bodyTop = top + flange;
  const bottom = bodyTop + bodyPx;
  const plate = 16;
  const half = hasFlange
    ? [[ri, top], [rf, top], [rf, bodyTop], [ro, bodyTop], [ro, bottom], [ri, bottom]]
    : [[ri, top], [ro, top], [ro, bottom], [ri, bottom]];
  const sectionPath = mirroredSections(cx, half);
  const reach = (hasFlange ? rf : ro) + 36;
  const dimY = (hasFlange ? bottom : bottom + plate) + 30;
  const tx = 590;
  const ty = midY;
  const topRadius = hasFlange ? rf : ro;
  const abaDimY = ty - topRadius - 18;
  const titleY = Math.max(dimY + 40, ty + topRadius + 40);

  return (
    <>
      <ViewTitle x={cx} y={titleY} lines={["Corte A-A"]} />
      <ViewTitle x={tx} y={titleY} lines={["Vista superior"]} />

      <line className="technical-centerline" x1={cx} x2={cx} y1={fmt(top - (hasFlange ? 24 : plate + 18))} y2={fmt(bottom + (hasFlange ? 14 : plate + 12))} />
      {hasFlange ? (
        <>
          <path className="void" d={`${slabPath(cx - ro, cx - reach, bodyTop, bottom)} ${slabPath(cx + ro, cx + reach, bodyTop, bottom)}`} />
          {bodyPx >= 20 && reach - ro >= 58 && <DrawingNote x={fmt(cx - reach + 6)} y={fmt((bodyTop + bottom) / 2 + 4)} text="chapa" muted />}
        </>
      ) : (
        <>
          <path className="void" d={`${slabPath(cx - ri, cx - reach, top - plate, top)} ${slabPath(cx + ri, cx + reach, top - plate, top)}`} />
          <path className="void" d={`${slabPath(cx - ri, cx - reach, bottom, bottom + plate)} ${slabPath(cx + ri, cx + reach, bottom, bottom + plate)}`} />
        </>
      )}
      <path className="technical-section base-section" d={sectionPath} />
      <path className="section-hatch-fill" d={sectionPath} />

      <Projection x1={cx - ro} y1={bottom} x2={cx - ro} y2={dimY + 5} />
      <Projection x1={cx - ri} y1={bottom} x2={cx - ri} y2={dimY + 5} />
      <Projection x1={cx + ri} y1={bottom} x2={cx + ri} y2={dimY + 5} />
      <Dimension x1={cx - ri} y1={dimY} x2={cx - ro} y2={dimY} label={mm(wall.label)} paramKey="parede" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={cx - ri} y1={dimY} x2={cx + ri} y2={dimY} label={mm(inner.label)} paramKey="diametroInterno" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={cx - reach - 16} y1={bodyTop} x2={cx - reach - 16} y2={bottom} label={mm(body.label)} paramKey="alturaCorpo" activeKey={activeKey} onSelect={onSelect} />
      {hasFlange ? (
        <Dimension x1={cx + rf + 16} y1={top} x2={cx + rf + 16} y2={bodyTop} label={mm(abaThickness.label)} paramKey="abaEspessura" activeKey={activeKey} onSelect={onSelect} />
      ) : (
        // Sem aba a espessura nao se aplica; a cota fica como marcador clicavel ao lado da peca.
        <Dimension x1={cx + reach + 14} y1={top - plate / 2} x2={cx + reach + 14} y2={top - plate / 2} label={mm(abaThickness.label)} paramKey="abaEspessura" activeKey={activeKey} onSelect={onSelect} />
      )}

      <CenterCross cx={tx} cy={ty} radius={topRadius} />
      {hasFlange ? (
        <>
          <circle className="part" cx={tx} cy={ty} r={fmt(rf)} />
          <circle className="technical-hidden" cx={tx} cy={ty} r={fmt(ro)} />
        </>
      ) : (
        <circle className="part" cx={tx} cy={ty} r={fmt(ro)} />
      )}
      <circle className="void" cx={tx} cy={ty} r={fmt(ri)} />
      {hasFlange ? (
        <>
          <Projection x1={tx + rf} y1={ty} x2={tx + rf} y2={abaDimY - 5} />
          <Projection x1={tx + ro} y1={ty} x2={tx + ro} y2={abaDimY - 5} />
          <Dimension x1={tx + rf} y1={abaDimY} x2={tx + ro} y2={abaDimY} label={mm(aba.label)} paramKey="abaLargura" activeKey={activeKey} onSelect={onSelect} />
        </>
      ) : (
        <>
          <Dimension x1={tx + ro} y1={abaDimY} x2={tx + ro} y2={abaDimY} label={mm(aba.label)} paramKey="abaLargura" activeKey={activeKey} onSelect={onSelect} />
          <DrawingNote x={tx} y={fmt(ty + ro + 22)} text="sem aba: espaçador" anchor="middle" />
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Pe de equipamento com porca alojada: corte (equipamento em cima, piso embaixo) e vista inferior.

const NUTS = Object.freeze({
  4: { flats: 7, height: 3.2, clearance: 4.5 },
  6: { flats: 10, height: 5.2, clearance: 6.6 },
  8: { flats: 13, height: 6.8, clearance: 9 }
});

function NutFoot({ format, values, activeKey, onSelect }) {
  const thread = measure(format, values, "rosca", 6, 4, 8);
  const diameter = measure(format, values, "diametro", 30, 22, 60);
  const height = measure(format, values, "altura", 18, 14, 40);
  // Mesmo desempate do script CAD (pe-equipamento-porca.py): no empate fica a rosca menor (5 -> M4).
  const size = [4, 6, 8].reduce((best, item) => (Math.abs(item - thread.value) < Math.abs(best - thread.value) ? item : best), 4);
  const nut = NUTS[size];
  const threadLabel = `M${size}`;
  const diameterPx = span(diameter, 130, 210, 30);
  const heightPx = span(height, 80, 150, 20);
  const sx = diameterPx / diameter.value;
  const sy = heightPx / height.value;
  const R = diameter.value / 2;
  const pocketFlats = nut.flats + 0.1;
  const corner = pocketFlats / Math.sqrt(3);
  const topRadius = Math.max(R - height.value * Math.tan((6 * Math.PI) / 180), corner + 2);
  const ceiling = clamp(0.25 * height.value, 3, 8);
  const cx = 285;
  const floorY = 330;
  const topY = floorY - heightPx;
  const pocketTop = topY + ceiling * sy;
  const pocketHalf = (pocketFlats / 2) * sx;
  const holeHalf = (nut.clearance / 2) * sx;
  const nutBottom = pocketTop + nut.height * sy;
  const boltHalf = (size / 2) * sx;
  const plateTop = topY - 14;
  const plateReach = diameterPx / 2 + 24;
  const half = [
    [holeHalf, topY],
    [topRadius * sx, topY],
    [R * sx, floorY],
    [pocketHalf, floorY],
    [pocketHalf, pocketTop],
    [holeHalf, pocketTop]
  ];
  const sectionPath = mirroredSections(cx, half);
  const boltTop = plateTop - 18;
  const boltPath = `M ${fmt(cx - boltHalf)} ${fmt(nutBottom + 4)} V ${fmt(boltTop)} ${horizontalBreak(cx - boltHalf, cx + boltHalf, boltTop)} V ${fmt(nutBottom + 4)} Z`;
  const threadDimY = (nutBottom + floorY) / 2;
  const diameterDimY = floorY + 34;
  const heightDimX = cx - diameterPx / 2 - 20;
  const bx = 585;
  const by = 250;
  const cornerPx = corner * sx;
  const hexPoints = Array.from({ length: 6 }, (_, index) => {
    const angle = ((30 + index * 60) * Math.PI) / 180;
    return [bx + cornerPx * Math.cos(angle), by + cornerPx * Math.sin(angle)];
  });
  // Cota da rosca sob o sextavado; se o sextavado quase encosta na borda, a cota sai para fora do disco.
  const threadInside = cornerPx + 34 <= diameterPx / 2;
  const bottomThreadDimY = threadInside ? by + cornerPx + 16 : by + diameterPx / 2 + 34;
  const titleY = Math.max(floorY + 74, by + diameterPx / 2 + (threadInside ? 36 : 74));
  const draftX = cx + ((topRadius + R) / 2) * sx + 8;

  return (
    <>
      <ViewTitle x={cx} y={titleY} lines={["Corte A-A"]} />
      <ViewTitle x={bx} y={titleY} lines={["Vista inferior"]} />

      <path className="void" d={`${slabPath(cx - holeHalf, cx - plateReach, plateTop, topY)} ${slabPath(cx + holeHalf, cx + plateReach, plateTop, topY)}`} />
      <DrawingNote x={fmt(cx - plateReach - 10)} y={fmt(plateTop + 11)} text="equipamento" anchor="end" muted />
      <path className="void" d={boltPath} />
      <line className="technical-centerline" x1={cx} x2={cx} y1={fmt(boltTop - 12)} y2={fmt(floorY + 16)} />
      <path className="technical-section base-section" d={sectionPath} />
      <path className="section-hatch-fill" d={sectionPath} />
      <rect className="void" x={fmt(cx - (nut.flats / 2) * sx)} y={fmt(pocketTop)} width={fmt(nut.flats * sx)} height={fmt(nut.height * sy)} />
      <line className="technical-hidden" x1={fmt(cx - boltHalf)} x2={fmt(cx - boltHalf)} y1={fmt(pocketTop)} y2={fmt(nutBottom)} />
      <line className="technical-hidden" x1={fmt(cx + boltHalf)} x2={fmt(cx + boltHalf)} y1={fmt(pocketTop)} y2={fmt(nutBottom)} />
      <line className="technical-datum" x1={fmt(cx - diameterPx / 2 - 34)} x2={fmt(cx + diameterPx / 2 + 34)} y1={floorY} y2={floorY} />
      <DrawingNote x={fmt(cx + diameterPx / 2 + 34)} y={floorY + 16} text="piso" anchor="end" muted />
      <DrawingNote x={fmt(draftX)} y={fmt((topY + floorY) / 2 + 4)} text="6°" muted />

      <Projection x1={cx - topRadius * sx} y1={topY} x2={heightDimX - 6} y2={topY} />
      <Dimension x1={heightDimX} y1={topY} x2={heightDimX} y2={floorY} label={mm(height.label)} paramKey="altura" activeKey={activeKey} onSelect={onSelect} />
      <Projection x1={cx - diameterPx / 2} y1={floorY} x2={cx - diameterPx / 2} y2={diameterDimY + 5} />
      <Projection x1={cx + diameterPx / 2} y1={floorY} x2={cx + diameterPx / 2} y2={diameterDimY + 5} />
      <Dimension x1={cx - diameterPx / 2} y1={diameterDimY} x2={cx + diameterPx / 2} y2={diameterDimY} label={mm(diameter.label)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={cx - pocketHalf} y1={threadDimY} x2={cx + pocketHalf} y2={threadDimY} label={threadLabel} paramKey="rosca" activeKey={activeKey} onSelect={onSelect} />

      <CenterCross cx={bx} cy={by} radius={diameterPx / 2} />
      <circle className="part" cx={bx} cy={by} r={fmt(diameterPx / 2)} />
      <path className="void" d={polygon(hexPoints)} />
      <circle className="void" cx={bx} cy={by} r={fmt(boltHalf)} />
      <circle className="technical-hidden" cx={bx} cy={by} r={fmt(boltHalf * 0.8)} />
      <Projection x1={bx - pocketHalf} y1={by + cornerPx / 2} x2={bx - pocketHalf} y2={bottomThreadDimY + 5} />
      <Projection x1={bx + pocketHalf} y1={by + cornerPx / 2} x2={bx + pocketHalf} y2={bottomThreadDimY + 5} />
      <Dimension x1={bx - pocketHalf} y1={bottomThreadDimY} x2={bx + pocketHalf} y2={bottomThreadDimY} label={threadLabel} paramKey="rosca" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Capa de mordente: corte sobre a chapa do mordente e vista frontal (face lisa de trabalho).

function ViseJaw({ format, values, activeKey, onSelect }) {
  const length = measure(format, values, "comprimento", 100, 50, 160);
  const jaw = measure(format, values, "espessuraMordente", 12, 6, 20);
  const protection = measure(format, values, "alturaProtecao", 22, 12, 35);
  const interference = measure(format, values, "interferencia", 0.5, 0.3, 1);
  const frontWall = 16;
  const backWall = 13;
  const strap = 14;
  const jawPx = span(jaw, 40, 92, 10);
  const protectionPx = span(protection, 96, 180, 18);
  const sy = protectionPx / protection.value;
  const backDrop = 9 * sy;
  const interferencePx = span(interference, 3, 8, 0.6);
  const sx0 = 150;
  const y0 = 150;
  const fe = frontWall + jawPx;
  const outer = fe + backWall;
  const backBottom = y0 + strap + backDrop;
  const faceBottom = y0 + strap + protectionPx;
  const outline = [
    [sx0, y0],
    [sx0 + outer, y0],
    [sx0 + outer, backBottom],
    [sx0 + fe, backBottom],
    [sx0 + fe - interferencePx, backBottom - 1.0 * sy],
    [sx0 + fe - interferencePx, backBottom - 1.6 * sy],
    [sx0 + fe, backBottom - 3 * sy],
    [sx0 + fe, y0 + strap],
    [sx0 + frontWall, y0 + strap],
    [sx0 + frontWall, faceBottom],
    [sx0, faceBottom]
  ];
  const sectionPath = polygon(outline);
  const jawBottom = faceBottom + 36;
  const jawPath = `M ${fmt(sx0 + frontWall)} ${fmt(jawBottom)} V ${fmt(y0 + strap)} H ${fmt(sx0 + fe)} V ${fmt(jawBottom)} ${horizontalBreak(sx0 + fe, sx0 + frontWall, jawBottom)} Z`;
  const beadY = backBottom - 1.3 * sy;
  const jawDimY = (backBottom + faceBottom) / 2;
  const protectionDimX = sx0 - 18;
  const notesY = y0 - 40;
  const bracketX = sx0 + outer + 9;
  const sectionCx = sx0 + outer / 2;

  const fx = 515;
  const lengthPx = span(length, 170, 290, 60);
  const frontLeft = fx - lengthPx / 2;
  const frontRight = fx + lengthPx / 2;
  const lengthDimY = y0 - 24;
  const frontJawPath = `M ${fmt(frontLeft)} ${fmt(jawBottom)} V ${fmt(faceBottom)} H ${fmt(frontRight)} V ${fmt(jawBottom)} ${horizontalBreak(frontRight, frontLeft, jawBottom)} Z`;
  const titleY = jawBottom + 40;

  return (
    <>
      <ViewTitle x={sectionCx} y={titleY} lines={["Corte A-A"]} />
      <ViewTitle x={fx} y={titleY} lines={["Vista frontal"]} />

      <path className="void" d={jawPath} />
      <path className="technical-section base-section" d={sectionPath} />
      <path className="section-hatch-fill" d={sectionPath} />
      <DrawingNote
        x={fmt(sx0 + fe + 12)}
        y={fmt(faceBottom + 22)}
        text="mordente"
        muted
        leader={`M ${fmt(sx0 + fe + 9)} ${fmt(faceBottom + 18)} L ${fmt(sx0 + fe - 6)} ${fmt(faceBottom + 12)}`}
      />
      {/* Folga fixa da aba traseira (nao e parametro): chave ao lado da aba e nota acima. */}
      <path
        className="technical-projection"
        fill="none"
        d={`M ${fmt(bracketX - 4)} ${fmt(y0 + strap)} H ${fmt(bracketX)} V ${fmt(backBottom)} H ${fmt(bracketX - 4)} M ${fmt(bracketX)} ${fmt(y0 + strap)} V ${fmt(notesY + 12)} H ${fmt(bracketX - 4)}`}
      />
      <DrawingNote x={fmt(bracketX - 8)} y={fmt(notesY)} text="9 mm livres" anchor="end" />
      <DrawingNote x={fmt(bracketX - 8)} y={fmt(notesY + 17)} text="atrás do mordente" anchor="end" />

      <Projection x1={sx0 + frontWall} y1={y0 + strap} x2={protectionDimX - 6} y2={y0 + strap} />
      <Projection x1={sx0} y1={faceBottom} x2={protectionDimX - 6} y2={faceBottom} />
      <Dimension x1={protectionDimX} y1={y0 + strap} x2={protectionDimX} y2={faceBottom} label={mm(protection.label)} paramKey="alturaProtecao" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={sx0 + frontWall} y1={jawDimY} x2={sx0 + fe} y2={jawDimY} label={mm(jaw.label)} paramKey="espessuraMordente" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={sx0 + fe - interferencePx} y1={beadY} x2={sx0 + fe} y2={beadY} label={mm(interference.label)} paramKey="interferencia" activeKey={activeKey} onSelect={onSelect} />

      <path className="void" d={frontJawPath} />
      <rect className="part" x={fmt(frontLeft)} y={y0} width={fmt(lengthPx)} height={fmt(strap + protectionPx)} rx="2" />
      <line className="technical-hidden" x1={fmt(frontLeft)} x2={fmt(frontRight)} y1={y0 + strap} y2={y0 + strap} />
      <line className="technical-hidden" x1={fmt(frontLeft)} x2={fmt(frontRight)} y1={fmt(backBottom)} y2={fmt(backBottom)} />
      <line className="technical-centerline" x1={fx} x2={fx} y1={fmt(y0 - 10)} y2={fmt(jawBottom + 10)} />
      <Projection x1={frontLeft} y1={y0} x2={frontLeft} y2={lengthDimY - 5} />
      <Projection x1={frontRight} y1={y0} x2={frontRight} y2={lengthDimY - 5} />
      <Dimension x1={frontLeft} y1={lengthDimY} x2={frontRight} y2={lengthDimY} label={mm(length.label)} paramKey="comprimento" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Cunha batente: vista superior e vista lateral (rampa, plato traseiro e furo em gota).

function DoorWedge({ format, values, activeKey, onSelect }) {
  const length = measure(format, values, "comprimento", 110, 60, 160);
  const width = measure(format, values, "largura", 35, 20, 60);
  const maxHeight = measure(format, values, "alturaMaxima", 24, 12, 40);
  const tipHeight = measure(format, values, "alturaPonta", 2, 1, 6);
  const L = length.value;
  const H = maxHeight.value;
  const holeRadius = Math.min(8, (H - 5) / (1 + Math.SQRT2));
  const hasHole = holeRadius >= 5;
  const plateau = hasHole ? Math.max(0.3 * L, 2 * holeRadius + 8) : 0.3 * L;
  const lengthPx = span(length, 240, 400, 70);
  const heightPx = span(maxHeight, 56, 124, 20);
  const tipPx = Math.min(span(tipHeight, 8, 22, 3), heightPx - 24);
  const widthPx = span(width, 56, 130, 25);
  const sx = lengthPx / L;
  const sy = heightPx / H;
  const cx = 370;
  const x0 = cx - lengthPx / 2;
  const x1 = cx + lengthPx / 2;
  const plateauPx = plateau * sx;
  const rampEndX = x1 - plateauPx;
  const topY = FLOOR_Y - heightPx;
  const tipY = FLOOR_Y - tipPx;
  const rampLength = Math.hypot(rampEndX - x0, topY - tipY);
  const blend = Math.min(26, plateauPx * 0.35, rampLength * 0.25);
  const rampUx = (rampEndX - x0) / rampLength;
  const rampUy = (topY - tipY) / rampLength;
  const backRound = Math.min(8, 0.25 * H * sy);
  const sidePath = [
    `M ${fmt(x0)} ${FLOOR_Y}`,
    `H ${fmt(x1)}`,
    `V ${fmt(topY + backRound)}`,
    `Q ${fmt(x1)} ${fmt(topY)} ${fmt(x1 - backRound)} ${fmt(topY)}`,
    `H ${fmt(rampEndX + blend)}`,
    `Q ${fmt(rampEndX)} ${fmt(topY)} ${fmt(rampEndX - rampUx * blend)} ${fmt(topY - rampUy * blend)}`,
    `L ${fmt(x0)} ${fmt(tipY)}`,
    "Z"
  ].join(" ");
  const holeCx = x1 - plateauPx / 2;
  const holeCy = FLOOR_Y - (2.5 + holeRadius) * sy;
  const holeR = holeRadius * sy;
  const k = holeR / Math.SQRT2;
  const holePath = hasHole
    ? `M ${fmt(holeCx + k)} ${fmt(holeCy - k)} A ${fmt(holeR)} ${fmt(holeR)} 0 1 1 ${fmt(holeCx - k)} ${fmt(holeCy - k)} L ${fmt(holeCx)} ${fmt(holeCy - holeR * Math.SQRT2)} Z`
    : "";
  const rampHeightAt = (x) => tipPx + ((heightPx - tipPx) * (x - x0)) / Math.max(rampEndX - x0, 1);
  const doorRight = x0 + (rampEndX - x0) * 0.55;
  const doorLeft = doorRight - 40;
  const doorBottom = FLOOR_Y - rampHeightAt(doorRight);
  const doorTop = topY - 50;
  const doorPath = `M ${fmt(doorLeft)} ${fmt(doorBottom)} H ${fmt(doorRight)} V ${fmt(doorTop)} ${horizontalBreak(doorRight, doorLeft, doorTop)} Z`;
  const ty = 160;
  const topTop = ty - widthPx / 2;
  const topBottom = ty + widthPx / 2;

  return (
    <>
      <ViewTitle x={viewLabelX} y={ty - 8} lines={["Vista", "superior"]} />
      <line className="technical-centerline" x1={fmt(x0 - 16)} x2={fmt(x1 + 16)} y1={ty} y2={ty} />
      <rect className="part" x={fmt(x0)} y={fmt(topTop)} width={fmt(lengthPx)} height={fmt(widthPx)} rx="3" />
      <line className="technical-projection" x1={fmt(rampEndX)} x2={fmt(rampEndX)} y1={fmt(topTop)} y2={fmt(topBottom)} />
      {hasHole && (
        <>
          <line className="technical-hidden" x1={fmt(holeCx - holeR)} x2={fmt(holeCx - holeR)} y1={fmt(topTop)} y2={fmt(topBottom)} />
          <line className="technical-hidden" x1={fmt(holeCx + holeR)} x2={fmt(holeCx + holeR)} y1={fmt(topTop)} y2={fmt(topBottom)} />
        </>
      )}
      <Dimension x1={x1 + 20} y1={topTop} x2={x1 + 20} y2={topBottom} label={mm(width.label)} paramKey="largura" activeKey={activeKey} onSelect={onSelect} />

      <ViewTitle x={viewLabelX} y={STACK_TITLE_Y} lines={["Vista", "lateral"]} />
      <path className="void" d={doorPath} />
      <DrawingNote x={fmt(doorLeft - 8)} y={fmt(doorTop + 24)} text="porta" anchor="end" muted />
      <line className="technical-datum" x1={fmt(x0 - 30)} x2={fmt(x1 + 30)} y1={FLOOR_Y} y2={FLOOR_Y} />
      <path className="part" d={sidePath} />
      {hasHole ? (
        <path className="void" d={holePath} />
      ) : (
        <DrawingNote x={fmt(x1)} y={fmt(topY - 10)} text="sem furo abaixo de 18 mm" anchor="end" muted />
      )}
      <line className="technical-projection" x1={fmt(rampEndX)} x2={fmt(rampEndX)} y1={fmt(topY + 4)} y2={FLOOR_Y} />

      <Dimension x1={x0} y1={STACK_DIM_Y} x2={x1} y2={STACK_DIM_Y} label={mm(length.label)} paramKey="comprimento" activeKey={activeKey} onSelect={onSelect} />
      <Projection x1={x0} y1={FLOOR_Y} x2={x0} y2={STACK_DIM_Y + 5} />
      <Projection x1={x1} y1={FLOOR_Y} x2={x1} y2={STACK_DIM_Y + 5} />
      <Projection x1={x1 - backRound} y1={topY} x2={x1 + 26} y2={topY} />
      <Dimension x1={x1 + 20} y1={topY} x2={x1 + 20} y2={FLOOR_Y} label={mm(maxHeight.label)} paramKey="alturaMaxima" activeKey={activeKey} onSelect={onSelect} />
      <Projection x1={x0} y1={tipY} x2={x0 - 24} y2={tipY} />
      <Dimension x1={x0 - 18} y1={tipY} x2={x0 - 18} y2={FLOOR_Y} label={mm(tipHeight.label)} paramKey="alturaPonta" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Protetor de quina: vista superior do canto do tampo e corte de um dos lados.

function CornerGuard({ format, values, activeKey, onSelect }) {
  const thickness = measure(format, values, "espessuraTampo", 18, 8, 50);
  const aba = measure(format, values, "aba", 30, 20, 60);
  const wall = measure(format, values, "parede", 4, 2, 6);
  const radius = measure(format, values, "raioTampo", 0, 0, 20);
  const abaPx = span(aba, 100, 170, 30);
  const rPx = span(radius, 0, 50, 14);
  const pPx = span(wall, 9, 20, 3);
  const inPx = 20;
  const x0 = 175;
  const y0 = 130;
  const reach = rPx + abaPx;
  const tableEnd = reach + 26;
  const tablePath = [
    `M ${fmt(x0 + rPx)} ${y0}`,
    `H ${fmt(x0 + tableEnd)}`,
    tubeBreakPath(fmt(x0 + tableEnd), y0, fmt(y0 + tableEnd)),
    `H ${x0}`,
    `V ${fmt(y0 + rPx)}`,
    rPx > 0 ? `A ${fmt(rPx)} ${fmt(rPx)} 0 0 1 ${fmt(x0 + rPx)} ${y0}` : "",
    "Z"
  ].join(" ");
  const innerCorner = inPx < rPx
    ? `V ${fmt(y0 + rPx)} A ${fmt(rPx - inPx)} ${fmt(rPx - inPx)} 0 0 1 ${fmt(x0 + rPx)} ${fmt(y0 + inPx)}`
    : `V ${fmt(y0 + inPx)}`;
  const guardPath = [
    `M ${fmt(x0 + reach)} ${fmt(y0 - pPx)}`,
    `H ${fmt(x0 + rPx)}`,
    `A ${fmt(rPx + pPx)} ${fmt(rPx + pPx)} 0 0 0 ${fmt(x0 - pPx)} ${fmt(y0 + rPx)}`,
    `V ${fmt(y0 + reach)}`,
    `H ${fmt(x0 + inPx)}`,
    innerCorner,
    `H ${fmt(x0 + reach)}`,
    "Z"
  ].join(" ");
  const abaDimY = y0 - pPx - 22;
  const centerX = x0 + rPx;
  const centerY = y0 + rPx;
  // Canto vivo (raio 0): a cota aponta para a quina, vinda de dentro do tampo.
  const radiusStart = rPx > 0 ? [centerX, centerY] : [x0 + 14, y0 + 14];
  const radiusEndX = centerX - rPx * Math.SQRT1_2;
  const radiusEndY = centerY - rPx * Math.SQRT1_2;

  const sx = 535;
  const lip = 10;
  const flangeIn = 30;
  const tPx = span(thickness, 50, 170, 22);
  const sectionHeight = pPx + tPx + lip + 10;
  const s0 = 245 - sectionHeight / 2;
  const tableTop = s0 + pPx;
  const tableBottom = tableTop + tPx;
  const sectionPath = polygon([
    [sx - pPx, s0],
    [sx + flangeIn, s0],
    [sx + flangeIn, tableTop],
    [sx, tableTop],
    [sx, tableBottom],
    [sx + lip, tableBottom + lip],
    [sx + lip, tableBottom + lip + 10],
    [sx - pPx, tableBottom + lip + 10]
  ]);
  const sectionTableEnd = sx + 64;
  const titleY = Math.max(y0 + tableEnd + 34, tableBottom + lip + 10 + 40);

  return (
    <>
      <ViewTitle x={fmt(x0 + reach / 2)} y={fmt(titleY)} lines={["Vista superior"]} />
      <ViewTitle x={sx + 20} y={fmt(titleY)} lines={["Corte A-A"]} />

      <path className="void" d={tablePath} />
      <DrawingNote x={fmt(x0 + inPx + 8)} y={fmt(y0 + Math.max(inPx, rPx) + 44)} text="tampo" muted />
      <path className="part" d={guardPath} />
      {rPx > 0 && (
        <>
          <line className="technical-centerline" x1={fmt(centerX - 6)} x2={fmt(centerX + 6)} y1={fmt(centerY)} y2={fmt(centerY)} />
          <line className="technical-centerline" x1={fmt(centerX)} x2={fmt(centerX)} y1={fmt(centerY - 6)} y2={fmt(centerY + 6)} />
        </>
      )}
      {rPx <= 0 && <DrawingNote x={fmt(x0 + inPx + 8)} y={fmt(y0 + inPx + 20)} text="canto vivo" muted />}
      <Projection x1={x0 + rPx} y1={y0} x2={x0 + rPx} y2={abaDimY - 5} />
      <Projection x1={x0 + reach} y1={y0 - pPx} x2={x0 + reach} y2={abaDimY - 5} />
      <Dimension x1={x0 + rPx} y1={abaDimY} x2={x0 + reach} y2={abaDimY} label={mm(aba.label)} paramKey="aba" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={radiusStart[0]} y1={radiusStart[1]} x2={radiusEndX} y2={radiusEndY} label={mm(radius.label)} paramKey="raioTampo" activeKey={activeKey} onSelect={onSelect} />

      <path className="void" d={slabPath(sx, sectionTableEnd, tableTop, tableBottom)} />
      <DrawingNote x={fmt(sx + 8)} y={fmt(tableTop + 22)} text="tampo" muted />
      <path className="technical-section base-section" d={sectionPath} />
      <path className="section-hatch-fill" d={sectionPath} />
      <Dimension x1={sx} y1={(tableTop + tableBottom) / 2} x2={sx - pPx} y2={(tableTop + tableBottom) / 2} label={mm(wall.label)} paramKey="parede" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={sectionTableEnd + 14} y1={tableTop} x2={sectionTableEnd + 14} y2={tableBottom} label={mm(thickness.label)} paramKey="espessuraTampo" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Organizador de cabos: vista superior e vista frontal com os canais e rasgos de entrada.

function CableOrganizer({ format, values, activeKey, onSelect }) {
  const cable = measure(format, values, "diametroCabo", 6, 3, 12);
  const channels = measure(format, values, "quantidadeCanais", 3, 1, 5);
  const length = measure(format, values, "comprimento", 16, 10, 40);
  const base = measure(format, values, "alturaBase", 2.5, 1.5, 6);
  const count = Math.max(1, Math.round(channels.value));
  const d = cable.value;
  const radius = (d + 0.4) / 2;
  const slot = Math.max(1.2, Math.min(0.65 * d, d - 1)) / 2;
  const web = Math.max(2.4, 0.35 * d);
  const pitch = 2 * radius + web;
  const margin = web + 1;
  const widthMm = 2 * margin + count * 2 * radius + (count - 1) * web;
  const cyMm = base.value + radius;
  const heightMm = cyMm + radius + Math.max(2, 0.3 * d);
  const slotTopMm = cyMm + Math.sqrt(radius * radius - slot * slot);
  const chamferMm = 0.8;
  const edgeMm = Math.min(2, margin * 0.5);
  const s = clamp(Math.min(400 / widthMm, 124 / heightMm), 3, 13);
  const basePx = Math.max(base.value * s, 9);
  const cx = STACK_CX;
  const x0 = cx - (widthMm * s) / 2;
  const X = (xMm) => x0 + xMm * s;
  const Y = (yMm) => (yMm <= 0 ? FLOOR_Y : FLOOR_Y - basePx - (yMm - base.value) * s);
  const edge = edgeMm * s;
  const segments = [`M ${fmt(X(0))} ${fmt(Y(0))}`, `L ${fmt(X(widthMm))} ${fmt(Y(0))}`, `L ${fmt(X(widthMm))} ${fmt(Y(heightMm) + edge)}`];
  segments.push(`A ${fmt(edge)} ${fmt(edge)} 0 0 0 ${fmt(X(widthMm) - edge)} ${fmt(Y(heightMm))}`);
  const centers = Array.from({ length: count }, (_, index) => margin + radius + index * pitch);
  [...centers].reverse().forEach((center) => {
    segments.push(`L ${fmt(X(center + slot + chamferMm))} ${fmt(Y(heightMm))}`);
    segments.push(`L ${fmt(X(center + slot))} ${fmt(Y(heightMm - chamferMm))}`);
    segments.push(`L ${fmt(X(center + slot))} ${fmt(Y(slotTopMm))}`);
    segments.push(`A ${fmt(radius * s)} ${fmt(radius * s)} 0 1 1 ${fmt(X(center - slot))} ${fmt(Y(slotTopMm))}`);
    segments.push(`L ${fmt(X(center - slot))} ${fmt(Y(heightMm - chamferMm))}`);
    segments.push(`L ${fmt(X(center - slot - chamferMm))} ${fmt(Y(heightMm))}`);
  });
  segments.push(`L ${fmt(X(0) + edge)} ${fmt(Y(heightMm))}`);
  segments.push(`A ${fmt(edge)} ${fmt(edge)} 0 0 0 ${fmt(X(0))} ${fmt(Y(heightMm) + edge)}`);
  segments.push("Z");
  const frontPath = segments.join(" ");
  const channelY = Y(cyMm);
  const lastCenter = X(centers[centers.length - 1]);
  const firstLeft = X(centers[0] - radius);
  const lastRight = X(centers[centers.length - 1] + radius);
  const channelBottom = Y(base.value);
  const baseDimX = X(0) - 18;
  const countLabel = `${count} ${count === 1 ? "canal" : "canais"}`;

  const ty = 165;
  const lengthPx = span(length, 60, 140, 20);
  const topTop = ty - lengthPx / 2;
  const topBottom = ty + lengthPx / 2;
  const cableOverhang = 26;
  const lengthDimX = X(widthMm) + 20;

  return (
    <>
      <ViewTitle x={viewLabelX} y={ty - 8} lines={["Vista", "superior"]} />
      {centers.map((center) => (
        <rect
          key={`cable-top-${center}`}
          className="void"
          x={fmt(X(center) - (d * s) / 2)}
          y={fmt(topTop - cableOverhang)}
          width={fmt(d * s)}
          height={fmt(lengthPx + cableOverhang * 2)}
        />
      ))}
      <rect className="part" x={fmt(X(0))} y={fmt(topTop)} width={fmt(widthMm * s)} height={fmt(lengthPx)} rx="2" />
      {centers.flatMap((center) => [center - slot - chamferMm, center - slot, center + slot, center + slot + chamferMm]).map((xMm, index) => (
        <line key={`slot-${index}`} className="technical-projection" x1={fmt(X(xMm))} x2={fmt(X(xMm))} y1={fmt(topTop)} y2={fmt(topBottom)} />
      ))}
      <Dimension x1={lengthDimX} y1={topTop} x2={lengthDimX} y2={topBottom} label={mm(length.label)} paramKey="comprimento" activeKey={activeKey} onSelect={onSelect} />

      <ViewTitle x={viewLabelX} y={STACK_TITLE_Y} lines={["Vista", "frontal"]} />
      <line className="technical-datum" x1={fmt(X(0) - 30)} x2={fmt(X(widthMm) + 30)} y1={FLOOR_Y} y2={FLOOR_Y} />
      <DrawingNote x={fmt(X(widthMm) + 30)} y={FLOOR_Y + 16} text="mesa" anchor="end" muted />
      <path className="part" d={frontPath} />
      {centers.map((center) => (
        <circle key={`cable-${center}`} className="void" cx={fmt(X(center))} cy={fmt(channelY)} r={fmt((d * s) / 2)} />
      ))}
      {centers.map((center) => (
        <line key={`axis-${center}`} className="technical-centerline" x1={fmt(X(center))} x2={fmt(X(center))} y1={fmt(Y(heightMm) - 10)} y2={fmt(channelBottom + 6)} />
      ))}

      <Projection x1={X(centers[0])} y1={channelBottom} x2={baseDimX - 6} y2={channelBottom} />
      <Dimension x1={baseDimX} y1={channelBottom} x2={baseDimX} y2={FLOOR_Y} label={mm(base.label)} paramKey="alturaBase" activeKey={activeKey} onSelect={onSelect} />
      <Dimension x1={lastCenter - (d * s) / 2} y1={channelY} x2={lastCenter + (d * s) / 2} y2={channelY} label={mm(cable.label)} paramKey="diametroCabo" activeKey={activeKey} onSelect={onSelect} />
      <Projection x1={firstLeft} y1={channelY} x2={firstLeft} y2={STACK_DIM_Y + 5} />
      <Projection x1={lastRight} y1={channelY} x2={lastRight} y2={STACK_DIM_Y + 5} />
      <Dimension x1={firstLeft} y1={STACK_DIM_Y} x2={lastRight} y2={STACK_DIM_Y} label={countLabel} paramKey="quantidadeCanais" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Apoio drenante de vaso: vista superior com os canais em cruz e vista frontal sob o vaso.

function PotRiser({ format, values, activeKey, onSelect }) {
  const diameter = measure(format, values, "diametro", 42, 28, 60);
  const height = measure(format, values, "altura", 12, 8, 20);
  const channel = measure(format, values, "larguraCanal", 6, 3, 10);
  const depth = measure(format, values, "profundidadeCanal", 3, 2, 5);
  const diameterPx = span(diameter, 140, 210, 30);
  const R = diameterPx / 2;
  const heightPx = span(height, 48, 104, 10);
  const channelPx = Math.min(span(channel, 14, 44, 8), diameterPx * 0.36);
  const depthPx = Math.min(span(depth, 10, 30, 3), heightPx - 16);
  const hw = channelPx / 2;
  const cx = STACK_CX;
  const ty = 165;
  const reachEdge = Math.sqrt(R * R - hw * hw);
  const pad = (sxSign, sySign) => {
    const sweep = sxSign * sySign > 0 ? 1 : 0;
    return `M ${fmt(cx + sxSign * hw)} ${fmt(ty + sySign * hw)} L ${fmt(cx + sxSign * reachEdge)} ${fmt(ty + sySign * hw)} A ${fmt(R)} ${fmt(R)} 0 0 ${sweep} ${fmt(cx + sxSign * hw)} ${fmt(ty + sySign * reachEdge)} Z`;
  };
  const padsPath = [pad(1, 1), pad(-1, 1), pad(-1, -1), pad(1, -1)].join(" ");
  const diameterTopDimY = ty - R - 24;
  const channelDimY = ty + R + 20;

  const topY = FLOOR_Y - heightPx;
  const chamfer = 5;
  const left = cx - R;
  const right = cx + R;
  const frontPath = polygon([
    [left, topY],
    [cx - hw, topY],
    [cx - hw, topY + depthPx],
    [cx + hw, topY + depthPx],
    [cx + hw, topY],
    [right, topY],
    [right, FLOOR_Y - chamfer],
    [right - chamfer, FLOOR_Y],
    [left + chamfer, FLOOR_Y],
    [left, FLOOR_Y - chamfer]
  ]);
  const potBottom = topY;
  const potTop = topY - 20;
  const potReach = R + 40;
  const depthDimX = right + 20;

  return (
    <>
      <ViewTitle x={viewLabelX} y={ty - 8} lines={["Vista", "superior"]} />
      <CenterCross cx={cx} cy={ty} radius={R} />
      <circle className="part muted" cx={cx} cy={ty} r={fmt(R)} />
      <path className="part" d={padsPath} />
      <Projection x1={cx - R} y1={ty} x2={cx - R} y2={diameterTopDimY - 5} />
      <Projection x1={cx + R} y1={ty} x2={cx + R} y2={diameterTopDimY - 5} />
      <Dimension x1={cx - R} y1={diameterTopDimY} x2={cx + R} y2={diameterTopDimY} label={mm(diameter.label)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
      <Projection x1={cx - hw} y1={ty + reachEdge} x2={cx - hw} y2={channelDimY + 5} />
      <Projection x1={cx + hw} y1={ty + reachEdge} x2={cx + hw} y2={channelDimY + 5} />
      <Dimension x1={cx - hw} y1={channelDimY} x2={cx + hw} y2={channelDimY} label={mm(channel.label)} paramKey="larguraCanal" activeKey={activeKey} onSelect={onSelect} />

      <ViewTitle x={viewLabelX} y={STACK_TITLE_Y} lines={["Vista", "frontal"]} />
      <path className="void" d={plateBreakPath(cx - potReach, cx + potReach, potTop, potBottom)} />
      <DrawingNote x={fmt(cx + potReach - 12)} y={fmt(potBottom - 5)} text="vaso" anchor="end" muted />
      <line className="technical-datum" x1={fmt(left - 30)} x2={fmt(right + 30)} y1={FLOOR_Y} y2={FLOOR_Y} />
      <DrawingNote x={fmt(right + 30)} y={FLOOR_Y + 16} text="piso" anchor="end" muted />
      <path className="part" d={frontPath} />
      <line className="technical-hidden" x1={fmt(left)} x2={fmt(cx - hw)} y1={fmt(topY + depthPx)} y2={fmt(topY + depthPx)} />
      <line className="technical-hidden" x1={fmt(cx + hw)} x2={fmt(right)} y1={fmt(topY + depthPx)} y2={fmt(topY + depthPx)} />
      <line className="technical-centerline" x1={cx} x2={cx} y1={fmt(potTop - 8)} y2={fmt(FLOOR_Y + 14)} />

      <Projection x1={left} y1={topY} x2={left - 26} y2={topY} />
      <Dimension x1={left - 20} y1={topY} x2={left - 20} y2={FLOOR_Y} label={mm(height.label)} paramKey="altura" activeKey={activeKey} onSelect={onSelect} />
      <Projection x1={cx + hw} y1={topY + depthPx} x2={depthDimX + 6} y2={topY + depthPx} />
      <Projection x1={right} y1={topY} x2={depthDimX + 6} y2={topY} />
      <Dimension x1={depthDimX} y1={topY} x2={depthDimX} y2={topY + depthPx} label={mm(depth.label)} paramKey="profundidadeCanal" activeKey={activeKey} onSelect={onSelect} />
      <Projection x1={left} y1={FLOOR_Y} x2={left} y2={STACK_DIM_Y + 5} />
      <Projection x1={right} y1={FLOOR_Y} x2={right} y2={STACK_DIM_Y + 5} />
      <Dimension x1={left} y1={STACK_DIM_Y} x2={right} y2={STACK_DIM_Y} label={mm(diameter.label)} paramKey="diametro" activeKey={activeKey} onSelect={onSelect} />
    </>
  );
}

export const lineRenderersB = Object.freeze({
  "grommet-round": GrommetRound,
  "grommet-oblong": GrommetOblong,
  "panel-bumper": PanelBumper,
  "panel-plug": PanelPlug,
  "flange-bushing": FlangeBushing,
  "nut-foot": NutFoot,
  "vise-jaw": ViseJaw,
  "door-wedge": DoorWedge,
  "corner-guard": CornerGuard,
  "cable-organizer": CableOrganizer,
  "pot-riser": PotRiser
});

// Vistas lado a lado: o desenho compacto do mobile mostra o desenho inteiro.
export const lineSideBySideB = Object.freeze(["flange-bushing", "nut-foot", "vise-jaw", "corner-guard"]);
