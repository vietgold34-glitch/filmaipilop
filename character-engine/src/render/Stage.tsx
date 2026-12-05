/** Phông nền đơn giản cho preview/render thử (phông thật của từng video làm ở giai đoạn sau). */
export function Stage({ kind, width, height }: { kind: 'studio' | 'lab' | 'transparent'; width: number; height: number }) {
  if (kind === 'transparent') return null;
  const floorY = height * 0.78;
  if (kind === 'lab') {
    return (
      <g id="stage-lab">
        <rect width={width} height={height} fill="#e9dcc3" />
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1={0} y1={i * 140} x2={width} y2={i * 140} stroke="#dccbaa" strokeWidth={4} />
        ))}
        <rect x={80} y={floorY - 700} width={360} height={26} rx={6} fill="#8a5a36" />
        {[110, 190, 270, 350].map((x, i) => (
          <rect key={x} x={x} y={floorY - 700 - 60 - i * 8} width={50} height={60 + i * 8} rx={8} fill={['#4fb3bf', '#f2b632', '#e4483f', '#7fb069'][i]} stroke="#1d1a2b" strokeWidth={5} />
        ))}
        <rect y={floorY} width={width} height={height - floorY} fill="#b98b5e" />
        <rect y={floorY} width={width} height={10} fill="#8a5a36" />
      </g>
    );
  }
  return (
    <g id="stage-studio">
      <defs>
        <radialGradient id="studio-bg" cx="50%" cy="42%" r="75%">
          <stop offset="0%" stopColor="#fff4de" />
          <stop offset="100%" stopColor="#f2cfa3" />
        </radialGradient>
      </defs>
      <rect width={width} height={height} fill="url(#studio-bg)" />
      <ellipse cx={width / 2} cy={floorY + 40} rx={width * 0.62} ry={90} fill="#e7b98a" />
      <ellipse cx={width / 2} cy={floorY + 30} rx={width * 0.55} ry={70} fill="#efc79b" />
    </g>
  );
}

export function Caption({ text, width, height, y = 0.7 }: { text: string; width: number; height: number; y?: number }) {
  return (
    <text
      x={width / 2}
      y={height * y}
      textAnchor="middle"
      fontFamily="'Arial Black', 'Helvetica Neue', Arial, sans-serif"
      fontWeight={900}
      fontSize={82}
      fill="#fff"
      stroke="#1d1a2b"
      strokeWidth={14}
      paintOrder="stroke"
      strokeLinejoin="round"
    >
      {text}
    </text>
  );
}
