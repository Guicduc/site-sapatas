import { slicerPricingModels, slicerPricingSamples, slicerPricingSource } from "./slicer-pricing-data.js";
import { predictMonotoneProductionCost } from "./monotone-pricing-model.js";
import { validateManufacturingConstraints } from "./product-constraints.js";
import { calculateProductionLeadTime, leadTimeLineForFormat } from "./production-lead-time.js";
import { calculateUnitProductionCost, pricingCostAssumptions } from "./pricing-cost.js";
import { buildRegistryProductCategories } from "./product-registry.js";
import { formatDecimalComma } from "./measurement-units.js";

const legacyProductCategories = [
  {
    slug: "ponteira-interna-tubo",
    name: "Ponteira interna para tubo",
    eyebrow: "Encaixe por medida real",
    description:
      "Ponteiras sob medida para tubos redondos, retangulares e oblongos, com encaixe sob pressão e ajuste de interferência.",
    baseType: "tubo",
    primaryFixation: "press-fit interno",
    image: {
      src: "/brand/categoria-ponteira-interna-tubo.png",
      alt: "Ponteiras internas Baseforma para tubos redondos, retangulares e oblongos"
    },
    applications: ["cadeiras", "mesas", "serralheria", "mobiliário autoral"],
    colors: ["Grafite", "Areia", "Terracota", "Cinza névoa"],
    finishes: ["fosco técnico", "base silenciosa", "trava reforçada"],
    formats: [
      {
        slug: "redondo",
        name: "Tubo redondo",
        skuPrefix: "BF-RD-PI",
        description: "Para tubo redondo medido pelo diâmetro externo real e pela espessura da parede.",
        fixation: "press-fit interno",
        applications: ["cadeiras", "mesas tubulares", "reposição"],
        status: "active",
        drawingType: "tube-round",
        priceBaseBrl: 34,
        priceFactor: 0.42,
        leadTimeBaseDays: 7,
        parameters: [
          dimension("diametroInterno", "Diâmetro interno", 12, 36, 22, "mm"),
          dimension("diametroBase", "Diâmetro da base", 16, 46, 28, "mm"),
          dimension("profundidadeInserção", "Profundidade de inserção", 8, 32, 18, "mm"),
          dimension("alturaApoio", "Altura de apoio", 4, 18, 8, "mm")
        ],
        notes: ["Informe o diâmetro externo real do tubo; a parede determina o vão interno disponível."]
      },
      {
        slug: "retangular",
        name: "Tubo retangular",
        skuPrefix: "BF-RT-PI",
        description: "Para metalon e tubos retangulares com parede fora do padrão comum.",
        fixation: "press-fit interno",
        applications: ["serralheria", "bancos", "aparadores", "linhas autorais"],
        status: "active",
        drawingType: "tube-rect",
        priceBaseBrl: 42,
        priceFactor: 0.34,
        leadTimeBaseDays: 7,
        parameters: [
          dimension("larguraInterna", "Largura interna", 14, 58, 30, "mm"),
          dimension("alturaInterna", "Altura interna", 10, 36, 20, "mm"),
          dimension("parede", "Espessura da parede", 0.8, 4, 1.5, "mm", 0.1),
          dimension("profundidadeInserção", "Profundidade de inserção", 8, 35, 20, "mm"),
          dimension("alturaBase", "Altura da base", 4, 18, 8, "mm")
        ],
        notes: ["Boa família para medidas 30 x 20, 40 x 20 e outras variações."]
      },
      {
        slug: "oblongo",
        name: "Tubo oblongo",
        skuPrefix: "BF-OB-PI",
        description: "Para perfis ovais ou oblongos que não fecham em medida nominal.",
        fixation: "press-fit interno",
        applications: ["cadeiras", "móveis importados", "reposição especial"],
        status: "review",
        drawingType: "tube-oblong",
        priceBaseBrl: 48,
        priceFactor: 0.36,
        leadTimeBaseDays: 7,
        parameters: [
          dimension("larguraInterna", "Largura interna", 18, 58, 36, "mm"),
          dimension("alturaInterna", "Altura interna", 10, 34, 18, "mm"),
          dimension("raioCanto", "Raio aproximado", 3, 18, 9, "mm"),
          dimension("profundidadeInserção", "Profundidade de inserção", 8, 35, 18, "mm")
        ],
        notes: ["Formato em validação: pedidos entram como sob avaliação técnica."]
      }
    ]
  },
  {
    slug: "sapata-base-lisa",
    name: "Sapata para base lisa",
    eyebrow: "Apoio para chapa, madeira e base plana",
    description:
      "Sapatas para bases lisas em formatos redondo, oblongo e retangular.",
    baseType: "base lisa",
    primaryFixation: "adesivo, parafuso ou fita técnica",
    image: {
      src: "/brand/categoria-sapata-base-lisa.png",
      alt: "Sapatas Baseforma para bases lisas, redondas, retangulares e encaixe U"
    },
    applications: ["poltronas", "banquinhos", "bases metálicas", "móveis autorais"],
    colors: ["Grafite", "Areia", "Terracota", "Verde mineral"],
    finishes: ["fosco técnico", "deslizante", "antiderrapante", "piso sensível"],
    formats: [
      {
        slug: "redonda",
        name: "Base redonda",
        skuPrefix: "BF-BL-RD",
        description: "Para pés e bases com área circular de contato.",
        fixation: "adesivo ou parafuso",
        applications: ["poltronas", "sofás", "bases circulares"],
        status: "active",
        drawingType: "base-round",
        calibratedPricingCategorySlug: "sapata-base-lisa",
        calibratedPricingFamilySlug: "sapata-lisa-redonda",
        priceBaseBrl: 29,
        priceFactor: 0.34,
        leadTimeBaseDays: 7,
        parameters: [
          dimension("diametro", "Diametro", 14, 60, 28, "mm"),
          dimension("altura", "Altura", 3, 16, 6, "mm")
        ],
        notes: ["Escolha adesivo para instalação sem furo ou parafuso para uso recorrente."]
      },
      {
        slug: "oblonga",
        name: "Base oblonga",
        skuPrefix: "BF-BL-OB",
        description: "Para chapa estreita, base retangular curta e área de contato alongada.",
        fixation: "adesivo protegido ou parafuso",
        applications: ["chapa metálica", "banquinhos", "bases estreitas"],
        status: "active",
        drawingType: "base-oblong",
        priceBaseBrl: 36,
        priceFactor: 0.28,
        leadTimeBaseDays: 7,
        parameters: [
          dimension("comprimento", "Comprimento", 24, 110, 50, "mm"),
          dimension("largura", "Largura", 12, 42, 20, "mm"),
          dimension("altura", "Altura", 3, 16, 7, "mm"),
          dimension("distanciaFuros", "Distância entre furos", 0, 90, 0, "mm")
        ],
        notes: ["Use distância entre furos 0 quando a fixação for apenas adesiva."]
      },
      {
        slug: "retangular",
        name: "Base retangular",
        skuPrefix: "BF-BL-RT",
        description: "Para bases planas longas ou pés lâmina com area retangular.",
        fixation: "adesivo, parafuso ou fita técnica",
        applications: ["bases lâmina", "aparadores", "buffets"],
        status: "active",
        drawingType: "base-rect",
        priceBaseBrl: 39,
        priceFactor: 0.24,
        leadTimeBaseDays: 7,
        parameters: [
          dimension("comprimento", "Comprimento", 24, 130, 75, "mm"),
          dimension("largura", "Largura", 12, 55, 25, "mm"),
          dimension("altura", "Altura", 3, 16, 6, "mm"),
          dimension("raioCanto", "Raio dos cantos", 1, 12, 4, "mm")
        ],
        notes: ["Cantos arredondados reduzem risco de descolamento e leitura improvisada."]
      }
    ]
  }
];

