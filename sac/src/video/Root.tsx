import { Composition, registerRoot } from "remotion";
import { ProductShort, type ProductShortProps } from "./ProductShort";

const defaults: ProductShortProps = { hook: "", cues: [], image: "", price: "", cta: "Bấm giỏ hàng", durationSec: 5 };

function Root() {
  return (
    <Composition
      id="ProductShort"
      component={ProductShort}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={150}
      defaultProps={defaults}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.durationSec as number) * 30) })}
    />
  );
}

registerRoot(Root);
