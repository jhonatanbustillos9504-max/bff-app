// Corrección de registros guardados: mismo número, fecha y turno; el servidor ajusta solo la diferencia.
const CORRIGE = ["corregir", "corregir_gasto", "corregir_cobro", "anular_servicio"];
const nombreCuenta = (c) => D.cuentas.find((x) => x.codigo === c)?.nombre || c;
const cuentaChips = (k, t, codigos) => chips(k, t, codigos.map((c) => [c, c === "por_cobrar" ? "Por cobrar" : nombreCuenta(c)]));
const BANCOS = ["yape", "efectivo", "bbva", "bcp", "interbank"];

function cargarDetalle() {
  const f = F, m = D.movimientos.find((x) => x.id === f.id);
  if (!titular() || f.det !== undefined || !["servicio", "peaje", "cobro"].includes(m?.tipo)) return;
  f.det = null;
  llamar("detalle", { id: f.id }).then((j) => { f.det = j.detalle; if (F === f && f.tipo === "detalle") dibujar(); })
    .catch(() => { f.det = false; if (F === f && f.tipo === "detalle") dibujar(); });
}

// qué cambió entre dos fotos del registro
function diferencias(a, b) {
  const r = [], porCuenta = (x) => x.lineas.reduce((o, l) => ((o[l.cuenta] = (o[l.cuenta] || 0) + Number(l.monto)), o), {});
  if (Number(a.ganancia) !== Number(b.ganancia)) r.push(`Ganancia ${S(a.ganancia)} → ${S(b.ganancia)}`);
  const x = porCuenta(a), y = porCuenta(b);
  for (const c of new Set([...Object.keys(x), ...Object.keys(y)])) if (Math.abs((x[c] || 0) - (y[c] || 0)) > 0.001) r.push(`${c === "por_cobrar" ? "Por cobrar" : nombreCuenta(c)} ${S(x[c] || 0)} → ${S(y[c] || 0)}`);
  const g = (v) => v.gastos.map((p) => `${p.clase} ${S(p.monto)}`).join(", ") || "ninguno";
  if (g(a) !== g(b)) r.push(`Gastos: ${g(a)} → ${g(b)}`);
  return r;
}
const historialHtml = (h) => h.map((e) => `<div class="mov"><div class="medio"><b>${esc(e.motivo)}</b><div class="s">${new Date(e.fecha).toLocaleDateString("es-PE", { day: "numeric", month: "short", timeZone: "America/Lima" })} ${hora(e.fecha)} · ${e.usuario === "titular" ? "Tú" : "Joselyn"}</div><div class="s">${diferencias(e.antes, e.despues).map(esc).join("<br>")}</div></div></div>`).join("");

function extraDetalle(m) {
  const d = F.det;
  if (!titular() || !["servicio", "peaje", "cobro"].includes(m.tipo)) return "";
  if (d === undefined || d === null) return '<p class="s">Cargando datos para corregir…</p>';
  if (d === false) return '<p class="s">Sin conexión: no se puede corregir ahora.</p>';
  if (d.anulado) return "";
  let boton = "";
  if (m.tipo === "servicio") boton = `<button class="p" style="margin:0 0 8px" onclick="corregirServicio()">Corregir este servicio</button>`;
  else if (m.tipo === "cobro") boton = `<button class="p" style="margin:0 0 8px" onclick="corregirCobro(${m.id})">Cambiar la cuenta del cobro</button>`;
  else {
    const g = d.gastos[0];
    if (g?.servicio) boton = `<p class="s">Está dentro de SER-${String(g.servicio).padStart(6, "0")}: corrígelo desde ese servicio.</p>`;
    else if (g && !m.peaje?.vuelto) boton = `<button class="p" style="margin:0 0 8px" onclick="corregirGasto()">Corregir este gasto</button>`;
  }
  return boton + (d.historial.length ? `<p class="s" style="margin-top:10px"><b>Corregido ${d.historial.length} ${d.historial.length > 1 ? "veces" : "vez"}</b></p>${historialHtml(d.historial)}` : "");
}

function corregirServicio() {
  const d = F.det;
  F.tipo = "corregir"; F.idem = llave();
  F.v = { app: d.app, ganancia: String(d.ganancia), cuenta: d.cuenta, recibido: d.recibido ?? "", motivo: "",
    gastos: d.gastos.map((g) => ({ id: g.id, actual: g.id, clase: g.clase, monto: Number(g.monto).toFixed(2), bloqueado: g.bloqueado })) };
  F.q = {};
  dibujar();
}
function corregirGasto() {
  const g = F.det.gastos[0];
  F.tipo = "corregir_gasto"; F.idem = llave(); F.v = { monto: String(g.monto), clase: g.clase, motivo: "" }; dibujar();
}
function corregirCobro(id) {
  const d = F.det;
  F.cobro = id; F.tipo = "corregir_cobro"; F.idem = llave(); F.v = { cuenta: d.tipo === "cobro" ? d.cuenta : d.cobros.find((c) => c.id === id).cuenta, motivo: "" }; dibujar();
}

