import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { codeApp } from '../engine/console.js';
import { attempt, rr } from '../engine/props.js';
import { glow, lit, floor } from '../engine/juice.js';

/*
  Tip: a global CLAUDE.md (~/.claude/CLAUDE.md) holds what is true of you in every project: how you
  want answers, your habits, and a map of the projects you jump between. Every new Claude Code
  session reads it first. The project map uses the speaker's real short names (HLA, GA, LLA, Notifications).
    0. FORSØK 1: no global file (a dashed outline, "finnes ikke"). A new session in home-app-backend:
       "Sjekk GA." It doesn't know GA, searches, finds nothing and answers at length. You correct it.
    1. FORSØK 2 · NY SESSION: the file appears (svar, vaner, prosjekter); the session reads it first,
       then goes straight to backend-gateway-api and answers short, saying what isn't tested.
    2. Three more sessions in other projects: each one reads the same file first.
    3. A correction becomes a rule: notifications says "Ferdig" without running the tests. "Legg det
       inn i CLAUDE.md, så det ikke skjer igjen." A pulse runs back to the file and the rule writes
       itself in under VANER (PROSJEKTER moves down a line).

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    badge      x 600–960, y 112–146
    file       x 80–540, y 262–740
    link       x 540–600, y 430 (dashed, file → app)
    app        x 600–1480, y 160–760 (sidebar x 602–852, conversation x 854–1478)
*/

const AX = 600, AY = 160, AW = 880, AH = 600, SB = 250;
const FX = 80, FY = 262, FW = 460, FH = 478;
const LY = 430; // the link's height: file card's right edge → the app's sidebar
const FILE = [
  ['SVAR', ['Kort. Svaret først.', 'Si hva som ikke er sjekket.']],
  ['VANER', ['Oppdater instruksjonsfilene', 'som en del av oppgaven.']],
  ['PROSJEKTER', ['HLA  ~/dev/home-app-backend', 'GA   ~/dev/backend-gateway-api', 'LLA  ~/dev/iot-home-api', 'Notifications  ~/dev/notifications', 'App → HLA → GA → LLA']],
];

