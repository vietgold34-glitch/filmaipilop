import { Composition } from 'remotion';
import { CharacterScene, type CharacterSceneProps } from './CharacterScene';
import { parseScene } from '../engine/script';
import { sceneFrames } from '../engine/timeline';
import showcase from '../../examples/hero-showcase.json';

const defaultScene = parseScene(showcase);

export function RemotionRoot() {
  return (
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
  );
}
