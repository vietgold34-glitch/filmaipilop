/**
 * Kiểu dữ liệu lõi của Character Engine.
 *
 * Quy ước góc (độ):
 *  - Chi (tay/chân) đo từ phương thẳng xuống, dương = vung về phía trước (hướng nhân vật đang nhìn).
 *  - knee dương = gập gối về sau; elbow dương = gập khuỷu về trước.
 *  - lean/headTilt dương = nghiêng người/cúi đầu về phía trước.
 * Không gian nhân vật: gốc (0,0) ở mặt đất giữa hai bàn chân, y hướng xuống, đơn vị px ở scale 1.
 */

export type Facing = 1 | -1;

/** Bộ hình miệng chuẩn Rhubarb/Preston Blair, để dùng chung với công cụ lip-sync bên ngoài. */
export type Viseme = 'X' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
export const VISEMES: readonly Viseme[] = ['X', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export type HandShape = 'open' | 'fist' | 'point' | 'hold';

export interface Pose {
  /** Dịch gốc (px) so với vị trí đứng: bob khi đi, bật nhảy. */
  rootX: number;
  rootY: number;
  /** Co giãn: >0 bẹp xuống (squash), <0 kéo dài (stretch). */
  squash: number;
  lean: number;
  headTilt: number;
  thighBack: number;
  kneeBack: number;
  thighFront: number;
  kneeFront: number;
  shoulderBack: number;
  elbowBack: number;
  shoulderFront: number;
  elbowFront: number;
  handBack: HandShape;
  handFront: HandShape;
}

export type NumericPoseKey = { [K in keyof Pose]: Pose[K] extends number ? K : never }[keyof Pose];

export type EyeShape = 'normal' | 'happy' | 'closed' | 'wide';

/** Tham số biểu cảm: mọi giá trị số đều nội suy được để chuyển biểu cảm mượt. */
export interface ExpressionParams {
  /** Nâng lông mày (-1 hạ .. 1 nâng) */
  browRaise: number;
  /** Góc lông mày: + = nhíu vào trong (giận), - = xệ ngoài (buồn/lo) */
  browAngle: number;
  /** Độ mở mắt 0..1.3 */
  eyeOpen: number;
  eyeShape: EyeShape;
  /** Kích thước con ngươi 0.5..1.5 */
  pupil: number;
  lookX: number;
  lookY: number;
  /** Mi trên xụp xuống chéo (0..1), dùng cho giận/nghi ngờ */
  lidDrop: number;
  /** Cong miệng -1 (mếu) .. 1 (cười) */
  smile: number;
  /** Mở miệng nền khi không nói 0..1 */
  mouthOpen: number;
  mouthWidth: number;
  /** Lệch miệng (nhếch mép) -1..1 */
  mouthSkew: number;
  blush: number;
  sweat: number;
  tear: number;
  anger: number;
  sparkle: number;
}

export interface ExpressionDef {
  id: string;
  label: string;
  params: ExpressionParams;
}

/** Độ dài xương (px ở scale 1). */
export interface Proportions {
  height: number;
  thigh: number;
  shin: number;
  footLen: number;
  torso: number;
  hipWidth: number;
  shoulderWidth: number;
  upperArm: number;
  forearm: number;
  handR: number;
  headR: number;
  neck: number;
  limbWidth: number;
  legWidth: number;
}

export interface Palette {
  ink: string;
  skin: string;
  skinShade: string;
  hair: string;
  hairShade: string;
  top: string;
  topShade: string;
  accent: string;
  accentShade: string;
  bottom: string;
  bottomShade: string;
  shoe: string;
  shoeSole: string;
  eyeWhite: string;
  iris: string;
  mouth: string;
  tongue: string;
  teeth: string;
  blush: string;
  extra: Record<string, string>;
}

/** Ngoại hình dựng từ thư viện bộ phận; nhân vật mới chỉ cần khai báo dữ liệu. */
export interface Look {
  hair: 'tuft' | 'bun' | 'bob' | 'bald' | 'spiky' | 'side' | 'braid' | 'short' | 'none';
  headwear?: 'goggles' | 'beanie' | 'crown' | 'tophat' | 'bandana' | 'cap' | 'none';
  eyewear?: 'none' | 'round' | 'monocle';
  facialHair?: 'none' | 'mustache' | 'beard' | 'thin';
  neckwear?: 'scarf' | 'tie' | 'bowtie' | 'shawl' | 'none';
  top: 'jacket' | 'shirt' | 'coat' | 'robe' | 'vest' | 'overalls' | 'uniform' | 'cardigan';
  sleeve?: 'rolled' | 'long' | 'short';
  pattern?: 'none' | 'stripes' | 'pinstripe';
  bottom?: 'pants' | 'shorts' | 'skirt';
  strap?: boolean;
  nose: 'button' | 'long' | 'round' | 'big';
  /** độ phình bụng 0..1 */
  belly?: number;
  /** khom lưng (độ), cho người già */
  stoop?: number;
}

export interface CharacterDef {
  id: string;
  code: string;
  name: string;
  role: string;
  bio: string;
  status: 'ready' | 'planned';
  version: number;
  proportions: Proportions;
  palette: Palette;
  look: Look;
  defaultExpression: string;
}

/* ---------------- Điều khiển bằng JSON ---------------- */

export type ActionId = 'idle' | 'walk' | 'run' | 'jump' | 'talk' | 'point' | 'hold' | 'wave' | 'cheer' | 'think' | 'shrug';
export type ArmsOverlay = 'none' | 'point' | 'hold' | 'wave';
export type PropId = 'none' | 'lightbulb' | 'scroll' | 'magnifier' | 'wrench' | 'book' | 'coin' | 'moneybag' | 'cash' | 'teacup' | 'badge';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TrackSegment {
  /** Thời điểm bắt đầu (giây) */
  t: number;
  dur: number;
  action: ActionId;
  /** Lớp tay chồng lên hành động nền (vd. vừa đi vừa cầm đồ) */
  arms?: ArmsOverlay;
  prop?: PropId;
  /** Điểm đến (toạ độ khung hình) cho walk/run/jump */
  to?: Partial<Vec2>;
  /** Mục tiêu chỉ tay (toạ độ khung hình) */
  target?: Vec2;
  facing?: Facing;
  ease?: string;
  /** Độ cao nhảy px */
  height?: number;
}

export interface ExpressionKey {
  t: number;
  name: string;
  /** Thời gian chuyển biểu cảm (giây) */
  blend?: number;
}

export interface MouthCue {
  start: number;
  end: number;
  value: Viseme;
}

export interface LipsyncData {
  /** Độ lệch thời gian (giây) so với đầu cảnh */
  offset: number;
  cues: MouthCue[];
}

export interface ActorScript {
  /** ID nhân vật trong thư viện. Ngoại hình KHÔNG được ghi đè trong kịch bản. */
  character: string;
  /** Tên riêng cho lần xuất hiện (nhiều bản sao cùng nhân vật) */
  instance?: string;
  start: { x: number; y: number; scale?: number; facing?: Facing };
  track: TrackSegment[];
  expressions?: ExpressionKey[];
  lipsync?: LipsyncData;
}

export interface SceneScript {
  version: 1;
  title?: string;
  width: number;
  height: number;
  fps: number;
  /** Độ dài cảnh (giây) */
  duration: number;
  background?: 'studio' | 'lab' | 'transparent';
  caption?: { t: number; dur: number; text: string }[];
  /** Vị trí dọc của phụ đề (0..1 chiều cao khung), mặc định 0.7 */
  captionY?: number;
  audio?: { src: string; offset?: number; volume?: number };
  actors: ActorScript[];
}

/** Trạng thái đã giải của 1 diễn viên tại 1 thời điểm (đầu vào cho renderer). */
export interface ActorState {
  key: string;
  def: CharacterDef;
  x: number;
  y: number;
  scale: number;
  facing: Facing;
  pose: Pose;
  expression: ExpressionParams;
  viseme: Viseme | null;
  prop: PropId;
  time: number;
}
