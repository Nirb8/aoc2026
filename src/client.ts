export {};
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let days = 12;
let kinds: string[] = ["test", "puzzle", "custom"];
let day = Number(localStorage.getItem("day") ?? 1);
let kind = localStorage.getItem("kind") ?? "test";
let loaded = false;
let saveTimer: number | undefined;

const input = $<HTMLTextAreaElement>("input");
const statusEl = $("status");

async function call<T = any>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? res.statusText);
  return data;
}

function renderNav() {
  $("days").innerHTML = "";
  for (let d = 1; d <= days; d++) {
    const b = document.createElement("button");
    b.textContent = `Day ${d}`;
    b.className = d === day ? "active" : "";
    b.onclick = () => selectDay(d);
    $("days").append(b);
  }
  $("kinds").innerHTML = "";
  for (const k of kinds) {
    const b = document.createElement("button");
    b.textContent = k;
    b.className = k === kind ? "active" : "";
    b.onclick = () => selectKind(k);
    $("kinds").append(b);
  }
  $("title").textContent = `Day ${day} — solutions/day${String(day).padStart(2, "0")}.ts`;
}

async function flush() {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  await save();
}

async function save() {
  statusEl.textContent = "Saving…";
  try {
    await call(`/api/input/${day}/${kind}`, "PUT", { text: input.value });
    statusEl.textContent = "Saved";
  } catch (e) {
    statusEl.textContent = `Save failed: ${(e as Error).message}`;
  }
}

async function load() {
  loaded = false;
  input.disabled = true;
  const { text } = await call<{ text: string }>(`/api/input/${day}/${kind}`);
  input.value = text;
  input.disabled = false;
  loaded = true;
  statusEl.textContent = "";
  $("output").innerHTML = "";
  renderNav();
}

async function selectDay(d: number) { await flush(); day = d; localStorage.setItem("day", String(d)); await load(); }
async function selectKind(k: string) { await flush(); kind = k; localStorage.setItem("kind", k); await load(); }

input.addEventListener("input", () => {
  if (!loaded) return;
  statusEl.textContent = "Unsaved changes…";
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => { saveTimer = undefined; save(); }, 500);
});

function esc(s: string) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

async function run(part: 1 | 2) {
  await flush();
  const btns = [$("run1"), $("run2")] as HTMLButtonElement[];
  btns.forEach((b) => (b.disabled = true));
  const box = document.createElement("div");
  box.className = "result";
  box.textContent = "Running…";
  $("output").prepend(box);
  const label = `Day ${day} Part ${part} (${kind})`;
  try {
    const r = await call("/api/run", "POST", { day, part, kind });
    box.className = "result" + (r.ok ? "" : " err");
    box.innerHTML = r.ok
      ? `<div class="meta">${label} — ${r.ms.toFixed(2)} ms</div><div class="answer">${esc(r.result)}</div>`
      : `<div class="meta">${label} — failed</div><pre>${esc(r.error ?? "")}</pre>`;
    if (r.logs) box.innerHTML += `<pre>${esc(r.logs)}</pre>`;
  } catch (e) {
    box.className = "result err";
    box.innerHTML = `<div class="meta">${label}</div><pre>${esc((e as Error).message)}</pre>`;
  }
  btns.forEach((b) => (b.disabled = false));
}

$("run1").onclick = () => run(1);
$("run2").onclick = () => run(2);
$("open").onclick = async () => {
  try { await call("/api/open", "POST", { day }); }
  catch (e) { statusEl.textContent = (e as Error).message; }
};

const cfg = await call<{ days: number; kinds: string[] }>("/api/days");
days = cfg.days; kinds = cfg.kinds;
if (!kinds.includes(kind)) kind = kinds[0];
await load();
