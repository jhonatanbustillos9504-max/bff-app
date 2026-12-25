// Fuera de Telegram: el código se pide solo la primera vez.
const enTelegram = () => !!tg?.initData;
let esperando = null;
const equipo = () => { try { return localStorage.getItem("bff_equipo") || ""; } catch { return ""; } };
const guardarEquipo = (v) => { try { v ? localStorage.setItem("bff_equipo", v) : localStorage.removeItem("bff_equipo"); } catch {} };

// Muestra la pantalla encima de la app (no borra lo que estabas escribiendo) y avisa cuando ya entraste.
function pedirIngreso() {
  if (esperando) return esperando.p;
  let listo; const p = new Promise((r) => (listo = r));
  esperando = { p, listo };
  vistaCodigo();
  return p;
}
function capa(html) {
  let c = $("#acceso");
  if (!c) { c = document.createElement("div"); c.id = "acceso"; document.body.append(c); }
  c.innerHTML = `<div class="caja"><div class="ico-g">${ico("candado", 30)}</div>${html}<p id="falla" class="r"></p></div>`;
}
const campoCodigo = (id, max) => `<input id="${id}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="${max}" autocomplete="off" placeholder="${"•".repeat(max)}">`;
function vistaCodigo() {
  capa(`<h1>Conecta este celular</h1><p class="s">En el bot toca «Código para mi celular».</p>
    <label>Código de 8 números</label>${campoCodigo("cod", 8)}<button class="p" id="ok" onclick="conectar()">Conectar</button>`);
}
async function conectar() {
  $("#ok").disabled = true;
  try {
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "canjear", datos: { codigo: $("#cod").value } }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    guardarEquipo(j.equipo); $("#acceso")?.remove(); const e = esperando; esperando = null; e?.listo();
  } catch (e) { $("#ok").disabled = false; $("#falla").textContent = e.message || "Sin conexión"; }
}
