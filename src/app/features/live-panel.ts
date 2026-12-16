import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatchStore } from '../core/match-store';
import { DialogService } from '../core/dialog.service';
import { EV } from '../core/constants';
import { StatName } from '../core/models';

/** Gestión en vivo: jugadores convocados, incidencias rápidas y registro. */
@Component({
  selector: 'app-live-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h2>Gestión en vivo</h2>
      <button class="primary sm" (click)="addPlayer()">+ Jugador</button>
    </div>

    <!-- Union Santa Coloma -->
    <section>
      <div class="head">
        <h3 class="home">🛡️ Union Santa Coloma</h3>
        <button class="sm" (click)="store.clearCourt()">Banquillo a todos</button>
      </div>

      <div class="quick home-quick">
        <span class="label">Falta U.S.C.</span>
        <div class="row">
          <button class="sm" (click)="store.addHomeFoul()">+🟨 Falta</button>
          <button class="sm danger" (click)="store.removeHomeFoul()">− Falta</button>
        </div>
      </div>

      <ul class="players">
        @for (x of store.liveList(); track x.index) {
          <li [class.gk]="x.player.onCourt && x.isGk" [class.field]="x.player.onCourt && !x.isGk">
            <div class="info">
              <button class="court sm" [class.success]="x.player.onCourt" (click)="store.toggleCourt(x.index)">
                {{ x.player.onCourt ? (x.isGk ? '🟢 POR' : '🔵 Pista') : '⚪ Banq.' }}
              </button>
              <strong class="num">#{{ x.player.num }}</strong>
              <span class="name">{{ x.player.name }}</span>
              <span class="pos">{{ x.player.pos }}</span>
              <span class="time mono">⏱ {{ x.totalTime }}</span>
            </div>
            <div class="stats">
              <div class="stat">
                <button class="primary" (click)="store.addEvent('home', x.player.name, EV.goal)" aria-label="Sumar gol">+⚽</button>
                <span class="count">{{ x.goals }}</span>
                <button class="minus" (click)="store.removeLatestEvent('home', x.player.name, EV.goal)" aria-label="Quitar gol">−</button>
              </div>
              <div class="stat">
                <button class="warning" (click)="store.addEvent('home', x.player.name, EV.yellow)" aria-label="Sumar amarilla">+🟨</button>
                <span class="count">{{ x.yellows }}</span>
                <button class="minus" (click)="store.removeLatestEvent('home', x.player.name, EV.yellow)" aria-label="Quitar amarilla">−</button>
              </div>
              <div class="stat">
                <button class="danger" (click)="store.addEvent('home', x.player.name, EV.red)" aria-label="Sumar roja">+🟥</button>
                <span class="count">{{ x.reds }}</span>
                <button class="minus" (click)="store.removeLatestEvent('home', x.player.name, EV.red)" aria-label="Quitar roja">−</button>
              </div>
              <div class="stat">
                <button class="success" (click)="addRecovery(x.index)">+REC</button>
                <button class="count edit" (click)="editStat(x.index, 'recuperaciones')" aria-label="Editar recuperaciones">{{ x.rec }}</button>
              </div>
              <div class="stat">
                <button class="warning" (click)="addLoss(x.index)">+PER</button>
                <button class="count edit" (click)="editStat(x.index, 'perdidas')" aria-label="Editar pérdidas">{{ x.per }}</button>
              </div>
            </div>
          </li>
        } @empty {
          <li class="empty muted">No hay jugadores convocados</li>
        }
      </ul>
    </section>

    <!-- Rival -->
    <section class="rival">
      <h3 class="rival-title">🔴 {{ store.rivalName() }}</h3>
      <div class="quick rival-quick">
        <span class="label">Incidencia rápida rival</span>
        <div class="row">
          <button class="sm primary" (click)="store.addRivalEvent(EV.goal)">+⚽ Gol</button>
          <button class="sm danger" (click)="store.removeRivalEvent(EV.goal)">− Gol</button>
          <button class="sm" (click)="store.addRivalEvent(EV.foul)">+🟨 Falta</button>
          <button class="sm danger" (click)="store.removeRivalEvent(EV.foul)">− Falta</button>
          <button class="sm yellow" (click)="rivalCard(EV.rivalYellow)">🟨 Amarilla</button>
          <button class="sm danger" (click)="rivalCard(EV.rivalRed)">🟥 Roja</button>
        </div>
      </div>

      <h4>📋 Incidencias del partido</h4>
      <ol class="log">
        @for (ev of store.events(); track $index) {
          <li>
            <span class="when mono">{{ ev.period }}ª · {{ ev.time }}</span>
            <span class="what"><strong>{{ ev.player }}</strong> <span class="muted">({{ ev.team === 'home' ? 'U.S.C.' : store.rivalName() }})</span> {{ ev.type }}</span>
            <button class="ghost sm x" (click)="store.removeEventAt($index)" aria-label="Borrar incidencia">✕</button>
          </li>
        } @empty {
          <li class="empty muted">Sin incidencias registradas</li>
        }
      </ol>
    </section>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 18px; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    section { display: flex; flex-direction: column; gap: 10px; }
    section + section { border-top: 1px solid var(--line); padding-top: 18px; }
    h3.home { color: var(--blue); }
    .rival-title { color: var(--red); }
    h4 { margin: 6px 0 0; font-size: 13px; }
    .quick { border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
    .home-quick { background: #eff6ff; }
    .rival-quick { background: #fff5f5; }
    .yellow { background: var(--yellow); color: #422006; }

    .players { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .players li { border: 1px solid var(--line); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 10px; background: #fff; }
    .players li.gk { border-left: 5px solid var(--green); background: #ecfdf5; }
    .players li.field { border-left: 5px solid #0284c7; background: #f0f9ff; }
    .info { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .court { min-width: 84px; }
    .name { font-weight: 600; }
    .pos { font-size: 11px; color: var(--muted); }
    .time { margin-left: auto; font-size: 12px; background: #eef1f5; padding: 3px 8px; border-radius: 6px; font-weight: 700; }

    .stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
    .stat { display: flex; flex-direction: column; align-items: stretch; gap: 4px; }
    .stat button { min-height: 38px; padding: 4px; font-size: 13px; }
    .count { text-align: center; font-weight: 800; font-size: 15px; min-height: 0; }
    .count.edit { background: #f4f6f9; border: 1px solid var(--line); padding: 2px; min-height: 30px; }
    .minus { background: transparent; color: var(--muted); min-height: 28px !important; font-size: 18px !important; padding: 0 !important; }
    .empty { text-align: center; padding: 12px; }

    .log { list-style: none; margin: 0; padding: 0; max-height: 260px; overflow-y: auto; border: 1px solid var(--line); border-radius: 10px; }
    .log li { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-bottom: 1px solid var(--line); font-size: 13px; }
    .log li:last-child { border-bottom: 0; }
    .when { color: var(--blue); font-weight: 700; font-size: 12px; white-space: nowrap; }
    .what { flex: 1; min-width: 0; }
    .x { min-height: 30px; padding: 2px 8px; }

    @media (min-width: 768px) {
      .players li { flex-direction: row; align-items: center; justify-content: space-between; }
      .stats { width: 440px; flex-shrink: 0; }
      .time { margin-left: 0; }
    }
  `,
})
export class LivePanel {
  protected readonly store = inject(MatchStore);
  private readonly dialog = inject(DialogService);
  protected readonly EV = EV;

  protected async addPlayer(): Promise<void> {
    const v = await this.dialog.form('Nuevo jugador', [
      { key: 'name', label: 'Nombre', placeholder: 'Nombre' },
      { key: 'num', label: 'Dorsal', placeholder: '#', inputMode: 'numeric' },
      { key: 'pos', label: 'Posición', value: 'ALA', placeholder: 'POR, ALA...' },
    ], 'Añadir');
    if (v?.['name']?.trim()) this.store.addPlayer(v['name'], v['num'] ?? '', v['pos'] ?? 'ALA');
  }

  /** +REC: pregunta si la recuperación acabó en gol u ocasión (igual que la plantilla). */
  protected async addRecovery(idx: number): Promise<void> {
    const name = this.store.roster()[idx].name;
    const choice = await this.dialog.choose(`Recuperación de ${name}`, [
      { value: 'none', label: 'Sin finalización', tone: 'neutral' },
      { value: 'goal', label: '⚽ Gol', tone: 'primary' },
      { value: 'chance', label: 'Ocasión de gol', tone: 'neutral' },
    ], '¿Cómo terminó la recuperación?');
    if (choice === null) return;
    if (choice === 'goal') {
      const who = await this.dialog.prompt('¿Quién ha marcado el gol?', { value: name });
      this.store.addEvent('home', who?.trim() || name, EV.goal);
    } else if (choice === 'chance') {
      const who = await this.dialog.prompt('¿Quién ha tenido la ocasión?', { value: name });
      this.store.addEvent('home', who?.trim() || name, EV.chanceRec);
    }
    this.store.incrementStat(idx, 'recuperaciones');
  }

  /** +PER: pregunta si la pérdida acabó en gol u ocasión del rival. */
  protected async addLoss(idx: number): Promise<void> {
    const name = this.store.roster()[idx].name;
    const rival = this.store.rivalName();
    const choice = await this.dialog.choose(`Pérdida de ${name}`, [
      { value: 'none', label: 'Sin consecuencias', tone: 'neutral' },
      { value: 'goal', label: '⚽ Gol del rival', tone: 'danger' },
      { value: 'chance', label: 'Ocasión del rival', tone: 'neutral' },
    ], '¿Cómo terminó la pérdida?');
    if (choice === null) return;
    if (choice === 'goal') {
      const who = await this.dialog.prompt('¿Qué jugador rival ha marcado?', { value: rival });
      this.store.addEvent('away', who?.trim() || rival, EV.goal);
    } else if (choice === 'chance') {
      const who = await this.dialog.prompt('¿Qué jugador rival ha tenido la ocasión?', { value: rival });
      this.store.addEvent('away', who?.trim() || rival, EV.chanceLoss);
    }
    this.store.incrementStat(idx, 'perdidas');
  }

  protected async editStat(idx: number, stat: StatName): Promise<void> {
    const p = this.store.roster()[idx];
    const period = this.store.period();
    const input = await this.dialog.prompt(
      `${stat === 'recuperaciones' ? 'Recuperaciones' : 'Pérdidas'} de ${p.name}`,
      { message: `${period}ª parte · nuevo valor total`, value: String(p[stat][period]), numeric: true },
    );
    if (input === null) return;
    const n = Number.parseInt(input.trim(), 10);
    if (Number.isNaN(n) || n < 0) {
      this.dialog.toast('Introduce un número válido', 'warn');
      return;
    }
    this.store.setStat(idx, stat, n);
  }

  protected async rivalCard(type: string): Promise<void> {
    const dorsal = await this.dialog.prompt(`${type} · rival`, { message: 'Dorsal del jugador rival', numeric: true });
    if (dorsal?.trim()) this.store.addEvent('away', `${this.store.rivalName()} (Dorsal ${dorsal.trim()})`, type);
  }

}