export const legacyRuntimeProductCategories = [
  {
    slug: "ponteira-interna-tubo",
    name: "Ponteira interna para tubo",
    eyebrow: "Encaixe por medida real",
    description:
      "Sapatas sob medida para tubos redondos, quadrados e oblongos, com encaixe por medida real.",
    baseType: "tubo",
    primaryFixation: "encaixe interno por pressão",
    image: {
      src: "/brand/categoria-ponteira-interna-tubo.png",
      alt: "Sapatas Baseforma para tubos redondos, quadrados e oblongos"
    },
    applications: ["cadeiras", "mesas", "serralheria", "mobiliário autoral"],
    colors: ["Preto", "Branco", "Cinza", "Marrom"],
    finishes: [],
    formats: [
      {
        slug: "redondo",
        name: "Tubo redondo",
        skuPrefix: "BF-RD-PI",
        description: "Para tubo redondo medido pelo diâmetro externo real e pela espessura da parede.",
        fixation: "encaixe interno por pressão",
        applications: ["cadeiras", "mesas tubulares", "reposição"],
        status: "active",
        drawingType: "tube-round",
        priceBaseBrl: 34,
        priceFactor: 0.42,
        leadTimeBaseDays: 7,
        manufacturing: {
          tubeInnerSpan: {
            sizeKeys: ["diametroBase"],
            sizeOffsetsMm: {},
            wallThicknessKey: "paredeTubo",
            minimumMm: 5
          }
        },
        parameters: [
          dimension("diametroBase", "Diâmetro externo do tubo (Ø)", 3, 150, 28, "mm"),
          dimension("alturaBase", "Altura da base (fora do tubo)", 1, 10, 6, "mm"),
          dimension("alturaPescoco", "Profundidade do encaixe (dentro do tubo)", 5, 35, 18, "mm"),
          dimension("paredeTubo", "Espessura da parede do tubo", 0.8, 8, 1.5, "mm", 0.1)
        ],
        notes: ["Informe o diâmetro externo real do tubo; a parede determina o vão interno disponível."]
      },
      {
        slug: "quadrado",
        name: "Tubo quadrado",
        skuPrefix: "BF-QD-PI",
        description: "Para metalon e tubos quadrados medidos pelas dimensões externas e pela espessura da parede.",
        fixation: "encaixe interno por pressão",
        applications: ["serralheria", "bancos", "aparadores", "linhas autorais"],
        status: "active",
        drawingType: "tube-rect",
        priceBaseBrl: 42,
        priceFactor: 0.34,
        leadTimeBaseDays: 7,
        manufacturing: {
          tubeInnerSpan: {
            sizeKeys: ["tamanhoBaseX", "tamanhoBaseY"],
            sizeOffsetsMm: {},
            wallThicknessKey: "paredeTubo",
            minimumMm: 5
          }
        },
        parameters: [
          dimension("tamanhoBaseX", "Largura externa do tubo", 3, 150, 30, "mm"),
          dimension("tamanhoBaseY", "Altura externa do tubo", 3, 150, 30, "mm"),
          dimension("alturaBase", "Altura da base (fora do tubo)", 1, 10, 6, "mm"),
          dimension("alturaPescoco", "Profundidade do encaixe (dentro do tubo)", 5, 35, 20, "mm"),
          dimension("paredeTubo", "Espessura da parede do tubo", 0.8, 8, 1.5, "mm", 0.1)
        ],
        notes: ["Informe as medidas externas reais do tubo; a parede determina o vão interno disponível."]
      },
      {
        slug: "oblongo",
        name: "Tubo oblongo",
        skuPrefix: "BF-OB-PI",
        description: "Para perfis ovais ou oblongos que não fecham em medida nominal.",
        fixation: "encaixe interno por pressão",
        applications: ["cadeiras", "móveis importados", "reposição especial"],
        status: "active",
        drawingType: "tube-oblong",
        priceBaseBrl: 48,
        priceFactor: 0.36,
        leadTimeBaseDays: 7,
        manufacturing: {
          tubeInnerSpan: {
            sizeKeys: ["tamanhoBaseX", "tamanhoBaseY"],
            sizeOffsetsMm: {},
            wallThicknessKey: "paredeTubo",
            minimumMm: 5
          }
        },
        parameters: [
          dimension("tamanhoBaseX", "Largura externa do tubo", 3, 150, 36, "mm"),
          dimension("tamanhoBaseY", "Altura externa do tubo", 3, 150, 18, "mm"),
          dimension("alturaBase", "Altura da base (fora do tubo)", 1, 10, 6, "mm"),
          dimension("alturaPescoco", "Profundidade do encaixe (dentro do tubo)", 5, 35, 18, "mm"),
          dimension("paredeTubo", "Espessura da parede do tubo", 0.8, 8, 1.5, "mm", 0.1)
        ],
        notes: ["Informe largura e altura externas do perfil; a parede determina o vão interno disponível."]
      }
    ]
  },
  {
    slug: "sapata-base-lisa",
    name: "Sapata lisa",
    eyebrow: "Apoio plano customizável",
    description: "Sapatas lisas customizáveis em formatos redondo e quadrado, com ou sem pescoço.",
    baseType: "base lisa",
    primaryFixation: "apoio plano",
    image: {
      src: "/brand/categoria-sapata-base-lisa.png",
      alt: "Sapatas Baseforma para bases lisas redondas e quadradas"
    },
    applications: ["poltronas", "banquinhos", "bases metálicas", "móveis autorais"],
    colors: ["Preto", "Branco", "Cinza", "Marrom"],
    finishes: [],
    formats: [
      {
        slug: "redonda",
        name: "Lisa redonda",
        skuPrefix: "BF-BL-RD",
        description: "Para pés e bases com área circular de contato.",
        fixation: "apoio plano",
        applications: ["poltronas", "sofás", "bases circulares"],
        status: "active",
        drawingType: "base-round",
        calibratedPricingCategorySlug: "sapata-base-lisa",
        calibratedPricingFamilySlug: "sapata-lisa-redonda",
        priceBaseBrl: 29,
        priceFactor: 0.34,
        leadTimeBaseDays: 7,
        parameters: [
          dimension("diametro", "Diâmetro da base", 3, 150, 28, "mm"),
          dimension("alturaBase", "Altura da base", 1, 10, 6, "mm"),
          toggle("pescoco", "Pino de encaixe (para pé com furo)", false),
          dimension("alturaPescoco", "Altura do pino", 5, 35, 12, "mm", 1, { dependsOn: "pescoco" }),
          dimension("diametroPescoco", "Diâmetro do pino", 3, 15, 8, "mm", 1, { dependsOn: "pescoco" })
        ],
        notes: ["Modelo paramétrico disponível para configuração."]
      },
      {
        slug: "quadrada",
        name: "Lisa quadrada",
        skuPrefix: "BF-BL-QD",
        description: "Para bases planas com área de contato quadrada.",
        fixation: "apoio plano",
        applications: ["chapa metálica", "banquinhos", "bases quadradas"],
        status: "active",
        drawingType: "base-rect",
        priceBaseBrl: 36,
        priceFactor: 0.28,
        leadTimeBaseDays: 7,
        parameters: [
          dimension("tamanhoBaseX", "Largura da base", 3, 150, 50, "mm"),
          dimension("tamanhoBaseY", "Comprimento da base", 3, 150, 50, "mm"),
          dimension("alturaBase", "Altura da base", 1, 10, 7, "mm"),
          toggle("pescoco", "Pino de encaixe (para pé com furo)", false),
          dimension("alturaPescoco", "Altura do pino", 5, 35, 12, "mm", 1, { dependsOn: "pescoco" }),
          dimension("diametroPescoco", "Diâmetro do pino", 3, 15, 8, "mm", 1, { dependsOn: "pescoco" })
        ],
        notes: ["Modelo paramétrico disponível para configuração."]
      }
    ]
  },
  {
    slug: "sapata-com-parafuso",
    name: "Sapata com parafuso",
    eyebrow: "Fixação mecânica central",
    description: "Sapatas sob medida com furo central para parafuso, em formatos redondo e quadrado.",
    baseType: "base com parafuso",
    primaryFixation: "parafuso central",
    image: {
      src: "/products/final/sapata-com-parafuso-quadrada-family.png",
      alt: "Sapatas Baseforma redondas e quadradas com furo central para parafuso"
    },
    applications: ["cadeiras", "mesas", "poltronas", "bases de madeira e metal"],
    colors: ["Preto", "Branco", "Cinza", "Marrom"],
    finishes: [],
    formats: [
      {
        slug: "redonda",
        name: "Com parafuso redonda",
        skuPrefix: "BF-SP-RD",
        description: "Sapata redonda sob medida com furo central para parafuso.",
        fixation: "parafuso central",
        applications: ["cadeiras", "mesas", "poltronas", "bases circulares"],
        status: "active",
        drawingType: "base-round-screw",
        calibratedPricingCategorySlug: "sapata-com-parafuso",
        calibratedPricingFamilySlug: "sapata-com-parafuso-redonda",
        pricingVariantSlug: "com-parafuso",
        pricingParameterKeys: ["diametro", "alturaBase"],
        priceBaseBrl: 29,
        priceFactor: 0.34,
        leadTimeBaseDays: 7,
        manufacturing: {
          screwClearance: {
            sizeKeys: ["diametro"],
            screwDiameterKey: "diametroParafuso",
            defaultScrewDiameterMm: 3,
            countersinkDiameterFactor: 2,
            minimumWallMm: 3
          }
        },
        parameters: [
          dimension("diametro", "Diâmetro da base", 12, 150, 28, "mm"),
          dimension("alturaBase", "Altura da base", 1, 10, 6, "mm"),
          dimension("diametroParafuso", "Diâmetro do parafuso", 2, 10, 3, "mm", 0.5)
        ],
        notes: ["O furo central acompanha o diâmetro configurado; o parafuso metálico não está incluso."]
      },
      {
        slug: "quadrada",
        name: "Com parafuso quadrada",
        skuPrefix: "BF-SP-QD",
        description: "Sapata quadrada sob medida com furo central para parafuso.",
        fixation: "parafuso central",
        applications: ["cadeiras", "mesas", "poltronas", "bases quadradas"],
        status: "active",
        drawingType: "base-rect-screw",
        calibratedPricingCategorySlug: "sapata-com-parafuso",
        calibratedPricingFamilySlug: "sapata-com-parafuso-quadrada",
        pricingVariantSlug: "com-parafuso",
        pricingParameterKeys: ["tamanhoBaseX", "tamanhoBaseY", "alturaBase"],
        priceBaseBrl: 36,
        priceFactor: 0.28,
        leadTimeBaseDays: 7,
        manufacturing: {
          screwClearance: {
            sizeKeys: ["tamanhoBaseX", "tamanhoBaseY"],
            screwDiameterKey: "diametroParafuso",
            defaultScrewDiameterMm: 3,
            countersinkDiameterFactor: 2,
            minimumWallMm: 3
          }
        },
        parameters: [
          dimension("tamanhoBaseX", "Largura da base", 12, 150, 50, "mm"),
          dimension("tamanhoBaseY", "Comprimento da base", 12, 150, 50, "mm"),
          dimension("alturaBase", "Altura da base", 1, 10, 7, "mm"),
          dimension("diametroParafuso", "Diâmetro do parafuso", 2, 10, 3, "mm", 0.5)
        ],
        notes: ["O furo central acompanha o diâmetro configurado; o parafuso metálico não está incluso."]
      }
    ]
  },
  {
    slug: "sapata-esferica",
    name: "Sapata esférica",
    eyebrow: "Apoio esférico sob medida",
    description: "Sapatas esféricas para tubos redondos, com encaixe interno por pressão e medidas configuráveis.",
    baseType: "tubo redondo",
    primaryFixation: "encaixe interno por pressão",
    image: {
      src: "/products/final/sapata-esferica-family.png",
      alt: "Sapatas esféricas Baseforma para tubos redondos"
    },
    applications: ["cadeiras tubulares", "mesas", "estruturas metálicas", "reposição"],
    colors: ["Preto", "Branco", "Cinza", "Marrom"],
    finishes: [],
    formats: [
      {
        slug: "esferica",
        name: "Sapata esférica",
        skuPrefix: "BF-ES-PI",
        description: "Para tubos redondos que precisam de apoio esférico e encaixe interno por pressão.",
        fixation: "encaixe interno por pressão",
        applications: ["cadeiras tubulares", "mesas", "estruturas metálicas", "reposição"],
        status: "active",
        drawingType: "tube-round-spherical",
        calibratedPricingCategorySlug: "sapata-esferica",
        calibratedPricingFamilySlug: "sapata-esferica",
        pricingVariantSlug: "padrao",
        priceBaseBrl: 0,
        priceFactor: 0,
        leadTimeBaseDays: 7,
        manufacturing: {
          tubeInnerSpan: {
            sizeKeys: ["diametroBase"],
            sizeOffsetsMm: {},
            wallThicknessKey: "paredeTubo",
            minimumMm: 5
          }
        },
        parameters: [
          dimension("diametroBase", "Diâmetro externo do tubo (Ø)", 20, 75, 29, "mm", 0.1),
          dimension("paredeTubo", "Espessura da parede do tubo", 0.8, 6, 2, "mm", 0.1),
          dimension("alturaPescoco", "Profundidade do encaixe (dentro do tubo)", 17, 35, 17, "mm")
        ],
        notes: ["Informe o diâmetro externo e a parede real do tubo; a esfera acompanha o diâmetro externo."]
      }
    ]
  },
  {
    slug: "sapata-u",
    name: "Sapata U",
    eyebrow: "Encaixe por pressão em tubo redondo",
    description: "Sapatas em U para apoiar estruturas de tubo redondo, com ou sem haste.",
    baseType: "tubo redondo",
    primaryFixation: "encaixe por pressão",
    image: {
      src: "/products/final/sapata-u-family-v2.png",
      alt: "Sapata Baseforma em U para tubos redondos"
    },
    applications: ["estruturas metálicas", "mobiliário", "tubos redondos"],
    colors: ["Preto", "Branco", "Cinza", "Marrom"],
    finishes: [],
    formats: [
      {
        slug: "u",
        name: "Sapata U",
        skuPrefix: "BF-SU",
        description: "Para tubos redondos com encaixe por pressão.",
        fixation: "encaixe por pressão",
        applications: ["estruturas metálicas", "mobiliário", "tubos redondos"],
        status: "active",
        drawingType: "base-u",
        calibratedPricingCategorySlug: "sapata-u",
        priceBaseBrl: 0,
        priceFactor: 0,
        leadTimeBaseDays: 7,
        parameters: [
          dimension("diametro", "Diâmetro externo do tubo", 5, 60, 18, "mm", 0.1),
          dimension("espessura", "Espessura da sapata", 0.5, 3, 1.5, "mm", 0.1),
          dimension("comprimento", "Comprimento da sapata", 5, 100, 30, "mm", 0.1),
          toggle("pescoco", "Pino central (para tubo com furo)", false)
        ],
        notes: ["Modelos com e sem haste validados em CAD, fatiamento e cobertura de preço."]
      },
      {
        slug: "quadrada",
        name: "Sapata trenó quadrada",
        skuPrefix: "BF-SU-QD",
        description: "Para o tubo quadrado ou retangular da base trenó, com pinos de encaixe opcionais.",
        fixation: "encaixe no tubo, com pinos opcionais",
        applications: ["cadeiras base trenó", "mesas base trenó", "tubos quadrados e retangulares"],
        status: "active",
        drawingType: "base-u-rect",
        calibratedPricingCategorySlug: "sapata-u",
        priceBaseBrl: 0,
        priceFactor: 0,
        leadTimeBaseDays: 7,
        manufacturing: {
          pinPlacement: {
            toggleKey: "pinos",
            countKey: "quantidadePinos",
            diameterKey: "diametroFuro",
            tubeWidthKey: "tamanhoBaseX",
            lengthKey: "comprimento",
            barbExtraMm: 2,
            maxTubeWallMm: 2,
            minPinGapMm: 4
          }
        },
        parameters: [
          dimension("tamanhoBaseX", "Largura externa do tubo", 10, 60, 20, "mm", 0.1),
          dimension("tamanhoBaseY", "Altura externa do tubo", 10, 60, 20, "mm", 0.1),
          dimension("comprimento", "Comprimento da sapata", 20, 100, 50, "mm", 1),
          dimension("espessura", "Espessura da sapata", 1.5, 4, 2, "mm", 0.1),
          toggle("pinos", "Pinos de encaixe (tubo com furos)", true),
          dimension("quantidadePinos", "Quantidade de pinos", 1, 2, 2, "un", 1, { dependsOn: "pinos" }),
          dimension("diametroFuro", "Diâmetro do furo no tubo", 4, 10, 4.8, "mm", 0.1, { dependsOn: "pinos" })
        ],
        notes: ["Informe as medidas externas reais do tubo. Com pinos, informe o diâmetro dos furos feitos na face de baixo do tubo."]
      }
    ]
  }
];

