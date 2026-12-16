// Identificadores estáveis que conectam manifestos aos renderizadores do configurador.
export const CONFIGURATOR_GEOMETRY_TYPES = Object.freeze([
  "tube-round",
  "tube-round-spherical",
  "tube-rect",
  "tube-oblong",
  "base-round",
  "base-round-screw",
  "base-rect",
  "base-rect-screw",
  "base-u",
  "base-u-rect",
  // Linha 2026-12
  "cap-round",
  "cap-rect",
  "cap-oblong",
  "cap-triangle",
  "cap-angle",
  "cap-inclined",
  "sled-round-clip",
  "grommet-round",
  "grommet-oblong",
  "panel-bumper",
  "panel-plug",
  "glide-cap",
  "leveler-sole",
  "felt-base",
  "flange-bushing",
  "nut-foot",
  "vise-jaw",
  "door-wedge",
  "corner-guard",
  "cable-organizer",
  "pot-riser"
]);

export function isKnownConfiguratorGeometry(type) {
  return CONFIGURATOR_GEOMETRY_TYPES.includes(type);
}
