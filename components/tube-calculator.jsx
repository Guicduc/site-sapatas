"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { calculateTubeFit } from "@/lib/tube-measurements";
import styles from "./tube-calculator.module.css";

const types = {
  redondo: "Redondo",
  quadrado: "Metalon quadrado ou retangular",
  oblongo: "Oblongo"
};

const fields = {
  diametroBase: ["Diâmetro externo (mm ou pol.)", '22,2 mm ou 7/8"'],
  tamanhoBaseX: ["Largura externa (mm)", "30"],
  tamanhoBaseY: ["Altura externa (mm)", "20"],
  paredeTubo: ["Parede (mm)", "1,5"]
};

export function TubeCalculator({ formats }) {
  const details = useRef(null);
  const [shape, setShape] = useState("redondo");
  const [inputs, setInputs] = useState({});
  const format = formats.find(({ slug }) => slug === shape);
  const result = calculateTubeFit(format, inputs);

  // Quem chega pelo guia ou pela FAQ já pediu o cálculo.
  useEffect(() => {
    if (window.location.hash === "#vao-interno") details.current.open = true;
  }, []);

  return (
    <details ref={details} id="vao-interno" className={styles.calculator}>
      <summary>Calcular o vão interno do tubo</summary>
      <p>
        Meça o tubo por fora e a espessura de uma só parede na borda aberta.
        Descontamos essa espessura dos dois lados.
      </p>
      <div className={styles.fields}>
        <label>
          Formato do tubo
          <select
            value={shape}
            onChange={(event) => {
              setShape(event.target.value);
              setInputs({});
            }}
          >
            {formats.map(({ slug }) => <option key={slug} value={slug}>{types[slug]}</option>)}
          </select>
        </label>
        {format.parameters.map(({ key }) => (
          <label key={key}>
            {fields[key][0]}
            <input
              inputMode={key === "diametroBase" ? "text" : "decimal"}
              placeholder={fields[key][1]}
              value={inputs[key] ?? ""}
              onChange={(event) => setInputs({ ...inputs, [key]: event.target.value })}
            />
          </label>
        ))}
      </div>
      <div className={styles.result} role="status">
        {result?.error ? <span className={styles.error}>{result.error}</span> : null}
        {result?.diameter && !result.values ? (
          <span>Diâmetro externo de {result.diameter.toLocaleString("pt-BR")} mm. Informe a parede para calcular o vão.</span>
        ) : null}
        {result?.values ? (
          <>
            <span>
              {result.diameter && `Diâmetro externo de ${result.diameter.toLocaleString("pt-BR")} mm · `}
              Vão interno de <strong>{result.span}</strong>
              {shape === "oblongo" && " (altura x largura)"}
            </span>
            <Link
              prefetch={false}
              href={{ pathname: "/configurar/ponteira-interna-tubo", query: { formato: shape, ...result.values } }}
            >
              Configurar ponteira com essas medidas
            </Link>
          </>
        ) : null}
      </div>
    </details>
  );
}
