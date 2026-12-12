/** Uppercase only the first character (Spanish date labels: "Martes, 22 de diciembre de 2026"). */
export function capitalizeFirst(s: string): string {
  return s.charAt(0).toLocaleUpperCase("es-AR") + s.slice(1);
}
