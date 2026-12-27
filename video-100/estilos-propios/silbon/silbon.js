// Estilo silbon · biblioteca de dibujo, propio de Historias Perdidas.
// Todo es función de t. Coordenadas en píxeles del escenario (1080x1920 o 1920x1080).
import { clamp, createRng, lerp, noise2D, smoothstep, withAlpha } from "/core/runtime/motion.js";

export const FUENTE = '"Fira Sans Condensed", "Arial Narrow", sans-serif';
export const MONO = '"Fira Mono", "Courier New", monospace';
export async function cargarFuentes(base = "/styles/silbon/fuentes/") {
  const f = [["Fira Sans Condensed", "600", "fira-sans-condensed-latin-600-normal"],
    ["Fira Sans Condensed", "700", "fira-sans-condensed-latin-700-normal"],
    ["Fira Mono", "500", "fira-mono-latin-500-normal"]];
  for (const [n, weight, a] of f) {
    const x = new FontFace(n, `url(${base}${a}.woff2)`, { weight });
    document.fonts.add(await x.load());
  }
}

// Paletas: cielo (de arriba abajo), lejos = silueta del horizonte, agua, tierra, pasto, filo = luz de contorno.
export const PAL = {
  ocaso: { cielo: ["#160B33", "#4A1862", "#B5305F", "#F0713A", "#FBC05A"], nube: "#6B2A70", lejos: "#210F33",
    agua: ["#C9503F", "#7A2560", "#2A1040"], tierra: "#2A1233", tierra2: "#1B0A26", pasto: "#17081F", pasto2: "#C4623A", filo: "#F08A3C", bruma: "#F0713A" },
  noche: { cielo: ["#050619", "#0B1038", "#182059", "#24327A", "#2B3C88"], nube: "#1A2460", lejos: "#070A24",
    agua: ["#22307A", "#131B52", "#070A24"], tierra: "#3A2B1E", tierra2: "#1D1620", pasto: "#0A0E2E", pasto2: "#5566B5", filo: "#8FA0EA", bruma: "#2B3C88" },
  amanecer: { cielo: ["#38597A", "#6F8FA6", "#B5BFC0", "#EBCB9B", "#F5DDAE"], nube: "#8FA9B8", lejos: "#33506A",
    agua: ["#C9CFC8", "#8FABB8", "#4C7088"], tierra: "#6B4A2C", tierra2: "#49321F", pasto: "#22412F", pasto2: "#A79B55", filo: "#FFF0C8", bruma: "#F5DDAE" },
};

const TAU = Math.PI * 2;
const lienzos = {};
function lienzo(nombre, W, H) {
  let c = lienzos[nombre];
  if (!c) c = lienzos[nombre] = document.createElement("canvas");
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
  x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, W, H); return x;
}

// Dibuja fn(ctx) en capa aparte y le pone un filo de luz (rim light) del lado dx,dy.
export function conFilo(st, color, dx, dy, fn, { alpha = 1, tinte = null } = {}) {
  const { W, H, ctx } = st, a = lienzo("fig", W, H), b = lienzo("filo", W, H);
  a.setTransform(ctx.getTransform()); fn(a); a.setTransform(1, 0, 0, 1, 0, 0);
  if (tinte) { a.globalCompositeOperation = "source-atop"; a.fillStyle = tinte; a.fillRect(0, 0, W, H); }
  b.drawImage(a.canvas, 0, 0); b.globalCompositeOperation = "source-in"; b.fillStyle = color; b.fillRect(0, 0, W, H);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha;
  if (dx || dy) ctx.drawImage(b.canvas, dx, dy);
  ctx.drawImage(a.canvas, 0, 0); ctx.restore();
}
// Dibuja fn(ctx) como silueta de un solo color (para el pergamino y las sombras).
export function silueta(st, color, fn, alpha = 1) {
  const { W, H, ctx } = st, a = lienzo("sil", W, H);
  a.setTransform(ctx.getTransform()); fn(a); a.setTransform(1, 0, 0, 1, 0, 0);
  a.globalCompositeOperation = "source-in"; a.fillStyle = color; a.fillRect(0, 0, W, H);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.drawImage(a.canvas, 0, 0); ctx.restore();
}

/* ---------- formas ---------- */
export function poli(c, pts, color) {
  c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill();
}
// Hueso o tramo que se adelgaza, con media cara en sombra.
export function tramo(c, x1, y1, x2, y2, w1, w2, color, sombra) {
  const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a);
  const f = (k0, k1, col) => {
    c.fillStyle = col; c.beginPath();
    c.moveTo(x1 + nx * w1 * k0, y1 + ny * w1 * k0); c.lineTo(x2 + nx * w2 * k0, y2 + ny * w2 * k0);
    c.lineTo(x2 + nx * w2 * k1, y2 + ny * w2 * k1); c.lineTo(x1 + nx * w1 * k1, y1 + ny * w1 * k1); c.fill();
  };
  c.fillStyle = color; c.beginPath(); c.arc(x1, y1, w1, 0, TAU); c.fill(); c.beginPath(); c.arc(x2, y2, w2, 0, TAU); c.fill();
  f(-1, 1, color); if (sombra) f(.15, 1, sombra);
}
// Articulación de dos huesos: devuelve codo o rodilla. lado = 1 o -1.
export function articula(x1, y1, x2, y2, l1, l2, lado) {
  const dx = x2 - x1, dy = y2 - y1, d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1, l1 + l2 - .5);
  const a = Math.atan2(dy, dx), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * lado;
  return [x1 + Math.cos(a + k) * l1, y1 + Math.sin(a + k) * l1];
}

