// The numbered list below the diagram is its full text equivalent.
export default function Sequence({lab}: {lab: {name: string; flow: string[][]; labels: string[]}}) {
  const actors = [...new Set(lab.flow.flatMap(([from, to]) => [from, to]))];
  const gap = 156;
  const width = actors.length * gap;
  const height = 52 + lab.flow.length * 54;
  const x = (actor: string) => (actors.indexOf(actor) + .5) * gap;
  return (
    <div className="diagram" tabIndex={0} role="group" aria-label={lab.name + " 시퀀스 도표"}>
      <svg style={{width, height}} aria-hidden="true">
        {actors.map(actor => (
          <g key={actor}>
            <text x={x(actor)} y="26" fontWeight="600">{actor}</text>
            <line x1={x(actor)} x2={x(actor)} y1="39" y2={height - 8}
              stroke="currentColor" strokeOpacity=".32" strokeDasharray="4 4" />
          </g>
        ))}
        {lab.flow.map(([from, to], i) => {
          const a = x(from), b = x(to);
          const self = a === b;
          const dir = a < b ? 1 : -1;
          const endY = self ? 14 : 0;
          return (
            <g key={i} transform={`translate(0 ${78 + 54 * i})`}>
              <text x={(a + b) / 2} y="-9">{i + 1}. {lab.labels[i]}</text>
              <path d={self ? `M${a} 0h40v14h-40` : `M${a} 0H${b}`}
                stroke="var(--blue)" strokeWidth="1.5" fill="none" />
              <path d={`M${b} ${endY}l${-9 * dir} -5v10Z`} fill="var(--blue)" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
