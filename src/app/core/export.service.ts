import { Injectable, inject } from '@angular/core';
import { DialogService } from './dialog.service';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { EV, HOME_NAME } from './constants';
import { countEvents, fileSafe, rivalName, scoreLine, shotDistance, totalStat } from './match-logic';
import { COURT_LINES, COURT_SPOTS, GOAL, Pt } from './court';
import { COURT, SHOT_RESULTS } from './constants';
import type { jsPDF as JsPDF } from 'jspdf';
import { Shot } from './models';
import { MatchState } from './models';

/**
 * Exporta el informe a Excel y PDF.
 * - Web en ordenador: descarga directa.
 * - PWA en móvil: Web Share API con el archivo (si no, descarga).
 * - Android/iOS: se guarda en caché y se abre la hoja nativa de compartir
 *   (WhatsApp, Drive, Archivos, correo...).
 * Las librerías se cargan bajo demanda para no penalizar el arranque.
 */
@Injectable({ providedIn: 'root' })
export class ExportService {
  private readonly dialog = inject(DialogService);

  async excel(s: MatchState): Promise<void> {
    const { default: writeExcelFile } = await import('write-excel-file/browser');
    const rival = rivalName(s);
    type Row = (string | number | null)[];
    const rows: Row[] = [
      ['UNION SANTA COLOMA - INFORME DE PARTIDO'],
      ['Jornada:', s.match.jornada, 'Rival:', rival],
      ['Fecha:', s.match.fecha, 'Lugar:', s.match.lugar],
      ['Hora:', s.match.hora, 'Árbitros:', [s.match.arbitro1, s.match.arbitro2].filter(Boolean).join(' / ')],
      ['Resultado Final:', scoreLine(s)],
      [],
      ['ESTADÍSTICAS DE JUGADORES'],
      ['Dorsal', 'Jugador', 'Posición', 'Conv.', 'P1 Seg', 'P2 Seg', 'Recuperaciones (P1+P2)', 'Pérdidas (P1+P2)'],
      ...s.home.map((p): Row => [
        p.num, p.name, p.pos, p.conv ? 'Sí' : 'No', p.p1Seconds, p.p2Seconds,
        totalStat(p, 'recuperaciones'), totalStat(p, 'perdidas'),
      ]),
      [],
      ['INCIDENCIAS DEL PARTIDO'],
      ['Periodo', 'Tiempo', 'Equipo', 'Jugador / Protagonista', 'Tipo de Incidencia'],
      ...s.events.map((ev): Row => [
        `${ev.period}ª Parte`, ev.time, ev.team === 'home' ? HOME_NAME : rival, ev.player, ev.type,
      ]),
      [],
      ['ACCIONES TÁCTICAS'],
      ['Equipo', 'Periodo', 'Tiempo', 'Finalización', 'Origen', 'Jugador'],
      ...(['own', 'rival'] as const).flatMap((side) =>
        s.tacticalActions[side].map((a): Row => [
          side === 'own' ? HOME_NAME : rival, `${a.period}ª Parte`, a.time, a.finishingType, a.origin, a.player,
        ]),
      ),
      [],
      ['MAPA DE TIROS (x = ancho 0-20 m desde la izquierda, y = distancia a la línea de gol)'],
      ['Equipo', 'Periodo', 'Tiempo', 'Jugador', 'Resultado', 'x (m)', 'y (m)', 'Distancia (m)'],
      ...s.shots.map((sh): Row => [
        sh.team === 'home' ? HOME_NAME : rival, `${sh.period}ª Parte`, sh.time, sh.player,
        shotLabel(sh.result), sh.x, sh.y, shotDistance(sh),
      ]),
    ];
    const blob = await writeExcelFile(rows, {
      sheet: 'Resumen Partido',
      columns: [{ width: 16 }, { width: 22 }, { width: 22 }, { width: 26 }, { width: 26 }, { width: 10 }, { width: 22 }, { width: 18 }],
    }).toBlob();
    await this.deliver(blob, `Union_Santa_Coloma_${fileSafe(rival)}_Informe.xlsx`);
  }