/* ---------- paisaje ---------- */
export function cielo(st, t, p, { luna = null, estrellas = 0, rayos = 0, base = st.H, x0 = -st.W, ancho = st.W * 3 } = {}) {
  const { ctx, W, H } = st, g = ctx.createLinearGradient(0, 0, 0, base);
  p.cielo.forEach((c, i) => g.addColorStop(i / (p.cielo.length - 1), c));
  ctx.fillStyle = g; ctx.fillRect(x0, -H, ancho, H * 3);
  if (estrellas) { const r = createRng(5); ctx.fillStyle = "#DCE4FF";
    for (let i = 0; i < 130; i++) { const x = r() * W * 1.4 - W * .2, y = r() * base * .7, s = r() * 1.8 + .6, f = r();
      ctx.globalAlpha = estrellas * (.35 + .4 * Math.sin(t * 1.7 + f * 20)) * f; if (ctx.globalAlpha > 0) { ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = 1; }
  if (rayos) for (let i = 0; i < 7; i++) { const x = W * (-.2 + i * .22) + Math.sin(t * .25 + i) * 14, w = W * (.05 + .035 * (i % 3));
    const gg = ctx.createLinearGradient(0, base * .35, 0, base); gg.addColorStop(0, withAlpha(p.bruma, 0)); gg.addColorStop(1, withAlpha(p.bruma, .22 * rayos));
    poli(ctx, [[x + W * .2, base * .35], [x + W * .2 + w, base * .35], [x + w * 1.7, base], [x, base]], gg); }
  if (luna) dibujaLuna(ctx, luna);
}
export function dibujaLuna(ctx, luna) {
  { const { x, y, r } = luna, gg = ctx.createRadialGradient(x, y, r * .8, x, y, r * 5);
    gg.addColorStop(0, "rgba(130,150,255,.42)"); gg.addColorStop(1, "rgba(130,150,255,0)"); ctx.fillStyle = gg; ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    ctx.fillStyle = "#AEB4EC"; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = "#8E95D6";
    for (const [a, b, c] of [[-.35, -.25, .2], [.3, .1, .16], [-.1, .45, .13], [.35, -.45, .1], [-.55, .25, .09]]) { ctx.beginPath(); ctx.arc(x + a * r, y + b * r, c * r, 0, TAU); ctx.fill(); } }
}
export function nubes(st, t, p, y, esc = 1, alpha = .55) {
  const { ctx, W } = st, r = createRng(31);
  for (let k = 0; k < 3; k++) { ctx.globalAlpha = alpha * (.5 + k * .22); ctx.fillStyle = k === 1 ? p.cielo[1] : p.nube;
    const yy = y + k * 70 * esc, dx = (t * (5 + k * 4)) % 60;
    ctx.beginPath(); ctx.rect(-W, -st.H, W * 3, yy + st.H);
    for (let i = 0; i < 16; i++) { const x = -W * .3 + i * W * .11 + r() * 40 + dx, q = (45 + r() * 75) * esc * Math.max(1, W / 1150); ctx.moveTo(x + q, yy); ctx.arc(x, yy, q, 0, TAU); }
    ctx.fill(); }
  ctx.globalAlpha = 1;
}
// Árboles: "palma" (moriche), "seco", "nopal" u "organo" (cactus alto).
export function arbol(c, tipo, x, y, h, color, t = 0, fase = 0) {
  c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = color; c.lineCap = "round";
  const v = Math.sin(t * .9 + fase) * .025;
  if (tipo === "palma") {
    c.lineWidth = h * .035; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h * .66); c.stroke();
    for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + (i - 6) * .4 + v * (i - 6) * .5, l = h * (.34 - Math.abs(i - 6) * .012);
      const ex = Math.cos(a) * l, ey = -h * .66 + Math.sin(a) * l; c.lineWidth = h * .009; c.beginPath(); c.moveTo(0, -h * .66); c.lineTo(ex, ey); c.stroke();
      c.lineWidth = h * .0065; for (let j = -5; j <= 5; j++) { const b = a + j * .17; c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + Math.cos(b) * h * .095, ey + Math.sin(b) * h * .095); c.stroke(); } }
  } else if (tipo === "seco") {
    const r = createRng(9 + Math.round(fase * 10)); const rama = (x0, y0, a, l, w, n) => { const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l;
      c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      if (n) for (const s of [-1, 1]) rama(x1, y1, a + s * (.3 + r() * .4) + v * (5 - n), l * (.62 + r() * .15), w * .6, n - 1); };
    rama(0, 0, -Math.PI / 2 + .06, h * .34, h * .05, 5);
  } else if (tipo === "organo") {
    const col = (dx, b, a) => { c.lineWidth = h * .09; c.beginPath(); c.moveTo(dx, b); c.lineTo(dx, a); c.stroke(); };
    col(0, 0, -h); for (const [d, a, b] of [[-.2, -.35, -.75], [.22, -.28, -.88], [.4, -.3, -.55]]) { c.lineWidth = h * .08; c.beginPath(); c.moveTo(0, a * h); c.lineTo(d * h, a * h); c.stroke(); col(d * h, a * h, b * h); }
  } else {
    const penca = (px, py, a, l, n) => { c.save(); c.translate(px, py); c.rotate(a); c.beginPath(); c.ellipse(0, -l * .55, l * .34, l * .58, 0, 0, TAU); c.fill(); c.restore();
      if (n) for (const s of [-.55, .5]) penca(px + Math.sin(a) * l * .95, py - Math.cos(a) * l * .95, a + s, l * .8, n - 1); };
    penca(0, 0, 0, h * .4, 2);
  }
  c.restore();
}
export function horizonte(st, t, p, y, { arboles = "palma", esc = 1, choza = false } = {}) {
  const { ctx, W } = st, r = createRng(77); ctx.fillStyle = p.lejos; ctx.beginPath();
  for (let i = 0; i < 34; i++) { const x = -W * .25 + i * W * .047, q = (14 + r() * 26) * esc; ctx.moveTo(x + q * 1.5, y); ctx.ellipse(x, y, q * 1.5, q, 0, Math.PI, 0); }
  ctx.fill();
  for (let i = 0; i < 11; i++) arbol(ctx, arboles, -W * .15 + i * W * .13 + r() * 50, y, (120 + r() * 110) * esc, p.lejos, t, i);
  if (choza) { const x = W * .78, s = esc; poli(ctx, [[x - 60 * s, y - 34 * s], [x, y - 78 * s], [x + 60 * s, y - 34 * s]], p.lejos); ctx.fillRect(x - 44 * s, y - 40 * s, 88 * s, 40 * s);
    ctx.fillStyle = "#FFD27A"; ctx.globalAlpha = .85 + .1 * Math.sin(t * 9); ctx.fillRect(x - 8 * s, y - 26 * s, 16 * s, 15 * s); ctx.globalAlpha = 1; }
}
export function agua(st, t, p, y, h, { brillo = null } = {}) {
  const { ctx, W } = st, g = ctx.createLinearGradient(0, y, 0, y + h); p.agua.forEach((c, i) => g.addColorStop(i / 2, c));
  ctx.fillStyle = g; ctx.fillRect(-W, y, W * 3, h + 4);
  const r = createRng(12); ctx.fillStyle = p.filo;
  for (let i = 0; i < 46; i++) { const k = Math.pow(r(), 1.4), yy = y + k * h, l = (30 + r() * 150) * (.4 + k), x = r() * W * 1.3 - W * .15 + Math.sin(t * .5 + i) * 18; ctx.globalAlpha = .05 + .1 * r(); ctx.fillRect(x, yy, l, 1.5 + 2.5 * k); }
  if (brillo != null) for (let i = 0; i < 26; i++) { const k = i / 26, w = (30 + 70 * k) * (.7 + .4 * noise2D(i, t * 1.2, 4)); ctx.globalAlpha = .34 * (1 - k * .8); ctx.fillStyle = "#C4CCFF"; ctx.fillRect(brillo - w / 2 + noise2D(t * .8, i, 8) * 12, y + k * h * .9 + 6, w, 3 + 2 * k); }
  ctx.globalAlpha = 1;
}
export function tierra(st, p, y, h, semilla = 3) {
  const { ctx, W } = st, r = createRng(semilla), g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, p.tierra); g.addColorStop(1, p.tierra2);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-W, y + h); ctx.lineTo(-W, y); for (let x = -W; x <= W * 2; x += 60) ctx.lineTo(x, y + noise2D(x * .006, semilla, 6) * 9); ctx.lineTo(W * 2, y + h); ctx.fill();
  for (let i = 0; i < 40; i++) { ctx.globalAlpha = .1 + r() * .14; ctx.fillStyle = i % 3 ? "#000" : p.pasto2; ctx.beginPath(); ctx.ellipse(-W * .2 + r() * W * 1.4, y + 18 + r() * (h - 24), 12 + r() * 44, 3 + r() * 6, 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
}
export function pasto(st, t, p, y, { n = 26, alto = 80, semilla = 8, x0 = -.05, x1 = 1.05 } = {}) {
  const { ctx, W } = st, r = createRng(semilla); ctx.lineCap = "round";
  for (let i = 0; i < n; i++) { const x = W * lerp(x0, x1, r()), b = y + r() * 16;
    for (let j = 0; j < 6; j++) { const a = (r() - .5) * 1.3 + Math.sin(t * 1.3 + x * .01) * .07, l = alto * (.4 + r() * .7); ctx.strokeStyle = r() > .7 ? p.pasto2 : p.pasto; ctx.lineWidth = alto * .05 + 1;
      ctx.beginPath(); ctx.moveTo(x + j * 5 - 12, b); ctx.quadraticCurveTo(x + j * 5 + a * l * .3, b - l * .6, x + j * 5 + a * l, b - l); ctx.stroke(); } }
}
export function lluvia(st, t, a = .3) {
  const { ctx, W, H } = st, r = createRng(4); ctx.strokeStyle = "#B9C6FF"; ctx.lineWidth = 2; ctx.globalAlpha = a; ctx.beginPath();
  for (let i = 0; i < 130; i++) { const v = 1300 + r() * 700, x = r() * W * 1.2, y = (r() * H + t * v) % (H + 100) - 50; ctx.moveTo(x - y * .12, y); ctx.lineTo(x - y * .12 - 5, y + 42); } ctx.stroke(); ctx.globalAlpha = 1;
}
// Capa final: viñeta, grano y fundido a oscuro. Va antes de los subtítulos.
let grano = null;
export function acabado(st, t, { vin = .62, fundido = 0 } = {}) {
  const { ctx, W, H } = st, g = ctx.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .35, W / 2, H * .47, Math.max(W, H) * .66);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(3,2,10,${vin})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!grano) { grano = document.createElement("canvas"); grano.width = grano.height = 256; const x = grano.getContext("2d"), d = x.createImageData(256, 256), r = createRng(99);
    for (let i = 0; i < d.data.length; i += 4) { const v = r() > .5 ? 255 : 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = r() * 13; } x.putImageData(d, 0, 0); }
  const f = Math.floor(t * 12); ctx.save(); ctx.translate(-((f * 97) % 256), -((f * 57) % 256)); ctx.fillStyle = ctx.createPattern(grano, "repeat"); ctx.fillRect(0, 0, W + 256, H + 256); ctx.restore();
  if (fundido > 0) { ctx.fillStyle = `rgba(4,3,12,${fundido})`; ctx.fillRect(0, 0, W, H); }
}
export const corte = (t, a, b, d = .28) => 1 - smoothstep(a, a + d, t) * (1 - smoothstep(b - d, b, t));

