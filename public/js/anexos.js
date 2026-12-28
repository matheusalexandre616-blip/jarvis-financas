/* Jarvis Finance · anexos (fotos e PDFs) guardados neste aparelho, no IndexedDB. Não vão para a nuvem nem para o backup. */
'use strict';
(function (J) {
  const A = J.anexos = {}, MAX = 10 * 1024 * 1024, TIPOS = /^(image\/(jpeg|png|webp|heic|heif|gif)|application\/pdf)$/;
  A.suportado = () => typeof indexedDB !== 'undefined';
  let db = null;
  const abrir = () => (db ? Promise.resolve(db) : new Promise((ok, erro) => {
    const r = indexedDB.open('jarvis-anexos', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('arquivos', { keyPath: 'id', autoIncrement: true }).createIndex('dono', 'dono'); };
    r.onsuccess = () => { db = r.result; ok(db); }; r.onerror = () => erro(r.error);
  }));
  const pedir = (modo, fazer) => abrir().then((d) => new Promise((ok, erro) => { const t = d.transaction('arquivos', modo), r = fazer(t.objectStore('arquivos')); t.oncomplete = () => ok(r && r.result); t.onerror = () => erro(t.error); t.onabort = () => erro(t.error); }));
  /* dono = "despesas:12" */
  A.listar = (dono) => (A.suportado() ? pedir('readonly', (s) => s.index('dono').getAll(dono)).catch(() => []) : Promise.resolve([]));
  A.pegar = (id) => pedir('readonly', (s) => s.get(id));
  A.remover = (id) => pedir('readwrite', (s) => s.delete(id));
  A.apagarTudo = () => (A.suportado() ? pedir('readwrite', (s) => s.clear()).catch(() => null) : Promise.resolve());
  A.conferir = (f) => (!TIPOS.test(f.type) ? `"${f.name}": use foto ou PDF.` : f.size > MAX ? `"${f.name}" passa de 10 MB.` : '');
  A.guardar = (dono, arqs) => Promise.all(arqs.map((f) => pedir('readwrite', (s) => s.add({ dono, nome: String(f.name || 'anexo').slice(0, 120), tipo: f.type, tamanho: f.size, blob: f, em: J.HOJE }))));
})(window.J);
