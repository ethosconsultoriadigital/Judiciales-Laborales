/**
 * Preload: expone API segura al renderer via contextBridge.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pjfApi', {
  // Excel
  abrirDialogoExcel: ()       => ipcRenderer.invoke('abrir-dialogo-excel'),
  cargarExcel: (ruta)         => ipcRenderer.invoke('cargar-excel', ruta),

  // Ejecución
  ejecutarConsulta: ()        => ipcRenderer.invoke('ejecutar-consulta'),
  cancelar: ()                => ipcRenderer.invoke('cancelar'),

  // Resultado
  guardarComo: ()             => ipcRenderer.invoke('guardar-como'),
  abrirEnCarpeta: ()          => ipcRenderer.invoke('abrir-en-carpeta'),

  // Info
  obtenerVersion: ()          => ipcRenderer.invoke('obtener-version'),

  // Eventos del proceso principal → renderer
  onProgreso: (cb) => {
    const fn = (e, d) => cb(d);
    ipcRenderer.on('progreso', fn);
    return () => ipcRenderer.removeListener('progreso', fn);
  },
  onLog: (cb) => {
    const fn = (e, d) => cb(d);
    ipcRenderer.on('log', fn);
    return () => ipcRenderer.removeListener('log', fn);
  },
  onFilaActualizada: (cb) => {
    const fn = (e, d) => cb(d);
    ipcRenderer.on('fila-actualizada', fn);
    return () => ipcRenderer.removeListener('fila-actualizada', fn);
  },
});
