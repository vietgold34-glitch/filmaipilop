/**
 * Film = nhiều shot nối tiếp trên một dòng thời gian, dùng chung dàn nhân vật của engine.
 * Mỗi shot có phông, camera (zoom/pan/rung), diễn viên (ActorScript, thời gian tính từ đầu shot),
 * đồ vật trong cảnh, hiệu ứng và chữ. Phụ đề chạy theo thời gian tuyệt đối của cả phim.
 */
import type { ActorScript } from '../engine/types';

/** Giá trị cố định, hoặc khoá hình [t, giá trị, easing?] (t tính từ đầu shot). */
export type Key = number | [number, number, string?][];

export interface Camera {
  zoom?: Key;
  x?: Key;
  y?: Key;
  rot?: Key;
}

export interface FilmActor extends ActorScript {
  /** Mức nhuộm mực đỏ 0..1 (hiệu ứng, không đổi ngoại hình gốc) */
  dye?: Key;
  /** Hiện từ/đến (giây trong shot) */
  show?: [number, number];
}

export interface FilmItem {
  kind: string;
  x: Key;
  y: Key;
  scale?: Key;
  rot?: Key;
  opacity?: Key;
  /** tham số riêng của từng loại đồ vật (vd. mức nhuộm, x-quang, nhấp nháy) */
  k?: Key;
  show?: [number, number];
  /** vẽ trước (false) hay sau (true) diễn viên */
  front?: boolean;
  /** toạ độ màn hình (không theo camera) */
  screen?: boolean;
  flip?: boolean;
  label?: string;
}

export interface FilmFx {
  kind: 'burst' | 'smoke' | 'flash' | 'bills' | 'speedlines' | 'shockwave' | 'vignette' | 'sparkle' | 'alarm' | 'dust';
  t: number;
  dur: number;
  x?: number;
  y?: number;
  /** cường độ / màu tuỳ hiệu ứng */
  amount?: number;
  color?: string;
  seed?: number;
  screen?: boolean;
}

export interface FilmText {
  t: number;
  dur: number;
  text: string;
  x: number;
  y: number;
  size?: number;
  fill?: string;
  stroke?: string;
  rot?: number;
  /** pop = bật ra nảy; type = hiện từng chữ; fade */
  anim?: 'pop' | 'type' | 'fade' | 'stamp';
  screen?: boolean;
  font?: string;
}

export interface Shot {
  t: number;
  dur: number;
  background: string;
  /** tham số phông (vd. mức khói đỏ phủ đường phố) */
  bgk?: Key;
  camera?: Camera;
  shake?: { t: number; dur: number; amp: number }[];
  actors?: FilmActor[];
  items?: FilmItem[];
  fx?: FilmFx[];
  text?: FilmText[];
  /** chuyển cảnh vào: cắt thẳng (mặc định), loé trắng, trượt */
  enter?: 'cut' | 'flash' | 'whip' | 'iris';
}

export interface CaptionWord {
  w: string;
  t: number;
  e: number;
}

export interface FilmScript {
  version: 1;
  title?: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  shots: Shot[];
  /** phụ đề từng từ (thời gian tuyệt đối) */
  words?: CaptionWord[];
  captionY?: number;
  /** khoảng thời gian (tuyệt đối) ẩn phụ đề, vd. khung thumbnail */
  hideCaptions?: [number, number][];
  audio?: { src: string; volume?: number };
}
