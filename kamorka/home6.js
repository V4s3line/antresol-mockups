
const QQ = new URLSearchParams(location.search);
document.body.classList.add("bare");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const buzz = k => { try { navigator.vibrate && navigator.vibrate(k === "medium" ? 22 : 8); } catch (e) {} };
const ph = document.getElementById("ph"), room = document.getElementById("room"), scene = room.querySelector("[data-scene]");
const dimC = room.querySelector("[data-dim]"), door = ph.querySelector("[data-door]"), nameEl = ph.querySelector("[data-name]");
const inside = ph.querySelector(".inside"), veil = ph.querySelector("[data-veil]"), scrim = ph.querySelector("[data-scrim]"), scroll = ph.querySelector("[data-scroll]");
const streak = Math.max(1, parseInt(QQ.get("streak") || "4", 10));
const daysWord = n => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? "день подряд" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "дня подряд" : "дней подряд"; };
let R, K, cur = null, TAP = [];  // TAP — слои, по которым можно тапнуть, сверху вниз
const L = {};                      // id → {s: запись room.json, el: картинка, shown, alpha, ov: копия для подсветки}
const px = v => v * K + "px";

// ---- сборка сцены из room.json ----
async function build() {
  R = await fetch("img/h6/room.json", { cache: "no-store" }).then(r => r.json());
  K = R.screen.width / R.canvas.w;
  Object.assign(room.style, { left: (R.screen.left || 0) + "px", top: R.screen.top + "px", width: px(R.canvas.w), height: px(R.canvas.h) });
  dimC.width = R.canvas.w; dimC.height = R.canvas.h;
  scene.width = R.canvas.w; scene.height = R.canvas.h;
  const demo = !!QQ.get("demo");
  const loads = [];
  for (const s of R.layers) {
    const img = new Image(); img.decoding = "async"; img.src = "img/h6/" + s.src;
    const shown = !(s.hidden && !demo);
    L[s.id] = { s, el: img, shown };
    loads.push(img.decode().catch(() => {}));
    const tappable = ["item", "tikhon", "streak"].includes(s.kind) && shown;
    if (tappable) { loads.push(alphaOf(s.id)); TAP.unshift(s.id); }
    for (const f of s.fx || []) fx(f, s);
    if (s.kind === "tikhon" && s.seal) dot("seal", s.x + s.seal[0], s.y + s.seal[1]);
    if (s.kind === "streak" && s.ink) streakInk(s);
    if (s.kind === "item" && tappable) kbButton(s);
  }
  for (const f of R.fx || []) fx(f, null);
  if (QQ.get("slots")) for (const sl of R.slots || []) {
    const b = document.createElement("div"); b.className = "slotbox"; b.textContent = sl.id;
    Object.assign(b.style, { left: px(sl.x), top: px(sl.y), width: px(sl.w), height: px(sl.h) }); room.appendChild(b);
  }
  await Promise.all(loads);
  paint();
}
// все слои — в один холст в разрешении картины (браузер уменьшает его один раз, как цельную картинку)
function paint() {
  const x = scene.getContext("2d");
  x.clearRect(0, 0, scene.width, scene.height);
  if (QQ.get("ref")) {  // проверка: вместо слоёв — исходная картина (сравнить кадры ?ref=1 и без)
    const im = new Image(); im.src = "codex/home/room_v5b.png"; im.decode().then(() => x.drawImage(im, 0, 0)); return;
  }
  for (const s of R.layers) if (L[s.id].shown) x.drawImage(L[s.id].el, s.x, s.y, s.w, s.h);
}
// копия вещи поверх затемнения — для подсветки; освещена так же, как в сцене (слой света поверх неё)
function overlay(id) {
  if (L[id].ov) return L[id].ov;
  const { s, el } = L[id], c = document.createElement("canvas"), light = L.light;
  c.width = s.w; c.height = s.h; c.className = "ov";
  const x = c.getContext("2d"); x.drawImage(el, 0, 0);
  if (light) { x.globalCompositeOperation = "source-atop"; x.drawImage(light.el, -s.x, -s.y); }
  Object.assign(c.style, { left: px(s.x), top: px(s.y), width: px(s.w), height: px(s.h) });
  room.appendChild(c);
  return (L[id].ov = c);
}
// альфа-канал слоя — для попадания пальцем по форме вещи (с запасом pad)
function alphaOf(id) {
  return new Promise(res => {
    const im = L[id].el, go = () => { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); L[id].alpha = x.getImageData(0, 0, c.width, c.height).data; res(); };
    im.complete && im.naturalWidth ? go() : im.addEventListener("load", go, { once: true });
  });
}
const PAD = 14, RING = [[0, 0], [PAD, 0], [-PAD, 0], [0, PAD], [0, -PAD], [10, 10], [-10, 10], [10, -10], [-10, -10]];
function hit(sx, sy) {
  for (const id of TAP) {
    const { s, alpha } = L[id]; if (!alpha || !L[id].shown) continue;
    for (const [dx, dy] of RING) {
      const x = Math.round(sx + dx - s.x), y = Math.round(sy + dy - s.y);
      if (x >= 0 && y >= 0 && x < s.w && y < s.h && alpha[(y * s.w + x) * 4 + 3] > 60) return id;
    }
  }
  return null;
}
function fx(f, s) {
  const ox = s ? s.x : 0, oy = s ? s.y : 0, el = document.createElement("i");
  if (f.type === "steam") { el.className = "steam"; Object.assign(el.style, { left: px(ox + f.x), top: px(oy + f.y) });
    if (f.dx) el.style.setProperty("--dx", f.dx + "px"); if (f.delay) el.style.animationDelay = f.delay + "s"; }
  else { el.className = f.type === "glow" ? "glow" : "fl";
    Object.assign(el.style, { left: px(ox + f.x), top: px(oy + f.y), width: px(f.w), height: px(f.h) }); if (f.d) el.style.setProperty("--d", f.d + "s"); }
  room.appendChild(el);
}
function dot(cls, x, y) { const el = document.createElement("span"); el.className = cls; Object.assign(el.style, { left: px(x), top: px(y) }); room.appendChild(el); }
function kbButton(s) {  // для клавиатуры и чтения с экрана: невидимая кнопка над вещью
  const b = document.createElement("button"); b.className = "kb"; b.setAttribute("aria-label", s.name || s.id); b.dataset.k = s.id;
  Object.assign(b.style, { left: px(s.x), top: px(s.y), width: px(s.w), height: px(s.h) }); room.appendChild(b);
}
// число стрика на верхнем листке: прямоугольник 100×64 → четырёхугольник ink (поля 10 % к центру)
function streakInk(s) {
  const ink = document.createElement("div"); ink.className = "sheet-ink"; room.appendChild(ink);
  // на листке только число из рисованных цифр (img/h5/d0…d9.png, streak_digits.py); что это серия — в подписи по тапу
  const ds = String(streak).split(""), hgt = ds.length === 1 ? 54 : ds.length === 2 ? 48 : 36;
  ink.innerHTML = ds.map(d => `<img src="img/h5/d${d}.png" alt="" style="height:${hgt}px">`).join(""); ink.setAttribute("aria-hidden", "true");
  Object.assign(s, { name: "Серия", sub: `${streak} ${daysWord(streak)} — не прерывай`, at: "above" });
  const c = s.ink_center, f = .9;
  const [p0, p1, p2, p3] = s.ink.map(([x, y]) => [(s.x + c[0] + (x - c[0]) * f) * K, (s.y + c[1] + (y - c[1]) * f) * K]);
  const [x0, y0] = p0, [x1, y1] = p1, [x2, y2] = p2, [x3, y3] = p3;  // гомография квадрата → p0..p3 (Хекберт)
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  ink.style.transform = `matrix3d(${[a / 100, d / 100, 0, g / 100, b / 64, e / 64, 0, h / 64, 0, 0, 1, 0, x0, y0, 0, 1].join(",")})`;
}