const registryProductCategories = buildRegistryProductCategories();

// O catálogo publicado vem integralmente dos manifests. A estrutura legada acima
// permanece temporariamente apenas como baseline dos testes de paridade.
export const productCategories = registryProductCategories;

function dimension(key, label, min, max, defaultValue, unit = "mm", step = 1, options = {}) {
  return {
    key,
    label,
    min,
    max,
    defaultValue,
    unit,
    step,
    required: true,
    type: "number",
    ...options
  };
}

function toggle(key, label, defaultValue = false) {
  return {
    key,
    label,
    defaultValue,
    required: false,
    type: "boolean"
  };
}

export function getCategoryBySlug(slug) {
  return productCategories.find((category) => category.slug === slug);
}

export function getFormat(category, formatSlug) {
  return category?.formats.find((format) => format.slug === formatSlug);
}

export function getInitialValues(format) {
  return Object.fromEntries(format.parameters.map((parameter) => [parameter.key, parameter.defaultValue]));
}

export function validateConfiguration(format, values) {
  const issues = [];

  for (const parameter of format.parameters) {
    if (parameter.dependsOn && !values[parameter.dependsOn]) {
      continue;
    }

    const rawValue = values[parameter.key];
    if (parameter.type === "boolean") {
      continue;
    }

    const value = Number(rawValue);

    if (parameter.required && (rawValue === "" || rawValue === null || Number.isNaN(value))) {
      issues.push(`Preencha o campo ${parameter.label}.`);
      continue;
    }

    if (value < parameter.min || value > parameter.max) {
      issues.push(
        `${parameter.label}: use entre ${formatDecimalComma(parameter.min)} e ${formatDecimalComma(parameter.max)} ${parameter.unit}.`
      );
    }
  }

  issues.push(...validateManufacturingConstraints(format, values));

  return issues;
}

