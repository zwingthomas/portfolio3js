// A small picture for each catalog card, drawn in that floor's own colours so
// the card hints at the kind of site behind the doors. Decoration only: the
// card's text carries everything a reader needs.

const MONO = '"JetBrains Mono Variable", ui-monospace, Menlo, monospace';

function MachineRoom() {
  // Three dials and a strip of levels. Nothing here is a reading: the floor
  // itself shows the live ones.
  const dials = [
    [52, -38],
    [116, 24],
    [180, -8],
  ];
  const levels = [18, 30, 24, 38, 28, 44, 34, 22];
  return (
    <>
      <rect width="320" height="96" fill="#0c1017" />
      {dials.map(([cx, turn]) => (
        <g key={cx} transform={`translate(${cx} 52)`}>
          <circle r="24" fill="#111822" stroke="#2c3644" strokeWidth="1.2" />
          <path d="M-17 10A20 20 0 1 1 17 10" fill="none" stroke="#1d4a2a" strokeWidth="3" strokeLinecap="round" />
          <path d="M9.4 -17.6A20 20 0 0 1 17 10" fill="none" stroke="#7a5a12" strokeWidth="3" strokeLinecap="round" />
          <line x1="0" y1="0" x2="0" y2="-16" stroke="#dbe3ec" strokeWidth="1.6" strokeLinecap="round" transform={`rotate(${turn})`} />
          <circle r="2.6" fill="#dbe3ec" />
        </g>
      ))}
      <g transform="translate(224 22)">
        {levels.map((level, index) => (
          <rect key={index} x={index * 10} y={52 - level} width="6" height={level} rx="2" fill={index === 5 ? '#fbb315' : '#0aac23'} />
        ))}
        <line x1="-2" x2="78" y1="54" y2="54" stroke="#2c3644" strokeWidth="1" />
      </g>
    </>
  );
}

// The method itself, small: a seed prompt makes a seed package, and a loop
// with a gate in it turns that into software.
function Factory() {
  return (
    <>
      <rect width="320" height="96" fill="#14161a" />
      <path d="M78 48h14M170 48h13M241 48h15" fill="none" stroke="#4a5462" strokeWidth="1.4" strokeLinecap="round" />
      <rect x="14" y="36" width="64" height="24" rx="7" fill="#1b1f26" stroke="#3a424d" />
      <text x="46" y="50.8" fill="#c8d0da" fontSize="7.6" fontWeight="600" textAnchor="middle">
        seed prompt
      </text>
      <rect x="94" y="36" width="76" height="24" rx="7" fill="#1b1f26" stroke="#3a424d" />
      <text x="132" y="50.8" fill="#c8d0da" fontSize="7.6" fontWeight="600" textAnchor="middle">
        seed package
      </text>
      <circle cx="212" cy="48" r="27" fill="#171b22" stroke="#262b33" strokeWidth="5" />
      <path d="M212 21a27 27 0 1 1-23.4 13.5" fill="none" stroke="#338ced" strokeWidth="2" strokeLinecap="round" />
      <path d="M184.6 28.4l4.2 6.4 6.2-4.2" fill="none" stroke="#338ced" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="212" y="46.5" fill="#e9edf2" fontSize="8.4" fontWeight="700" textAnchor="middle">
        loop
      </text>
      <text x="212" y="57" fill="#9ca7b3" fontSize="6.6" textAnchor="middle">
        build · gate
      </text>
      <rect x="257" y="36" width="50" height="24" rx="7" fill="#12261a" stroke="#1d4a2a" />
      <text x="282" y="50.8" fill="#5fd47a" fontSize="7.6" fontWeight="600" textAnchor="middle">
        software
      </text>
    </>
  );
}

