import { AppConfig, AudioMetadata, MemoryPhoto } from '../types';
import {
  DEFAULT_PERMANENT_COMPLIMENTS,
  DEFAULT_PERMANENT_INTRO_LINES,
  DEFAULT_PERMANENT_MUSIC_URL,
  DEFAULT_PERMANENT_PHOTOS,
} from '../permanentAssets';

export const REQUIRED_PIN = '2815';
export const SHOW_DURATION_SECONDS = 60;
export const CONFIG_STORAGE_KEY = 'romantic_60s_showcase_config_v1';

const DB_NAME = 'romantic_60s_media_db';
const DB_VERSION = 2;
const AUDIO_STORE = 'audio_files';
const PHOTO_STORE = 'photo_files';
const AUDIO_RECORD_KEY = 'background_music';

export const DEFAULT_PHOTOS: MemoryPhoto[] = DEFAULT_PERMANENT_PHOTOS;
export const DEFAULT_COMPLIMENTS: string[] = DEFAULT_PERMANENT_COMPLIMENTS;
export const DEFAULT_INTRO_LINES: string[] = DEFAULT_PERMANENT_INTRO_LINES;

export function extractFileNameFromUrl(url: string): string {
  try {
    const parsed = new URL(url, window.location.origin);
    const segment = parsed.pathname.split('/').filter(Boolean).pop();
    return segment ? decodeURIComponent(segment) : url;
  } catch {
    return url;
  }
}

export function isValidMediaUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function hasDefaultPermanentMusic(): boolean {
  return DEFAULT_PERMANENT_MUSIC_URL.trim().length > 0;
}

export function getDefaultAudioMetadata(): AudioMetadata {
  const defaultMusic = DEFAULT_PERMANENT_MUSIC_URL.trim();
  if (defaultMusic) {
    return {
      sourceType: 'url',
      hasCustomAudio: true,
      fileName: extractFileNameFromUrl(defaultMusic),
      mimeType: 'audio/mpeg',
      url: defaultMusic,
    };
  }
  return {
    sourceType: 'default',
    hasCustomAudio: false,
    fileName: '',
    mimeType: '',
  };
}

export const DEFAULT_CONFIG: AppConfig = {
  title: '60 Giây Dành Riêng Cho Vợ Yêu',
  introLines: DEFAULT_INTRO_LINES,
  anniversaryLabel: 'Từ ngày chung đôi · Mãi yêu vợ yêu',
  climaxMessage:
    'Những giây cuối của một phút này chỉ muốn nói với vợ yêu rằng: được yêu và đồng hành cùng vợ yêu là điều hạnh phúc nhất.',
  finaleTitle: 'Một phút vừa trôi qua, nhưng thương vợ yêu thì còn mãi.',
  finaleMessage:
    'Vợ yêu à,\nCảm ơn vợ yêu vì mỗi ngày đều xinh đẹp, dịu dàng và làm thế giới này trở nên ấm áp hơn rất nhiều. Mong rằng từng giây phút sắp tới của chúng ta sẽ luôn đầy ắp tiếng cười và sự bình yên bên nhau.',
  compliments: DEFAULT_COMPLIMENTS,
  photos: DEFAULT_PHOTOS,
  audio: getDefaultAudioMetadata(),
};

const LEGACY_TITLE = '60 Giây Dành Riêng Cho Em';
const LEGACY_FINALE_TITLE = 'Một phút vừa trôi qua, nhưng thương em thì còn mãi.';
const LEGACY_PHOTO_CAPTIONS: Record<string, string[]> = {
  'default-1': [
    'Những buổi chiều nắm tay nhau đi qua nắng vàng.',
    'Những buổi chiều nắm tay vợ yêu đi qua nắng vàng.',
  ],
  'default-2': [
    'Buổi sáng bình yên bên tách cà phê và nụ cười của em.',
    'Buổi sáng bình yên bên tách cà phê và nụ cười của vợ yêu.',
  ],
  'default-3': [
    'Hoàng hôn đẹp nhất là khi được ngắm cùng một người.',
    'Hoàng hôn đẹp nhất là khi được ngắm cùng vợ yêu.',
  ],
};
const LEGACY_FIRST_COMPLIMENT = 'Em luôn xinh xắn và rạng rỡ theo cách rất riêng của mình';
const LEGACY_INTRO_FIRST_LINE = 'Có một điều nhỏ xíu...';