/* ---------- criatura articulada (de perfil, mira a la derecha) ---------- */
// Un ciclo completo de pasos avanza ZANCADA*h: usa fase = distancia / (ZANCADA*h) para que los pies no patinen.
export const ZANCADA = .56;
export const HUESO = { piel: "#A5A29C", piel2: "#77757A", tela: "#5A3B2E", tela2: "#3B2622", manta: "#7B3F34", manta2: "#54292B", franja: "#C99A4A", sombrero: "#3E302E", sombrero2: "#2A2022", costal: "#8E744C", costal2: "#66502F", ojo: "#FFB347" };
export function criatura(c, o) {
  const { x, y, h, t = 0, fase = 0, dir = 1, agacha = 0, brazo = null, costal = true, sombrero = true, col = HUESO, ojo = 1, mano = 0 } = o;
  c.save(); c.translate(x, y); c.scale(dir, 1);
  const s = .14 * h, bob = Math.cos(fase * 2 * TAU) * h * .008;
  const pie = (q) => { q = ((q % 1) + 1) % 1; if (agacha > .5) return null; return q < .5 ? [lerp(s, -s, q * 2), 0, 0] : [lerp(-s, s, smoothstep(0, 1, (q - .5) * 2)), -Math.sin((q - .5) * TAU) * h * .06, Math.sin((q - .5) * TAU) * .5]; };
  const cad = [lerp(0, -.12 * h, agacha), lerp(-.47 * h, -.2 * h, agacha) + bob];
  const inc = lerp(.32, .95, agacha) + Math.sin(t * 1.1) * .012, L = .35 * h, hom = [cad[0] + Math.sin(inc) * L, cad[1] - Math.cos(inc) * L];
  const pierna = (q, a, b, ta, tb) => { const f = pie(q) || [q ? .02 * h : .14 * h, 0, 0], [px, py] = f, ty = py - h * .03;
    const [rx, ry] = articula(cad[0], cad[1], px, ty, .25 * h, .25 * h, -1);
    tramo(c, rx, ry, px, ty, h * .017, h * .011, a, b); tramo(c, cad[0], cad[1], rx, ry, h * .04, h * .03, ta, tb);
    poli(c, [[rx - h * .03, ry + h * .02], [rx - h * .012, ry + h * .055], [rx + h * .002, ry + h * .03], [rx + h * .02, ry + h * .06], [rx + h * .032, ry + h * .01], [rx, ry - h * .03]], ta);
    c.save(); c.translate(px, ty); c.rotate(f[2]); poli(c, [[-h * .022, -h * .008], [h * .015, -h * .014], [h * .075, h * .018], [h * .078, h * .03], [-h * .024, h * .03]], a); c.restore(); };
  const manoDib = (mx, my, ang, a) => { c.save(); c.translate(mx, my); c.rotate(ang); c.fillStyle = a; c.beginPath(); c.ellipse(h * .012, 0, h * .024, h * .015, 0, 0, TAU); c.fill();
    c.strokeStyle = a; c.lineWidth = h * .0085; c.lineCap = "round"; c.lineJoin = "round"; for (let i = 0; i < 4; i++) { const b = (i - 1.5) * .28, k = .5 + .35 * Math.sin(t * 2 + i) * .4 - mano * .5; c.beginPath(); c.moveTo(h * .026, (i - 1.5) * h * .008); const ax = h * .026 + Math.cos(b) * h * .036, ay = (i - 1.5) * h * .008 + Math.sin(b) * h * .036; c.lineTo(ax, ay); c.lineTo(ax + Math.cos(b + k) * h * .034, ay + Math.sin(b + k) * h * .034); c.stroke(); } c.restore(); };
  const brz = (dx, obj, a, b) => { const hx = hom[0] + dx, hy = hom[1] + h * .03, [cx, cy] = articula(hx, hy, obj[0], obj[1], .2 * h, .2 * h, 1);
    tramo(c, hx, hy, cx, cy, h * .024, h * .016, a, b); tramo(c, cx, cy, obj[0], obj[1], h * .016, h * .011, a, b); c.fillStyle = b; c.beginPath(); c.arc(cx, cy, h * .012, 0, TAU); c.fill();
    manoDib(obj[0], obj[1], Math.atan2(obj[1] - cy, obj[0] - cx), a); };
  const bal = Math.sin(fase * TAU) * .09 * h;
  // costal al hombro (detrás del cuerpo)
  if (costal && agacha < .5) { const kx = hom[0] - h * .23, ky = hom[1] + h * .15 + bob, w = Math.sin(fase * 2 * TAU + .6) * .035;
    c.save(); c.translate(hom[0] - h * .02, hom[1]); c.rotate(w); c.translate(-hom[0] + h * .02, -hom[1]);
    c.fillStyle = col.costal; c.beginPath(); c.moveTo(hom[0] - h * .01, hom[1] - h * .035); c.bezierCurveTo(kx + h * .02, ky - h * .24, kx - h * .16, ky - h * .1, kx - h * .135, ky + h * .07); c.bezierCurveTo(kx - h * .1, ky + h * .2, kx + h * .12, ky + h * .19, kx + h * .15, ky + h * .03); c.quadraticCurveTo(kx + h * .17, ky - h * .09, hom[0] + h * .03, hom[1] + h * .01); c.fill();
    c.fillStyle = col.costal2; c.beginPath(); c.moveTo(kx - h * .13, ky + h * .08); c.bezierCurveTo(kx - h * .1, ky + h * .2, kx + h * .12, ky + h * .19, kx + h * .15, ky + h * .03); c.quadraticCurveTo(kx + h * .03, ky + h * .12, kx - h * .13, ky + h * .08); c.fill();
    c.fillStyle = "#A98E62"; c.fillRect(kx - h * .07, ky - h * .05, h * .07, h * .06); c.strokeStyle = "#3A2A1C"; c.lineWidth = h * .0035; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(kx - h * .066 + i * h * .012, ky - h * .056); c.lineTo(kx - h * .066 + i * h * .012, ky - h * .042); c.moveTo(kx - h * .066 + i * h * .012, ky + h * .003); c.lineTo(kx - h * .066 + i * h * .012, ky + h * .017); } c.stroke();
    tramo(c, kx + h * .02, ky - h * .1, kx - h * .035, ky - h * .2, h * .009, h * .009, "#E6DCC2", "#B9AD8E"); c.fillStyle = "#E6DCC2"; for (const q of [-1, 1]) { c.beginPath(); c.arc(kx - h * .037 + q * h * .009, ky - h * .207 - q * h * .004, h * .012, 0, TAU); c.fill(); }
    c.restore(); }
  const b2 = brazo || (agacha > .5 ? [h * .25, -h * .06 + Math.sin(t * 3) * h * .012] : [hom[0] + h * .14 - bal, hom[1] + h * .335]);
  brz(-h * .012, agacha > .5 ? [h * .2, -h * .03] : [hom[0] + h * .1 + bal, hom[1] + h * .34], col.piel2, "#5B5960");
  pierna(fase + .5, col.piel2, "#5B5960", col.tela2, "#2A1B1B"); pierna(fase, col.piel, col.piel2, col.tela, col.tela2);
  // torso con manta raída
  tramo(c, cad[0], cad[1], hom[0], hom[1], h * .045, h * .055, col.tela2, "#2A1B1B");
  const ux = Math.sin(inc), uy = -Math.cos(inc), px = -uy, py = ux, P = (k, q) => [cad[0] + ux * L * k + px * h * q, cad[1] + uy * L * k + py * h * q], v = Math.sin(t * 1.6 + fase * TAU) * .008;
  poli(c, [P(1.13, -.03), P(1.1, .05), P(.75, .1), P(.32, .105 + v), P(.36, .07), P(.2, .06 + v), P(.27, .025), P(.12, 0 + v), P(.24, -.035), P(.14, -.075 + v), P(.35, -.085), P(.8, -.085)], col.manta);
  poli(c, [P(1.12, -.03), P(.8, -.085), P(.35, -.085), P(.14, -.075 + v), P(.24, -.035), P(.6, -.02)], col.manta2);
  for (const k of [.42, .5, .88]) poli(c, [P(k, -.084), P(k + .035, -.086), P(k + .035, .1 - (k > .8 ? .022 : 0)), P(k, .102 - (k > .8 ? .022 : 0))], col.franja);
  brz(h * .012, b2, col.piel, col.piel2);
  // cabeza
  const cb = [hom[0] + h * lerp(.075, .09, agacha), hom[1] - h * lerp(.075, .02, agacha) + Math.sin(t * 1.3) * h * .003];
  tramo(c, hom[0], hom[1] - h * .01, cb[0], cb[1], h * .024, h * .02, col.piel2, "#5B5960");
  c.save(); c.translate(cb[0], cb[1]); c.rotate(lerp(.02, .35, agacha) + Math.sin(t * .8) * .02); const e = h * .1;
  c.strokeStyle = "#2B2428"; c.lineWidth = e * .06; c.lineCap = "round"; for (let i = 0; i < 6; i++) { const q = -.42 + i * .1; c.beginPath(); c.moveTo(q * e, -e * .2); c.quadraticCurveTo((q - .12) * e, e * .4, (q - .05 + Math.sin(t + i) * .05) * e, e * (.75 + (i % 3) * .16)); c.stroke(); }
  poli(c, [[-.38, -.55], [.3, -.6], [.42, -.28], [.4, -.12], [.72, .12], [.5, .2], [.52, .3], [.44, .34], [.5, .44], [.36, .8], [.18, .86], [-.02, .5], [-.34, .3]].map(([a, b]) => [a * e, b * e]), col.piel);
  poli(c, [[-.38, -.55], [-.05, -.55], [.08, .1], [.2, .4], [.18, .86], [-.02, .5], [-.34, .3]].map(([a, b]) => [a * e, b * e]), col.piel2);
  c.fillStyle = "#1A1418"; c.beginPath(); c.ellipse(e * .26, -e * .1, e * .16, e * .13, .2, 0, TAU); c.fill();
  if (ojo) { const g = c.createRadialGradient(e * .29, -e * .09, 0, e * .29, -e * .09, e * .3); g.addColorStop(0, withAlpha(col.ojo, .75 * ojo)); g.addColorStop(1, withAlpha(col.ojo, 0)); c.fillStyle = g; c.fillRect(-e * .1, -e * .5, e * .8, e * .8); c.fillStyle = col.ojo; c.beginPath(); c.arc(e * .29, -e * .09, e * .05, 0, TAU); c.fill(); }
  c.strokeStyle = "#1A1418"; c.lineWidth = e * .035; c.beginPath(); c.moveTo(e * .5, e * .32); c.lineTo(e * .3, e * .36); c.stroke();
  if (o.silba) for (let i = 0; i < 3; i++) { const k = (t * .9 + i / 3) % 1; c.globalAlpha = (1 - k) * .7; c.strokeStyle = "#F4EFE0"; c.lineWidth = e * .03; c.beginPath(); c.arc(e * .6, e * .32, e * (.2 + k * 1.1), -.6, .6); c.stroke(); } c.globalAlpha = 1;
  if (sombrero) { poli(c, [[-.5, -.5], [-.36, -1.2], [-.05, -1.42], [.16, -1.36], [.36, -1.05], [.42, -.5]].map(([a, b]) => [a * e, b * e]), col.sombrero); poli(c, [[-.5, -.5], [-.36, -1.2], [-.05, -1.42], [-.1, -.5]].map(([a, b]) => [a * e, b * e]), col.sombrero2);
    c.fillStyle = "#6E2A2C"; c.fillRect(-e * .49, -e * .68, e * .9, e * .13); c.fillStyle = col.sombrero2; c.beginPath(); c.moveTo(-e * 1.15, -e * .32); c.quadraticCurveTo(-e * .5, -e * .72, 0, -e * .6); c.quadraticCurveTo(e * .6, -e * .7, e * 1.2, -e * .42); c.quadraticCurveTo(e * .5, -e * .38, 0, -e * .38); c.quadraticCurveTo(-e * .6, -e * .4, -e * 1.15, -e * .32); c.fill(); }
  c.restore(); c.restore();
}
// Retrato de frente para la ficha. x,y = centro de la cara, e = tamaño.
export function retrato(c, x, y, e, t, col = HUESO) {
  c.save(); c.translate(x, y); const m = (a) => a.map(([q, w]) => [q * e, w * e]), par = smoothstep(.96, 1, Math.sin(t * 1.4));
  poli(c, m([[-1.9, 2.6], [-1.6, 1.35], [-.5, .95], [.5, .95], [1.6, 1.35], [1.9, 2.6]]), col.manta); poli(c, m([[-1.9, 2.6], [-1.6, 1.35], [-.5, .95], [-.2, 1.6], [-.3, 2.6]]), col.manta2);
  for (const q of [1.75, 2.05]) poli(c, m([[-1.8, q], [0, q + .28], [1.8, q], [1.8, q + .1], [0, q + .38], [-1.8, q + .1]]), col.franja);
  poli(c, m([[-.32, .6], [.32, .6], [.4, 1.15], [0, 1.45], [-.4, 1.15]]), col.piel2);
  c.strokeStyle = "#2B2428"; c.lineWidth = e * .07; c.lineCap = "round"; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(s * e * (.55 + i * .05), -e * .4); c.quadraticCurveTo(s * e * (.8 + i * .04), e * .4, s * e * (.62 + i * .06) + Math.sin(t + i) * 4, e * (.95 + (i % 3) * .2)); c.stroke(); }
  poli(c, m([[-.66, -.6], [.66, -.6], [.62, .05], [.42, .62], [.16, 1.04], [-.16, 1.04], [-.42, .62], [-.62, .05]]), col.piel); poli(c, m([[-.66, -.6], [0, -.6], [-.08, .3], [-.1, 1.04], [-.16, 1.04], [-.42, .62], [-.62, .05]]), col.piel2);
  poli(c, m([[-.62, .05], [-.3, .28], [-.24, .62], [-.42, .62]]), "#5B5960"); poli(c, m([[.62, .05], [.32, .28], [.26, .62], [.42, .62]]), col.piel2);
  for (const s of [-1, 1]) { c.fillStyle = "#171116"; c.beginPath(); c.ellipse(s * e * .28, -e * .1, e * .21, e * .17, s * .15, 0, TAU); c.fill(); if (par < .5) { const g = c.createRadialGradient(s * e * .27, -e * .08, 0, s * e * .27, -e * .08, e * .26); g.addColorStop(0, withAlpha(col.ojo, .7)); g.addColorStop(1, withAlpha(col.ojo, 0)); c.fillStyle = g; c.fillRect(s * e * .27 - e * .3, -e * .4, e * .6, e * .6); c.fillStyle = col.ojo; c.beginPath(); c.arc(s * e * .27, -e * .08, e * .05, 0, TAU); c.fill(); } }
  poli(c, m([[-.07, .05], [.07, .05], [.12, .36], [0, .43], [-.12, .36]]), "#5B5960"); c.strokeStyle = "#171116"; c.lineWidth = e * .035; c.beginPath(); c.moveTo(-e * .22, e * .66); c.quadraticCurveTo(0, e * .59, e * .22, e * .66); for (let i = -3; i <= 3; i++) { c.moveTo(i * e * .06, e * .57); c.lineTo(i * e * .06, e * .7); } c.stroke();
  poli(c, m([[-.72, -.55], [-.5, -1.55], [-.12, -1.8], [.2, -1.76], [.52, -1.5], [.72, -.55]]), col.sombrero); poli(c, m([[-.72, -.55], [-.5, -1.55], [-.12, -1.8], [-.2, -.55]]), col.sombrero2); poli(c, m([[-.7, -.86], [.68, -.86], [.71, -.62], [-.72, -.62]]), "#6E2A2C");
  c.fillStyle = col.sombrero2; c.beginPath(); c.ellipse(0, -e * .5, e * 1.6, e * .24, 0, 0, TAU); c.fill(); c.fillStyle = "rgba(10,6,14,.35)"; c.beginPath(); c.ellipse(0, -e * .32, e * .66, e * .16, 0, 0, TAU); c.fill(); c.restore();
}

