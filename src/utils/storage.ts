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
const LEGACY_PHOTO_CAPTIONS: Record<string, string> = {
  'default-1': 'Những buổi chiều nắm tay nhau đi qua nắng vàng.',
  'default-2': 'Buổi sáng bình yên bên tách cà phê và nụ cười của em.',
  'default-3': 'Hoàng hôn đẹp nhất là khi được ngắm cùng một người.',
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
      const legacyCaption = LEGACY_PHOTO_CAPTIONS[p.id];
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
          legacyCaption && p.caption === legacyCaption && defaultMatch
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
      } else if (rawAudio.sourceType === 'default' && !defaultAudio.url) {
        audio = {
          sourceType: 'default',
          hasCustomAudio: false,
          fileName: '',
          mimeType: '',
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

/**
 * Tối ưu ảnh tải lên từ thiết bị thành Blob chất lượng cao (tối đa 1600px)
 * để lưu vĩnh viễn vào IndexedDB mà không bị giới hạn 5MB của localStorage.
 */
export function optimizeImageFileToBlob(
  file: File,
  maxDimension = 1600,
  quality = 0.88
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Tệp ảnh bị lỗi hoặc không được hỗ trợ.'));
    };
    img.onload = () => {
      const { width, height } = img;
      let targetWidth = width;
      let targetHeight = height;

      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          targetWidth = maxDimension;
          targetHeight = Math.round((height * maxDimension) / width);
        } else {
          targetHeight = maxDimension;
          targetWidth = Math.round((width * maxDimension) / height);
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      URL.revokeObjectURL(objectUrl);

      const mimeType =
        file.type === 'image/png' && file.size < 1_200_000 ? 'image/png' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          resolve(blob || file);
        },
        mimeType,
        quality
      );
    };
    img.src = objectUrl;
  });
}

function openMediaDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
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
    request.onerror = () => reject(request.error);
  });
}

/**
 * Lưu tệp ảnh nhị phân (Blob) vào IndexedDB theo ID ảnh.
 */
export async function savePhotoBlobToDb(id: string, blob: Blob): Promise<void> {
  const db = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, 'readwrite');
    tx.objectStore(PHOTO_STORE).put(blob, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadPhotoBlobFromDb(id: string): Promise<Blob | null> {
  try {
    const db = await openMediaDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(PHOTO_STORE, 'readonly');
      const req = tx.objectStore(PHOTO_STORE).get(id);
      req.onsuccess = () => {
        db.close();
        resolve(req.result instanceof Blob ? req.result : null);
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

export async function loadAllPhotoBlobsFromDb(ids: string[]): Promise<Record<string, Blob>> {
  if (ids.length === 0) return {};
  try {
    const db = await openMediaDatabase();
    return new Promise((resolve) => {
      const result: Record<string, Blob> = {};
      const tx = db.transaction(PHOTO_STORE, 'readonly');
      const store = tx.objectStore(PHOTO_STORE);

      ids.forEach((id) => {
        const req = store.get(id);
        req.onsuccess = () => {
          if (req.result instanceof Blob) {
            result[id] = req.result;
          }
        };
      });

      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onerror = () => {
        db.close();
        resolve(result);
      };
    });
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

/**
 * Lưu tệp nhạc nền vào IndexedDB (hỗ trợ tệp MP3/WAV/M4A dung lượng lớn bền vững qua các lần tải lại trang).
 */
export async function saveAudioBlobToDb(blob: Blob): Promise<void> {
  const db = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).put(blob, AUDIO_RECORD_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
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
        resolve(req.result instanceof Blob ? req.result : null);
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
