import { readFile, writeFile, rename } from "node:fs/promises";
import { calculateUnitProductionCost } from "../../lib/pricing-cost.js";
import { calculateUnitSalePrice, pricingAssumptions } from "../../lib/configurator-data.js";

const root = new URL("./", import.meta.url);
const loadTrial = process.argv.includes("--ensaio-carga");
const work = new URL(loadTrial ? "trabalho/preenchimento-35/" : "trabalho/", root);
const raw = await readFile(new URL("fatias.json", work), "utf8");
const records = JSON.parse(raw.replace(/^\uFEFF/, ""));
const treno = JSON.parse(await readFile(new URL("../../catalog/products/sapata-treno-quadrada.json", root), "utf8"));
const header = ["peca", "configuracao", "parametros", "gramas", "minutos", "custo_tpu_impresso_brl", "preco_sugerido_corpo_brl", "multiplicador_proposto", "unidades_por_conjunto", "preco_corpos_conjunto_brl", "orca", "perfil", "stl", "sha256_stl"];
const rows = [header];
for (const r of records) {
  const materialGrams = Number(r.material_grams);
  const printMinutes = Number(r.print_minutes);
  if (r.slice_status !== "ok" || !(materialGrams > 0 && printMinutes > 0)) {
    throw new Error(`Fatia sem gramas ou minutos: ${r.sample_id}`);
  }
  const { productionCostBrl } = calculateUnitProductionCost({ materialGrams, printMinutes });
  const multiplier = r.format_slug === "treno-retencao-redondo"
    ? treno.variants.find(v => v.id === "sem-pinos").pricing.saleMultiplier
    : pricingAssumptions.baseShoeSaleMultiplier;
  const unitCost = Math.round(productionCostBrl * 100) / 100;
  const unitPriceBrl = calculateUnitSalePrice(unitCost, multiplier);
  const kit = ({ "apoio-vaso-drenante": 3, "capa-mordente-morsa": 2 })[r.format_slug] ?? 1;
  rows.push([r.format_slug, r.sample, r.slider_values, materialGrams, printMinutes,
    unitCost.toFixed(2), unitPriceBrl.toFixed(2), multiplier, kit, (unitPriceBrl * kit).toFixed(2), r.orca_version, r.profile_id,
    r.stl_file, r.fingerprint.split("-")[0]]);
}
const csv = rows.map(row => row.map(v => '"' + String(v).replaceAll('"', '""') + '"').join(",")).join("\n") + "\n";
await writeFile(new URL("precos.tmp", work), csv);
await rename(new URL("precos.tmp", work), new URL(loadTrial ? "ensaio-carga.csv" : "precos.csv", root));