/* ---------- personas (cabeza grande, contorno negro) ---------- */
// gesto: "calma" | "susto" | "duerme" | "triste" | "habla". manoA / manoB: [dx, dy] en alturas desde el hombro. cabello: "corto" | "trenzas" | "canas" | null
export function persona(c, o) {
  const { x, y, h, t = 0, dir = 1, piel = "#A86B45", ropa = "#EDE3CC", pantalon = "#5B4636", sombrero = null, cabello = "corto", bigote = false, falda = false, rebozo = null, gesto = "calma", fase = null, manoA = null, manoB = null, linea = "#17121A", semilla = 0, mira = 0 } = o;
  c.save(); c.translate(x, y); c.scale(dir, 1); const g = h * .013, br = Math.sin(t * 2 + semilla) * h * .004, w = fase == null ? 0 : Math.sin(fase * TAU);
  c.lineJoin = c.lineCap = "round"; const trazo = (f) => { c.beginPath(); f(); c.fill(); c.lineWidth = g; c.strokeStyle = linea; c.stroke(); };
  const linea2 = (a, b, q, l, gr, col) => { for (const [ww, cc] of [[gr + g * 1.6, linea], [gr, col]]) { c.strokeStyle = cc; c.lineWidth = ww; c.beginPath(); c.moveTo(a, b); c.lineTo(q, l); c.stroke(); } };
  if (!falda) for (const s of [-1, 1]) { const f = s * w * h * .08; linea2(s * h * .04, -h * .24, s * h * .04 + f, -h * .035, h * .055, pantalon); c.fillStyle = "#2B1E1A"; trazo(() => c.ellipse(s * h * .04 + f + h * .02, -h * .015, h * .05, h * .022, 0, 0, TAU)); }
  const brazo = (m, s) => { const sx = s * h * .075, sy = -h * .5 + br, q = m || [s * .03 + (s > 0 ? -w : w) * .06, .2]; linea2(sx, sy, sx + q[0] * h, sy + q[1] * h, h * .05, ropa); c.fillStyle = piel; trazo(() => c.arc(sx + q[0] * h, sy + q[1] * h, h * .03, 0, TAU)); };
  brazo(manoA, -1);
  c.fillStyle = ropa; trazo(() => { if (falda) { c.moveTo(-h * .08, -h * .54 + br); c.lineTo(h * .08, -h * .54 + br); c.lineTo(h * .17, -h * .02); c.lineTo(-h * .17, -h * .02); c.closePath(); } else c.roundRect(-h * .115, -h * .55 + br, h * .23, h * .33, h * .05); });
  if (falda) { c.fillStyle = pantalon; trazo(() => { c.moveTo(-h * .115, -h * .32); c.lineTo(h * .115, -h * .32); c.lineTo(h * .17, -h * .02); c.lineTo(-h * .17, -h * .02); c.closePath(); }); }
  else { c.fillStyle = "rgba(0,0,0,.14)"; c.fillRect(-h * .108, -h * .53 + br, h * .07, h * .3); }
  brazo(manoB, 1);
  const cy = -h * .735 + br, R = h * .185;
  if (cabello === "trenzas") for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { c.fillStyle = "#1C1518"; c.beginPath(); c.arc(s * R * .95, cy + R * (.35 + i * .3), R * .17, 0, TAU); c.fill(); }
  if (rebozo) { c.fillStyle = rebozo; trazo(() => { c.arc(0, cy - R * .05, R * 1.16, Math.PI * .95, Math.PI * 2.05); c.lineTo(h * .15, -h * .36); c.lineTo(-h * .15, -h * .36); c.closePath(); }); }
  c.fillStyle = piel; trazo(() => c.arc(0, cy, R, 0, TAU)); c.fillStyle = "rgba(0,0,0,.1)"; c.beginPath(); c.arc(0, cy, R - g * .5, Math.PI * .6, Math.PI * 1.4); c.fill();
  if (cabello && !rebozo) { c.fillStyle = cabello === "canas" ? "#CFCBC4" : "#1C1518"; c.beginPath(); c.arc(0, cy, R * 1.03, Math.PI * 1.02, -Math.PI * .02); c.quadraticCurveTo(R * .3, cy - R * .45, 0, cy - R * .42); c.quadraticCurveTo(-R * .6, cy - R * .4, -R * 1.02, cy); c.fill(); }
  const ex = R * (.22 + mira * .12), par = gesto === "duerme" || Math.sin(t * 1.1 + semilla * 2.3) > .985;
  for (const s of [-1, 1]) { const q = ex + s * R * .34, ey = cy + R * .06; c.fillStyle = c.strokeStyle = linea; c.lineWidth = g * .9;
    if (par) { c.beginPath(); c.arc(q, ey, R * .11, .2, Math.PI - .2); c.stroke(); }
    else if (gesto === "susto") { c.fillStyle = "#fff"; trazo(() => c.arc(q, ey, R * .21, 0, TAU)); c.fillStyle = linea; c.beginPath(); c.arc(q + R * .05, ey, R * .075, 0, TAU); c.fill(); }
    else { c.beginPath(); c.ellipse(q, ey, R * .075, R * .12, 0, 0, TAU); c.fill(); }
    if (gesto === "susto" || gesto === "triste") { c.lineWidth = g; c.beginPath(); c.moveTo(q - R * .14, ey - R * (.3 - (s < 0 ? .12 : 0)) - (gesto === "susto" ? R * .1 : 0)); c.lineTo(q + R * .14, ey - R * (.3 - (s > 0 ? .12 : 0)) - (gesto === "susto" ? R * .1 : 0)); c.stroke(); } }
  c.lineWidth = g; c.strokeStyle = linea; const by = cy + R * .52;
  if (gesto === "susto" || gesto === "habla") { const k = gesto === "susto" ? 1 : .35 + .65 * Math.abs(noise2D(t * 7, semilla, 5)); c.fillStyle = "#4A1520"; trazo(() => c.ellipse(ex, by, R * .12, R * .17 * k, 0, 0, TAU)); }
  else { c.beginPath(); gesto === "triste" ? c.arc(ex, by + R * .12, R * .16, Math.PI * 1.2, Math.PI * 1.8) : (c.moveTo(ex - R * .13, by), c.lineTo(ex + R * .13, by)); c.stroke(); }
  if (bigote) { c.fillStyle = cabello === "canas" ? "#CFCBC4" : "#1C1518"; c.beginPath(); c.ellipse(ex - R * .15, by - R * .13, R * .2, R * .08, -.25, 0, TAU); c.ellipse(ex + R * .15, by - R * .13, R * .2, R * .08, .25, 0, TAU); c.fill(); }
  if (sombrero) { c.fillStyle = sombrero; trazo(() => { c.moveTo(-R * .72, cy - R * .55); c.quadraticCurveTo(-R * .6, cy - R * 1.5, 0, cy - R * 1.45); c.quadraticCurveTo(R * .6, cy - R * 1.5, R * .72, cy - R * .55); }); trazo(() => c.ellipse(0, cy - R * .56, R * 1.6, R * .24, 0, 0, TAU)); c.fillStyle = "rgba(60,30,20,.55)"; c.fillRect(-R * .68, cy - R * .86, R * 1.36, R * .13); }
  c.restore();
}
// Animal sencillo: "vaca" | "perro"
export function animal(c, { tipo = "vaca", x, y, h, t = 0, dir = 1, col = "#D8CBB4", mancha = "#6B4632", linea = "#17121A", alerta = 0 }) {
  c.save(); c.translate(x, y); c.scale(dir, 1); const g = h * .02, P = tipo === "perro"; c.lineJoin = c.lineCap = "round"; c.strokeStyle = linea;
  const tz = (f, k) => { c.fillStyle = k; c.beginPath(); f(); c.fill(); c.lineWidth = g; c.stroke(); };
  for (const [a, k] of [[-.42, mancha], [.3, mancha], [-.55, col], [.44, col]]) tz(() => c.roundRect(a * h, -h * .4, h * .1, h * .4, h * .03), k);
  c.lineWidth = h * .05; c.beginPath(); c.moveTo(-h * .58, -h * .7); P ? c.quadraticCurveTo(-h * .8, -h * .8, -h * .76, -h * (1 + .06 * Math.sin(t * 9))) : c.quadraticCurveTo(-h * .72, -h * .6, -h * (.68 + .04 * Math.sin(t * 2)), -h * .25); c.stroke();
  tz(() => c.roundRect(-h * .62, -h * .8, h * 1.2, h * .46, h * .18), col); c.fillStyle = mancha; c.beginPath(); c.ellipse(-h * .2, -h * .66, h * .2, h * .11, .2, 0, TAU); c.ellipse(h * .3, -h * .6, h * .12, h * .1, 0, 0, TAU); c.fill();
  c.translate(h * .62, -h * (.78 + alerta * .14) + Math.sin(t * 1.5) * h * .01);
  if (!P) for (const s of [-1, 1]) { c.strokeStyle = linea; c.lineWidth = h * .05; c.beginPath(); c.moveTo(s * h * .1, -h * .12); c.quadraticCurveTo(s * h * .28, -h * .2, s * h * .2, -h * .34); c.stroke(); c.strokeStyle = "#E9DFC6"; c.lineWidth = h * .025; c.stroke(); c.strokeStyle = linea; }
  tz(() => c.roundRect(-h * .15, -h * .17, h * .36, h * .3, h * .1), col); tz(() => c.roundRect(h * .1, -h * .04, h * .2, h * .19, h * .07), P ? col : "#C99B8C"); tz(() => c.ellipse(-h * .12, P ? 0 : -h * .08, h * .06, h * (P ? .15 : .06), P ? .3 : -.4, 0, TAU), mancha);
  c.fillStyle = linea; c.beginPath(); c.arc(h * .06, -h * .06, h * .026, 0, TAU); c.fill(); if (P) { c.beginPath(); c.arc(h * .29, 0, h * .035, 0, TAU); c.fill(); } c.restore();
}
export function fogata(c, x, y, s, t) {
  const g = c.createRadialGradient(x, y - s * .3, 0, x, y - s * .3, s * 4.2); g.addColorStop(0, `rgba(255,160,60,${.42 + .06 * Math.sin(t * 11)})`); g.addColorStop(1, "rgba(255,120,40,0)"); c.fillStyle = g; c.fillRect(x - s * 4.2, y - s * 4.5, s * 8.4, s * 8.4);
  for (const [k, col] of [[1, "#E2562B"], [.7, "#F6A13A"], [.38, "#FFE59A"]]) { const v = noise2D(t * 3, k * 9, 2) * s * .22; c.fillStyle = col; c.beginPath(); c.moveTo(x - s * .48 * k, y); c.quadraticCurveTo(x - s * .6 * k, y - s * .55 * k, x + v, y - s * (1.25 + .15 * Math.sin(t * 8 + k * 5)) * k); c.quadraticCurveTo(x + s * .62 * k, y - s * .5 * k, x + s * .48 * k, y); c.fill(); }
  tramo(c, x - s * .6, y + s * .1, x + s * .55, y - s * .04, s * .1, s * .08, "#4A2E20", "#2F1C15"); tramo(c, x + s * .6, y + s * .12, x - s * .5, y - s * .02, s * .1, s * .08, "#5B3A27", "#2F1C15");
  c.fillStyle = "#FFC46B"; for (let i = 0; i < 9; i++) { const k = (t * .4 + i * .113) % 1; c.globalAlpha = 1 - k; c.beginPath(); c.arc(x + Math.sin(i * 7 + t * 2) * s * (.3 + k), y - s * (.8 + k * 3), s * .035, 0, TAU); c.fill(); } c.globalAlpha = 1;
}
// Casa por fuera: techo "teja" o "palma". x,y = esquina inferior izquierda; w = ancho.
export function casa(c, x, y, w, { techo = "teja", muro = "#E8DCC0", zoclo = "#2F6E8F", luz = 0, t = 0 } = {}) {
  const h = w * .5; c.fillStyle = muro; c.fillRect(x, y - h, w, h); c.fillStyle = zoclo; c.fillRect(x, y - h * .3, w, h * .3); c.fillStyle = "rgba(0,0,0,.12)"; c.fillRect(x, y - h, w, h * .12);
  c.fillStyle = "#3A261C"; c.fillRect(x + w * .14, y - h * .72, w * .2, h * .72); const L = `rgba(255,205,110,${luz * (.9 + .08 * Math.sin(t * 9))})`; c.fillStyle = "#1A1420"; c.fillRect(x + w * .56, y - h * .68, w * .24, h * .32); c.fillStyle = L; c.fillRect(x + w * .56, y - h * .68, w * .24, h * .32); c.strokeStyle = "#3A261C"; c.lineWidth = w * .014; c.strokeRect(x + w * .56, y - h * .68, w * .24, h * .32); c.beginPath(); for (let i = 1; i < 5; i++) { c.moveTo(x + w * (.56 + i * .048), y - h * .68); c.lineTo(x + w * (.56 + i * .048), y - h * .36); } c.stroke();
  const f = techo === "teja" ? 5 : 6; for (let j = f - 1; j >= 0; j--) { const yy = y - h - j * h * .1, m = w * (.08 - j * .035); if (techo === "teja") { for (let i = 0; i < 17; i++) { const q = (w + 2 * m) / 17; c.fillStyle = (i + j) % 2 ? "#A8492F" : "#8C3A28"; c.beginPath(); c.roundRect(x - m + i * q, yy - h * .1, q * .96, h * .15, q * .4); c.fill(); } } else { c.fillStyle = j % 2 ? "#B89A4F" : "#9C7F3C"; c.beginPath(); c.moveTo(x - m, yy); const r = createRng(j + 3); for (let i = 0; i <= 40; i++) c.lineTo(x - m + (w + 2 * m) * i / 40, yy + r() * h * .08 * (i % 2 ? 1 : .2)); c.lineTo(x + w + m * .4, yy - h * .13); c.lineTo(x - m * .4, yy - h * .13); c.fill(); } }
}
// Cuarto por dentro (de noche si noche = 1). objetos(ctx) se dibuja sobre el muro; piso = y del suelo.
export function cuarto(st, t, { piso, noche = 1, muro = "#E4DAC4", zoclo = "#2D6C92", ventana = null, objetos = null } = {}) {
  const { ctx: c, W, H } = st, alto = piso - H * .5; c.fillStyle = "#3A281B"; c.fillRect(-W, -H, W * 3, H * 3); c.strokeStyle = "#2A1C13"; c.lineWidth = 10; for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(W / 2 + i * W * .1, alto); c.lineTo(W / 2 + i * W * .26, -H * .1); c.stroke(); }
  c.fillStyle = muro; c.fillRect(-W, alto, W * 3, piso - alto); c.fillStyle = zoclo; c.fillRect(-W, piso - (piso - alto) * .3, W * 3, (piso - alto) * .3); c.fillStyle = "#4A3222"; c.fillRect(-W, alto - 26, W * 3, 30);
  const g = c.createLinearGradient(0, piso, 0, H); g.addColorStop(0, "#6B4A30"); g.addColorStop(1, "#38261A"); c.fillStyle = g; c.fillRect(-W, piso, W * 3, H * 2);
  if (ventana) { const { x, y, w, h, fondo } = ventana; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = "#0B1038"; c.fillRect(x, y, w, h); if (fondo) fondo(c); c.restore(); c.strokeStyle = "#3A261C"; c.lineWidth = 16; c.strokeRect(x, y, w, h); }
  if (objetos) objetos(c); if (noche) { c.fillStyle = `rgba(9,10,42,${.58 * noche})`; c.fillRect(-W, -H, W * 3, H * 3); }
}