function Traxii() {
  return (
    <>
      <rect width="320" height="96" fill="#fffdf7" />
      <rect x="18" y="16" width="118" height="9" rx="4.5" fill="#2b2620" />
      {[
        [18, 44, '#fbe7c2', '#8a5a12'],
        [68, 56, '#dff1e6', '#1f6b3f'],
        [130, 38, '#e4e9fb', '#3148a8'],
      ].map(([x, width, fill, stroke]) => (
        <rect key={x} x={x} y="35" width={width} height="13" rx="6.5" fill={fill} stroke={stroke} strokeOpacity="0.35" />
      ))}
      <rect x="18" y="60" width="176" height="5" rx="2.5" fill="#d9d2c3" />
      <rect x="18" y="71" width="148" height="5" rx="2.5" fill="#e6e0d3" />
      <rect x="18" y="82" width="162" height="5" rx="2.5" fill="#e6e0d3" />
      <rect x="236" y="10" width="46" height="78" rx="9" fill="#ffffff" stroke="#2b2620" strokeWidth="1.5" />
      <rect x="249" y="15" width="20" height="3" rx="1.5" fill="#2b2620" />
      <rect x="243" y="26" width="32" height="20" rx="4" fill="#fbe7c2" />
      <rect x="243" y="51" width="32" height="5" rx="2.5" fill="#e6e0d3" />
      <rect x="243" y="60" width="22" height="5" rx="2.5" fill="#e6e0d3" />
      <rect x="243" y="72" width="32" height="9" rx="4.5" fill="#2b2620" />
    </>
  );
}

function Dstbh() {
  const node = (x, y, width, fill = '#ffffff', stroke = '#b9aeea') => (
    <rect x={x} y={y} width={width} height="18" rx="6" fill={fill} stroke={stroke} strokeWidth="1.2" />
  );
  return (
    <>
      <rect width="320" height="96" fill="#f4f2fb" />
      <g fill="none" stroke="#9c8fe0" strokeWidth="1.4">
        <path d="M72 48 C92 48 92 24 112 24" />
        <path d="M72 48 C92 48 92 48 112 48" />
        <path d="M72 48 C92 48 92 72 112 72" />
        <path d="M168 24 C190 24 190 48 212 48" />
        <path d="M168 48 L212 48" />
        <path d="M168 72 C190 72 190 48 212 48" />
        <path d="M262 48 L286 48" />
      </g>
      {node(18, 39, 54, '#6a4ce2', '#6a4ce2')}
      {node(112, 15, 56)}
      {node(112, 39, 56)}
      {node(112, 63, 56)}
      {node(212, 39, 50)}
      <circle cx="294" cy="48" r="8" fill="#ffffff" stroke="#6a4ce2" strokeWidth="1.6" />
      <path d="M290.5 48 L293 50.6 L298 45.2" fill="none" stroke="#6a4ce2" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="26" y="45.5" width="38" height="5" rx="2.5" fill="#ffffff" fillOpacity="0.9" />
      {[21, 45, 69].map((y) => (
        <rect key={y} x="120" y={y} width="34" height="5" rx="2.5" fill="#d8d1f4" />
      ))}
      <rect x="220" y="45.5" width="30" height="5" rx="2.5" fill="#d8d1f4" />
    </>
  );
}

function Eleven() {
  const bars = [112, 12, 70, 34, 98];
  return (
    <>
      <rect width="320" height="96" fill="#f3ecdf" />
      <line x1="18" x2="302" y1="14" y2="14" stroke="#2a221a" strokeWidth="1.5" />
      <line x1="18" x2="302" y1="17.5" y2="17.5" stroke="#2a221a" strokeWidth="0.6" />
      <text x="18" y="76" fill="#2a221a" fontFamily='Georgia, "Times New Roman", serif' fontSize="58" fontWeight="700" letterSpacing="-3">
        11
      </text>
      <rect x="96" y="30" width="62" height="4" rx="2" fill="#2a221a" fillOpacity="0.55" />
      <rect x="96" y="40" width="50" height="4" rx="2" fill="#2a221a" fillOpacity="0.3" />
      <rect x="96" y="50" width="58" height="4" rx="2" fill="#2a221a" fillOpacity="0.3" />
      <rect x="96" y="60" width="40" height="4" rx="2" fill="#2a221a" fillOpacity="0.3" />
      <line x1="184" x2="184" y1="28" y2="84" stroke="#2a221a" strokeOpacity="0.5" strokeWidth="1" />
      {bars.map((width, index) => (
        <rect key={index} x="184.5" y={30 + index * 11} width={width} height="7" rx="2" fill="#8c4a2f" />
      ))}
    </>
  );
}

