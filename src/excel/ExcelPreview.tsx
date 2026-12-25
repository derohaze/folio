import React, { useMemo } from 'react';
import { evaluateSheet } from './formula';
import { displayExcelValue, excelPaper, excelVisual, mix, resolveExcelTheme } from './excelStyles';
import type { ExcelMerge, ExcelSheet, ExcelWorkbook } from './excelTypes';
import './excel.css';

type MergeGrid = { starts: Map<string, ExcelMerge>; covered: Set<string> };
function mergeGrid(merges: ExcelMerge[] = []): MergeGrid {
  const starts = new Map<string, ExcelMerge>(), covered = new Set<string>();
  for (const m of merges) {
    starts.set(m.r + ',' + m.c, m);
    for (let r = m.r; r < m.r + m.rs; r++) for (let c = m.c; c < m.c + m.cs; c++) {
      if (r !== m.r || c !== m.c) covered.add(r + ',' + c);
    }
  }
  return { starts, covered };
}

type CellSelection={sheet:number;row:number;column:number;text:string};
export function ExcelSheetPreview({ sheet, workbook, sheetIndex=0, onSelectCell, selectedCell }: {
  sheet: ExcelSheet; workbook: ExcelWorkbook; sheetIndex?:number; onSelectCell?:(cell:CellSelection)=>void; selectedCell?:CellSelection|null;
}) {
  const { design, accent, font } = resolveExcelTheme(workbook);
  const paper = excelPaper(design);
  const { starts, covered } = useMemo(() => mergeGrid(sheet.merges), [sheet.merges]);
  const values = useMemo(() => evaluateSheet(sheet), [sheet]);
  const fontFamily = font === 'serif' ? "Georgia, 'Times New Roman', 'IBM Plex Sans Arabic', serif" : "'IBM Plex Sans Arabic', Inter, Tahoma, sans-serif";
  return <div className="excel-surface" dir="rtl" style={{ fontFamily }}>
    <section className="xl-sheet" style={{ '--xl-accent': accent, '--xl-ink': design.ink, '--xl-paper': paper, background: paper } as React.CSSProperties}>
      <div className="xl-sheet-title"><i style={{ background: accent }}/>{sheet.name}</div>
      <div className="xl-sheet-frame">
        <table className="xl-preview-table">
          <colgroup>{sheet.columns.map((w, c) => <col key={c} style={{ width: Math.round(w * 7.4 + 12) + 'px' }}/>)}</colgroup>
          <tbody>
            {sheet.rows.map((row, r) => {
              const height = sheet.rowHeights?.[r];
              const isEmpty = !row.some(cell => cell && (cell.v !== undefined || cell.s)) && !Array.from(starts.values()).some(m => m.r === r);
              if (isEmpty) return <tr key={r} style={{ height: height ? Math.round(height * 4 / 3) + 'px' : '12px' }}><td colSpan={sheet.columns.length}/></tr>;
              return <tr key={r} style={height ? { height: Math.round(height * 4 / 3) + 'px' } : undefined}>
                {sheet.columns.map((_, c) => {
                  if (covered.has(r + ',' + c)) return null;
                  const merge = starts.get(r + ',' + c);
                  const cell = row[c] || {};
                  const visual = excelVisual(cell.s, design, accent);
                  const display = displayExcelValue(values[r]?.[c], visual);
                  const style: React.CSSProperties = {
                    color: visual.color,
                    fontWeight: visual.bold ? 700 : undefined,
                    fontStyle: visual.italic ? 'italic' : undefined,
                    fontSize: (visual.size * 4 / 3).toFixed(1) + 'px',
                    backgroundColor: visual.fill,
                    textAlign: visual.align === 'start' ? undefined : visual.align,
                    borderBottom: visual.borderBottom ? '1px solid ' + visual.borderBottom : undefined,
                    borderTop: visual.borderTop ? '2px solid ' + visual.borderTop : undefined,
                    whiteSpace: visual.wrap ? 'pre-wrap' : undefined,
                  };
                  if (visual.align === 'left') { style.direction = 'ltr'; style.textAlign = 'left'; }
                  const select=()=>onSelectCell?.({sheet:sheetIndex,row:r,column:c,text:String(cell.v??'')});
                  return <td key={c} colSpan={merge?.cs} rowSpan={merge?.rs} style={style}
                    className={selectedCell?.sheet===sheetIndex&&selectedCell.row===r&&selectedCell.column===c?'xl-selected-cell':undefined}
                    tabIndex={onSelectCell?0:undefined} onClick={select} onFocus={select}
                    onKeyDown={e=>{if(e.key==='Enter')select();}}>{display}</td>;
                })}
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      {sheet.images && sheet.images.length > 0 && <div className="xl-sheet-images">
        {sheet.images.map(image => {
          const width = Math.min(image.width, 300);
          const height = Math.max(1, Math.round(image.height * width / Math.max(1, image.width)));
          return <div className="xl-image-card" key={image.id}>
            <img src={image.src} alt="" style={{width, height}}/>
          </div>;
        })}
      </div>}
    </section>
  </div>;
}

export function ExcelPreview({ workbook,onSelectCell,selectedCell }: {
  workbook:ExcelWorkbook;onSelectCell?:(cell:CellSelection)=>void;selectedCell?:CellSelection|null;
}) {
  return <div className="excel-previews">
    {workbook.sheets.map((sheet, i) => <ExcelSheetPreview key={i} sheet={sheet} workbook={workbook} sheetIndex={i}
      onSelectCell={onSelectCell} selectedCell={selectedCell}/>)}
  </div>;
}

// Small helper used by the editor header to show the theme color subtly.
export function excelAccentTint(accent: string) {
  return mix(accent, '#ffffff', 0.9);
}