/* ---------- pergamino (el pasado, contado con siluetas) ---------- */
export const TINTA = "#2E1B12";
export function pergamino(st, t, fn) {
  const { ctx: c, W, H, isPortrait: v } = st, m = v ? W * .06 : W * .11, x0 = m, x1 = W - m, y0 = v ? H * .1 : H * .07, y1 = v ? H * .74 : H * .8;
  c.fillStyle = "#1A0F0B"; c.fillRect(0, 0, W, H); const palo = (a, b, d, e) => tramo(c, a, b, d, e, 13, 13, "#4A3222", "#2F1E15"); palo(x0 - 34, y0 - 60, x1 + 34, y0 - 40); palo(x0 - 34, y1 + 44, x1 + 34, y1 + 62); palo(x0 - 26, y0 - 80, x0 - 30, y1 + 84); palo(x1 + 26, y0 - 80, x1 + 30, y1 + 84);
  c.strokeStyle = "#BFA886"; c.lineWidth = 3; const N = v ? 4 : 7, b = [];
  for (let i = 0; i < N; i++) b.push([lerp(x0, x1, i / N), y0, 0, 1, (x1 - x0) / N]); for (let i = 0; i < 5; i++) b.push([x1, lerp(y0, y1, i / 5), -1, 0, (y1 - y0) / 5]); for (let i = 0; i < N; i++) b.push([lerp(x1, x0, i / N), y1, 0, -1, (x1 - x0) / N]); for (let i = 0; i < 5; i++) b.push([x0, lerp(y1, y0, i / 5), 1, 0, (y1 - y0) / 5]);
  c.beginPath(); for (const [x, y, nx, ny] of b) { c.moveTo(x, y); c.lineTo(x - nx * 52 - (x === x0 ? 24 : x === x1 ? -24 : 0), y - ny * 52); } c.stroke();
  const piel = () => { c.beginPath(); c.moveTo(b[0][0], b[0][1]); b.forEach(([x, y, nx, ny], i) => { const [q, w] = b[(i + 1) % b.length], k = 26 + 8 * Math.sin(i * 3 + t * .5); c.quadraticCurveTo((x + q) / 2 + nx * k * 1.4, (y + w) / 2 + ny * k * 1.4, q, w); }); c.closePath(); };
  piel(); const g = c.createRadialGradient(W / 2, (y0 + y1) / 2, 60, W / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) * .62); g.addColorStop(0, "#E3C78C"); g.addColorStop(.65, "#CBA768"); g.addColorStop(1, "#94703F"); c.fillStyle = g; c.fill();
  c.save(); piel(); c.clip(); const r = createRng(21); for (let i = 0; i < 26; i++) { c.globalAlpha = .1 + r() * .1; c.fillStyle = "#7A5429"; c.beginPath(); c.ellipse(lerp(x0, x1, r()), lerp(y0, y1, r()), 12 + r() * 26, 22 + r() * 56, r() * 3, 0, TAU); c.fill(); } c.globalAlpha = 1;
  fn(c, { x0, x1, y0, y1, piso: lerp(y0, y1, .84), w: x1 - x0, h: y1 - y0 }); c.restore();
}
// Línea de suelo con matas; crece de izquierda a derecha con k de 0 a 1.
export function sueloTinta(c, x0, x1, y, k = 1) { const r = createRng(2); c.strokeStyle = TINTA; c.lineCap = "round"; c.lineWidth = 5; c.beginPath(); c.moveTo(x0, y); for (let x = x0; x <= lerp(x0, x1, k); x += 24) c.lineTo(x, y + Math.sin(x * .02) * 3); c.stroke(); c.lineWidth = 3; for (let x = x0 + 30; x < lerp(x0, x1, k); x += 50 + r() * 40) for (const a of [-.5, 0, .5]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + a * 22, y - 22 - r() * 12); c.stroke(); } }
export function chozaTinta(c, x, y, w) { c.fillStyle = TINTA; poli(c, [[x - w * .62, y - w * .42], [x - w * .36, y - w * .8], [x + w * .36, y - w * .8], [x + w * .62, y - w * .42]], TINTA); c.fillRect(x - w * .5, y - w * .44, w * .05, w * .44); c.fillRect(x + w * .45, y - w * .44, w * .05, w * .44); c.strokeStyle = "#CBA768"; c.lineWidth = 2.5; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x - w * .5, y - w * (.42 + i * .095)); c.lineTo(x + w * .5, y - w * (.42 + i * .095)); c.stroke(); } }

