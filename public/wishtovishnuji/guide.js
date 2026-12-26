// A small guide at the edge of the picture: how to look around. Five places of the journey and one full turn, two short hints at the bottom.
// It takes almost no room and never stands in the way: whoever scrolls, drags or taps is always stronger.
"use strict";

const guide = (() => {
  const STOPS = [0, .2, .4, .6, 1], BEGIN = 4.5, NAMES = 12, HINTS = 17, ROUNDTRIP = 13;          // where the places lie on the way · seconds: when it appears, how long names and hints stay, one full turn
  const $ = (k) => document.getElementById(k), body = document.body.classList; let nav, rail, stops = [], full, begun = false, names = 0, hints = 0, fresh = 0, fly = null, lap = null, near = -1, at = -1, halted = -1e4;
  const room = () => Math.max(0, document.documentElement.scrollHeight - innerHeight), soft = (k) => k * k * k * (k * (6 * k - 15) + 10), even = (k) => { const a = .16, v = 1 / (1 - a); return k < a ? v * k * k / 2 / a : k > 1 - a ? 1 - v * (1 - k) * (1 - k) / 2 / a : v * (k - a / 2); };
  function free() { fly = null; if (lap) { lap = null; halted = performance.now(); full.classList.remove("on"); } }          // the visitor takes over
  function go(i) { free(); const to = STOPS[i] * room(), way = Math.abs(STOPS[i] - story.scroll); body.add("scrolled"); names = Math.min(names, 2.5); if (CALM || way < .005) { scrollTo(0, to); return; } fly = { from: scrollY, to, t: 0, long: 1.7 + 3.4 * way }; }
  function turn() { const was = lap || performance.now() - halted < 600; free(); body.add("turned"); names = Math.min(names, 2.5); if (was) return; other(); story.swing = 0; full.classList.add("on"); lap = { from: story.orbit, k: 0 }; }          // a second tap stops it
  function step_(dt) {                           // called once per picture
    const s = story; if (!nav || s.arrival < BEGIN && !begun) return; if (!begun) { begun = true; names = NAMES; hints = HINTS; body.add("guide"); }
    if (fly) { fly.t += dt; const k = clamp(fly.t / fly.long); scrollTo(0, mix(fly.from, fly.to, soft(k))); if (k >= 1) fly = null; } else if (s.want > .03 && !body.contains("scrolled")) { body.add("scrolled"); names = Math.min(names, 2.5); }
    if (lap) { if (other.done || lap.k < .13) lap.k = Math.min(1, lap.k + dt / ROUNDTRIP); s.orbit = lap.from + ROUND * even(lap.k); if (lap.k >= 1) { free(); halted = -1e4; } }          // it waits at the side until his back has arrived
    names -= dt; hints -= dt; fresh -= dt; nav.classList.toggle("open", names > 0); body.toggle("hinting", hints > 0); if (Math.abs(s.scroll - at) > .0008) { at = s.scroll; rail.style.setProperty("--at", at.toFixed(4)); }
    const n = s.scroll < .1 ? 0 : s.scroll < .3 ? 1 : s.scroll < .5 ? 2 : s.scroll < .9 ? 3 : 4; if (n !== near) { if (near >= 0) { stops[near].removeAttribute("aria-current"); fresh = 2.4; } near = n; stops[n].setAttribute("aria-current", "true"); } stops.forEach((b, i) => b.classList.toggle("fresh", i === near && fresh > 0));          // the name of the place you come to shows for a moment
  }
  function listen_() {
    nav = $("views"); if (!nav) return; rail = $("rail"); full = $("full"); stops = [...rail.querySelectorAll("button")]; stops.forEach((b, i) => b.addEventListener("click", () => go(i))); full.addEventListener("click", turn);
    for (const k of ["pointerdown", "wheel", "touchstart", "keydown"]) addEventListener(k, (e) => { if (!(e.type === "keydown" && (e.key === "Enter" || e.key === " " || e.key === "Tab"))) free(); }, { passive: true, capture: true }); nav.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") names = Math.max(names, 3); });
  }
  return { listen: listen_, step: step_, go, turn, free, state: () => ({ fly: !!fly, lap: lap && +lap.k.toFixed(2), names: +names.toFixed(1), hints: +hints.toFixed(1), near }) };
})();
