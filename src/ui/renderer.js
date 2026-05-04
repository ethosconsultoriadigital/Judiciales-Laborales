/**
 * Renderer: lógica de la interfaz de Judiciales Laborales.
 */

// ── Elementos DOM ─────────────────────────────────────────────────────────────
const appVersion   = document.getElementById('appVersion');
const btnCargar    = document.getElementById('btnCargar');
const fileName     = document.getElementById('fileName');
const fileCount    = document.getElementById('fileCount');
const tablaWrap    = document.getElementById('tablaWrap');
const tablaBody    = document.getElementById('tablaBody');
const btnEjecutar  = document.getElementById('btnEjecutar');
const btnCancelar  = document.getElementById('btnCancelar');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const cntProcesados  = document.getElementById('cntProcesados');
const cntActualizados= document.getElementById('cntActualizados');
const cntErrores     = document.getElementById('cntErrores');
const btnGuardarComo = document.getElementById('btnGuardarComo');
const btnAbrirCarpeta= document.getElementById('btnAbrirCarpeta');
const resultPath     = document.getElementById('resultPath');
const logContainer   = document.getElementById('logContainer');
const btnLimpiarLog  = document.getElementById('btnLimpiarLog');

// ── Estado local ──────────────────────────────────────────────────────────────
let totalExpedientes = 0;
let cntProcesadosVal = 0;
let cntActualizadosVal = 0;
let cntErroresVal    = 0;
let expedientesRows  = {}; // rowIndex → tr

// ── Inicialización ────────────────────────────────────────────────────────────
(async () => {
  const v = await window.pjfApi.obtenerVersion();
  appVersion.textContent = `v${v}`;
})();

// ── Eventos de progreso / log desde el proceso principal ──────────────────────
window.pjfApi.onProgreso(({ current, total, expediente }) => {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  progressFill.style.width = pct + '%';
  progressText.textContent = `Procesando ${current} de ${total}: ${expediente}`;
  cntProcesadosVal = current;
  cntProcesados.textContent = current;
});

window.pjfApi.onLog(({ level, message, ts }) => {
  addLog(level, message, ts);
});

window.pjfApi.onFilaActualizada(({ expediente, publicaciones }) => {
  cntActualizadosVal++;
  cntActualizados.textContent = cntActualizadosVal;
  // Marcar fila en la tabla si existe
  const tr = expedientesRows[expediente];
  if (tr) {
    tr.classList.add('row-updated');
    const td = tr.querySelector('.dot-cell');
    if (td) { td.textContent = `✓ ${publicaciones}`; td.className = 'dot-updated dot-cell'; }
  }
});

// ── Cargar Excel ──────────────────────────────────────────────────────────────
btnCargar.addEventListener('click', async () => {
  const ruta = await window.pjfApi.abrirDialogoExcel();
  if (!ruta) return;

  addLog('info', `Cargando: ${ruta}`);
  const result = await window.pjfApi.cargarExcel(ruta);

  if (!result.ok) {
    addLog('error', `Error al cargar: ${result.error}`);
    return;
  }

  // Actualizar UI
  fileName.textContent  = result.nombre;
  fileCount.textContent = `${result.total} expediente${result.total !== 1 ? 's' : ''} encontrado${result.total !== 1 ? 's' : ''}`;
  totalExpedientes      = result.total;

  // Llenar tabla
  tablaBody.innerHTML = '';
  expedientesRows = {};
  result.expedientes.forEach((e, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${e.expediente}</td>
      <td>${e.autoridad || '—'}</td>
      <td>${e.ciudad || '—'}</td>
      <td class="dot-cell" style="color:var(--text-muted)">—</td>`;
    tablaBody.appendChild(tr);
    expedientesRows[e.expediente] = tr;
  });
  tablaWrap.classList.remove('hidden');

  btnEjecutar.disabled = false;
  addLog('info', `✓ Excel cargado: ${result.total} expedientes`);

  // Reset counters
  resetContadores();
});

// ── Ejecutar consulta ─────────────────────────────────────────────────────────
btnEjecutar.addEventListener('click', async () => {
  btnEjecutar.disabled  = true;
  btnCancelar.classList.remove('hidden');
  btnGuardarComo.disabled  = true;
  btnAbrirCarpeta.disabled = true;
  resultPath.textContent   = '';
  resetContadores();

  progressFill.style.width = '0%';
  progressText.textContent = 'Iniciando...';

  addLog('info', '══════════════════════════════════');
  addLog('info', 'Iniciando consulta...');

  const result = await window.pjfApi.ejecutarConsulta();

  btnCancelar.classList.add('hidden');

  if (result.ok) {
    progressFill.style.width = '100%';
    progressText.textContent = `Completado — ${result.procesados} procesados, ${result.actualizados} con publicaciones`;
    cntProcesados.textContent   = result.procesados;
    cntActualizados.textContent = result.actualizados;
    cntErrores.textContent      = result.errores;

    btnGuardarComo.disabled  = false;
    btnAbrirCarpeta.disabled = false;
    resultPath.textContent   = result.rutaSalida || '';

    addLog('info', '══════════════════════════════════');
    addLog('info', `✓ Proceso completado`);
  } else {
    progressText.textContent = 'Error en la ejecución';
    addLog('error', `✗ ${result.error}`);
    btnEjecutar.disabled = false;
  }
});

// ── Cancelar ──────────────────────────────────────────────────────────────────
btnCancelar.addEventListener('click', async () => {
  btnCancelar.disabled = true;
  await window.pjfApi.cancelar();
});

// ── Guardar como / Abrir carpeta ──────────────────────────────────────────────
btnGuardarComo.addEventListener('click', async () => {
  const result = await window.pjfApi.guardarComo();
  if (result?.ok) {
    addLog('info', `✓ Guardado en: ${result.ruta}`);
    resultPath.textContent = result.ruta;
  }
});

btnAbrirCarpeta.addEventListener('click', () => {
  window.pjfApi.abrirEnCarpeta();
});

// ── Limpiar log ───────────────────────────────────────────────────────────────
btnLimpiarLog.addEventListener('click', () => {
  logContainer.innerHTML = '';
});

// ── Helpers ───────────────────────────────────────────────────────────────────
function addLog(level, message, ts) {
  const line = document.createElement('div');
  line.className = `log-line log-${level}`;

  const time = ts ? new Date(ts).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
  line.innerHTML = time
    ? `<span class="log-ts">${time}</span>${escHtml(message)}`
    : escHtml(message);

  logContainer.appendChild(line);
  logContainer.scrollTop = logContainer.scrollHeight;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function resetContadores() {
  cntProcesadosVal   = 0;
  cntActualizadosVal = 0;
  cntErroresVal      = 0;
  cntProcesados.textContent   = '0';
  cntActualizados.textContent = '0';
  cntErrores.textContent      = '0';
}