  async pdf(s: MatchState): Promise<void> {
    const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    const rival = rivalName(s);
    // Las fuentes estándar de PDF no tienen emojis: se eliminan del texto.
    const clean = (t: string) => t.replace(/[\p{Extended_Pictographic}️]/gu, '').trim();
    const h = countEvents(s, 'home', EV.goal);
    const r = countEvents(s, 'away', EV.goal);

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const blue: [number, number, number] = [29, 78, 216];
    doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...blue);
    doc.text('UNION SANTA COLOMA — INFORME TÁCTICO Y DE PARTIDO', 105, 18, { align: 'center' });
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(100, 116, 139);
    doc.text(`Jornada: ${s.match.jornada} | Rival: ${rival} | Fecha: ${s.match.fecha} | Lugar: ${s.match.lugar}`, 105, 25, { align: 'center' });
    doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(15, 23, 42);
    const result = s.match.lugar === 'Fuera' ? `${rival} ${r} — ${h} ${HOME_NAME}` : `${HOME_NAME} ${h} — ${r} ${rival}`;
    doc.text(`Resultado Final: ${result}`, 105, 35, { align: 'center' });
    doc.setDrawColor(...blue).setLineWidth(0.8).line(10, 40, 200, 40);

    doc.setFontSize(12).setTextColor(...blue).text('Rendimiento de Jugadores (Recuperaciones y Pérdidas)', 10, 49);
    autoTable(doc, {
      startY: 52,
      head: [['Dorsal', 'Jugador', 'Posición', 'Tiempo', 'Recuperaciones', 'Pérdidas']],
      body: s.home.filter((p) => p.conv).map((p) => {
        const secs = p.p1Seconds + p.p2Seconds;
        return [`#${p.num}`, p.name, p.pos, `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`,
          totalStat(p, 'recuperaciones'), totalStat(p, 'perdidas')];
      }),
      headStyles: { fillColor: [30, 41, 59] },
      styles: { fontSize: 9 },
      columnStyles: { 0: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' },
        4: { halign: 'center', textColor: [16, 185, 129], fontStyle: 'bold' },
        5: { halign: 'center', textColor: [239, 68, 68], fontStyle: 'bold' } },
      margin: { left: 10, right: 10 },
    });

    const afterPlayers = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
    doc.setFontSize(12).setTextColor(...blue).text('Cronología de Incidencias', 10, afterPlayers);
    autoTable(doc, {
      startY: afterPlayers + 3,
      head: [['Tiempo', 'Protagonista', 'Incidencia']],
      body: s.events.length
        ? s.events.map((ev) => [`${ev.period}ª - ${ev.time}`, `${ev.player} (${ev.team === 'home' ? HOME_NAME : rival})`, clean(ev.type)])
        : [[{ content: 'Sin incidencias registradas', colSpan: 3, styles: { halign: 'center', textColor: [100, 116, 139] } }]],
      headStyles: { fillColor: [51, 65, 85] },
      styles: { fontSize: 8.5 },
      columnStyles: { 0: { halign: 'center', cellWidth: 25 }, 2: { fontStyle: 'bold' } },
      margin: { left: 10, right: 10 },
    });

    const tactics = (['own', 'rival'] as const).flatMap((side) =>
      s.tacticalActions[side].map((a) => [side === 'own' ? HOME_NAME : rival, `${a.period}ª - ${a.time}`, a.finishingType, a.origin, a.player]),
    );
    if (tactics.length) {
      const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
      doc.setFontSize(12).setTextColor(...blue).text('Acciones Tácticas', 10, y);
      autoTable(doc, {
        startY: y + 3,
        head: [['Equipo', 'Tiempo', 'Finalización', 'Origen', 'Jugador']],
        body: tactics,
        headStyles: { fillColor: [51, 65, 85] },
        styles: { fontSize: 8.5 },
        margin: { left: 10, right: 10 },
      });
    }

