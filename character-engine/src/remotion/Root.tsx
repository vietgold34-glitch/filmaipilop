import { Composition } from 'remotion';
import { CharacterScene, type CharacterSceneProps } from './CharacterScene';
import { parseScene } from '../engine/script';
import { sceneFrames } from '../engine/timeline';
import showcase from '../../examples/hero-showcase.json';
import { FilmComposition, type FilmProps } from './FilmComposition';
import { parseFilm, filmFrames } from '../film/schema';

const defaultFilm = parseFilm({ version: 1, width: 1080, height: 1920, fps: 30, duration: 2, shots: [{ t: 0, dur: 2, background: 'street' }] });

const defaultScene = parseScene(showcase);

export function RemotionRoot() {
  return (
    <>
    <Composition
      id="CharacterScene"
      component={CharacterScene}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={sceneFrames(defaultScene)}
      defaultProps={{ scene: defaultScene } as CharacterSceneProps}
      calculateMetadata={({ props }) => {
        const scene = parseScene(props.scene);
        return { durationInFrames: sceneFrames(scene), width: scene.width, height: scene.height, fps: scene.fps, props: { ...props, scene } };
      }}
    />
    <Composition
      id="Film"
      component={FilmComposition}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={filmFrames(defaultFilm)}
      defaultProps={{ film: defaultFilm } as FilmProps}
      calculateMetadata={({ props }) => {
        const film = parseFilm(props.film);
        return { durationInFrames: filmFrames(film), width: film.width, height: film.height, fps: film.fps, props: { ...props, film } };
      }}
    />
    </>
  );
}
