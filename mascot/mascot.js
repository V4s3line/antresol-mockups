// Анимация талисмана «Умники и умницы». Нужен mascot-rig.js (window.MASCOT_SVG).
// Mascot.create(el, 'hello') -> { setEmotion(name), renderAt(t), play(), stop() }
// renderAt(t) детерминирован: стикеры снимаются покадрово, цикл = 3 с.
(function () {
  const LOOP = 3;
  const TAU = Math.PI * 2;
  const S = (t, period) => Math.sin(TAU * t / period);

  // brow: [сдвиг, наклон (+ внутренние концы вниз), подъём левой]; mus: + усы вниз
  const EMO = {
    hello: { brow: [-6, 0, 0], eyes: 'open', look: [2, 3], mouth: 'small', arm: 'wave', mus: -4 },
    joy:   { brow: [-12, 0, 0], eyes: 'happy', look: [0, 0], mouth: 'smile', arm: null, mus: -10 },
    wow:   { brow: [-22, 0, 0], eyes: 'wide', look: [0, 0], mouth: 'o', arm: null, mus: 0 },
    think: { brow: [0, 0, -20], eyes: 'open', look: [7, -7], mouth: null, arm: null, mus: 0 },
    // «щенячий взгляд»: голова опущена, большие влажные зрачки смотрят вверх
    sad:   { brow: [-8, -26, 0], eyes: 'puppy', look: [0, -6], mouth: 'frown', arm: null,
             mus: 12, head: [14, 0] },
    // победа: корона (кубок, медаль, кулаки Иван отверг)
    win:   { brow: [-8, 0, 0], eyes: 'happy', look: [0, 0], mouth: 'small', arm: null, mus: -6,
             crown: true, head: [-4, 0], props: ['sparkle'], sparks: [[300, 170], [505, 150], [400, 100]] },
    sleep: { brow: [4, 0, 0], eyes: 'sleep', look: [0, 0], mouth: null, arm: null, mus: 4, head: [8, -8], props: 'zzz' },
    idea:  { brow: [-20, 0, 0], eyes: 'wide', look: [0, -9], mouth: 'smile', arm: null, mus: -8, props: 'bulb', scale: 0.78 },
    fire:  { brow: [12, 24, 0], eyes: 'fire', look: [0, 0], mouth: 'grin', arm: null, mus: -6 },
    // крутой и заигрывает: смотрит поверх очков томным взглядом, играет бровями, подмигивает
    cool:  { brow: [6, 10, 0], eyes: 'open', look: [0, 3], mouth: 'smirk', arm: null, mus: -4, shades: true,
             flirt: true, props: ['sparkle'] },
    lol:   { brow: [-14, 0, 0], eyes: 'laugh', look: [0, 0], mouth: 'smile', arm: null, mus: -12 },
    // go — личный стикер Ивана, в общий пак и Mini App не входит
    go:    { brow: [10, 22, 0], eyes: 'open', look: [0, 1], mouth: 'grin', arm: 'point', mus: -6 },
  };
  const PACK = ['hello', 'joy', 'wow', 'think', 'sad', 'win', 'sleep', 'idea', 'fire', 'lol', 'cool'];
  const MOUTHS = ['small', 'smile', 'o', 'grin', 'frown', 'smirk'];
  const ARMS = ['wave', 'point'];
  const PROPS = ['bulb', 'zzz', 'confetti', 'sparkle'];
  const frac = (x) => x - Math.floor(x);
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => x * x * (3 - 2 * x);

  function create(el, emotion) {
    el.innerHTML = window.MASCOT_SVG;
    const svg = el.querySelector('svg');
    const parts = {};
    svg.querySelectorAll('[data-p]').forEach((n) => { parts[n.dataset.p] = n; });
    const tf = (p, v) => parts[p].setAttribute('transform', v);
    const show = (p, on) => { parts[p].style.display = on ? '' : 'none'; };

    let e = EMO[emotion] || EMO.hello;
    let raf = 0;

    function setEmotion(name) {
      e = EMO[name];
      MOUTHS.forEach((m) => show('m-' + m, e.mouth === m));
      ARMS.forEach((a) => show('arm-' + a, e.arm === a));
      const props = [].concat(e.props || []);
      PROPS.forEach((p) => show(p, props.includes(p)));
      show('crown', !!e.crown);
      show('shades', !!e.shades);
      show('blush', !!e.flirt);
      ['l', 'r'].forEach((s) => show('lidf-' + s, !!e.flirt));
      const closed = { happy: 'eyeh', sleep: 'eyez', laugh: 'eyel' };
      ['l', 'r'].forEach((s) => {
        show('eye-' + s, !closed[e.eyes]);
        Object.entries(closed).forEach(([k, part]) => show(part + '-' + s, e.eyes === k));
        show('pupil-' + s, e.eyes !== 'fire');
        show('fire-' + s, e.eyes === 'fire');
        show('water-' + s, e.eyes === 'puppy');
        show('shine-' + s, e.eyes === 'puppy');
      });
      renderAt(0);
    }

    function renderAt(t) {
      t = ((t % LOOP) + LOOP) % LOOP;
      let [bdy, btilt, bone] = e.brow;
      let [lx, ly] = e.look;
      let [hdy, hrot] = e.head || [0, 0];
      let rigY = 2.5 * S(t, 1.5);
      let rigX = 0;
      let musR = 0; // доп. поворот правого уса: ухмылка на одну сторону
      let mus = e.mus;
      let eyeK = { wide: 1.18, puppy: 1.14 }[e.eyes] || 1;
      let pupilK = e.eyes === 'puppy' ? 1.3 : 1;

      // моргание раз за цикл
      let blink = 1;
      if (t > 2.2 && t < 2.36) blink = 1 - 0.92 * Math.sin(Math.PI * (t - 2.2) / 0.16);

      switch (emotion) {
        case 'hello':
          tf('hand-wave', `rotate(${12 * S(t, 0.75)} 653 508)`);
          hrot += 3 * S(t, 3);
          break;
        case 'joy':
          rigY = -26 * Math.abs(Math.sin(Math.PI * t / 0.75));
          mus += 3 * S(t, 0.375);
          bdy -= 4 * Math.abs(Math.sin(Math.PI * t / 0.75));
          break;
        case 'wow':
          bdy -= 8 * Math.abs(Math.sin(Math.PI * t / 1.5));
          eyeK += 0.06 * Math.abs(Math.sin(Math.PI * t / 1.5));
          rigY = -6 * Math.abs(Math.sin(Math.PI * t / 1.5));
          break;
        case 'think':
          lx = 7 * Math.cos(TAU * t / 3);
          ly = -6 + 3 * Math.sin(TAU * t / 3);
          bone -= 5 * Math.abs(S(t, 1.5));
          hrot += 4 * S(t, 3);
          break;
        case 'sad': {
          // тяжёлый вздох раз в цикл + дрожащие блестящие глаза
          const sigh = Math.max(0, S(t, 3));
          rigY = 6 * sigh;
          hdy += 4 * sigh;
          hrot += 2.5 * S(t, 3);
          ly += 0.8 * S(t, 0.2);
          pupilK += 0.04 * S(t, 0.75);
          mus += 3 * sigh;
          ['l', 'r'].forEach((s) => { parts['water-' + s].style.opacity = String(0.7 + 0.3 * S(t, 0.5)); });
          break;
        }
        case 'cool': {
          // 0.5–0.9 очки сползают; 0.9–1.6 брови дважды играют; 1.6–2.1 подмигивание
          // с искрой; 2.2–2.6 очки обратно. Томные веки и румянец — всё время.
          const down = smooth(clamp01((t - 0.5) / 0.4)) - smooth(clamp01((t - 2.2) / 0.4));
          tf('shades', `translate(0 ${50 * down})`);
          tf('glint', 'translate(-80 0)');
          bdy -= 8 * down;
          btilt *= 1 - down;
          if (t > 0.9 && t < 1.6) bdy -= 14 * Math.abs(Math.sin(Math.PI * (t - 0.9) / 0.35));
          const wink = t > 1.6 && t < 2.1;
          show('eye-l', !wink);
          show('eyeh-l', wink);
          const sp = wink ? Math.sin(Math.PI * (t - 1.6) / 0.5) : 0;
          tf('s0', `translate(312 352) rotate(${60 * sp}) scale(${1.5 * sp})`);
          musR = -7 * down;
          hrot += -3 * down;
          parts.blush.style.opacity = String(0.15 + 0.25 * down);
          break;
        }
        case 'win':
          tf('crown', `rotate(${3 * S(t, 1.5)} 400 250)`);
          hrot += 3 * S(t, 3);
          break;
        case 'sleep':
          hdy += 3 * S(t, 3);
          rigY = 3 * S(t, 3);
          mus += 2 * S(t, 3);
          for (let i = 0; i < 3; i++) {
            const p = frac(t / 3 + i / 3);
            const x = 560 + 70 * p + 8 * Math.sin(TAU * p);
            tf('z' + i, `translate(${x - 20} ${300 - 170 * p}) scale(${0.5 + 0.8 * p})`);
            parts['z' + i].style.opacity = String(Math.sin(Math.PI * p));
          }
          break;
        case 'idea': {
          const pulse = Math.abs(Math.sin(Math.PI * t / 0.75));
          tf('bulb', `translate(0 ${4 * S(t, 1.5)})`);
          tf('rays', `translate(400 100) scale(${1 + 0.15 * pulse}) translate(-400 -100)`);
          parts.glow.style.opacity = String(0.35 + 0.65 * pulse);
          bdy -= 4 * pulse;
          break;
        }
        case 'fire':
          rigX = 1.5 * S(t, 0.1);
          [['l', 356, 0], ['r', 444, 0.07]].forEach(([s, cx, d]) => {
            tf('fire-' + s, `translate(${cx} 402) scale(${1.4 + 0.1 * S(t + d, 0.15)} ${1.5 + 0.25 * S(t + d, 0.2)}) translate(${-cx} -402)`);
          });
          bdy += 2 * S(t, 0.3);
          break;
        case 'lol': {
          // смех приступами: голова откинута набок, тело подпрыгивает толчками «ха-ха-ха»
          const burst = 0.55 + 0.45 * S(t, 1.5);
          const hop = Math.abs(Math.sin(Math.PI * t / 0.25)) * burst;
          hrot = -6;
          rigY = -9 * hop;
          hdy -= 4 * hop;
          mus -= 4 * hop;
          bdy -= 3 * hop;
          break;
        }
        case 'go':
          tf('hand-point', `translate(0 ${-12 * Math.abs(Math.sin(Math.PI * t / 0.5))})`);
          hrot += 3 * S(t, 0.75);
          bdy += 2 * S(t, 0.75);
          break;
      }

      // общий реквизит
      if (e.sparks) {
        e.sparks.forEach(([x, y, k = 1], i) => {
          const p = frac(t + i / 3);
          tf('s' + i, `translate(${x} ${y}) rotate(${90 * p}) scale(${k * Math.sin(Math.PI * p)})`);
        });
      }
      if ([].concat(e.props || []).includes('confetti')) {
        for (let i = 0; i < 14; i++) {
          const ph = frac(i * 0.618);
          const p = frac(t / 1.5 + ph);
          const x = 90 + ((i * 47) % 620) + 14 * Math.sin(TAU * (2 * p + ph));
          tf('c' + i, `translate(${x} ${30 + 720 * p}) rotate(${720 * p + i * 40})`);
        }
      }

      const k = e.scale || 1;
      tf('rig', `translate(${rigX} ${rigY}) translate(400 730) scale(${k}) translate(-400 -730)`);
      const head = `translate(0 ${hdy}) rotate(${hrot} 400 530)`;
      tf('head', head);
      tf('hair', head);
      tf('brow-l', `translate(0 ${bdy + bone}) rotate(${btilt} 352 338)`);
      tf('brow-r', `translate(0 ${bdy}) rotate(${-btilt} 448 338)`);
      tf('mus-l', `rotate(${-mus} 400 482)`);
      tf('mus-r', `rotate(${mus + musR} 400 482)`);
      [['l', 356], ['r', 444]].forEach(([s, cx]) => {
        tf('eye-' + s, `translate(${cx} 384) scale(${eyeK} ${eyeK * blink}) translate(${-cx} -384)`);
        tf('pupil-' + s, `translate(${cx + lx} ${384 + ly}) scale(${pupilK}) translate(${-cx} -384)`);
      });
    }

    function play() {
      const t0 = performance.now();
      const step = (now) => { renderAt((now - t0) / 1000); raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }
    function stop() { cancelAnimationFrame(raf); }

    // emotion в замыкании нужен для switch — синхронизируем
    const api = {
      setEmotion(name) { emotion = name; setEmotion(name); },
      renderAt, play, stop, svg,
    };
    api.setEmotion(emotion || 'hello');
    return api;
  }

  window.Mascot = { create, EMOTIONS: Object.keys(EMO), PACK, LOOP };
})();
