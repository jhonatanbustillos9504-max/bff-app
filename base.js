const API = "https://rulgcjkhdonlmffbozsi.supabase.co/functions/v1/app";
const tg = window.Telegram?.WebApp; tg?.ready(); tg?.expand(); tg?.setHeaderColor?.("#0a1020"); tg?.setBackgroundColor?.("#0a1020");
let D, tab = "inicio", sub = "Reportes", filtro = "Todos", periodo = "Turno actual", buscar = "", flujo = "Personal";
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// sin decimales cuando el monto es entero, como en el diseño
const N = (n) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: Math.round(n * 100) % 100 ? 2 : 0, maximumFractionDigits: 2 });
const S = (n) => (Number(n) < 0 ? "− " : "") + "S/ " + N(Math.abs(n || 0));
const suma = (a, f) => a.reduce((t, x) => t + Number(f(x) || 0), 0);
const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : 0);
// porcentajes financieros: pueden ser negativos o pasar de 100 (pct es solo para barras)
const pctReal = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
const dia = (f) => new Date(f + "T12:00:00Z");
const iso = (d) => d.toISOString().slice(0, 10);
const mas = (f, n) => iso(new Date(dia(f).getTime() + n * 864e5));
const fecha = (f, o = { weekday: "short", day: "numeric" }) => dia(f).toLocaleDateString("es-PE", { ...o, timeZone: "UTC" }).replace(/[.,]/g, "");
const corta = (f) => fecha(f, { day: "numeric", month: "short" });
const hora = (t) => new Date(t).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Lima" });
const titular = () => D.rol === "titular";
const saldo = (c) => Number(D.cuentas.find((x) => x.codigo === c)?.saldo || 0);
const PROPIAS = ["bbva", "bcp", "interbank", "yape", "efectivo"];
const disponible = () => suma(PROPIAS, saldo);
const HOGAR = ["joselyn", "fondo", "sip"];
const delHogar = () => suma(HOGAR, saldo);
const APPS = { uber: "Uber", corporativo: "Corporativo", indriver: "InDriver" };
const movs = (desde, hasta, f) => D.movimientos.filter((m) => m.turno >= desde && m.turno <= hasta && (!f || f(m)));
const categoria = (m) => m.categoria || (m.grupo ? (["carro", "prestamo"].includes(m.grupo) ? "deuda" : m.grupo === "suscripcion" ? "personal" : "hogar")
  : /glp|gasolina|aceite|llanta|lavado|cochera|mec[aá]nic|soat|peaje/i.test(m.concepto) ? "carro" : (m.lineas || []).some((l) => HOGAR.includes(l.c) && l.m < 0) ? "hogar" : "personal");
const esGasto = (m) => m.tipo === "gasto";
const costoCarro = (desde, hasta) => suma(movs(desde, hasta, (m) => esGasto(m) && categoria(m) === "carro"), (m) => m.salida);
const ingresosCarro = (desde, hasta) => suma(movs(desde, hasta, (m) => ["servicio", "incentivo"].includes(m.tipo)), (m) => m.ganancia);
const kmTrabajo = (desde, hasta) => suma(D.turnos.filter((t) => t.fecha >= desde && t.fecha <= hasta && t.km_fin != null), (t) => t.km_fin - t.km_inicio);
const kmPersonal = (desde, hasta) => { const c = D.turnos.filter((t) => t.km_fin != null); return suma(c.slice(1).map((t, i) => (t.fecha >= desde && t.fecha <= hasta ? Math.max(0, t.km_inicio - c[i].km_fin) : 0)), (x) => x); };
// Lo que falta que te llegue de cada servicio: corporativo pendiente, o la parte que sigue en tu saldo Uber (se asigna de lo más nuevo a lo más antiguo).
function porCobrarDe(m) {
  const debe = D.pendientes.find((p) => p.id === m.id)?.debe;
  if (debe) return Number(debe);
  let queda = Math.max(0, saldo("uber"));
  for (const x of [...D.movimientos].filter((x) => ["servicio", "incentivo"].includes(x.tipo)).sort((a, b) => b.id - a.id)) {
    const enUber = Math.min(queda, suma((x.lineas || []).filter((l) => l.c === "uber" && l.m > 0), (l) => l.m));
    if (x.id === m.id) return enUber;
    queda -= enUber;
  }
  return 0;
}
const lunes = () => { const d = dia(D.turno); return mas(D.turno, -((d.getUTCDay() + 6) % 7)); };
const depositoUber = () => mas(lunes(), 7);
const entregas = (desde) => suma(movs(desde, "9999", (m) => m.tipo === "transferencia" && (m.lineas || []).some((l) => HOGAR.includes(l.c) && l.m > 0) && !(m.lineas || []).some((l) => HOGAR.includes(l.c) && l.m < 0)), (m) => m.salida);
const inicioMes = () => D.hoy.slice(0, 8) + "01";
const META = 275; // meta diaria de servicios
// gastos del carro por día trabajado (mantenimiento: reserva sobre S/ 600 al mes)
const CARRO_DIA = [["GLP", 50], ["Lavado", 25], ["Gasolina", 8], ["Reserva de mantenimiento", 23]];
const RESERVA = 23, MANT = /manten|aceite|llanta|mec[aá]nic|soat|revisi[oó]n/i;