/* ---------- ficha del ser: nombre, medidor y retrato ---------- */
// u = segundos desde que entra. nivel de 0 a 1. retratoFn(ctx, {x,y,w,h}) dibuja dentro del marco.
export function ficha(st, u, { nombre, apodo, lugar, regla, nivel = .85, etiqueta = "NIVEL DE PELIGRO", veredicto = "MORTAL", retratoFn }) {
  const { ctx: c, W, H, isPortrait: v } = st, g = c.createRadialGradient(W / 2, H * .42, 50, W / 2, H * .42, H * .7); g.addColorStop(0, "#43163F"); g.addColorStop(1, "#15071C"); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const cuerda = (y, k) => { const l = W * .84 * k; c.strokeStyle = "#8A6A3E"; c.lineWidth = 11; c.lineCap = "round"; c.beginPath(); c.moveTo(W * .08, y); c.lineTo(W * .08 + l, y); c.stroke(); c.strokeStyle = "#D1AE73"; c.lineWidth = 3; c.beginPath(); for (let x = 0; x < l; x += 13) { c.moveTo(W * .08 + x, y + 4); c.lineTo(W * .08 + x + 7, y - 4); } c.stroke(); };
  const T = (s, x, y, size, o = {}) => st.drawText(s, x, y, { family: FUENTE, weight: 700, size, align: "center", baseline: "middle", maxWidth: v ? W * .8 : W * .42, ...o });
  const ent = (a) => smoothstep(a, a + .35, u), tx = v ? W / 2 : W * .3, F = v ? { x: W * .17, y: H * .29, w: W * .66, h: H * .335 } : { x: W * .56, y: H * .16, w: W * .32, h: H * .62 }, by = v ? H * .243 : H * .5, bw = v ? W * .66 : W * .4, bx = tx - bw / 2;
  cuerda(v ? H * .085 : H * .07, ent(0)); cuerda(v ? H * .762 : H * .93, ent(.2));
  T(nombre, tx, (v ? H * .135 : H * .27) + (1 - ent(.1)) * 24, v ? 118 : 120, { alpha: ent(.1), color: "#F2DDBE" }); T(apodo, tx, v ? H * .185 : H * .37, 42, { alpha: ent(.3), color: "#F0713A", weight: 600 }); T(etiqueta, tx, by - (v ? 40 : 48), 24, { family: MONO, weight: 500, alpha: ent(.45), color: "#F0713A", letterSpacing: 3 });
  const N = 20, k = Math.floor(smoothstep(.6, 2.2, u) * nivel * N + .001); c.globalAlpha = ent(.45); c.strokeStyle = "#F2E9DA"; c.lineWidth = 4; c.fillStyle = "#0A0410"; c.fillRect(bx, by - 18, bw, 36); c.strokeRect(bx, by - 18, bw, 36); for (let i = 0; i < k; i++) { c.fillStyle = i < 9 ? "#4FBF56" : i < 14 ? "#E3B52F" : "#D8343A"; c.fillRect(bx + 7 + i * (bw - 14) / N, by - 11, (bw - 14) / N - 4, 22); } c.globalAlpha = 1;
  if (u > 2.2) { const p = 1 + .25 * (1 - smoothstep(2.2, 2.45, u)); T(veredicto, tx, by + 42, 34 * p, { color: "#FF5A4D", alpha: ent(2.2) }); }
  c.save(); c.globalAlpha = ent(.35); c.translate(F.x + F.w / 2, F.y + F.h / 2 + (v ? 26 : 0)); c.scale(lerp(.92, 1, ent(.35)), lerp(.92, 1, ent(.35))); c.translate(-F.x - F.w / 2, -F.y - F.h / 2); c.save(); c.beginPath(); c.rect(F.x, F.y, F.w, F.h); c.clip(); retratoFn(c, F); c.restore(); c.strokeStyle = "#0C0512"; c.lineWidth = 16; c.strokeRect(F.x, F.y, F.w, F.h); c.strokeStyle = "#8A6A3E"; c.lineWidth = 3; c.strokeRect(F.x - 9, F.y - 9, F.w + 18, F.h + 18); c.restore();
  const esc = (s, a) => s.slice(0, Math.floor(clamp((u - a) * 26, 0, s.length))); const ly = v ? H * .668 : H * .66;
  T(esc(lugar, 1), tx, ly, 31, { family: MONO, weight: 500, color: "#F2A06A" }); T(esc(regla, 1.7), tx, ly + 46, 31, { family: MONO, weight: 500, color: "#F2A06A" });
}

