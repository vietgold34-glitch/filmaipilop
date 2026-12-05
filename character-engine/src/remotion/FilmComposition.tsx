import { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import type { FilmScript } from '../film/types';
import { FilmView } from '../film/FilmView';

export interface FilmProps {
  film: FilmScript;
  [key: string]: unknown;
}

const FONTS: [string, string][] = [
  ['Lilita One', 'fonts/LilitaOne.ttf'],
  ['Be Vietnam Pro', 'fonts/BeVietnamPro-Black.ttf'],
];

/** Phim nhiều shot. Chờ nạp font trước khi chụp khung để khung đầu không bị font dự phòng. */
export function FilmComposition({ film }: FilmProps) {
  const frame = useCurrentFrame();
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all(
      FONTS.map(async ([name, url]) => {
        const f = new FontFace(name, `url(${staticFile(url)})`);
        await f.load();
        document.fonts.add(f);
      }),
    )
      .catch(() => undefined)
      .finally(() => continueRender(handle));
  }, [handle]);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <FilmView film={film} frame={frame} style={{ width: '100%', height: '100%' }} />
      {film.audio && <Audio src={/^(https?:|data:|blob:)/.test(film.audio.src) ? film.audio.src : staticFile(film.audio.src)} volume={film.audio.volume ?? 1} />}
    </AbsoluteFill>
  );
}