export const pricingAssumptions = {
  ...pricingCostAssumptions,
  channelFeeRate: 0.06,
  markupRate: 0.55,
  markup: 1.55,
  tubeInternalSaleMultiplier: 1.7,
  baseShoeSaleMultiplier: 4,
  salePriceRoundingIncrementBrl: 0.25,
  minOrderPriceBrl: 0.3
};

const progressiveDimensionKeys = new Set(["diametro", "diametroBase", "tamanhoBaseX", "tamanhoBaseY"]);

function progressiveAxisKeysForFormat(format) {
  return new Set(progressiveDimensionKeys);
}

export function calculatePriceBreakdown(format, values, quantity = 1) {
  const safeQuantity = Math.max(1, Number(quantity || 1));
  const resolved = resolveSlicerDatasetPricing(format, values);
  const pricingAvailable = !["slicer_dataset_missing", "invalid_configuration"].includes(resolved.pricingMode);
  const pricingUnavailableReason = pricingAvailable
    ? ""
    : resolved.pricingUnavailableReason ||
      "Ainda não temos preço automático para esta combinação de medidas.";
  const cost = calculateDirectOrcaCost({
    materialGrams: resolved.materialGrams,
    printMinutes: resolved.printMinutes,
    quantity: safeQuantity
  });
  const progressiveUnitCostFloorBrl = Number(resolved.progressiveUnitCostFloorBrl || 0);
  const orcaDirectUnitCostBrl = cost.directUnitCostBrl;
  const directUnitCostBrl = slicerPricingModels[resolved.surfaceId]
    ? progressiveUnitCostFloorBrl
    : orcaDirectUnitCostBrl;
  const directOrderCostBrl = roundMoney(directUnitCostBrl * safeQuantity);
  const saleMultiplier = saleMultiplierForFormat(format, values);
  const unitPriceBrl = pricingAvailable
    ? calculateUnitSalePrice(directUnitCostBrl, saleMultiplier)
    : 0;
  const totalPriceBrl = roundMoney(unitPriceBrl * safeQuantity);
  const channelFeeBrl = roundMoney(totalPriceBrl * pricingAssumptions.channelFeeRate);
  const progressiveCostAdjustmentBrl = roundMoney(Math.max(0, directUnitCostBrl - cost.directUnitCostBrl));

  return {
    pricingAvailable,
    pricingUnavailableReason,
    materialGrams: roundMetric(resolved.materialGrams),
    materialCostBrl: cost.materialCostBrl,
    printHours: roundMetric(resolved.printMinutes / 60),
    printMinutes: roundMetric(resolved.printMinutes),
    machineCostBrl: cost.machineCostBrl,
    energyCostBrl: cost.energyCostBrl,
    maintenanceCostBrl: cost.maintenanceCostBrl,
    printerWearCostBrl: cost.printerWearCostBrl,
    channelFeeBrl,
    directUnitCostBrl,
    orcaDirectUnitCostBrl,
    directOrderCostBrl,
    progressiveUnitCostFloorBrl,
    progressiveCostAdjustmentBrl,
    saleMultiplier,
    unitPriceBrl,
    totalPriceBrl,
    quantity: safeQuantity,
    pricingMode: resolved.pricingMode,
    pricingSource: resolved.pricingSource,
    surfaceId: resolved.surfaceId,
    metricSurfaceId: "",
    benchmarkSurfaceId: "",
    referenceSampleId: resolved.referenceSampleId || "",
    referenceSampleIds: resolved.referenceSampleIds || [],
    benchmarkMissing: true,
    benchmarkTargetUnitPriceBrl: null,
    benchmark: null,
    marginRate: roundMetric(saleMultiplier - 1, 2),
    coverage: resolved.coverage,
    assumptions: pricingAssumptions
  };
}

