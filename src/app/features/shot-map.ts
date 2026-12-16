import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { MatchStore } from '../core/match-store';
import { DialogService } from '../core/dialog.service';
import { COURT, SHOT_RESULTS } from '../core/constants';
import { COURT_LINES, COURT_SPOTS, GOAL, toSvgPoints } from '../core/court';
import { shotDistance } from '../core/match-logic';
import { Shot, ShotResult, TeamSide } from '../core/models';

type PeriodFilter = 0 | 1 | 2;

/**
 * Mapa de tiros: se toca el punto de la pista desde donde se ha chutado.
 * Cada equipo se ve atacando hacia arriba, sobre su media pista de ataque.
 */
@Component({
  selector: 'app-shot-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h2>🎯 Mapa de tiros</h2>
      <div class="seg">
        <button [class.on]="team() === 'home'" (click)="team.set('home')">U.S.C.</button>
        <button [class.on]="team() === 'away'" (click)="team.set('away')">{{ store.rivalName() }}</button>
      </div>
    </div>

    <div class="controls">
      <div class="chips" role="radiogroup" aria-label="Resultado del tiro">
        @for (r of results; track r.value) {
          <button class="chip" [class]="'chip ' + r.value" [class.on]="result() === r.value" (click)="result.set(r.value)">
            <svg viewBox="-1 -1 2 2" aria-hidden="true"><use [attr.href]="'#mk-' + r.value" x="-1" y="-1" width="2" height="2" /></svg>{{ r.label }}
          </button>
        }
      </div>
      @if (team() === 'home') {
        <select (change)="player.set($any($event.target).value)" aria-label="Jugador que chuta">
          <option value="" [selected]="!player()">Elegir al marcar el punto</option>
          @for (p of homeOptions(); track p.name) {
            <option [value]="p.name" [selected]="p.name === player()">{{ p.num }} - {{ p.name }}{{ p.onCourt ? ' · en pista' : '' }}</option>
          }
        </select>
      } @else {
        <input [value]="rivalDorsal()" (input)="rivalDorsal.set($any($event.target).value)" inputmode="numeric" placeholder="Dorsal rival (opcional)" aria-label="Dorsal del rival" />
      }
    </div>

    <p class="hint muted">Toca la pista en el punto desde donde se ha chutado.</p>

    <svg #court class="court" viewBox="-1.5 -1.8 23 26.3" (click)="onCourtTap($event)" role="img"
         [attr.aria-label]="'Pista con ' + visibleShots().length + ' tiros'">
      <defs>
        <symbol id="mk-gol" viewBox="-1 -1 2 2"><circle r=".8" fill="#10b981" stroke="#fff" stroke-width=".25" /></symbol>
        <symbol id="mk-puerta" viewBox="-1 -1 2 2"><circle r=".72" fill="#fff" stroke="#1d4ed8" stroke-width=".35" /></symbol>
        <symbol id="mk-fuera" viewBox="-1 -1 2 2"><path d="M-.6-.6L.6.6M.6-.6L-.6.6" stroke="#64748b" stroke-width=".35" stroke-linecap="round" /></symbol>
        <symbol id="mk-bloqueado" viewBox="-1 -1 2 2"><path d="M0-.8L.75.6H-.75Z" fill="#f59e0b" stroke="#fff" stroke-width=".2" /></symbol>
        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".8" stop-color="#e8f0e9" /><stop offset="1" stop-color="#e8f0e9" stop-opacity="0" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" [attr.width]="W" [attr.height]="Lg" fill="url(#fade)" />
      <polyline [attr.points]="goal" class="goal" />
      @for (line of lines; track $index) { <polyline [attr.points]="line" class="line" /> }
      @for (s of spots; track $index) { <circle [attr.cx]="s[0]" [attr.cy]="s[1]" r=".15" class="spot" /> }

      @for (sh of visibleShots(); track sh.id; let last = $last) {
        <g class="shot" [class.last]="last" (click)="onShotTap($event, sh)">
          <circle [attr.cx]="sh.x" [attr.cy]="sh.y" r="1.3" fill="transparent" />
          <use [attr.href]="'#mk-' + sh.result" [attr.x]="sh.x - .6" [attr.y]="sh.y - .6" width="1.2" height="1.2" />
        </g>
      }
    </svg>

    <div class="foot">
      <div class="filter seg small">
        @for (f of filters; track f.value) {
          <button [class.on]="periodFilter() === f.value" (click)="periodFilter.set(f.value)">{{ f.label }}</button>
        }
      </div>
      <button class="sm ghost" [disabled]="!teamShots().length" (click)="undo()">↶ Deshacer último</button>
    </div>

    <div class="stats">
      <div><b>{{ visibleShots().length }}</b><span>Tiros</span></div>
      @for (r of results; track r.value) {
        <div><b>{{ counts()[r.value] }}</b><span>{{ r.label }}</span></div>
      }
    </div>

    @if (byPlayer().length) {
      <ul class="players">
        @for (p of byPlayer(); track p.name) {
          <li><span>{{ p.name }}</span><span class="muted">{{ p.total }} tiros · {{ p.goals }} gol{{ p.goals === 1 ? '' : 'es' }}</span></li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .seg { display: inline-grid; grid-auto-flow: column; background: #eef1f5; border-radius: 10px; padding: 3px; }
    .seg button { background: transparent; color: var(--muted); min-height: 34px; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .seg button.on { background: #fff; color: var(--text); box-shadow: 0 1px 3px rgb(0 0 0 / .08); }
    .seg.small button { min-height: 30px; padding: 4px 10px; font-size: 13px; }
    .controls { display: flex; flex-direction: column; gap: 8px; }
    .chips { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .chip { display: flex; align-items: center; justify-content: center; gap: 4px; padding: 6px 2px; font-size: 12.5px; white-space: nowrap; background: #fff; border: 1px solid var(--line); }
    .chip svg { width: 14px; height: 14px; flex: none; }
    .chip.on { border-color: var(--text); background: var(--text); color: #fff; }
    .hint { margin: 0; font-size: 12px; }
    .court { width: 100%; max-width: 460px; align-self: center; display: block; touch-action: manipulation; cursor: crosshair; border-radius: 10px; background: #f7faf7; }
    .line { fill: none; stroke: #94a3b8; stroke-width: .12; stroke-linejoin: round; }
    .goal { fill: #fff; stroke: var(--text); stroke-width: .18; }
    .spot { fill: #94a3b8; }
    .shot { cursor: pointer; }
    .shot.last use { animation: pop .3s ease-out; transform-box: fill-box; transform-origin: center; }
    @keyframes pop { from { transform: scale(2); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .shot.last use { animation: none; } }
    .foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; text-align: center; }
    .stats div { display: flex; flex-direction: column; background: #f8fafc; border-radius: 8px; padding: 6px 2px; }
    .stats b { font-size: 18px; }
    .stats span { font-size: 11px; color: var(--muted); }
    .players { list-style: none; margin: 0; padding: 0; font-size: 13px; }
    .players li { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--line); }
    .players li:last-child { border-bottom: 0; }
  `,
})
export class ShotMap {
  protected readonly store = inject(MatchStore);
  private readonly dialog = inject(DialogService);
  private readonly courtEl = viewChild.required<ElementRef<SVGSVGElement>>('court');

  protected readonly W = COURT.width;
  protected readonly Lg = COURT.length;
  protected readonly lines = COURT_LINES.map(toSvgPoints);
  protected readonly goal = toSvgPoints(GOAL);
  protected readonly spots = COURT_SPOTS;
  protected readonly results = SHOT_RESULTS;
  protected readonly filters: { value: PeriodFilter; label: string }[] = [
    { value: 0, label: 'Todo' }, { value: 1, label: '1ª' }, { value: 2, label: '2ª' },
  ];

  protected readonly team = signal<TeamSide>('home');
  protected readonly result = signal<ShotResult>('puerta');
  protected readonly player = signal('');
  protected readonly rivalDorsal = signal('');
  protected readonly periodFilter = signal<PeriodFilter>(0);

  /** Convocados, primero los que están en pista. */
  protected readonly homeOptions = computed(() =>
    this.store.roster().filter((p) => p.conv).sort((a, b) => Number(b.onCourt) - Number(a.onCourt)),
  );

  protected readonly teamShots = computed(() => this.store.shots().filter((s) => s.team === this.team()));
  protected readonly visibleShots = computed(() => {
    const f = this.periodFilter();
    return f ? this.teamShots().filter((s) => s.period === f) : this.teamShots();
  });
  protected readonly counts = computed(() => {
    const c: Record<ShotResult, number> = { gol: 0, puerta: 0, fuera: 0, bloqueado: 0 };
    for (const s of this.visibleShots()) c[s.result]++;
    return c;
  });
  protected readonly byPlayer = computed(() => {
    const m = new Map<string, { name: string; total: number; goals: number }>();
    for (const s of this.visibleShots()) {
      const e = m.get(s.player) ?? { name: s.player, total: 0, goals: 0 };
      e.total++;
      if (s.result === 'gol') e.goals++;
      m.set(s.player, e);
    }
    return [...m.values()].sort((a, b) => b.total - a.total || b.goals - a.goals);
  });

  /** Convierte el toque en coordenadas de la pista (metros). */
  private toCourt(ev: MouseEvent): { x: number; y: number } | null {
    const svg = this.courtEl().nativeElement;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm.inverse());
    if (p.x < -0.5 || p.x > COURT.width + 0.5 || p.y < 0 || p.y > COURT.length) return null;
    return { x: p.x, y: p.y };
  }

  protected async onCourtTap(ev: MouseEvent): Promise<void> {
    const pos = this.toCourt(ev);
    if (!pos) return;
    const team = this.team();
    const result = this.result();
    let who: string;

    if (team === 'home') {
      who = this.player();
      if (!who) {
        const opts = this.homeOptions();
        const onCourt = opts.filter((p) => p.onCourt);
        const pick = await this.dialog.choose('¿Quién ha chutado?', (onCourt.length ? onCourt : opts).map((p) => ({
          value: p.name, label: `#${p.num} ${p.name}`, tone: 'neutral' as const,
        })), onCourt.length ? 'Jugadores en pista' : undefined);
        if (!pick) return;
        who = pick;
      }
    } else {
      const d = this.rivalDorsal().trim();
      who = d ? `${this.store.rivalName()} (Dorsal ${d})` : this.store.rivalName();
    }

    this.store.addShot(team, who, result, pos.x, pos.y);
    navigator.vibrate?.(15);
    const label = SHOT_RESULTS.find((r) => r.value === result)?.label ?? '';
    this.dialog.toast(result === 'gol' ? `⚽ Gol de ${who} · sumado al marcador` : `Tiro ${label.toLowerCase()} · ${who}`);
  }

  protected async onShotTap(ev: MouseEvent, sh: Shot): Promise<void> {
    ev.stopPropagation();
    const label = SHOT_RESULTS.find((r) => r.value === sh.result)?.label ?? sh.result;
    const del = await this.dialog.confirm(
      `${label} · ${sh.player}`,
      `${sh.period}ª parte, ${sh.time} · a ${shotDistance(sh)} m de la portería${sh.result === 'gol' ? '\nSi lo borras también se quita el gol del marcador.' : ''}`,
      'Borrar tiro', true,
    );
    if (del) this.store.removeShot(sh.id);
  }

  protected undo(): void {
    const last = this.teamShots().at(-1);
    if (last) this.store.removeShot(last.id);
  }

}