// ---- выбор вещи: затемнение с мягкой дырой по форме вещи ----
function dimAround(id) {
  const { s, el } = L[id], x = dimC.getContext("2d");
  x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, dimC.width, dimC.height);
  x.fillStyle = "rgba(10,4,2,.6)"; x.fillRect(0, 0, dimC.width, dimC.height);
  x.globalCompositeOperation = "destination-out"; x.shadowColor = "#000"; x.shadowBlur = 26;
  x.drawImage(el, s.x, s.y, s.w, s.h); x.drawImage(el, s.x, s.y, s.w, s.h);
  x.shadowBlur = 0; x.globalCompositeOperation = "source-over";
}
const clear = () => { cur = null; room.classList.remove("sel"); room.querySelectorAll(".ov.on").forEach(x => x.classList.remove("on")); nameEl.classList.remove("on"); };
const box = id => { const s = L[id].s; return [s.x * K, s.y * K, s.w * K, s.h * K]; };
const showName = id => {
  const [x, y, w, h] = box(id), it = L[id].s, ox = room.offsetLeft, oy = room.offsetTop;
  nameEl.innerHTML = `<b>${it.name}</b><span>${it.sub || ""}</span>${it.kind === "item" ? "<small>нажми ещё раз — открыть</small>" : ""}`;
  nameEl.style.textAlign = it.at === "left" ? "right" : "left";
  const nw = 170, cx = x + ox, sw = room.parentElement.clientWidth;
  let left = it.at === "left" ? cx - nw - 6 : cx + w / 2 - 60, top = oy + (it.at === "above" ? y - 82 : it.at === "below" ? y + h + 4 : y + 4);
  left = Math.max(8, Math.min(sw - nw - 8, left));
  Object.assign(nameEl.style, { left: left + "px", top: top + "px", width: nw + "px" });
  nameEl.classList.remove("on"); void nameEl.offsetWidth; nameEl.classList.add("on");
};
const dive = id => {
  const [x, y, w, h] = box(id);
  room.style.transformOrigin = `${x + w / 2}px ${y + h / 2}px`;
  room.style.transform = "scale(3.2)"; room.classList.add("dive"); nameEl.classList.remove("on");
  veil.textContent = L[id].s.name; veil.classList.add("on"); buzz("medium");
  setTimeout(() => { veil.classList.remove("on"); room.style.transform = ""; room.classList.remove("dive"); clear(); }, reduce ? 900 : 1900);
};
const pick = id => {
  const s = L[id].s; buzz();
  if (s.kind === "tikhon") return openScroll();
  if (s.kind === "streak") { if (cur === id) return clear(); clear(); cur = id; return showName(id); }  // серия: только подпись
  if (s.kind !== "item") return clear();
  if (cur === id) return dive(id);
  clear(); cur = id; overlay(id).classList.add("on"); dimAround(id); room.classList.add("sel"); showName(id);
};
room.addEventListener("click", e => {
  const kb = e.target.closest(".kb"); if (kb) return pick(kb.dataset.k);
  const r = room.getBoundingClientRect(), sx = (e.clientX - r.left) / r.width * R.canvas.w, sy = (e.clientY - r.top) / r.height * R.canvas.h;
  const id = hit(sx, sy); if (id) pick(id); else if (cur) clear();
});
room.addEventListener("pointermove", e => {
  if (!R) return; const r = room.getBoundingClientRect();
  room.style.cursor = hit((e.clientX - r.left) / r.width * R.canvas.w, (e.clientY - r.top) / r.height * R.canvas.h) ? "pointer" : "default";
});
inside.addEventListener("click", e => { if (cur && !room.contains(e.target) && !e.target.closest("[data-name]")) clear(); });