function saleMultiplierForFormat(format, values) {
  const variantMultiplier = resolveFormatVariant(format, values)?.pricing?.saleMultiplier;

  return Number(variantMultiplier) || (format.skuPrefix?.includes("PI")
    ? pricingAssumptions.tubeInternalSaleMultiplier
    : pricingAssumptions.baseShoeSaleMultiplier);
}

function roundSalePrice(value) {
  const increment = Math.max(0.01, Number(pricingAssumptions.salePriceRoundingIncrementBrl || 0.01));
  return roundMoney(Math.ceil(Number(value || 0) / increment) * increment);
}

// Shared with offline quotes for configurations sliced directly in Orca.
export function calculateUnitSalePrice(directUnitCostBrl, saleMultiplier) {
  return Math.max(pricingAssumptions.minOrderPriceBrl, roundSalePrice(directUnitCostBrl * saleMultiplier));
}

// printMinutesPerUnit vem de calculatePriceBreakdown; regra em lib/production-lead-time.js.
export function calculateLeadTime(format, quantity = 1, printMinutesPerUnit = 0) {
  return calculateProductionLeadTime([leadTimeLineForFormat(format, quantity, printMinutesPerUnit)]).days;
}

// Prazo do pedido inteiro: os itens dividem as impressoras, entao o tempo de impressao soma.
// Espera itens ja recalculados no servidor (priceBreakdown.printMinutes por peca).
export function calculateOrderLeadTime(items = []) {
  return calculateProductionLeadTime(items.map((item) => {
    const format = getFormat(getCategoryBySlug(item.categorySlug), item.formatSlug);
    return leadTimeLineForFormat(format, item.quantity, item.priceBreakdown?.printMinutes);
  }));
}