// obligaciones con su vencimiento
function obligaciones() {
  return D.fijos.map((f) => {
    const atraso = Number(f.atrasado || 0);
    const falta = Math.max(0, Number(f.monto) - Number(f.pagado)) + atraso;
    let vence = null;
    if (f.frecuencia === "diario") vence = D.hoy;
    else if (f.frecuencia === "mensual" && f.dia) { const [a, m] = D.hoy.split("-"); vence = `${a}-${m}-${String(Math.min(f.dia, new Date(Date.UTC(+a, +m, 0)).getUTCDate())).padStart(2, "0")}`; }
    const dias = vence ? Math.round((dia(vence) - dia(D.hoy)) / 864e5) : null;
    const [texto, color] = falta <= 0 ? ["Pagado", "v"] : dias === null ? ["Sin fecha", "a"] : dias < 0 ? ["Vencida", "r"] : dias === 0 ? ["Hoy", "n"] : dias <= 7 ? [`En ${dias} día${dias > 1 ? "s" : ""}`, "n"] : [corta(vence), "a"];
    const vencido = Number(f.vencido || 0);
    if (vencido > 0) return { ...f, vence: f.vence || vence, falta, dias: Math.min(dias ?? -1, -1), texto: "Vencida", color: "r" };
    if (Number(f.sin_contar) > 0) return { ...f, falta, vence, dias: null, texto: "Antes de 2027", color: "a" };
    return { ...f, falta, vence, dias, texto, color };
  });
}
const proximas = () => obligaciones().filter((f) => f.falta > 0 && f.dias !== null && f.dias <= 7 && f.frecuencia !== "unico").sort((a, b) => a.dias - b.dias);

