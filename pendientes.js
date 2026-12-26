// Carreras pendientes, peajes del correo por revisar y resumen semanal de Uber. Solo el titular.
const LECTOR = (llave) => `// Lector de avisos de Bustillos Family Finance. Solo lee peajes/parqueos del BBVA y el resumen semanal de Uber.
const LLAVE = "${llave}";
const URL_BFF = "${API}";
const BUSQUEDAS = [
  'from:procesos@bbva.com.pe subject:consumo {PEAJES CASETA APPARKA} newer_than:3d',
  'from:uber@uber.com subject:"ganancias semanales" newer_than:10d',
];
function leer() {
  const correos = [];
  BUSQUEDAS.forEach((q) => GmailApp.search(q, 0, 30).forEach((hilo) => hilo.getMessages().forEach((m) => {
    const de = m.getFrom(), texto = m.getPlainBody().slice(0, 20000);
    // del banco solo salen peajes y parqueos: tus otros consumos no se envían
    if (/uber@uber\\.com/i.test(de) || /Comercio:[\\s\\S]{0,80}(PEAJE|CASETA|APPARKA)/i.test(texto)) correos.push({ de, asunto: m.getSubject(), texto });
  })));
  for (let i = 0; i < correos.length; i += 50) {
    UrlFetchApp.fetch(URL_BFF, { method: "post", contentType: "application/json",
      payload: JSON.stringify({ accion: "correo", llave: LLAVE, correos: correos.slice(i, i + 50) }) });
  }
}
function instalar() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("leer").timeBased().everyMinutes(5).create();
  leer();
}`;
const extras = () => (titular() && D.extras) || { reservas: [], avisos: [], uber: [] };
async function pedir(accion, datos, ok) {
  try { await llamar(accion, datos); ok && aviso(ok); } catch (e) { aviso(e.message || "No se pudo", true); }
}
const enCurso = () => pedir("reserva_crear", { app: "uber", monto: null, nota: "" }, "Uber en curso ✓");
function completar(id) {
  const r = extras().reservas.find((x) => x.id === id);
  if (!r) return;
  // "donde quedó" del último servicio solo sirve si fue con la misma app
  const igual = preferido().app === r.app;
  abrir("servicio", { app: r.app, ...(igual ? {} : { donde: r.app === "uber" ? "uber" : "efectivo" }), ganancia: r.monto === null ? "" : String(r.monto), reserva: r.id });
  // el mismo identificador siempre: si ya se guardó, no se duplica
  F.idem = `res${r.id}-${Date.parse(r.creado).toString(36)}`;
}
function descartar(id) { if (confirm("¿Descartar esta carrera pendiente? No mueve dinero.")) pedir("reserva_descartar", { id }); }
const decidir = (id, que) => pedir("aviso_decidir", { id, que }, "Listo ✓");
function tarjetasPendientes() {
  const x = extras(), ser = (n) => "SER-" + String(n).padStart(6, "0");
  const carreras = x.reservas.map((r) => `<div class="mov"><div class="medio"><b>${APPS[r.app]}${r.monto === null ? "" : " · " + S(r.monto)}</b><div class="s">${esc(r.nota || (r.monto === null ? "En curso" : "Reserva"))} · ${hora(r.creado)}</div></div><button style="width:auto" aria-label="Descartar" onclick="descartar(${r.id})">×</button><button class="p" style="width:auto;margin-left:6px" onclick="completar(${r.id})">Completar</button></div>`).join("");
  const peajes = x.avisos.map((a) => `<div class="mov" style="display:block"><b>${a.clase === "peaje" ? "Peaje" : "Parqueo"} ${S(a.monto)} · ${hora(a.hecho)}</b><div class="s">Llegó por correo. ¿Ya está dentro de ${ser(a.servicio)}?</div><div class="g2" style="margin:6px 0 0">${a.cabe ? `<button class="p" onclick="decidir(${a.id},'incluido')">Sí, es de esa carrera</button>` : "<span></span>"}<button onclick="decidir(${a.id},'aparte')">Es otro peaje</button></div></div>`).join("");
  const semana = x.uber.map((u) => { const dif = Math.round((Number(u.total) - Number(u.anotado)) * 100) / 100; return `<div class="mov"><div class="medio"><b>Uber ${corta(u.desde)} – ${corta(u.hasta)}: ${S(u.total)}</b><div class="s">Anotado ${S(u.anotado)}</div></div><b class="${Math.abs(dif) < 1 ? "v" : "n"}">${Math.abs(dif) < 1 ? "cuadra" : (dif > 0 ? "faltan " : "sobran ") + S(Math.abs(dif))}</b></div>`; }).join("");
  return (peajes ? `<div class="card"><b class="tit">Peajes por revisar</b>${peajes}</div>` : "") +
    `<div class="card"><b class="tit">Carreras pendientes</b>${carreras}<div class="g2" style="margin:10px 0 0"><button onclick="enCurso()">Uber en curso</button><button onclick="abrir('reserva')">Anotar reserva</button></div></div>` +
    (semana ? `<div class="card"><b class="tit">Cuadre semanal de Uber</b>${semana}</div>` : "");
}
const estadoCorreo = () => { const c = extras().correo; return `<button onclick="abrir('correo')">${c?.visto ? "Correo conectado · revisado " + hora(c.visto) : "Conectar mi correo (peajes)"}</button>`; };
async function crearLlave() {
  if (extras().correo && !confirm("Se creará una llave nueva y el lector anterior dejará de funcionar. ¿Seguir?")) return;
  try {
    const j = await llamar("correo_llave", {});
    F.texto = LECTOR(j.llave); dibujar();
  } catch (e) { aviso(e.message || "No se pudo", true); }
}
async function copiarLector() {
  try { await navigator.clipboard.writeText(F.texto); aviso("Copiado ✓"); } catch { $("#lector").select(); aviso("Selecciona y copia", true); }
}
function dibujarCorreo() {
  return marco("Conectar correo", F.texto
    ? `<p class="s">1. En la computadora abre script.google.com con el correo donde te llegan los avisos.<br>2. Proyecto nuevo: borra todo y pega este código.<br>3. Elige la función <b>instalar</b>, pulsa Ejecutar y acepta los permisos.</p><textarea id="lector" readonly style="width:100%;height:140px;font-size:10px">${esc(F.texto)}</textarea><button class="p" style="margin-top:8px" onclick="copiarLector()">Copiar el código</button><p class="s">No compartas este código: lleva tu llave.</p>`
    : `<p class="s">La app leerá solo los peajes y parqueos del BBVA y el resumen semanal de Uber. Empieza a contar desde que conectes.</p><button class="p" onclick="crearLlave()">Crear el código del lector</button>`, false);
}