const skuParameterCodes = {
  diametroBase: "DB",
  alturaBase: "AB",
  alturaPescoco: "AP",
  paredeTubo: "PT",
  tamanhoBaseX: "BX",
  tamanhoBaseY: "BY",
  diametro: "DI",
  diametroPescoco: "DP",
  diametroParafuso: "PF"
};

const skuVariantCodes = {
  "sem-haste": "SH",
  haste: "HA",
  "com-parafuso": "CP"
};

const skuColorCodes = {
  Preta: "PR",
  Preto: "PR",
  Branco: "BR",
  Cinza: "CZ",
  Marrom: "MR",
  Areia: "AR",
  Terracota: "TE",
  "Verde mineral": "VM"
};

export const SKU_VERSION_MARKER = "V2";

export function buildConfigurationSku(format, values, options = {}) {
  const variant = resolveFormatVariant(format, values);
  const variantSlug = variant?.id || resolveVariantSlug(format, values);
  const variantCode = variant?.code || skuVariantCodes[variantSlug] || variantSlug.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 2);
  const parameterCodes = format.sku?.parameterCodes || skuParameterCodes;
  const parameterOrder = format.sku?.parameterOrder || format.parameters.map((parameter) => parameter.key);
  const parts = format.parameters
    .filter((parameter) => {
      if (parameter.type === "boolean") {
        return false;
      }

      return !parameter.dependsOn || Boolean(values?.[parameter.dependsOn]);
    })
    .sort((left, right) => parameterOrder.indexOf(left.key) - parameterOrder.indexOf(right.key))
    .map((parameter) => {
      const code = parameterCodes[parameter.key] || parameter.key.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 2);
      const rawValue = values?.[parameter.key] ?? parameter.defaultValue;
      return `${code}${normalizeSkuValue(rawValue)}`;
    });
  const colorCode = format.sku?.colorCodes?.[options.color] || skuColorCodes[options.color] || "";
  const versionMarker = format.sku?.versionMarker || SKU_VERSION_MARKER;

  return [format.skuPrefix, versionMarker, variantCode, ...parts, colorCode]
    .filter(Boolean)
    .join("-");
}