/**
 * Đọc cấu hình từ localStorage, tự động hợp nhất với cấu hình mặc định trong permanentAssets.ts
 * và đảm bảo ảnh/nhạc mặc định hoặc đã lưu IndexedDB tương thích tốt khi deploy lên Vercel/GitHub.
 */
export function loadConfig(): AppConfig {
  const defaultAudio = getDefaultAudioMetadata();

  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_CONFIG,
        audio: defaultAudio,
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppConfig>;

    const rawTitle =
      typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title : DEFAULT_CONFIG.title;
    const title = rawTitle === LEGACY_TITLE ? DEFAULT_CONFIG.title : rawTitle;

    const anniversaryLabel =
      typeof parsed.anniversaryLabel === 'string' && parsed.anniversaryLabel.trim()
        ? parsed.anniversaryLabel
        : DEFAULT_CONFIG.anniversaryLabel;

    const climaxMessage =
      typeof parsed.climaxMessage === 'string' && parsed.climaxMessage.trim()
        ? parsed.climaxMessage
        : DEFAULT_CONFIG.climaxMessage;

    const rawFinaleTitle =
      typeof parsed.finaleTitle === 'string' && parsed.finaleTitle.trim()
        ? parsed.finaleTitle
        : DEFAULT_CONFIG.finaleTitle;
    const finaleTitle =
      rawFinaleTitle === LEGACY_FINALE_TITLE ? DEFAULT_CONFIG.finaleTitle : rawFinaleTitle;

    const rawFinaleMessage =
      typeof parsed.finaleMessage === 'string' && parsed.finaleMessage.trim()
        ? parsed.finaleMessage
        : DEFAULT_CONFIG.finaleMessage;
    const finaleMessage = rawFinaleMessage.includes('Cảm ơn em vì mỗi ngày đều xinh đẹp')
      ? DEFAULT_CONFIG.finaleMessage
      : rawFinaleMessage;

    const rawCompliments =
      Array.isArray(parsed.compliments) && parsed.compliments.length > 0
        ? parsed.compliments.filter(
            (item): item is string => typeof item === 'string' && item.trim().length > 0
          )
        : DEFAULT_CONFIG.compliments;
    const compliments =
      rawCompliments[0] === LEGACY_FIRST_COMPLIMENT ? DEFAULT_COMPLIMENTS : rawCompliments;

    const rawIntroLines =
      Array.isArray(parsed.introLines) && parsed.introLines.length > 0
        ? parsed.introLines.filter(
            (item): item is string => typeof item === 'string' && item.trim().length > 0
          )
        : DEFAULT_INTRO_LINES;
    const introLines =
      rawIntroLines[0] === LEGACY_INTRO_FIRST_LINE && rawIntroLines.length === 3
        ? DEFAULT_INTRO_LINES
        : rawIntroLines;

    const rawPhotos =
      Array.isArray(parsed.photos) && parsed.photos.length > 0
        ? parsed.photos.filter(
            (p): p is MemoryPhoto =>
              Boolean(p) &&
              typeof p.id === 'string' &&
              (p.storageKind === 'indexeddb' ||
                (typeof p.src === 'string' && p.src.trim().length > 0))
          )
        : DEFAULT_PHOTOS;

    const photos: MemoryPhoto[] = rawPhotos.map((p) => {
      const legacyCaptions = LEGACY_PHOTO_CAPTIONS[p.id];
      const defaultMatch = DEFAULT_PHOTOS.find((d) => d.id === p.id);
      const isLegacyDevPath =
        typeof p.src === 'string' && p.src.startsWith('/src/assets/images/');
      const resolvedSrc =
        defaultMatch && (isLegacyDevPath || p.sourceType === 'default')
          ? defaultMatch.src
          : p.src || '';

      return {
        ...p,
        src: resolvedSrc,
        fileName:
          defaultMatch && p.sourceType === 'default'
            ? defaultMatch.fileName
            : p.fileName,
        storageKind:
          p.storageKind ??
          (p.sourceType === 'default'
            ? 'default'
            : p.sourceType === 'url'
              ? 'url'
              : resolvedSrc.startsWith('data:')
                ? 'inline'
                : 'indexeddb'),
        fitMode: 'contain',
        caption:
          legacyCaptions && legacyCaptions.includes(p.caption) && defaultMatch
            ? defaultMatch.caption
            : p.caption,
      };
    });

    let audio: AudioMetadata = defaultAudio;
    if (parsed.audio) {
      const rawAudio = parsed.audio as Partial<AudioMetadata>;
      if (rawAudio.sourceType === 'url' && typeof rawAudio.url === 'string' && rawAudio.url.trim()) {
        audio = {
          sourceType: 'url',
          hasCustomAudio: true,
          fileName: rawAudio.fileName || extractFileNameFromUrl(rawAudio.url),
          mimeType: rawAudio.mimeType || 'audio/mpeg',
          url: rawAudio.url.trim(),
        };
      } else if (
        rawAudio.sourceType === 'upload' ||
        (rawAudio.hasCustomAudio && !rawAudio.url)
      ) {
        audio = {
          sourceType: 'upload',
          hasCustomAudio: true,
          fileName: rawAudio.fileName || 'Nhạc nền đã lưu',
          mimeType: rawAudio.mimeType || 'audio/mpeg',
          inlineDataUrl: rawAudio.inlineDataUrl,
        };
      } else if (
        rawAudio.sourceType === 'default' &&
        (rawAudio.preferDefaultSynth || !defaultAudio.url)
      ) {
        audio = {
          sourceType: 'default',
          hasCustomAudio: false,
          fileName: '',
          mimeType: '',
          preferDefaultSynth: Boolean(rawAudio.preferDefaultSynth),
        };
      }
    }

    return {
      title,
      introLines: introLines.length > 0 ? introLines : DEFAULT_INTRO_LINES,
      anniversaryLabel,
      climaxMessage,
      finaleTitle,
      finaleMessage,
      compliments,
      photos,
      audio,
    };
  } catch {
    return {
      ...DEFAULT_CONFIG,
      audio: defaultAudio,
    };
  }
}