/* ---------- subtítulos por palabra ---------- */
// palabras: [{text,start,end}] de ElevenLabs. Agrupa de 2 a 3; la dicha en blanco, la actual en rosa y la que falta en gris.
export function agrupar(palabras, max = 3) {
  const w = palabras.filter((q) => (q.type || "word") === "word" && !/^\[.*\]$/.test(q.text)), out = []; let g = [];
  w.forEach((q, i) => { g.push(q); const sig = w[i + 1]; if (g.length >= max || /[.,;:?!…»]$/.test(q.text) || !sig || sig.start - q.end > .45 || g.map((z) => z.text).join(" ").length > 17) { out.push(g); g = []; } });
  return out.map((q, i, a) => ({ palabras: q, start: q[0].start, end: Math.min(q[q.length - 1].end + .35, a[i + 1] ? a[i + 1][0].start : 1e9) }));
}
export function subtitulos(st, t, grupos, { y = st.isPortrait ? st.H * .805 : st.H * .895, size = st.isPortrait ? 78 : 66, acento = "#FF4F7B" } = {}) {
  const g = grupos.find((q) => t >= q.start && t < q.end); if (!g) return; const c = st.ctx, esp = size * .24; c.font = `700 ${size}px ${FUENTE}`; const a = g.palabras.map((p) => c.measureText(p.text).width), tot = a.reduce((x, z) => x + z, 0) + esp * (a.length - 1), esc = Math.min(1, st.safe.w / tot); let x = st.W / 2 - tot * esc / 2;
  const e = smoothstep(g.start, g.start + .1, t), yy = y + (1 - e) * 10;
  g.palabras.forEach((p, i) => { const col = t >= p.end && i < g.palabras.length - 1 ? "#FFFFFF" : t >= p.start - .03 ? (t > p.end + .12 ? "#FFFFFF" : acento) : "#A9A6AE"; st.drawText(p.text, x, yy, { family: FUENTE, weight: 700, size: size * esc, baseline: "middle", color: col, alpha: .3 + .7 * e, strokeColor: "#0A0710", strokeWidth: size * .2, shadowBlur: 14, role: "caption" }); x += (a[i] + esp) * esc; });
}
export function firma(st, texto = "Historias Perdidas") { st.drawText(texto, st.safe.left, st.H * (st.isPortrait ? .955 : .965), { family: FUENTE, weight: 600, size: 26, color: "#FFFFFF", alpha: .4, baseline: "middle", decorative: true }); }