export function isLegacySku(sku) {
  return !String(sku || "").includes(`-${SKU_VERSION_MARKER}-`);
}

function normalizeSkuValue(value) {
  return String(value ?? "").replace(",", ".").replace(".", "P");
}

function resolveSlicerDatasetPricing(format, values) {
  const variant = resolveFormatVariant(format, values);
  const declaredSurfaceId = variant?.pricing?.surfaceId;
  const categorySlug = declaredSurfaceId?.split(":")[0] || format.calibratedPricingCategorySlug ||
    (format.skuPrefix?.includes("PI") ? "ponteira-interna-tubo" : "sapata-base-lisa");
  const variantSlug = resolveVariantSlug(format, values);
  const surfaceId = declaredSurfaceId || `${categorySlug}:${format.slug}:${variantSlug}`;
  const manufacturingIssues = validateManufacturingConstraints(format, values);

  if (manufacturingIssues.length > 0) {
    return buildUnavailableSlicerPricing({
      surfaceId,
      pricingMode: "invalid_configuration",
      confidence: "invalid_configuration",
      reason: manufacturingIssues[0]
    });
  }

  const requestedParams = activePricingParams(format, values);
  const candidates = slicerPricingSamples.filter((sample) => {
    return (
      sample.categorySlug === categorySlug &&
      sample.formatSlug === format.slug &&
      sample.variantSlug === variantSlug
    );
  });

  if (candidates.length === 0) {
    return buildMissingSlicerPricing(surfaceId);
  }

  const activeKeys = Object.keys(requestedParams).filter((key) => {
    return candidates.some((sample) => Number.isFinite(Number(sample.params?.[key])));
  });
  const ranges = parameterRanges(candidates, activeKeys);
  const exact = findExactSlicerSample(candidates, requestedParams, activeKeys);
  const inRange = activeKeys.every((key) => {
    const range = ranges[key];
    const value = Number(requestedParams[key] || 0);
    return value >= range.min && value <= range.max;
  });
  const nearestSamples = candidates
    .map((sample) => ({
      ...sample,
      distance: normalizedSampleDistance(sample, requestedParams, ranges, activeKeys)
    }))
    .sort((left, right) => left.distance - right.distance)
    .slice(0, 8);
  const resolvedMetrics = interpolatedSlicerMetrics(candidates, requestedParams, activeKeys, ranges);
  const progressiveUnitCostFloorBrl = predictMonotoneProductionCost(
    slicerPricingModels[surfaceId],
    requestedParams
  );
  const pricingMode = exact ? "sliced_exact" : inRange ? "sliced_interpolated" : "sliced_extrapolated";

  return {
    pricingMode,
    pricingSource: "canonical_slicer_dataset",
    surfaceId,
    materialGrams: resolvedMetrics.materialGrams,
    printMinutes: resolvedMetrics.printMinutes,
    progressiveUnitCostFloorBrl,
    referenceSampleId: exact?.sampleId || nearestSamples[0]?.sampleId || "",
    referenceSampleIds: exact ? [exact.sampleId] : nearestSamples.map((sample) => sample.sampleId),
    coverage: buildCoverage({
      surfaceId,
      candidates,
      activeKeys,
      requestedParams,
      confidence: exact ? "exact" : inRange ? "interpolated" : "extrapolated",
      inRange,
      usingFallback: !inRange,
      nearestSamples: exact ? [exact] : nearestSamples
    })
  };
}

function buildMissingSlicerPricing(surfaceId) {
  return buildUnavailableSlicerPricing({
    surfaceId,
    pricingMode: "slicer_dataset_missing",
    confidence: "missing_dataset",
    reason: "Ainda não temos preço automático para esta combinação de medidas."
  });
}

function buildUnavailableSlicerPricing({ surfaceId, pricingMode, confidence, reason }) {
  return {
    pricingMode,
    pricingSource: "canonical_slicer_dataset",
    pricingUnavailableReason: reason,
    surfaceId,
    materialGrams: 0,
    printMinutes: 0,
    progressiveUnitCostFloorBrl: 0,
    referenceSampleId: "",
    referenceSampleIds: [],
    coverage: {
      requestedSurfaceId: surfaceId,
      datasetPath: slicerPricingSource,
      usingFallback: false,
      ownSampleCount: 0,
      metricSampleCount: 0,
      inRange: true,
      confidence,
      notes: reason
    }
  };
}

function resolveVariantSlug(format, values) {
  const variant = resolveFormatVariant(format, values);
  if (variant) {
    return variant.id;
  }

  if (format.pricingVariantSlug) {
    return format.pricingVariantSlug;
  }

  if (format.skuPrefix?.includes("PI")) {
    return "sem-haste";
  }

  return Boolean(values?.pescoco) ? "haste" : "sem-haste";
}