// плашка-календарь → расписание этапа
ph.querySelector("[data-fact]").addEventListener("click", () => { clear(); buzz(); veil.textContent = "Расписание этапа"; veil.classList.add("on"); setTimeout(() => veil.classList.remove("on"), 1500); });
// вызов дня
const openScroll = () => { clear(); buzz("medium"); scrim.classList.add("on"); scroll.classList.add("on"); };
const closeScroll = () => { scrim.classList.remove("on"); scroll.classList.remove("on"); };
scrim.addEventListener("click", closeScroll);
scroll.addEventListener("click", e => {
  if (e.target.closest("[data-later]")) closeScroll();
  if (e.target.closest("[data-go]")) { buzz("medium"); closeScroll(); veil.textContent = "Вопрос 1 из 5"; veil.classList.add("on"); setTimeout(() => veil.classList.remove("on"), 1500); }
});
// дверцы; при входе вещи по очереди коротко вспыхивают (один раз)
const open = () => { if (door.classList.contains("open")) return; buzz("medium"); door.classList.add("open"); ph.classList.remove("shut");
  setTimeout(() => { door.classList.add("gone"); ready.then(peek); }, reduce ? 0 : 950); };
const peek = () => { if (reduce) return; R.layers.filter(s => s.kind === "item" && L[s.id].shown).forEach((s, i) => {
  setTimeout(() => { if (!cur) overlay(s.id).classList.add("peek"); setTimeout(() => overlay(s.id).classList.remove("peek"), 700); }, 400 + i * 380); }); };
door.addEventListener("click", open);
door.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") open(); });
document.getElementById("again").onclick = () => { clear(); closeScroll(); door.classList.remove("open", "gone"); ph.classList.add("shut"); };

// дверцы можно открыть раньше, чем догрузится комната (~8 МБ) — подсветка вещей ждёт загрузки
const ready = build();
ready.then(() => {
  if (QQ.get("open")) setTimeout(open, 300);
  if (QQ.get("pick")) setTimeout(() => pick(QQ.get("pick")), 1600);
});

const fit = () => { const s = Math.min(innerWidth / 390, innerHeight / 844); ph.style.transform = `translate(-50%, -50%) scale(${s})`; };
addEventListener("resize", fit); fit();