/**
 * Lưu cấu hình (câu khen, danh sách ảnh/URL, thông tin nhạc) vào localStorage.
 * Dữ liệu nhị phân của ảnh/nhạc tải lên từ thiết bị được lưu riêng trong IndexedDB.
 */
export function saveConfig(config: AppConfig): boolean {
  try {
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

export interface OptimizedImageResult {
  dataUrl: string;
  byteSize: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|bmp|avif|svg)$/i;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error(`Không thể đọc dữ liệu từ tệp "${file.name}".`));
      }
    };
    reader.onerror = () => {
      reject(new Error(`Không thể đọc tệp "${file.name}".`));
    };
    reader.readAsDataURL(file);
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  return Math.round(((dataUrl.length - commaIdx - 1) * 3) / 4);
}

function loadImageElement(src: string, fileName: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error(`Tệp "${fileName}" bị lỗi hoặc không phải định dạng ảnh được trình duyệt hỗ trợ.`));
    img.src = src;
  });
}

export function isSupportedImageFile(file: File): boolean {
  if (file.size <= 0) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return IMAGE_EXTENSION_RE.test(file.name);
}

/**
 * Kiểm tra định dạng, nén nhẹ thông minh theo kích thước/dung lượng và trả về Data URL vĩnh viễn
 * (không dùng link blob tạm thời URL.createObjectURL) để lưu trực tiếp vào IndexedDB.
 */
