// Consumos y peajes del correo por revisar y resumen semanal de Uber. Solo el titular.
const LECTOR = (llave) => `// Lector de avisos de Bustillos Family Finance. Lee los avisos de dinero de BBVA, BCP, Interbank y Yape, y el resumen semanal de Uber.
const LLAVE = "${llave}";
const URL_BFF = "${API}";
const BUSQUEDAS = [
  'from:procesos@bbva.com.pe subject:consumo newer_than:3d',
  'from:procesos@bbva.com.pe subject:plin newer_than:3d',
  'from:procesos@bbva.com.pe subject:servicios newer_than:3d',
  'from:procesos@bbva.com.pe subject:anulada newer_than:3d',
  'from:notificaciones@yape.pe newer_than:3d',
  'from:notificaciones@notificacionesbcp.com.pe newer_than:3d',
  'from:servicioalcliente@netinterbank.com.pe newer_than:3d',
  'from:uber@uber.com subject:"ganancias semanales" newer_than:10d',
];
function leer() {
  // recuerda lo ya enviado, para revisar cada minuto sin releer los mismos correos
  const memoria = PropertiesService.getScriptProperties();
  const vistos = JSON.parse(memoria.getProperty("vistos2") || "[]"), correos = [], ids = [];
  BUSQUEDAS.forEach((q) => GmailApp.search(q, 0, 30).forEach((hilo) => hilo.getMessages().forEach((m) => {
    const id = m.getId();
    if (vistos.indexOf(id) >= 0 || correos.length >= 50) return;
    const de = m.getFrom(), texto = m.getPlainBody().slice(0, 20000);
    // solo salen avisos de dinero (consumos, Plin, Yape, transferencias); ningún otro correo (ni códigos ni claves)
    if (/uber@uber\\.com/i.test(de) || /Has realizado el siguiente consumo|Plineaste S|Monto de yapeo|Tu pago fue realizado|Realizaste un consumo|Realizaste un yapeo|compra ha sido anulada|Pagar servicio|Tarjeta Interbank|Constancia de transferencia/i.test(texto)) { correos.push({ de, para: m.getTo(), asunto: m.getSubject(), texto }); ids.push(id); }
    else vistos.push(id);
  })));
  // se envía aunque no haya nada nuevo: así la app muestra a qué hora revisó
  const r = UrlFetchApp.fetch(URL_BFF, { method: "post", contentType: "application/json",
    payload: JSON.stringify({ accion: "correo", llave: LLAVE, correos }) });
  const hechos = JSON.parse(r.getContentText()).hechos || [];
  ids.forEach((id, i) => { if (hechos[i] && hechos[i] !== "error") vistos.push(id); });
  memoria.setProperty("vistos2", JSON.stringify(vistos.slice(-400)));
}
function instalar() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("leer").timeBased().everyMinutes(1).create();
  leer();
}`;
const extras = () => (titular() && D.extras) || { reservas: [], avisos: [], uber: [] };
async function pedir(accion, datos, ok) {
  try { await llamar(accion, datos); ok && aviso(ok); } catch (e) { aviso(e.message || "No se pudo", true); }
}
const decidir = (id, que) => pedir("aviso_decidir", { id, que }, "Listo ✓");
const diaLima = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Lima" });
const esPersonal = (id, monto) => confirm(`¿Pasar ${monto} a gasto Personal? Ya no aparecerá en tus carreras.`) && pedir("peaje_personal", { id }, "Guardado como Personal ✓");
const CLASES = [["carro", "Carro"], ["hogar", "Casa"], ["personal", "Personal"], ["hormiga", "Hormiga"], ["intereses", "Intereses"]];
const consumoDecidir = (id, que) => pedir("consumo", { id, que }, "Listo ✓");
const noEsGasto = (id, monto) => confirm(`¿Quitar ${monto}? Se anula y el dinero vuelve a la cuenta.`) && consumoDecidir(id, "no_gasto");
const cambiando = {};
const cambiar = (id) => { cambiando[id] = true; pintar(); };
function tarjetaConsumos() {
  const l = (titular() ? extras().consumos : D.consumos) || [];
  if (!l.length) return "";
  const fila = (c) => {
    const cab = `<div class="fila"><b>${titular() && c.autor === "pareja" ? "Joselyn · " : ""}${esc(c.comercio)}</b><b>${S(c.monto)}</b></div><div class="s">${fecha(diaLima(c.hecho))} ${hora(c.hecho)}</div>`;
    const botones = `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px">${CLASES.map(([k, t]) => `<button onclick="consumoDecidir(${c.id},'${k}')">${t}</button>`).join("")}<button onclick="noEsGasto(${c.id},'${S(c.monto)}')">No es gasto</button></div>`;
    const cuerpo = c.ver === "clasificar" || cambiando[c.id] ? botones
      : c.ver === "doble" ? `<div class="s">¿También lo anotaste a mano?</div><div class="g2" style="margin:6px 0 0"><button class="p" onclick="consumoDecidir(${c.id},'mismo')">Sí, contarlo una vez</button><button onclick="consumoDecidir(${c.id},'visto')">No, son dos</button></div>`
      : c.ver === "unido" ? `<div class="s">Ya lo habías anotado (${esc(c.concepto)}). No se descontó otra vez.</div><div class="g2" style="margin:6px 0 0"><button onclick="consumoDecidir(${c.id},'visto')">Está bien</button><button onclick="consumoDecidir(${c.id},'es_otro')">Es otra compra</button></div>`
      : `<div class="s">Clasificado solo como <b>${(CLASES.find(([k]) => k === c.categoria) || [])[1]}</b></div><div class="g2" style="margin:6px 0 0"><button onclick="consumoDecidir(${c.id},'visto')">Está bien</button><button onclick="cambiar(${c.id})">Cambiar</button></div>`;
    return `<div class="mov" style="display:block">${cab}${cuerpo}</div>`;
  };
  const faltan = l.filter((c) => c.ver === "clasificar").length;
  return `<div class="card"><b class="tit">${faltan ? `Por clasificar (${faltan})` : "Consumos del correo"}</b>${l.map(fila).join("")}</div>`;
}
// lo que gastó Joselyn este mes (solo lo ve el titular)
function tarjetaJoselyn() {
  const l = movs(D.turno.slice(0, 8) + "01", "9999", (m) => m.autor === "pareja" && m.tipo === "gasto").sort((a, b) => b.id - a.id);
  if (!l.length) return "";
  return `<div class="card"><div class="fila"><b class="tit">Gastos de Joselyn · este mes</b><b class="r">${S(suma(l, (m) => m.salida))}</b></div>${l.slice(0, 5).map(filaMov).join("")}<button onclick="filtro='Casa';periodo='Todo';ir('movimientos')">Ver todos</button></div>`;
}
function tarjetasPendientes(soloUber) {
  const x = extras(), ser = (n) => "SER-" + String(n).padStart(6, "0");
  const peajes = x.avisos.map((a) => `<div class="mov" style="display:block"><b>${a.clase === "peaje" ? "Peaje" : "Parqueo"} ${S(a.monto)} · ${hora(a.hecho)}</b><div class="s">Llegó por correo. ¿Ya está dentro de ${ser(a.servicio)}?</div><div class="g2" style="margin:6px 0 0">${a.cabe ? `<button class="p" onclick="decidir(${a.id},'incluido')">Sí, es de esa carrera</button>` : "<span></span>"}<button onclick="decidir(${a.id},'aparte')">Es otro peaje</button></div></div>`).join("");
  const libre = (x.libres || []).map((p) => `<div class="mov"><div class="medio"><b>${p.clase === "peaje" ? "Peaje" : "Parqueo"} ${S(p.monto)}</b><div class="s">${fecha(diaLima(p.hecho))} ${hora(p.hecho)}</div></div><button style="width:auto" onclick="esPersonal(${p.id},'${S(p.monto)}')">Es personal</button></div>`).join("");
  const semana = x.uber.map((u) => { const dif = Math.round((Number(u.total) - Number(u.anotado)) * 100) / 100; return `<div class="mov"><div class="medio"><b>Uber ${corta(u.desde)} – ${corta(u.hasta)}: ${S(u.total)}</b><div class="s">Anotado ${S(u.anotado)}</div></div><b class="${Math.abs(dif) < 1 ? "v" : "n"}">${Math.abs(dif) < 1 ? "cuadra" : (dif > 0 ? "faltan " : "sobran ") + S(Math.abs(dif))}</b></div>`; }).join("");
  const uber = semana ? `<div class="card"><b class="tit">Cuadre semanal de Uber</b>${semana}</div>` : "";
  if (soloUber) return uber;
  return tarjetaConsumos() + (peajes ? `<div class="card"><b class="tit">Peajes por revisar</b>${peajes}</div>` : "") +
    (libre ? `<div class="card"><b class="tit">Peajes pendientes</b>${libre}<div class="s">Si fue de una carrera, márcalo al registrar el servicio.</div></div>` : "");
}
const estadoCorreo = () => { const c = extras().correo; return `<button onclick="abrir('correo')">${c?.visto ? "Correo conectado · revisado " + hora(c.visto) : "Conectar mi correo"}</button>`; };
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
    : `<p class="s">La app leerá consumos, Plin, Yape y transferencias de BBVA, BCP e Interbank, y el resumen semanal de Uber. Empieza a contar desde que conectes.</p><button class="p" onclick="crearLlave()">Crear el código del lector</button>`, false);
}