    if (s.shots.length) {
      doc.addPage();
      doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(...blue).text('Mapa de tiros', 105, 16, { align: 'center' });
      drawShotMap(doc, 12, 28, 88, s.shots.filter((x) => x.team === 'home'), HOME_NAME);
      drawShotMap(doc, 110, 28, 88, s.shots.filter((x) => x.team === 'away'), rival);
      // Leyenda
      let lx = 40;
      doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(15, 23, 42);
      for (const r of SHOT_RESULTS) {
        drawMarker(doc, r.value, lx, 150, 1.6);
        doc.text(r.label, lx + 3, 151.2);
        lx += 32;
      }
    }

    await this.deliver(doc.output('blob'), `Union_Santa_Coloma_${fileSafe(rival)}_Informe.pdf`);
  }

  /** Descarga (web) o guarda y comparte (nativo). */
  private async deliver(blob: Blob, fileName: string): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      // PWA en móvil: hoja nativa de compartir (WhatsApp, Archivos, Drive…) si el navegador lo permite.
      const file = new File([blob], fileName, { type: blob.type });
      const touch = matchMedia('(pointer: coarse)').matches;
      if (touch && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: fileName });
        } catch (err) {
          // Si generar el archivo tardó demasiado, el navegador exige un nuevo toque del usuario.
          if ((err as DOMException)?.name !== 'NotAllowedError') throw err;
          if (await this.dialog.confirm('Informe listo', fileName, 'Compartir')) {
            await navigator.share({ files: [file], title: fileName });
          }
        }
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      return;
    }
    const data = await blobToBase64(blob);
    const { uri } = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
    await Share.share({ title: fileName, files: [uri] });
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const shotLabel = (r: Shot['result']): string => SHOT_RESULTS.find((x) => x.value === r)?.label ?? r;

/** Marcador de un tiro en el PDF (mismos símbolos que en la app). */
function drawMarker(doc: JsPDF, result: Shot['result'], x: number, y: number, r: number): void {
  doc.setLineWidth(0.4);
  if (result === 'gol') {
    doc.setFillColor(16, 185, 129).setDrawColor(255, 255, 255).circle(x, y, r, 'FD');
  } else if (result === 'puerta') {
    doc.setFillColor(255, 255, 255).setDrawColor(29, 78, 216).setLineWidth(0.6).circle(x, y, r * 0.9, 'FD');
  } else if (result === 'fuera') {
    doc.setDrawColor(100, 116, 139).setLineWidth(0.6);
    doc.line(x - r * 0.75, y - r * 0.75, x + r * 0.75, y + r * 0.75);
    doc.line(x + r * 0.75, y - r * 0.75, x - r * 0.75, y + r * 0.75);
  } else {
    doc.setFillColor(245, 158, 11).setDrawColor(255, 255, 255);
    doc.triangle(x, y - r, x + r * 0.95, y + r * 0.75, x - r * 0.95, y + r * 0.75, 'FD');
  }
}

/** Dibuja media pista con los tiros de un equipo. (x0, y0) = esquina superior izquierda, ancho en mm. */
function drawShotMap(doc: JsPDF, x0: number, y0: number, width: number, shots: Shot[], title: string): void {
  const k = width / COURT.width;
  const P = ([x, y]: Pt): [number, number] => [x0 + x * k, y0 + 6 + y * k];
  doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(15, 23, 42);
  const goals = shots.filter((s) => s.result === 'gol').length;
  doc.text(`${title} · ${shots.length} tiros · ${goals} goles`, x0 + width / 2, y0, { align: 'center' });
  doc.setFillColor(240, 245, 240).rect(x0, y0 + 6, width, COURT.length * k, 'F');
  doc.setDrawColor(148, 163, 184).setLineWidth(0.3);
  for (const line of [...COURT_LINES, GOAL]) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = P(line[i - 1]);
      const [bx, by] = P(line[i]);
      doc.line(ax, ay, bx, by);
    }
  }
  doc.setFillColor(148, 163, 184);
  for (const sp of COURT_SPOTS) { const [sx, sy] = P(sp); doc.circle(sx, sy, 0.4, 'F'); }
  for (const sh of shots) { const [sx, sy] = P([sh.x, sh.y]); drawMarker(doc, sh.result, sx, sy, 1.6); }
}
