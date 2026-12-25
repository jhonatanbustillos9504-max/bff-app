// Fuera de Telegram: código la primera vez y PIN cada vez que se abre.
const enTelegram = () => !!tg?.initData;
let sesion = "", esperando = null;
const equipo = () => { try { return localStorage.getItem("bff_equipo") || ""; } catch { return ""; } };
const guardarEquipo = (v) => { try { v ? localStorage.setItem("bff_equipo", v) : localStorage.removeItem("bff_equipo"); } catch {} };

// Muestra la pantalla encima de la app (no borra lo que estabas escribiendo) y avisa cuando ya entraste.
function pedirIngreso() {
  if (esperando) return esperando.p;
  let listo; const p = new Promise((r) => (listo = r));
  esperando = { p, listo };
  equipo() ? vistaPin() : vistaCodigo();
  return p;
}
function capa(html) {
  let c = $("#acceso");
  if (!c) { c = document.createElement("div"); c.id = "acceso"; document.body.append(c); }
  c.innerHTML = `<div class="caja"><div class="ico-g">${ico("candado", 30)}</div>${html}<p id="falla" class="r"></p></div>`;
}
const campoPin = (id, max, secreto) => `<input id="${id}" type="${secreto ? "password" : "text"}" inputmode="numeric" pattern="[0-9]*" maxlength="${max}" autocomplete="off" placeholder="${"•".repeat(max)}">`;
function vistaCodigo() {
  capa(`<h1>Conecta este celular</h1><p class="s">En el bot toca «Código para mi celular».</p>
    <label>Código de 8 números</label>${campoPin("cod", 8)}<label>Crea tu PIN de 6 números</label>${campoPin("p1", 6, true)}<label>Repite el PIN</label>${campoPin("p2", 6, true)}
    <button class="p" id="ok" onclick="conectar()">Conectar</button>`);
}
function vistaPin() {
  capa(`<h1>Bustillos Family Finance</h1><p class="s">Escribe tu PIN</p>${campoPin("pin", 6, true)}<button class="p" id="ok" onclick="conPin()">Entrar</button>`);
  const i = $("#pin"); i.oninput = () => i.value.length === 6 && conPin(); i.focus();
}
async function acceso(cuerpo) {
  const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error), j);
  return j;
}
function entro(s) { sesion = s; $("#acceso")?.remove(); const e = esperando; esperando = null; e?.listo(); }
async function conectar() {
  const [cod, p1, p2] = ["#cod", "#p1", "#p2"].map((s) => $(s).value);
  if (p1 !== p2) return ($("#falla").textContent = "Los dos PIN no son iguales.");
  $("#ok").disabled = true;
  try { const j = await acceso({ accion: "canjear", datos: { codigo: cod, pin: p1 } }); guardarEquipo(j.equipo); entro(j.sesion); }
  catch (e) { $("#ok").disabled = false; $("#falla").textContent = e.message || "Sin conexión"; }
}
async function conPin() {
  if ($("#ok").disabled) return;
  $("#ok").disabled = true;
  try { entro((await acceso({ accion: "pin", equipo: equipo(), datos: { pin: $("#pin").value } })).sesion); }
  catch (e) {
    if (e.desconectado) { guardarEquipo(""); vistaCodigo(); } else { $("#ok").disabled = false; $("#pin").value = ""; $("#pin").focus(); }
    $("#falla").textContent = e.message || "Sin conexión";
  }
}
