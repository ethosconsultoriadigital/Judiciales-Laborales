/**
 * Utilidades de fecha para comparar con el portal PJF
 * El portal usa formato DD/MM/YYYY o DD-MM-YYYY
 */

/**
 * Retorna la fecha actual en formato DD/MM/YYYY
 */
function getFechaHoyFormato() {
  const hoy = new Date();
  const dd = String(hoy.getDate()).padStart(2, '0');
  const mm = String(hoy.getMonth() + 1).padStart(2, '0');
  const yyyy = hoy.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Retorna la fecha actual en formato DD-MM-YYYY (formato alternativo del portal)
 */
function getFechaHoyFormatoGuion() {
  return getFechaHoyFormato().replace(/\//g, '-');
}

/**
 * Comprueba si un texto de fecha coincide con hoy.
 * Acepta formatos: DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD
 * @param {string} textoFecha
 * @returns {boolean}
 */
function esFechaHoy(textoFecha) {
  if (!textoFecha) return false;

  const hoy = new Date();
  const dHoy = hoy.getDate();
  const mHoy = hoy.getMonth() + 1;
  const aHoy = hoy.getFullYear();

  const limpio = String(textoFecha).trim();

  // Intentar DD/MM/YYYY o DD-MM-YYYY
  const matchDMY = limpio.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (matchDMY) {
    const d = parseInt(matchDMY[1], 10);
    const m = parseInt(matchDMY[2], 10);
    const a = parseInt(matchDMY[3], 10);
    return d === dHoy && m === mHoy && a === aHoy;
  }

  // Intentar YYYY-MM-DD
  const matchYMD = limpio.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (matchYMD) {
    const a = parseInt(matchYMD[1], 10);
    const m = parseInt(matchYMD[2], 10);
    const d = parseInt(matchYMD[3], 10);
    return d === dHoy && m === mHoy && a === aHoy;
  }

  return false;
}

/**
 * Retorna la fecha actual en formato legible para escribir en Excel
 * Ejemplo: "29/04/2026"
 */
function getFechaActualParaExcel() {
  return getFechaHoyFormato();
}

module.exports = {
  getFechaHoyFormato,
  getFechaHoyFormatoGuion,
  esFechaHoy,
  getFechaActualParaExcel,
};
