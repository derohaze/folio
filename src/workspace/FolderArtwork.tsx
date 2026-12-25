import React, { useId } from 'react';

export function FolderArtwork({count, project = false}: {count: number; project?: boolean}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const sheets = Math.min(count, 4);
  return <svg className="folder-art" viewBox="0 0 200 140" aria-hidden="true">
    <defs>
      <linearGradient id={id+'back'} x1="0" y1="0" x2=".8" y2="1">
        <stop stopColor="#383838"/><stop offset="1" stopColor="#242424"/>
      </linearGradient>
      <linearGradient id={id+'front'} x1="0" y1="0" x2=".8" y2="1">
        <stop stopColor="#424242"/><stop offset="1" stopColor="#303030"/>
      </linearGradient>
      <linearGradient id={id+'paper'} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#fff"/><stop offset="1" stopColor="#c8cbd0"/>
      </linearGradient>
    </defs>
    <path d="M12 41 Q12 25 28 25 H72 Q81 25 88 33 L97 41 H173 Q188 41 188 57 V112 Q188 128 172 128 H28 Q12 128 12 112Z"
      fill={'url(#'+id+'back)'} stroke="#4b4b4b" strokeWidth="1"/>
    {Array.from({length: sheets}, (_, i) => {
      const x = 27 + i * 26, y = 17 + (i % 2) * 4;
      const angle = (i - (sheets - 1) / 2) * 7;
      return <g key={i} transform={'rotate('+angle+' '+(x+25)+' 73)'}>
        <g className={'folder-sheet ' + (count <= 12 ? 'folder-sheet-on-hover' : '')} style={{'--sheet-index': i} as React.CSSProperties}>
          <rect x={x+1} y={y+2} width="59" height="73" rx="6" fill="#111" opacity=".35"/>
          <rect x={x} y={y} width="59" height="73" rx="6" fill={'url(#'+id+'paper)'} stroke="#e2e2e2"/>
          <path d={'M'+(x+9)+' '+(y+12)+' h19 m-19 6 h29 m-29 5 h25 m-25 5 h28'} stroke="#9ca2aa" strokeWidth="1.5" opacity=".8"/>
          <rect x={x+9} y={y+35} width="22" height="9" rx="2" fill={i%2 ? '#a1a1aa' : '#8e8e96'}/>
        </g>
      </g>;
    })}
    <g className="folder-flap">
      <path d="M12 63 Q12 48 28 48 H70 Q79 48 87 55 L97 62 H173 Q188 62 188 77 V112 Q188 128 172 128 H28 Q12 128 12 112Z"
        fill={'url(#'+id+'front)'} stroke="#505050" strokeWidth="1.1"/>
      <path d="M28 50 H70 Q79 50 87 57 L96 64 H173" stroke="#666" strokeOpacity=".5" fill="none"/>
      {count > 0 && <g transform="translate(26 100)">
        <circle cx="8" cy="8" r="9" fill="#e4e4e4" stroke="#252525" strokeWidth="2"/>
        <path d="M5 3.5h5l2 2v7H5z M10 3.5v2.5h2" stroke="#555" fill="none" strokeWidth="1.1"/>
        {count > 1 && <g transform="translate(13 0)"><circle cx="8" cy="8" r="9" fill="#52525b" stroke="#252525" strokeWidth="2"/>
          <path d="M5.5 5.5h5v6h-5z M4 4h5" stroke="#fff" fill="none" strokeWidth="1.2" strokeLinejoin="round"/></g>}
      </g>}
      {project && <path d="M155 108h15" stroke="#777" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round"/>}
    </g>
  </svg>;
}