function Record() {
  return (
    <>
      <rect width="320" height="96" fill="#ffffff" />
      <rect x="18" y="12" width="284" height="20" rx="5" fill="#f2f4f8" stroke="#d9dee6" />
      <text x="27" y="25.5" fill="#0f62fe" fontFamily={MONO} fontSize="8.5" fontWeight="600">
        SELECT
      </text>
      <text x="64" y="25.5" fill="#3c4653" fontFamily={MONO} fontSize="8.5">
        what, result
      </text>
      <text x="131" y="25.5" fill="#0f62fe" fontFamily={MONO} fontSize="8.5" fontWeight="600">
        FROM
      </text>
      <text x="158" y="25.5" fill="#3c4653" fontFamily={MONO} fontSize="8.5">
        impact
      </text>
      {[0, 1, 2, 3].map((row) => {
        const y = 41 + row * 12.5;
        return (
          <g key={row}>
            {row === 1 && <rect x="18" y={y - 3.5} width="284" height="12.5" fill="#edf3ff" />}
            <rect x="24" y={y} width="54" height="5" rx="2.5" fill={row === 1 ? '#9db8ee' : '#dfe4eb'} />
            <rect x="96" y={y} width={[120, 150, 98, 134][row]} height="5" rx="2.5" fill={row === 1 ? '#9db8ee' : '#e8ecf1'} />
            <rect x="268" y={y} width="28" height="5" rx="2.5" fill={row === 1 ? '#9db8ee' : '#dfe4eb'} />
            <line x1="18" x2="302" y1={y + 9} y2={y + 9} stroke="#eceff3" strokeWidth="1" />
          </g>
        );
      })}
    </>
  );
}

function Contact() {
  return (
    <>
      <rect width="320" height="96" fill="#0f1720" />
      <rect x="18" y="13" width="34" height="15" rx="4" fill="#123524" stroke="#1f5b3c" />
      <text x="35" y="23.6" fill="#5fd9a0" fontFamily={MONO} fontSize="8" fontWeight="600" textAnchor="middle">
        POST
      </text>
      <text x="60" y="24" fill="#e6ebf2" fontFamily={MONO} fontSize="9.5">
        /contact
      </text>
      <rect x="18" y="38" width="284" height="48" rx="7" fill="#0a1017" stroke="#223044" />
      <text x="28" y="52" fill="#7f8ea0" fontFamily={MONO} fontSize="8">
        {'{'}
      </text>
      <rect x="38" y="57" width="26" height="5" rx="2.5" fill="#8bb8f5" />
      <rect x="70" y="57" width="74" height="5" rx="2.5" fill="#8fd6a6" />
      <rect x="38" y="67" width="38" height="5" rx="2.5" fill="#8bb8f5" />
      <rect x="82" y="67" width="128" height="5" rx="2.5" fill="#8fd6a6" />
      <text x="28" y="82" fill="#7f8ea0" fontFamily={MONO} fontSize="8">
        {'}'}
      </text>
      <rect x="250" y="13" width="52" height="15" rx="7.5" fill="#152030" stroke="#223044" />
      <circle cx="260" cy="20.5" r="2.6" fill="#0aac23" />
      <rect x="267" y="18" width="27" height="5" rx="2.5" fill="#55657a" />
    </>
  );
}

// A lab notebook on a green computation pad: a code cell, and under it the
// small plot that cell printed.
function Archive({ floor }) {
  const marks = [
    [150, 71],
    [168, 66],
    [186, 68],
    [204, 58],
    [222, 61],
    [240, 49],
    [258, 52],
    [276, 43],
    [294, 46],
  ];
  return (
    <>
      <rect width="320" height="96" fill="#eef2e4" />
      <g stroke="#cddbbd" strokeWidth="0.6">
        {[16, 32, 48, 64, 80].map((y) => (
          <line key={y} x1="0" x2="320" y1={y} y2={y} />
        ))}
        {[48, 80, 112, 144, 176, 208, 240, 272, 304].map((x) => (
          <line key={x} x1={x} x2={x} y1="0" y2="96" />
        ))}
      </g>
      <line x1="30" x2="30" y1="0" y2="96" stroke="#d9a79b" strokeWidth="1" />
      <text x="36" y="20.5" fill="#5e7350" fontFamily={MONO} fontSize="7">
        In [{floor}]:
      </text>
      <rect x="72" y="10" width="232" height="17" rx="3" fill="#fbfdf6" stroke="#bfd0ad" />
      <rect x="80" y="16" width="40" height="5" rx="2.5" fill="#2f6d3f" />
      <rect x="126" y="16" width="64" height="5" rx="2.5" fill="#9fb48f" />
      <rect x="196" y="16" width="30" height="5" rx="2.5" fill="#c5d3b7" />
      <text x="36" y="45.5" fill="#a7563f" fontFamily={MONO} fontSize="7">
        Out[{floor}]:
      </text>
      <rect x="72" y="35" width="232" height="52" rx="3" fill="#fbfdf6" stroke="#bfd0ad" />
      <rect x="80" y="43" width="34" height="4" rx="2" fill="#8fa27f" />
      <rect x="80" y="52" width="46" height="4" rx="2" fill="#c5d3b7" />
      <rect x="80" y="61" width="40" height="4" rx="2" fill="#c5d3b7" />
      <rect x="80" y="70" width="44" height="4" rx="2" fill="#c5d3b7" />
      <line x1="140" x2="296" y1="80" y2="80" stroke="#9fb48f" strokeWidth="1" />
      <line x1="140" x2="140" y1="42" y2="80" stroke="#9fb48f" strokeWidth="1" />
      <polyline
        points={marks.map((mark) => mark.join(',')).join(' ')}
        fill="none"
        stroke="#2f6d3f"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {marks.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="2.3" fill="#2f6d3f" stroke="#fbfdf6" strokeWidth="1.2" />
      ))}
    </>
  );
}

