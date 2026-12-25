/** Capabilities of the presentation workflow. Other editors retain their own exports. */
export const presentationFormats = [
  {format:'XLSX', source:true, output:'copy', conservativeEdit:false, note:'Literal numeric cells only. Workbook copies may lose unsupported features.'},
  {format:'CSV', source:true, output:'none', conservativeEdit:false, note:'UTF-8 delimited data. Export creates an XLSX copy.'},
  {format:'TXT', source:true, output:'none', conservativeEdit:false, note:'Tab-separated UTF-8 data. Instructions can also be loaded from TXT.'},
  {format:'PPTX', source:false, output:'new', conservativeEdit:false, note:'Exports editable slides and charts. Existing presentations cannot be imported.'},
  {format:'PDF', source:false, output:'new', conservativeEdit:false, note:'Exports fixed pages. PDF import and OCR are unavailable here.'},
  {format:'DOCX', source:false, output:'none', conservativeEdit:false, note:'Word export remains available in the Word editor. Conversion to slides is unavailable.'},
] as const;

export const presentationSourceAccept = presentationFormats.filter(f => f.source)
  .map(f => '.' + f.format.toLowerCase()).join(',');