function activePricingParams(format, values) {
  const params = {};
  const declaredParameterKeys = resolveFormatVariant(format, values)?.pricing?.parameterKeys ||
    format.pricingParameterKeys;
  const pricingParameterKeys = declaredParameterKeys
    ? new Set(declaredParameterKeys)
    : null;

  for (const parameter of format.parameters) {
    if (
      parameter.type === "boolean" ||
      (pricingParameterKeys && !pricingParameterKeys.has(parameter.key)) ||
      (parameter.dependsOn && !values?.[parameter.dependsOn])
    ) {
      continue;
    }

    params[parameter.key] = Number(values?.[parameter.key] ?? parameter.defaultValue ?? 0);
  }

  return params;
}

function resolveFormatVariant(format, values = {}) {
  const variants = format.variants || [];

  return variants.find((variant) => {
    const condition = variant.condition;
    return condition && Object.entries(condition).every(([key, expected]) => {
      const actual = values[key];

      // O pedido normaliza toggles para 0/1 antes de recalcular preço e SKU no
      // servidor. Preserve a mesma variante usada pelo configurador no cliente.
      if (typeof expected === "boolean") {
        return normalizeConditionBoolean(actual) === expected;
      }

      return actual === expected;
    });
  }) || variants.find((variant) => !variant.condition) || variants[0];
}

function normalizeConditionBoolean(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function findExactSlicerSample(candidates, requestedParams, activeKeys) {
  return candidates.find((sample) => {
    return activeKeys.every((key) => {
      return Math.abs(Number(sample.params?.[key] || 0) - Number(requestedParams[key] || 0)) <= 0.01;
    });
  });
}

function parameterRanges(candidates, activeKeys) {
  return Object.fromEntries(
    activeKeys.map((key) => {
      const values = candidates
        .map((sample) => Number(sample.params?.[key]))
        .filter((value) => Number.isFinite(value));
      return [
        key,
        {
          min: Math.min(...values),
          max: Math.max(...values)
        }
      ];
    })
  );
}

function normalizedSampleDistance(sample, requestedParams, ranges, activeKeys) {
  if (activeKeys.length === 0) {
    return 0;
  }

  const squaredDistance = activeKeys.reduce((sum, key) => {
    const range = ranges[key];
    const scale = Math.max(1, range.max - range.min);
    const sampleValue = Number(sample.params?.[key] || 0);
    const requestedValue = Number(requestedParams[key] || 0);
    return sum + Math.pow((sampleValue - requestedValue) / scale, 2);
  }, 0);

  return Math.sqrt(squaredDistance);
}

function weightedSlicerMetrics(samples) {
  if (samples.length === 0) {
    return { materialGrams: 0, printMinutes: 0 };
  }

  const weighted = samples.reduce(
    (sum, sample) => {
      const weight = 1 / Math.pow(sample.distance + 0.0001, 2);
      return {
        materialGrams: sum.materialGrams + Number(sample.materialGrams || 0) * weight,
        printMinutes: sum.printMinutes + Number(sample.printMinutes || 0) * weight,
        weight: sum.weight + weight
      };
    },
    { materialGrams: 0, printMinutes: 0, weight: 0 }
  );

  return {
    materialGrams: weighted.materialGrams / weighted.weight,
    printMinutes: weighted.printMinutes / weighted.weight
  };
}

function interpolatedSlicerMetrics(candidates, requestedParams, activeKeys, ranges) {
  const exact = findExactSlicerSample(candidates, requestedParams, activeKeys);
  if (exact) {
    return {
      materialGrams: Number(exact.materialGrams || 0),
      printMinutes: Number(exact.printMinutes || 0)
    };
  }

  const nearestSamples = candidates
    .map((sample) => ({
      ...sample,
      distance: normalizedSampleDistance(sample, requestedParams, ranges, activeKeys)
    }))
    .sort((left, right) => left.distance - right.distance)
    .slice(0, 8);

  return weightedSlicerMetrics(nearestSamples);
}

function buildCoverage({
  surfaceId,
  candidates,
  activeKeys,
  requestedParams,
  confidence,
  inRange,
  usingFallback,
  nearestSamples
}) {
  return {
    requestedSurfaceId: surfaceId,
    datasetPath: slicerPricingSource,
    usingFallback,
    ownSampleCount: candidates.length,
    metricSampleCount: nearestSamples.length,
    activeKeys,
    requestedParams,
    inRange,
    confidence,
    nearestDistance: roundMetric(nearestSamples[0]?.distance || 0, 4),
    nearestSampleIds: nearestSamples.map((sample) => sample.sampleId)
  };
}

function calculateDirectOrcaCost({ materialGrams, printMinutes, quantity }) {
  const unitCost = calculateUnitProductionCost({ materialGrams, printMinutes });
  const directOrderCostBrl = unitCost.productionCostBrl * quantity;

  return {
    materialCostBrl: roundMoney(unitCost.materialCostBrl),
    machineCostBrl: roundMoney(unitCost.machineCostBrl),
    energyCostBrl: roundMoney(unitCost.energyCostBrl),
    maintenanceCostBrl: roundMoney(unitCost.maintenanceCostBrl),
    printerWearCostBrl: roundMoney(unitCost.printerWearCostBrl),
    directUnitCostBrl: roundMoney(unitCost.productionCostBrl),
    directOrderCostBrl: roundMoney(directOrderCostBrl)
  };
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function roundMetric(value, decimals = 1) {
  const factor = Math.pow(10, decimals);
  return Math.round(Number(value || 0) * factor) / factor;
}

