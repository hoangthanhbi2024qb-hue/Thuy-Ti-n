export type PhotoFitMode = 'cover' | 'contain';
export type PhotoSourceType = 'default' | 'upload' | 'url';
export type PhotoStorageKind = 'default' | 'url' | 'indexeddb' | 'inline';

export interface MemoryPhoto {
  id: string;
  /** URL ảnh trực tiếp (cho ảnh mặc định / link URL) hoặc để trống khi lưu nhị phân trong IndexedDB */
  src: string;
  caption: string;
  sourceType: PhotoSourceType;
  /** Xác định nơi lưu trữ dữ liệu ảnh: IndexedDB cho file tải lên từ máy, URL cho link ngoài, default cho ảnh mặc định */
  storageKind?: PhotoStorageKind;
  fileName?: string;
  fitMode?: PhotoFitMode;
}

export type AudioSourceType = 'default' | 'upload' | 'url';

export interface AudioMetadata {
  sourceType: AudioSourceType;
  hasCustomAudio: boolean;
  fileName: string;
  mimeType: string;
  /** Link file nhạc vĩnh viễn (.mp3, .wav, .m4a, .ogg...) */
  url?: string;
  /** Giữ tương thích ngược với bản cũ nếu đã lưu inlineDataUrl trước đó */
  inlineDataUrl?: string;
  /** Đánh dấu khi người dùng chủ động chuyển về piano mặc định dù repo có gắn sẵn nhạc */
  preferDefaultSynth?: boolean;
}

export interface AppConfig {
  title: string;
  /** Các dòng chữ dạo đầu dịu dàng hiển thị trước khi vào 60 giây trình diễn chính */
  introLines: string[];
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

export type AppStage = 'locked' | 'intro' | 'playing' | 'finished';