const ICONOS = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>', swap: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 15l2 2 4-4"/>',
  chart: '<path d="M6 19v-6M12 19V5M18 19v-9" stroke-width="4"/>', carro: '<path fill="currentColor" stroke="none" d="M5 11l2-5h10l2 5 2 1v6h-2v2h-3v-2H8v2H5v-2H3v-6zM7 11h10l-1.3-3.4H8.3zM7 13a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm10 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"/>',
  bille: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M15 12.5h2"/>', candado: '<rect x="5" y="11" width="14" height="10" rx="3" fill="currentColor"/><path d="M8 11V7a4 4 0 018 0"/>',
  pulso: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  campana: '<path fill="currentColor" d="M6 17v-6a6 6 0 0112 0v6l2 1H4zM10 21h4"/>', ruta: '<circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M7 19h5V5h5"/>',
};
const ico = (n, t = 20) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONOS[n]}</svg>`;
function dona(partes, tam, grosor, dentro) {
  const r = (tam - grosor) / 2, c = 2 * Math.PI * r, total = Math.max(1e-9, suma(partes, (p) => p[0]));
  const lleno = partes.length === 1 && partes[0][2] ? partes[0][2] : total;
  let a = 0;
  const arcos = partes.map(([v, color]) => { const l = (v / lleno) * c; const h = `<circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-dasharray="${Math.max(0, l - (partes.length > 1 ? 2 : 0))} ${c}" stroke-dashoffset="${-a}"/>`; a += l; return v > 0 ? h : ""; }).join("");
  return `<div class="dona" style="width:${tam}px;height:${tam}px"><svg width="${tam}" height="${tam}" style="transform:rotate(-90deg)"><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="#26324f" stroke-width="${grosor}"/>${arcos}</svg><div>${dentro}</div></div>`;
}
const via = (p, color = "var(--v)") => `<div class="via"><i style="width:${p}%;background:${color}"></i></div>`;
function linea(vals, w, h, color, area) {
  const max = Math.max(1, ...vals), min = Math.min(0, ...vals), px = (i) => 8 + (i * (w - 16)) / Math.max(1, vals.length - 1), py = (v) => h - 8 - ((v - min) / (max - min)) * (h - 16);
  const p = vals.map((v, i) => `${px(i)},${py(v)}`).join(" ");
  return `<svg width="100%" viewBox="0 0 ${w} ${h}">${area ? `<polygon points="${px(0)},${h} ${p} ${px(vals.length - 1)},${h}" fill="#173b45"/>` : ""}<polyline points="${p}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>${vals.map((v, i) => `<circle cx="${px(i)}" cy="${py(v)}" r="4" fill="${color}"/>`).join("")}</svg>`;
}
const vacio = (t) => `<p class="s" style="padding:10px 0">${t}</p>`;
const aviso = (t, mal) => { const a = $("#aviso"); a.textContent = t; a.style.background = mal ? "var(--r)" : "var(--v)"; a.style.display = "block"; clearTimeout(a.t); a.t = setTimeout(() => (a.style.display = "none"), 2500); };
// Lo último que se vio queda guardado en el celular, ligado a quien lo vio, para mostrarlo al instante.
const duenio = () => (enTelegram() ? "t" + (tg.initDataUnsafe?.user?.id ?? "") : equipo() ? "e" + equipo().slice(0, 16) : "");
const recordar = () => { try { localStorage.setItem("bff_ultimo", JSON.stringify({ q: duenio(), D })); } catch {} };
const olvidar = () => { try { localStorage.removeItem("bff_ultimo"); } catch {} };
const recordado = () => { try { const x = JSON.parse(localStorage.getItem("bff_ultimo")); return x && x.q && x.q === duenio() ? x.D : null; } catch { return null; } };
// al perder el acceso se borra lo guardado y también lo que está en pantalla
const borrarTodo = () => { olvidar(); estado(); D = null; for (const s of ["#vista", "#nav", "#acciones"]) $(s).innerHTML = ""; cerrar(); };
const estado = (t) => { const e = $("#estado"); e.textContent = t || ""; e.hidden = !t; };
// cambia en cada pedido: así una consulta automática que llega tarde no pisa algo recién guardado
let pedidos = 0;
// Envíos que escriben dinero: se anotan antes de salir y se borran solo cuando el servidor responde.
const ESCRIBE = ["servicio2", "mover", "pagar", "corregir"];
const pendiente = () => { try { return JSON.parse(localStorage.getItem("bff_pendiente")); } catch { return null; } };
const anotarPendiente = (p) => { try { p ? localStorage.setItem("bff_pendiente", JSON.stringify(p)) : localStorage.removeItem("bff_pendiente"); } catch {} };
const SIN_CONFIRMAR = "No se confirmó. Usa «Reintentar»: no se duplica.";
async function llamar(accion, datos, idem, vista) {
  pedidos++;
  if (!enTelegram() && !equipo()) await pedirIngreso();
  const quien = enTelegram() ? { initData: tg.initData } : { equipo: equipo() };
  const guarda = !vista && idem && ESCRIBE.includes(accion);
  if (guarda) {
    const p = pendiente();
    if (p && p.idem !== idem) { pintarPendiente(); throw new Error("Primero reintenta o descarta el envío sin confirmar"); }
    anotarPendiente({ accion, datos, idem, rol: D?.rol ?? p?.rol });
  }
  let r, j;
  try {
    r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...quien, ...(vista ? { accion: "vista", datos: { accion, datos } } : { accion, datos }), idem }) });
    j = await r.json();
  } catch {
    if (guarda) pintarPendiente();
    throw new Error(guarda ? SIN_CONFIRMAR : "Sin conexión");
  }
  pedidos++;
  // celular desconectado: pide un código nuevo y repite la misma operación, con el mismo identificador
  if (r.status === 403 || (r.status === 401 && j.desconectado)) borrarTodo();
  if (r.status === 401 && j.desconectado) { guardarEquipo(""); await pedirIngreso(); return llamar(accion, datos, idem, vista); }
  if (!r.ok) {
    // «No se pudo completar» puede llegar después de haber guardado: se conserva para reintentar
    const dudoso = r.status >= 500 || j.error === "No se pudo completar.";
    if (guarda && !dudoso) anotarPendiente(null);
    if (guarda) pintarPendiente();
    throw new Error(guarda && dudoso ? SIN_CONFIRMAR : j.error);
  }
  if (guarda) { anotarPendiente(null); pintarPendiente(); }
  if (j.movimientos) { D = j; pintar(); recordar(); estado(); }
  return j;
}
const QUE = { servicio2: "Servicio", mover: "Movimiento", pagar: "Pago", corregir: "Corrección" };
function pintarPendiente() {
  let e = $("#pendiente");
  const p = pendiente();
  if (!p || !D || p.rol !== D.rol) return e?.remove();
  if (!e) { e = document.createElement("div"); e.id = "pendiente"; document.body.appendChild(e); }
  const m = p.datos?.ganancia ?? p.datos?.monto;
  e.innerHTML = `<b>Envío sin confirmar</b><div class="s">${QUE[p.accion]}${m ? " · " + S(m) : ""}</div><div class="g2"><button onclick="descartarPendiente()">Descartar</button><button class="p" onclick="reintentarPendiente()">Reintentar</button></div>`;
}
async function reintentarPendiente() {
  const p = pendiente();
  if (!p) return pintarPendiente();
  try {
    const j = await llamar(p.accion, p.datos, p.idem);
    if (j.vista) return mostrarVista(p.accion, p.datos, p.idem, j.vista);
    cerrar(); aviso("Guardado ✓");
  } catch (e) { aviso(e.message, true); }
}
function descartarPendiente() {
  if (!confirm("Si llegó a guardarse, seguirá en Movimientos. Revisa antes de volver a anotarlo. ¿Descartar?")) return;
  anotarPendiente(null); pintarPendiente();
}
function ir(t, s) { tab = t; if (s) sub = s; pintar(); scrollTo(0, 0); }