// A rate card: the old bill as one bar, the new one as 77.77% of its length.
function Seventy7() {
  const full = 168;
  return (
    <>
      <rect width="320" height="96" fill="#f7f3ea" />
      <line x1="18" x2="302" y1="16" y2="16" stroke="#2a2118" strokeWidth="2" />
      <text x="18" y="62" fill="#2a2118" fontSize="30" fontWeight="760" letterSpacing="-1.2">
        77.77
        <tspan fill="#8a6b3c" fontSize="17" dx="3">
          %
        </tspan>
      </text>
      <rect x="18" y="74" width="74" height="4" rx="2" fill="#cdbfa6" />
      <rect x="134" y="34" width={full} height="12" rx="3" fill="#d9cdb6" />
      <rect x="134" y="56" width={full * 0.7777} height="12" rx="3" fill="#1f6b4a" />
      <line x1={134 + full * 0.7777} x2={134 + full * 0.7777} y1="28" y2="74" stroke="#2a2118" strokeWidth="1" strokeDasharray="2 3" />
      <rect x="134" y="78" width="46" height="4" rx="2" fill="#cdbfa6" />
    </>
  );
}

// A journal kept on the roof: a page of lines, and a few lights to steer by.
function Roof() {
  const lights = [
    [206, 26],
    [232, 44],
    [262, 30],
    [286, 52],
    [250, 66],
  ];
  return (
    <>
      <rect width="320" height="96" fill="#0b0e17" />
      <rect x="18" y="16" width="118" height="7" rx="3.5" fill="#e9e4d6" />
      <rect x="18" y="32" width="150" height="4" rx="2" fill="#39425a" />
      <rect x="18" y="42" width="138" height="4" rx="2" fill="#39425a" />
      <rect x="18" y="52" width="146" height="4" rx="2" fill="#39425a" />
      <rect x="18" y="62" width="96" height="4" rx="2" fill="#39425a" />
      <rect x="18" y="78" width="52" height="4" rx="2" fill="#c9a45c" />
      <polyline points={lights.map((light) => light.join(',')).join(' ')} fill="none" stroke="#39425a" strokeWidth="1" />
      {lights.map(([x, y], index) => (
        <circle key={x} cx={x} cy={y} r={index === 1 ? 3 : 2} fill={index === 1 ? '#c9a45c' : '#e9e4d6'} />
      ))}
      <line x1="184" x2="320" y1="84" y2="84" stroke="#1c2233" strokeWidth="1.2" />
    </>
  );
}

const PICTURES = {
  'machine-room': MachineRoom,
  factory: Factory,
  traxii: Traxii,
  dstbh: Dstbh,
  elevator11: Eleven,
  record: Record,
  archive: Archive,
  contact: Contact,
  seventy7: Seventy7,
  roof: Roof,
};

// `floor` is the key the building gives that floor, for a picture that shows it.
export default function Thumb({ slug, floor }) {
  const Picture = PICTURES[slug];
  if (!Picture) return null;
  return (
    <svg className="lobby-thumb" viewBox="0 0 320 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <Picture floor={floor} />
    </svg>
  );
}
