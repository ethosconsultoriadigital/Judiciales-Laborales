/**
 * Constantes del sistema de automatización PJF - Tribunales Laborales
 */

// ─── URLs ──────────────────────────────────────────────────────────────────
const URL_PORTAL_ENTRY =
  'https://www.serviciosenlinea.pjf.gob.mx/juicioenlinea/Home/Index2?ReturnUrl=%2fjuicioenlinea%2fjuicioenlinea%2fHome%2fOpcionesFirel';

const URL_LOGIN_LABORALES =
  'https://www.serviciosenlinea.pjf.gob.mx/juicioenlinea/Home/LoginLaboral';

// ─── Selectores de Login ──────────────────────────────────────────────────
const SELECTOR_INPUT_USUARIO = '#UserName';
const SELECTOR_INPUT_PASSWORD = '#UserPassword';
const SELECTOR_BOTON_LOGIN = '#btnIngresaLogin';

// ─── Selectores del formulario de Vista Global ────────────────────────────
// En la Vista Global se filtra por número de expediente directamente
const SELECTOR_INPUT_EXPEDIENTE_BUSQUEDA = 'input[placeholder*="expediente"], input[id*="expedient"], input[name*="expedient"]';

// ─── Columnas del Excel PORTAL (0-based) ─────────────────────────────────
// Row 3 (index 2) = headers: NO, EXPEDIENTE, AUTORIDAD, COMPETENCIA, CIUDAD, ACTOR, DEMANDADO, ESTADO PROCESAL, ESTADO PROCESAL, ...
const COL_NUMERO = 0;           // A - N.I. / NO.
const COL_EXPEDIENTE = 1;       // B - Número de expediente
const COL_AUTORIDAD = 2;        // C - Autoridad (ej: 2TL, 7TL)
const COL_COMPETENCIA = 3;      // D - Competencia
const COL_CIUDAD = 4;           // E - Ciudad
const COL_ACTOR = 5;            // F - Actor
const COL_DEMANDADO = 6;        // G - Demandado
const COL_ESTADO_PROCESAL_1 = 7; // H - Estado Procesal (anterior)
const COL_ESTADO_PROCESAL_2 = 8; // I - Estado Procesal (nuevo/actual)

// ─── Estructura del Excel PORTAL ─────────────────────────────────────────
const FILA_TITULO = 1;        // Fila 2 (index 1) - "PORTAL"
const FILA_HEADERS = 2;       // Fila 3 (index 2) - Encabezados
const PRIMERA_FILA_DATOS = 3; // Fila 4 (index 3) - Primer expediente

// ─── Nombre de hoja ───────────────────────────────────────────────────────
const NOMBRE_HOJA_PORTAL = 'PORTAL';

// ─── Timeouts ─────────────────────────────────────────────────────────────
const TIMEOUT_NAVEGACION = 60000;
const TIMEOUT_SELECTOR = 20000;
const TIMEOUT_NUEVA_PESTANA = 30000;

// ─── Rutas ────────────────────────────────────────────────────────────────
const DIR_OUTPUT_PDFS = './output/pdfs';

module.exports = {
  URL_PORTAL_ENTRY,
  URL_LOGIN_LABORALES,
  SELECTOR_INPUT_USUARIO,
  SELECTOR_INPUT_PASSWORD,
  SELECTOR_BOTON_LOGIN,
  SELECTOR_INPUT_EXPEDIENTE_BUSQUEDA,
  COL_NUMERO,
  COL_EXPEDIENTE,
  COL_AUTORIDAD,
  COL_COMPETENCIA,
  COL_CIUDAD,
  COL_ACTOR,
  COL_DEMANDADO,
  COL_ESTADO_PROCESAL_1,
  COL_ESTADO_PROCESAL_2,
  FILA_TITULO,
  FILA_HEADERS,
  PRIMERA_FILA_DATOS,
  NOMBRE_HOJA_PORTAL,
  TIMEOUT_NAVEGACION,
  TIMEOUT_SELECTOR,
  TIMEOUT_NUEVA_PESTANA,
  DIR_OUTPUT_PDFS,
};