export async function optimizeImageFileToDataUrl(
  file: File,
  maxDimension = 1440,
  targetMaxBytes = 580 * 1024
): Promise<OptimizedImageResult> {
  if (!isSupportedImageFile(file)) {
    throw new Error(`Tệp "${file.name}" không phải hình ảnh hợp lệ.`);
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl, file.name);
  const origWidth = img.naturalWidth || img.width;
  const origHeight = img.naturalHeight || img.height;

  if (origWidth <= 0 || origHeight <= 0) {
    throw new Error(`Không thể xác định kích thước ảnh "${file.name}".`);
  }

  // Giữ nguyên ảnh GIF động hoặc ảnh web đã rất gọn nhẹ dưới ngưỡng
  if (
    (file.type === 'image/gif' && file.size <= 1_400_000) ||
    (file.size <= 320 * 1024 && Math.max(origWidth, origHeight) <= maxDimension)
  ) {
    return {
      dataUrl: rawDataUrl,
      byteSize: file.size,
      width: origWidth,
      height: origHeight,
      wasCompressed: false,
    };
  }

  const renderResized = (limitDim: number): { canvas: HTMLCanvasElement; width: number; height: number } => {
    let targetWidth = origWidth;
    let targetHeight = origHeight;
    if (origWidth > limitDim || origHeight > limitDim) {
      if (origWidth >= origHeight) {
        targetWidth = limitDim;
        targetHeight = Math.max(1, Math.round((origHeight * limitDim) / origWidth));
      } else {
        targetHeight = limitDim;
        targetWidth = Math.max(1, Math.round((origWidth * limitDim) / origHeight));
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý khung vẽ nén ảnh.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const mayHaveAlpha = file.type === 'image/png' || file.type === 'image/webp';
    if (!mayHaveAlpha) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    return { canvas, width: targetWidth, height: targetHeight };
  };

  const preferWebp = file.type === 'image/png' || file.type === 'image/webp';
  const encodeCanvas = (canvas: HTMLCanvasElement, mime: string, quality: number): string => {
    const out = canvas.toDataURL(mime, quality);
    // Fallback sang JPEG nếu trình duyệt (ví dụ Safari cũ) không hỗ trợ xuất WebP
    if (mime === 'image/webp' && !out.startsWith('data:image/webp')) {
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = canvas.width;
      fallbackCanvas.height = canvas.height;
      const fCtx = fallbackCanvas.getContext('2d');
      if (fCtx) {
        fCtx.fillStyle = '#FFFFFF';
        fCtx.fillRect(0, 0, canvas.width, canvas.height);
        fCtx.drawImage(canvas, 0, 0);
        return fallbackCanvas.toDataURL('image/jpeg', quality);
      }
    }
    return out;
  };

  const primary = renderResized(maxDimension);
  const mimeType = preferWebp ? 'image/webp' : 'image/jpeg';
  let bestDataUrl = encodeCanvas(primary.canvas, mimeType, 0.88);
  let bestBytes = estimateDataUrlBytes(bestDataUrl);
  let finalWidth = primary.width;
  let finalHeight = primary.height;

  // Nén thích ứng nhẹ nhàng nếu ảnh vẫn còn nặng để bảo vệ bộ nhớ trình duyệt
  for (const q of [0.8, 0.72, 0.64]) {
    if (bestBytes <= targetMaxBytes) break;
    bestDataUrl = encodeCanvas(primary.canvas, mimeType, q);
    bestBytes = estimateDataUrlBytes(bestDataUrl);
  }

  if (bestBytes > targetMaxBytes * 1.4 && maxDimension > 1080) {
    const smaller = renderResized(1080);
    const smallerUrl = encodeCanvas(smaller.canvas, mimeType, 0.78);
    const smallerBytes = estimateDataUrlBytes(smallerUrl);
    if (smallerBytes < bestBytes) {
      bestDataUrl = smallerUrl;
      bestBytes = smallerBytes;
      finalWidth = smaller.width;
      finalHeight = smaller.height;
    }
  }

  return {
    dataUrl: bestDataUrl,
    byteSize: bestBytes,
    width: finalWidth,
    height: finalHeight,
    wasCompressed: true,
  };
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name || '';
  const code = (err as { code?: number }).code;
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    code === 22 ||
    code === 1014
  );
}

function openMediaDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('Trình duyệt hiện tại không hỗ trợ IndexedDB để lưu ảnh vĩnh viễn.'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
      if (!db.objectStoreNames.contains(PHOTO_STORE)) {
        db.createObjectStore(PHOTO_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error('Không thể mở bộ nhớ IndexedDB (có thể đang bị chặn ở chế độ ẩn danh).'));
  });
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' && reader.result.startsWith('data:') ? reader.result : null);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

async function normalizeStoredPhotoRecord(value: unknown): Promise<string | null> {
  if (typeof value === 'string' && value.startsWith('data:')) {
    return value;
  }
  if (value instanceof Blob) {
    return blobToDataUrl(value);
  }
  return null;
}

/**
 * Lưu dữ liệu ảnh tối ưu (Data URL Base64) trực tiếp vào IndexedDB theo ID ảnh.
 */
export async function savePhotoDataToDb(id: string, dataUrl: string): Promise<void> {
  const db = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, 'readwrite');
    tx.objectStore(PHOTO_STORE).put(dataUrl, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      const err = tx.error;
      db.close();
      if (isQuotaExceededError(err)) {
        reject(
          new Error(
            'Bộ nhớ IndexedDB của trình duyệt đã đầy. Hãy xóa bớt ảnh cũ hoặc dùng link ảnh trực tiếp.'
          )
        );
      } else {
        reject(new Error('Không thể ghi dữ liệu ảnh vào IndexedDB.'));
      }
    };
    tx.onabort = () => {
      const err = tx.error;
      db.close();
      if (isQuotaExceededError(err)) {
        reject(
          new Error(
            'Bộ nhớ IndexedDB của trình duyệt đã đầy. Hãy xóa bớt ảnh cũ hoặc dùng link ảnh trực tiếp.'
          )
        );
      } else {
        reject(new Error('Giao dịch lưu ảnh vào IndexedDB bị hủy.'));
      }
    };
  });
}

