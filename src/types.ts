export type PhotoFitMode = 'cover' | 'contain';

export interface MemoryPhoto {
  id: string;
  src: string;
  caption: string;
  sourceType: 'default' | 'upload' | 'url';
  fitMode?: PhotoFitMode;
}

export interface AudioMetadata {
  hasCustomAudio: boolean;
  fileName: string;
  mimeType: string;
  /** Lưu data URL trực tiếp trong localStorage nếu file đủ nhỏ (< 1.5MB), ngược lại dùng IndexedDB */
  inlineDataUrl?: string;
}

export interface AppConfig {
  title: string;
  /** Dòng kỷ niệm / ngày yêu nhau hiển thị gọn gàng trên sân khấu và thiệp cuối */
  anniversaryLabel: string;
  /** Thông điệp tổng kết ngọt ngào hiển thị ở 10 giây cuối cùng */
  climaxMessage: string;
  finaleTitle: string;
  /** Nội dung Thư nhắn cuối cùng hiển thị trên tấm thiệp khi hết 60 giây */
  finaleMessage: string;
  compliments: string[];
  photos: MemoryPhoto[];
  audio: AudioMetadata;
}

export type AppStage = 'locked' | 'playing' | 'finished';