export default {
  id: 'global-md',
  title: 'Global CLAUDE.md',
  steps: 4,
  notes: [
    'Ny session i home-app-backend. «Sjekk GA.» Den vet ikke hva GA er, leter, og svarer langt. Du retter på den. Og det samme igjen i neste session.',
    'Én fil i hjemmemappa: hvordan du vil ha svar, vanene dine, og kartet over prosjektene. Samme spørsmål: rett repo, kort svar, og den sier hva som ikke er testet.',
    'Den leses først i hver session, i alle prosjekter. Prosjektets egen CLAUDE.md kommer i tillegg.',
    'Når du retter den: «Legg det inn i CLAUDE.md, så det ikke skjer igjen.» Da gjelder det i alle sessions etterpå.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Global CLAUDE.md</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3)">Skriv vanene dine i en<br><em>global</em> CLAUDE.md.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 700, cy: 480 });
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };

    // the global file, drawn as a file card
    function fileCard() {
      const g = D.g(svg, { 'data-unit': '' });
      const base = D.g(g, { 'data-bg': '' });
      floor(base, FX + FW / 2, FY + FH + 24, FW * 0.5);
      D.p(base, rr(FX + 2, FY + 10, FW - 4, FH, [12, 12, 12, 12]), '', { style: 'fill: #070403; stroke: rgba(255,210,63,.25)', 'stroke-width': 2 });
      g.rim = D.p(g, rr(FX, FY, FW, FH, [12, 12, 12, 12]), '', { style: `fill: ${lit(svg, '#241a12', { hi: 0.1, lo: 0.3 })}; stroke: #ffd23f; filter: drop-shadow(0 0 14px rgba(255,210,63,.25))`, 'stroke-width': 2.5, 'data-body': '' });
      D.p(g, rr(FX, FY, FW, 52, [12, 12, 0, 0]), '', { style: `fill: ${lit(svg, '#3a2c20', { hi: 0.2, lo: 0.2 })}; stroke: none` });
      D.p(g, rr(FX + 8, FY + 4, FW - 16, 18, [9, 9, 4, 4]), '', { style: 'fill: #fff; opacity: .07', 'data-bg': '' });
      D.p(g, `M${FX} ${FY + 52} H${FX + FW}`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2, 'data-bg': '' });
      D.text(g, FX + 22, FY + 34, '~/.claude/CLAUDE.md', 'fh', { style: 'font: 700 19px var(--font-mono); fill: var(--fg)' });
      let y = FY + 88;
      g.lines = [];
      FILE.forEach(([head, lines]) => {
        g.lines.push(D.text(g, FX + 22, y, head, 'fs', { style: 'font: 700 14px var(--font-mono); letter-spacing: .16em; fill: var(--accent-2)' }));
        y += 28;
        lines.forEach((l) => {
          // "NAME  path": the path gets its own column
          const [name, where] = l.split(/ {2,}/);
          const row = D.g(g);
          D.text(row, FX + 22, y, name, 'fl', { style: 'font: 400 17px var(--font-mono); fill: var(--fg)' });
          if (where) D.text(row, FX + 172, y, where, 'fp', { style: 'font: 400 17px var(--font-mono); fill: var(--fg)' });
          g.lines.push(row);
          y += 25;
        });
        y += 12;
      });
      return g;
    }

    // the file is read: a pulse along the dashed link into the app
    function readPulse(tl, at, y) {
      const dot = D.el('circle', { cx: FX + FW + 6, cy: y, r: 8, style: 'fill: #fff3c4; filter: drop-shadow(0 0 8px #ffd23f) drop-shadow(0 0 3px #ffd23f)', opacity: 0, 'data-bg': '' }, svg);
      if (P.file?.rim) tl.fromTo(P.file.rim, { filter: 'drop-shadow(0 0 26px rgba(255,210,63,.75))' }, { filter: 'drop-shadow(0 0 14px rgba(255,210,63,.25))', duration: 0.7, ease: 'power2.out', immediateRender: false }, at - 0.1);
      tl.fromTo(dot, { opacity: 0, attr: { cx: FX + FW + 6, r: 4 } }, { opacity: 1, attr: { r: 8 }, duration: 0.12 }, at);
      tl.to(dot, { attr: { cx: AX - 8 }, duration: 0.42, ease: 'power2.in' }, at);
      tl.to(dot, { opacity: 0, attr: { r: 20 }, duration: 0.2 }, at + 0.42);
    }

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.att = attempt(svg, AX, 112);
        P.att.show(tl, 'FORSØK 1', 0.3);
        // no global file yet
        P.ghost = D.g(svg, { 'data-unit': '' });
        D.p(P.ghost, rr(FX, FY, FW, FH, [12, 12, 12, 12]), '', { style: 'fill: none; stroke: #4a3c30', 'stroke-width': 2.5, 'stroke-dasharray': '10 8', 'data-body': '' });
        D.text(P.ghost, FX + FW / 2, FY + FH / 2 - 6, '~/.claude/CLAUDE.md', 'gh', { 'text-anchor': 'middle', style: 'font: 700 19px var(--font-mono); fill: var(--muted)' });
        D.text(P.ghost, FX + FW / 2, FY + FH / 2 + 26, 'finnes ikke', 'gs', { 'text-anchor': 'middle', style: 'font: 400 17px var(--font-mono); fill: var(--muted)' });
        tl.fromTo(P.ghost, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.3);
        tl.to(P.ghost.firstChild, { strokeDashoffset: -36, duration: 2.4, ease: 'none', repeat: 2 }, 0.7);

        const app = codeApp(svg, AX, AY, AW, AH, { sidebar: SB, size: 17 });
        tl.fromTo(app.root, { opacity: 0, y: 40, scale: 0.97, svgOrigin: `${AX + AW / 2} ${AY + AH}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${AX + AW / 2} ${AY + AH}`, duration: 0.8, ease: 'back.out(1.5)' }, 0.2);
        const s = app.session('hla', 'home-app-backend', 'work');
        app.show(tl, 'hla', 0.2);
        s.user(tl, 'Kameravarsler kommer ikke fram. Sjekk GA.', 0.9);
        const sp = s.spin(tl, 'Leter etter GA', 1.5, { from: 0, to: 48, dur: 1.4 });
        sp.end(tl, 2.9, '✻ Leter etter GA … 48s', 'dim');
        s.tool(tl, 'Bash', 'grep -rw "GA" .', '0 treff', 3.0);
        s.say(tl, 'Jeg finner ikke noe som heter GA i dette prosjektet. Mener du en tjeneste, en mappe eller en variabel? Mens jeg venter: her er sju vanlige grunner til at varsler ikke kommer fram. 1. Tokenet har utløpt …', 3.6, { color: '#9a8a78' });
        s.user(tl, 'Kortere. GA er backend-gateway-api, i ~/dev.', 5.2);
        P.app = app;
      }

      if (i === 1) {
        // a new session, and the global file
        P.att.show(tl, 'FORSØK 2 · NY SESSION', 0);
        tl.to(P.app.root, { opacity: 0, y: 20, duration: 0.4, ease: 'power2.in' }, 0);
        tl.to(P.ghost, { opacity: 0, scale: 1.04, svgOrigin: `${FX + FW / 2} ${FY + FH / 2}`, duration: 0.4 }, 0);
        // the file appears where the ghost was: it swings down from its top edge, then its lines write in
        P.file = fileCard();
        tl.fromTo(P.file, { opacity: 0, scaleY: 0.2, transformOrigin: '50% 0%' }, { opacity: 1, scaleY: 1, duration: 0.7, ease: 'back.out(1.7)' }, 0.4);
        tl.fromTo(P.file.lines, { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.25, stagger: 0.05, ease: 'power2.out' }, 0.75);
        P.link = D.p(svg, `M${FX + FW} ${LY} H${AX}`, '', { style: 'fill: none; stroke: var(--accent-2)', 'stroke-width': 2.5, 'stroke-dasharray': '6 6', 'data-bg': '', 'data-overlap-ok': '' });
        tl.fromTo(P.link, { opacity: 0, scaleX: 0, svgOrigin: `${FX + FW} ${LY}` }, { opacity: 1, scaleX: 1, svgOrigin: `${FX + FW} ${LY}`, duration: 0.35, ease: 'power2.out' }, 1.0);

        const app = codeApp(svg, AX, AY, AW, AH, { sidebar: SB, size: 17 });
        tl.fromTo(app.root, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7, ease: 'back.out(1.6)' }, 0.4);
        const s = app.session('hla', 'home-app-backend', 'work');
        app.show(tl, 'hla', 0.4);
        readPulse(tl, 1.1, LY);
        s.tool(tl, 'Leser', '~/.claude/CLAUDE.md', 'svar · vaner · 4 prosjekter', 1.5, { tone: '#ffd23f' });
        s.user(tl, 'Kameravarsler kommer ikke fram. Sjekk GA.', 2.3);
        s.tool(tl, 'Bash', 'tail ~/dev/backend-gateway-api/logs/push.log', '403 Forbidden · siden 14:02', 3.0);
        s.say(tl, 'GA avviser varslene: tokenet fra HLA utløper etter 15 min. Fiks i auth.ts:88. Ikke testet.', 3.7);
        s.state(tl, 'done', 4.2);
        P.app = app; P.s = s;
        ctx.focus(tl, [P.file, app.root, P.link, P.att.g], 0.4);
      }

      if (i === 2) {
        // every project: two more sessions, each reads the same file first
        const { app } = P;
        const more = [['ga', 'backend-gateway-api'], ['lla', 'iot-home-api'], ['notif', 'notifications']];
        more.forEach(([key, name], k) => {
          const s = app.session(key, name, 'work');
          const at = 0.3 + k * 1.4;
          tl.fromTo(s.row, { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.45, ease: 'back.out(2)' }, at);
          app.show(tl, key, at + 0.2);
          readPulse(tl, at + 0.3, LY);
          s.tool(tl, 'Leser', '~/.claude/CLAUDE.md', 'svar · vaner · 4 prosjekter', at + 0.7, { tone: '#ffd23f' });
          s.state(tl, 'done', at + 1.1);
          const bx = AX + 28, by = AY + 107 + (k + 1) * 58;
          const ring = D.el('circle', { cx: bx, cy: by, r: 12, style: 'fill: none; stroke: #8fe3a2', 'stroke-width': 4, opacity: 0, 'data-bg': '' }, svg);
          tl.fromTo(ring, { opacity: 1, attr: { r: 10 } }, { opacity: 0, attr: { r: 46 }, duration: 0.6, ease: 'power2.out', immediateRender: false }, at + 1.1);
          tl.fromTo(s.row, { scale: 1.08, svgOrigin: `${bx} ${by}` }, { scale: 1, svgOrigin: `${bx} ${by}`, duration: 0.5, ease: 'elastic.out(1, 0.45)', immediateRender: false }, at + 1.1);
        });
        ctx.dim(tl, [P.app.sessions.hla.row], 0.3);
      }

      if (i === 3) {
        // a correction becomes a rule: written back into the global file, under VANER
        const { app } = P, s = app.sessions.notif;
        s.fadeOld(tl, 0.2);
        s.state(tl, 'work', 0.2);
        s.user(tl, 'Legg inn varsel for lavt batteri.', 0.3);
        s.tool(tl, 'Edit', 'src/battery.ts', '+31', 0.9);
        s.say(tl, 'Ferdig.', 1.5);
        s.user(tl, 'Du kjørte ikke testene. Legg det inn i CLAUDE.md, så det ikke skjer igjen.', 2.3);
        s.tool(tl, 'Edit', '~/.claude/CLAUDE.md', '+ Kjør testene før du sier ferdig.', 3.1, { tone: '#ffd23f' });
        // the pulse runs the other way: from the app back into the file
        const dot = D.el('circle', { cx: AX - 8, cy: LY, r: 8, style: 'fill: #fff3c4; filter: drop-shadow(0 0 8px #ffd23f) drop-shadow(0 0 3px #ffd23f)', opacity: 0, 'data-bg': '' }, svg);
        tl.fromTo(dot, { opacity: 0, attr: { r: 4 } }, { opacity: 1, attr: { r: 8 }, duration: 0.12 }, 3.3);
        tl.to(dot, { attr: { cx: FX + FW + 6 }, duration: 0.42, ease: 'power2.in' }, 3.3);
        tl.to(dot, { opacity: 0, attr: { r: 20 }, duration: 0.2 }, 3.72);
        // PROSJEKTER steps down a line; the new rule writes in under VANER
        tl.to(P.file.lines.slice(6), { y: 25, duration: 0.4, ease: 'power2.inOut' }, 3.6);
        const rule = D.text(P.file, FX + 22, FY + 256, 'Kjør testene før du sier ferdig.', 'fn', { style: 'font: 700 17px var(--font-mono); fill: var(--accent-2)' });
        tl.fromTo(rule, { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.35, ease: 'back.out(2)' }, 3.95);
        tl.fromTo(P.file.rim, { filter: 'drop-shadow(0 0 26px rgba(255,210,63,.75))' }, { filter: 'drop-shadow(0 0 14px rgba(255,210,63,.25))', duration: 0.8, ease: 'power2.out', immediateRender: false }, 3.8);
        s.say(tl, 'Lagt inn under VANER. Gjelder fra neste session, i alle prosjekter.', 4.4);
        s.state(tl, 'done', 4.4);
        ctx.dim(tl, ['hla', 'ga', 'lla'].map((key) => app.sessions[key].row), 0.2);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