export async function loadPhotoDataFromDb(id: string): Promise<string | null> {
  try {
    const db = await openMediaDatabase();
    const rawValue = await new Promise<unknown>((resolve) => {
      const tx = db.transaction(PHOTO_STORE, 'readonly');
      const req = tx.objectStore(PHOTO_STORE).get(id);
      req.onsuccess = () => {
        db.close();
        resolve(req.result);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
    return normalizeStoredPhotoRecord(rawValue);
  } catch {
    return null;
  }
}

export async function loadAllPhotoDataFromDb(ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  try {
    const db = await openMediaDatabase();
    const rawEntries = await new Promise<Array<[string, unknown]>>((resolve) => {
      const entries: Array<[string, unknown]> = [];
      const tx = db.transaction(PHOTO_STORE, 'readonly');
      const store = tx.objectStore(PHOTO_STORE);

      ids.forEach((id) => {
        const req = store.get(id);
        req.onsuccess = () => {
          if (req.result !== undefined) {
            entries.push([id, req.result]);
          }
        };
      });

      tx.oncomplete = () => {
        db.close();
        resolve(entries);
      };
      tx.onerror = () => {
        db.close();
        resolve(entries);
      };
    });

    const result: Record<string, string> = {};
    for (const [id, value] of rawEntries) {
      const normalized = await normalizeStoredPhotoRecord(value);
      if (normalized) {
        result[id] = normalized;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export async function deletePhotoBlobFromDb(id: string): Promise<void> {
  try {
    const db = await openMediaDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(PHOTO_STORE, 'readwrite');
      tx.objectStore(PHOTO_STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Bỏ qua nếu trình duyệt chặn IndexedDB
  }
}

export async function clearAllPhotoBlobsFromDb(): Promise<void> {
  try {
    const db = await openMediaDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(PHOTO_STORE, 'readwrite');
      tx.objectStore(PHOTO_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Bỏ qua nếu trình duyệt chặn IndexedDB
  }
}

const AUDIO_EXTENSION_RE = /\.(mp3|wav|m4a|aac|ogg|flac|webm|opus)$/i;

export function inferAudioMimeType(file: File): string {
  if (file.type && file.type.startsWith('audio/')) {
    return file.type;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.m4a') || lower.endsWith('.aac')) return 'audio/mp4';
  if (lower.endsWith('.ogg') || lower.endsWith('.opus')) return 'audio/ogg';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
}

export function isSupportedAudioFile(file: File): boolean {
  if (file.size <= 0) return false;
  if (file.type && file.type.startsWith('audio/')) return true;
  return AUDIO_EXTENSION_RE.test(file.name);
}

interface StoredAudioRecord {
  buffer: ArrayBuffer;
  mimeType: string;
  fileName: string;
  size: number;
  updatedAt: number;
}

/**
 * Lưu dữ liệu nhị phân tệp nhạc nền (ArrayBuffer + MIME) vào IndexedDB
 * để phát vĩnh viễn qua các lần F5 / mở lại trình duyệt mà không dùng link blob tạm trong localStorage.
 */
export async function saveAudioBlobToDb(blob: Blob, fileName = 'nhac-nen.mp3'): Promise<void> {
  const mimeType =
    blob instanceof File ? inferAudioMimeType(blob) : blob.type || 'audio/mpeg';
  const buffer = await blob.arrayBuffer();
  const record: StoredAudioRecord = {
    buffer,
    mimeType,
    fileName,
    size: blob.size,
    updatedAt: Date.now(),
  };

  const db = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).put(record, AUDIO_RECORD_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      const err = tx.error;
      db.close();
      if (isQuotaExceededError(err)) {
        reject(
          new Error(
            'Bộ nhớ IndexedDB đã đầy không thể lưu file nhạc này. Hãy chọn file MP3/M4A gọn hơn hoặc dùng link nhạc trực tiếp.'
          )
        );
      } else {
        reject(new Error('Không thể lưu tệp âm thanh vào IndexedDB.'));
      }
    };
    tx.onabort = () => {
      const err = tx.error;
      db.close();
      if (isQuotaExceededError(err)) {
        reject(
          new Error(
            'Bộ nhớ IndexedDB đã đầy không thể lưu file nhạc này. Hãy chọn file MP3/M4A gọn hơn hoặc dùng link nhạc trực tiếp.'
          )
        );
      } else {
        reject(new Error('Giao dịch lưu nhạc vào IndexedDB bị hủy.'));
      }
    };
  });
}

export async function loadAudioBlobFromDb(): Promise<Blob | null> {
  try {
    const db = await openMediaDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const req = tx.objectStore(AUDIO_STORE).get(AUDIO_RECORD_KEY);
      req.onsuccess = () => {
        db.close();
        const result = req.result as unknown;
        if (result instanceof Blob) {
          resolve(result);
          return;
        }
        if (
          result &&
          typeof result === 'object' &&
          'buffer' in result &&
          (result as StoredAudioRecord).buffer instanceof ArrayBuffer
        ) {
          const rec = result as StoredAudioRecord;
          resolve(new Blob([rec.buffer], { type: rec.mimeType || 'audio/mpeg' }));
          return;
        }
        resolve(null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function clearAudioBlobFromDb(): Promise<void> {
  try {
    const db = await openMediaDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).delete(AUDIO_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Bỏ qua nếu trình duyệt chặn IndexedDB
  }
}
