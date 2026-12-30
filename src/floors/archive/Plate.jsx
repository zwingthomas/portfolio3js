import { useMemo } from 'react';
import Stage from '../../shared/stage/Stage.jsx';
import { FIRST_YEAR, LAST_YEAR, MONTH_NAMES } from './projects.js';
import { MARKS, PLATE_LABEL } from './coil.js';

const scene = () => import('./scene.js');

// The dial names the month each quarter opens with.
const QUARTERS = [0, 3, 6, 9];

const YEARS = [];
for (let year = FIRST_YEAR; year <= LAST_YEAR + 1; year += 1) YEARS.push(year);

// The plate itself: the 3D figure and the lettering laid over it. The scene
// moves the lettering every frame; React only decides what the letters say.
export default function Plate({ focus }) {
  const params = useMemo(() => ({ focus }), [focus]);
  return (
    <Stage className="ar-plate-stage" load={scene} params={params} label={PLATE_LABEL}>
      {/* Shown only if the drawing has still not arrived after a few seconds. */}
      <p className="ar-plate-wait">
        The plate is drawn with WebGL, which this browser has not provided. Cell 3 below charts the same days.
      </p>
      <div className="ar-plate-labels">
        {YEARS.map((year) => (
          <span key={year} className="ar-plate-year" data-year={year} data-after={year > LAST_YEAR || undefined}>
            {year}
          </span>
        ))}
        {QUARTERS.map((month) => (
          <span key={month} className="ar-plate-month" data-month={month}>
            {MONTH_NAMES[month]}
          </span>
        ))}
        {MARKS.map((mark, index) => (
          <span key={mark.start} className="ar-plate-no" data-mark={index}>
            {mark.text}
          </span>
        ))}
      </div>
    </Stage>
  );
}
