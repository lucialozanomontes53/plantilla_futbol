import { ChangeDetectionStrategy, Component, inject, model, output, signal } from '@angular/core';
import { MatchStore } from '../core/match-store';
import { DialogService } from '../core/dialog.service';
import { FINISHING_OPTIONS, JORNADA_OPTIONS, ORIGIN_OPTIONS } from '../core/constants';
import { MatchInfo, TacticalSide } from '../core/models';

export type MatchTab = 'matchData' | 'tactics' | 'officials';

interface TacticalDraft { finishing: string; origin: string; player: string }
const emptyDraft = (): TacticalDraft => ({ finishing: '', origin: '', player: '' });

/** Pestañas: Datos del partido, Táctica y Árbitros. */
@Component({
  selector: 'app-match-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="tabs" role="tablist">
      <button role="tab" [class.active]="tab() === 'matchData'" (click)="tab.set('matchData')">Datos</button>
      <button role="tab" [class.active]="tab() === 'tactics'" (click)="tab.set('tactics')">♟️ Táctica</button>
      <button role="tab" [class.active]="tab() === 'officials'" (click)="tab.set('officials')">Árbitros</button>
      <button class="summary" (click)="summary.emit()">📋 Resumen</button>
    </nav>

    @switch (tab()) {
      @case ('matchData') {
        <div class="grid2">
          <label class="span2"><span class="lbl">Jornada / Tipo</span>
            <select [value]="m().jornada" (change)="set('jornada', $any($event.target).value)">
              @for (o of jornadas; track o.value) { <option [value]="o.value" [selected]="o.value === m().jornada">{{ o.label }}</option> }
            </select>
          </label>
          <label class="span2"><span class="lbl">Rival</span>
            <div class="inline">
              <select (change)="set('rival', $any($event.target).value)">
                <option value="" [selected]="!m().rival">Selecciona...</option>
                @for (t of store.teamsList(); track t) { <option [value]="t" [selected]="t === m().rival">{{ t }}</option> }
              </select>
              <button class="success" (click)="addRival()" aria-label="Añadir rival">+</button>
            </div>
          </label>
          <label><span class="lbl">Fecha</span>
            <input type="date" [value]="m().fecha" (change)="set('fecha', $any($event.target).value)" />
          </label>
          <label><span class="lbl">Hora</span>
            <input type="time" [value]="m().hora" (change)="set('hora', $any($event.target).value)" />
          </label>
          <label class="span2"><span class="lbl">Lugar</span>
            <div class="seg">
              <button [class.on]="m().lugar === 'Casa'" (click)="set('lugar', 'Casa')">Casa</button>
              <button [class.on]="m().lugar === 'Fuera'" (click)="set('lugar', 'Fuera')">Fuera</button>
            </div>
          </label>
        </div>
      }

      @case ('tactics') {
        <div class="tactics">
          @for (side of sides; track side.key) {
            <div class="tcard" [class.rival]="side.key === 'rival'">
              <h3>♟️ {{ side.title }}</h3>
              <label><span class="lbl">Finalización</span>
                <select (change)="draft(side.key, 'finishing', $any($event.target).value)">
                  <option value="" [selected]="!drafts()[side.key].finishing">Seleccione...</option>
                  @for (o of finishing; track o.value) { <option [value]="o.value" [selected]="o.value === drafts()[side.key].finishing">{{ o.label }}</option> }
                </select>
              </label>
              <label><span class="lbl">Origen</span>
                <select (change)="draft(side.key, 'origin', $any($event.target).value)">
                  <option value="" [selected]="!drafts()[side.key].origin">Seleccione...</option>
                  @for (o of origins; track o.value) { <option [value]="o.value" [selected]="o.value === drafts()[side.key].origin">{{ o.label }}</option> }
                </select>
              </label>
              <label><span class="lbl">{{ side.key === 'own' ? 'Jugador' : 'Quién finaliza' }}</span>
                <select (change)="draft(side.key, 'player', $any($event.target).value)">
                  <option value="" [selected]="!drafts()[side.key].player">Seleccione...</option>
                  @if (side.key === 'rival') {
                    <option [value]="store.rivalName()" [selected]="drafts().rival.player === store.rivalName()">{{ store.rivalName() }} (rival)</option>
                  }
                  @for (p of store.roster(); track $index) {
                    <option [value]="p.name" [selected]="p.name === drafts()[side.key].player">{{ p.num }} - {{ p.name }}</option>
                  }
                </select>
              </label>
              <button [class]="side.key === 'own' ? 'primary' : 'danger'" (click)="register(side.key)">
                Registrar {{ side.key === 'own' ? 'Propia' : 'Rival' }}
              </button>
            </div>
          }
        </div>
      }

      @case ('officials') {
        <div class="grid3">
          <label><span class="lbl">Árbitro 1</span><input placeholder="Árbitro 1" [value]="m().arbitro1" (input)="set('arbitro1', $any($event.target).value)" /></label>
          <label><span class="lbl">Árbitro 2</span><input placeholder="Árbitro 2" [value]="m().arbitro2" (input)="set('arbitro2', $any($event.target).value)" /></label>
          <label><span class="lbl">Mesa</span><input placeholder="Mesa" [value]="m().mesa" (input)="set('mesa', $any($event.target).value)" /></label>
        </div>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .tabs { display: flex; gap: 6px; overflow-x: auto; margin-bottom: 16px; scrollbar-width: none; }
    .tabs button { white-space: nowrap; background: transparent; color: var(--muted); }
    .tabs button.active { background: var(--text); color: #fff; }
    .tabs .summary { margin-left: auto; color: var(--blue); }
    .grid2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
    .grid2 > label { min-width: 0; }
    .span2 { grid-column: span 2; }
    .grid3 { display: grid; grid-template-columns: 1fr; gap: 12px; }
    .inline { display: flex; gap: 6px; }
    .inline select { flex: 1; min-width: 0; }
    .inline button { min-width: 44px; font-size: 18px; }
    .seg { display: grid; grid-template-columns: 1fr 1fr; background: #eef1f5; border-radius: 10px; padding: 3px; }
    .seg button { background: transparent; color: var(--muted); }
    .seg button.on { background: #fff; color: var(--text); box-shadow: 0 1px 3px rgb(0 0 0 / .08); }
    .tactics { display: grid; grid-template-columns: 1fr; gap: 12px; }
    .tcard { border: 1px solid var(--line); border-left: 4px solid var(--blue); border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
    .tcard.rival { border-left-color: var(--red); }
    @media (min-width: 640px) {
      .grid3 { grid-template-columns: repeat(3, 1fr); }
      .tactics { grid-template-columns: 1fr 1fr; }
    }
  `,
})
export class MatchPanel {
  protected readonly store = inject(MatchStore);
  private readonly dialog = inject(DialogService);

  readonly tab = model<MatchTab>('matchData');
  readonly summary = output<void>();

  protected readonly m = this.store.match;
  protected readonly jornadas = JORNADA_OPTIONS;
  protected readonly finishing = FINISHING_OPTIONS;
  protected readonly origins = ORIGIN_OPTIONS;
  protected readonly sides: { key: TacticalSide; title: string }[] = [
    { key: 'own', title: 'Táctica Propia' },
    { key: 'rival', title: 'Táctica Rival' },
  ];
  protected readonly drafts = signal<Record<TacticalSide, TacticalDraft>>({ own: emptyDraft(), rival: emptyDraft() });

  protected set<K extends keyof MatchInfo>(key: K, value: MatchInfo[K]): void {
    this.store.setMatchField(key, value);
  }

  protected async addRival(): Promise<void> {
    const name = await this.dialog.prompt('Nuevo rival', { placeholder: 'Nombre del equipo' });
    if (name?.trim()) this.store.addRival(name);
  }

  protected draft(side: TacticalSide, key: keyof TacticalDraft, value: string): void {
    this.drafts.update((d) => ({ ...d, [side]: { ...d[side], [key]: value } }));
  }

  protected register(side: TacticalSide): void {
    const d = this.drafts()[side];
    if (!d.finishing || !d.origin || !d.player) {
      this.dialog.toast('Selecciona todos los campos tácticos', 'warn');
      return;
    }
    this.store.registerTactical(side, d.finishing, d.origin, d.player);
    this.dialog.toast(d.finishing === 'Gol' ? 'Acción registrada · gol sumado' : 'Acción táctica registrada');
  }

}