// gastos del servicio que se están quitando: los pagados dentro preguntan si de verdad se pagaron
const quitados = () => F.det.gastos.filter((x) => !F.v.gastos.some((g) => g.id === x.id));
const preguntas = () => quitados().map((x) => x.directo
  ? `<label>El ${x.clase} de ${S(x.monto)} que quitas, ¿sí se pagó?</label><div class="chips">${[["conservar", "Sí, se pagó (queda como gasto)"], ["nunca_pagado", "No, nunca se pagó"]].map(([v, n]) => `<button class="${F.q[x.id] === v ? "on" : ""}" onclick="F.q[${x.id}]='${v}';dibujar()">${n}</button>`).join("")}</div>`
  : `<p class="s">El ${x.clase} anotado de ${S(x.monto)} queda libre; no se mueve dinero.</p>`).join("");
const motivo = () => campo("motivo", "¿Por qué lo corriges?", "texto");

function dibujarCorreccion() {
  const d = F.det, t = F.tipo;
  if (t === "anular_servicio") {
    const directos = d.gastos.filter((g) => g.directo);
    return marco("Anular servicio", directos.map((g) => `<label>El ${g.clase} de ${S(g.monto)}, ¿sí se pagó?</label><div class="chips">${[["conservar", "Sí, se pagó (queda como gasto)"], ["nunca_pagado", "No, nunca se pagó"]].map(([v, n]) => `<button class="${F.q[g.id] === v ? "on" : ""}" onclick="F.q[${g.id}]='${v}';dibujar()">${n}</button>`).join("")}</div>`).join(""), true, "Anular");
  }
  if (t === "corregir_gasto") return marco("Corregir gasto", chips("clase", "¿Qué era?", [["peaje", "Peaje"], ["parqueo", "Parqueo / aeropuerto"]]) + campo("monto", "Monto") + motivo(), true, "Ver efecto");
  if (t === "corregir_cobro") return marco("Cuenta del cobro", cuentaChips("cuenta", "¿A qué cuenta entró?", BANCOS) + motivo(), true, "Ver efecto");
  const v = F.v;
  const cuentas = v.app === "corporativo" ? ["por_cobrar"] : [...BANCOS, ...(v.app === "uber" ? ["uber"] : []), "por_cobrar"];
  marco(`Corregir SER-${String(d.id).padStart(6, "0")}`,
    `<p class="s">${APPS[v.app]} · conserva su fecha y turno</p>` + campo("ganancia", "Tu ganancia (sin peaje ni parqueo)") + listaGastos() + preguntas() +
    cuentaChips("cuenta", "¿Dónde quedó el pago?", cuentas) + (v.app === "uber" && !["uber", "por_cobrar"].includes(v.cuenta) ? campo("recibido", "Total que te pagó el pasajero") : "") +
    (d.cobros.length ? `<label>Cobros registrados</label>${d.cobros.map((c) => `<div class="mov"><div class="medio"><b>${S(c.monto)}</b><div class="s">${fecha(c.fecha)} · ${esc(nombreCuenta(c.cuenta))}</div></div><button style="width:auto" onclick="corregirCobro(${c.id})">Cambiar cuenta</button></div>`).join("")}` : "") +
    motivo(), true, "Ver efecto");
}

