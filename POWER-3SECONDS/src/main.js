// POWER "THREE SECONDS": entry. Loads the pre-extracted media, builds the film, drives DOM type, and registers
// ONE paused GSAP timeline whose proxy tween calls P3.render(t) (every seek renders exactly that frame).
import { loadMedia } from "./media.js";
import { buildFilm } from "./film.js";

const P3 = window.P3;
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};

async function build() {
  await Promise.all([document.fonts.load("800 100px 'Montserrat'"), document.fonts.load("600 100px 'Montserrat'"), document.fonts.load("500 100px 'Montserrat'")]);
  await document.fonts.ready;
  const media = await loadMedia(["feedA", "feedB", "feedC", "feedD", "feedE", "feedF", "m1", "m2", "m3", "m4", "c1", "c2", "c3", "b1", "b2", "b3", "b4", "b5", "b6", "still"]);
  const film = await buildFilm(document.getElementById("gl"), media);
  const T = film.T;
  const $ = (id) => document.getElementById(id);
  const { clamp, prog, smooth, E } = P3;
  const lab = $("label"), labT = $("labelText");
  const endEl = { power: $("e-power"), live: $("e-live"), dot: $("e-dot"), dom: $("e-domain"), mail: $("e-mail") };
  const DOMAIN = "powerstudios.online";
  P3.on((t) => {
    film.frame(t);
    // creators / streamers / brands label (one word per quick shot)
    const L = t >= T.for && t < T.back ? (t < T.c2 ? ["CREATORS", T.creators] : t < T.c3 ? ["STREAMERS", T.streamers] : ["BRANDS", T.brands]) : null;
    if (L) {
      if (labT.textContent !== L[0]) labT.textContent = L[0];
      const u = clamp((t - L[1] + 0.05) / 0.28);
      P3.css(lab, "opacity", E.out(u).toFixed(3));
      P3.css(lab, "transform", `translateY(${((1 - E.out(u)) * 26).toFixed(1)}px)`);
    } else P3.css(lab, "opacity", "0");
    // end card type
    const end = t >= T.end;
    const a = (t0, d = 0.45) => (end ? E.out(clamp((t - t0) / d)) : 0);
    const pw = a(T.power - 0.02, 0.6);
    P3.css(endEl.power, "opacity", pw.toFixed(3));
    P3.css(endEl.power, "letterSpacing", `${(0.42 - 0.2 * pw).toFixed(3)}em`);
    const lv = a(T.now - 0.02, 0.35);
    P3.css(endEl.live, "opacity", lv.toFixed(3));
    P3.css(endEl.live, "transform", `translateY(${((1 - lv) * 14).toFixed(1)}px)`);
    const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.cos((t - T.now) * Math.PI * 2 / 1.1));
    P3.css(endEl.dot, "opacity", (t > T.now ? pulse : 1).toFixed(3));
    P3.css(endEl.dot, "boxShadow", `0 0 ${(10 + 18 * pulse).toFixed(0)}px rgba(227,23,55,${(0.5 + 0.4 * pulse).toFixed(2)})`);
    // domain types on with the VO ("powerstudios dot online")
    const n = end ? Math.round(clamp((t - T.domain + 0.04) / 1.0) * DOMAIN.length) : 0;
    const txt = DOMAIN.slice(0, n);
    if (endEl.dom._t !== txt) { endEl.dom._t = txt; endEl.dom.firstChild.textContent = txt; }
    P3.css(endEl.dom.lastChild, "opacity", end && t > T.domain - 0.1 && (n < DOMAIN.length || Math.floor((t - T.domain) * 2.2) % 2 === 0) && t < T.domain + 2.6 ? "1" : "0");
    const m = a(T.domain + 1.15, 0.5);
    P3.css(endEl.mail, "opacity", m.toFixed(3));
  });
  const tl = gsap.timeline({ paused: true });
  const clock = {};
  let tv = 0;
  Object.defineProperty(clock, "t", { get: () => tv, set: (v) => { tv = v; P3.render(v); } });
  tl.fromTo(clock, { t: 0 }, { t: T.dur, duration: T.dur, ease: "none" }, 0);
  P3.render(0);
  window.__timelines["main"] = tl;
}
window.__hf.buildReady["p3"] = build();