// arma los datos de la corrección; devuelve null y avisa si falta algo
function datosCorreccion() {
  const v = F.v, d = F.det, t = F.tipo;
  const no = (m) => (aviso(m, true), null);
  if (!v.motivo?.trim()) return no("Escribe el motivo");
  if (t === "corregir_gasto") return num(v.monto) > 0 ? { que: "gasto", id: d.id, estado: d.estado, motivo: v.motivo.trim(), monto: num(v.monto), clase: v.clase } : no("Revisa el monto");
  if (t === "corregir_cobro") return { que: "cobro", id: F.cobro, motivo: v.motivo.trim(), cuenta: v.cuenta };
  const gastos = [], q = {};
  for (const g of gastosEscritos()) {
    if (!(num(g.monto) > 0)) return no(`Revisa el monto del ${g.clase}`);
    gastos.push({ ...(g.id === undefined ? {} : { id: Number(g.id) }), monto: num(g.monto), clase: g.clase });
  }
  for (const x of quitados()) if (x.directo) { if (!F.q[x.id]) return no(`Indica si ese ${x.clase} se pagó`); q[x.id] = F.q[x.id]; }
  const directo = v.app === "uber" && !["uber", "por_cobrar"].includes(v.cuenta);
  if (!(num(v.ganancia) > 0) || (directo && !(num(v.recibido) > 0))) return no("Revisa los montos");
  return { que: "servicio", id: d.id, estado: d.estado, motivo: v.motivo.trim(), ganancia: num(v.ganancia), cuenta: v.cuenta, recibido: directo ? num(v.recibido) : null, gastos, quitados: q };
}

async function guardarCorreccion() {
  if (F.tipo === "anular_servicio") {
    if (F.det.gastos.some((g) => g.directo && !F.q[g.id])) return aviso("Indica si se pagó", true);
    $("#ok").disabled = true;
    try { await llamar("anular", { id: F.id, quitados: F.q }); cerrar(); aviso("Anulado ✓"); } catch (e) { $("#ok").disabled = false; aviso(e.message, true); }
    return;
  }
  const d = datosCorreccion();
  if (d) await revisar("corregir", d);
}

// pide el efecto al servidor (no guarda nada). Si el servidor no sabe calcularlo, no se envía nada más.
function mostrarVista(accion, d, idem, r) {
  // confirmar envía lo mismo sin «limpio»: ya se vio el aviso
  const { limpio, ...datos } = d;
  F = { tipo: "vista", idem, v: F?.v || {}, previo: F?.tipo === "vista" ? F.previo : $("#velo").style.display === "flex" ? F : null, vista: { accion, d: datos, r } };
  dibujar(); $("#velo").style.display = "flex"; $("#cajon").scrollTop = 0;
}
async function revisar(accion, d) {
  const f = F;
  if ($("#ok")) $("#ok").disabled = true;
  try {
    const j = await llamar(accion, d, f.idem, true);
    if (F !== f) return;
    if (!j.vista) throw new Error("La app se está actualizando. Cierra y vuelve a abrirla");
    f.vista = { accion, d, r: j.vista }; dibujar(); $("#cajon").scrollTop = 0;
  } catch (e) { if ($("#ok")) $("#ok").disabled = false; aviso(e.message || "Sin conexión", true); }
}
function dibujarVista() {
  const { r, accion } = F.vista;
  const fila = (n, v) => `<div class="fila" style="padding:5px 0"><span class="s">${n}</span><b>${v}</b></div>`;
  const resumen = r.total === undefined ? "" : `<div class="card" style="margin-top:12px">${fila("Total del servicio", S(r.total))}${fila("Tu ganancia", r.ganancia_antes !== undefined && Number(r.ganancia_antes) !== Number(r.ganancia) ? `${S(r.ganancia_antes)} → ${S(r.ganancia)}` : S(r.ganancia))}${fila("Cobrado", S(r.cobrado))}${fila("Por cobrar", S(r.pendiente))}${fila("Peaje y parqueo", S(r.gastos))}${fila("Falta que te devuelvan", S(r.reembolso_pendiente))}</div>`;
  const cuentas = r.cuentas.length ? `<div class="card" style="margin-top:12px">${r.cuentas.map((c) => fila(esc(c.n), `${S(c.antes)} → <span class="${c.despues < 0 ? "r" : ""}">${S(c.despues)}</span>`)).join("")}</div>` : '<p class="s" style="margin-top:10px">Ningún saldo cambia.</p>';
  const avisos = [...(r.avisos || []), ...r.negativos.map((n) => `${n} quedará en negativo.`)].map((a) => `<div class="card rojo" style="margin-top:8px">⚠️ ${esc(a)}</div>`).join("");
  $("#cajon").innerHTML = `<b style="font-size:17px">${accion === "corregir" ? "Así quedará" : "Revisa antes de guardar"}</b>${resumen}${cuentas}${avisos}<div class="g2" style="margin:16px 0 0"><button onclick="volver()">Volver</button><button class="p" id="ok" onclick="confirmarVista()">${accion === "corregir" ? "Confirmar corrección" : "Guardar"}</button></div>`;
}
const confirmarVista = () => enviar(F.vista.accion, F.vista.d);
function volver() {
  if (F.previo === undefined) F.vista = null;
  else if (F.previo) F = F.previo;
  else return cerrar();
  dibujar();
}
