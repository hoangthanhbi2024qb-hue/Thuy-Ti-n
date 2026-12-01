import { AppConfig, MemoryPhoto } from '../types';

export const REQUIRED_PIN = '2815';
export const SHOW_DURATION_SECONDS = 60;
export const CONFIG_STORAGE_KEY = 'romantic_60s_showcase_config_v1';

const DB_NAME = 'romantic_60s_media_db';
const DB_VERSION = 1;
const AUDIO_STORE = 'audio_files';
const AUDIO_RECORD_KEY = 'background_music';

export const DEFAULT_PHOTOS: MemoryPhoto[] = [
  {
    id: 'default-1',
    src: '/src/assets/images/memory_golden_hour_1796131430902.jpg',
    caption: 'Những buổi chiều nắm tay vợ yêu đi qua nắng vàng.',
    sourceType: 'default',
    fitMode: 'cover',
  },
  {
    id: 'default-2',
    src: '/src/assets/images/memory_coffee_morning_1796131429757.jpg',
    caption: 'Buổi sáng bình yên bên tách cà phê và nụ cười của vợ yêu.',
    sourceType: 'default',
    fitMode: 'cover',
  },
  {
    id: 'default-3',
    src: '/src/assets/images/memory_evening_sky_1796131430764.jpg',
    caption: 'Hoàng hôn đẹp nhất là khi được ngắm cùng vợ yêu.',
    sourceType: 'default',
    fitMode: 'cover',
  },
];

export const DEFAULT_COMPLIMENTS: string[] = [
  'Vợ yêu luôn xinh xắn và rạng rỡ theo cách rất riêng của mình',
  'Nụ cười của vợ yêu lúc nào cũng tỏa nắng và sưởi ấm cả ngày dài',
  'Vợ yêu dịu dàng, tinh tế và luôn biết cách làm chồng thấy bình yên',
  'Chỉ cần nhìn thấy vợ yêu mỉm cười là mọi mệt mỏi đều tan biến hết',
  'Vợ yêu thật sự rất dễ thương, từ ánh mắt cho đến từng cử chỉ nhỏ nhất',
  'Ở bên vợ yêu, từng khoảnh khắc bình thường nhất cũng trở nên đáng nhớ',
  'Giọng nói ngọt ngào của vợ yêu là giai điệu dễ chịu nhất mỗi ngày',
  'Vợ yêu luôn chu đáo, ấm áp và mang lại cảm giác được yêu thương trọn vẹn',
  'Vẻ đáng yêu tự nhiên của vợ yêu khiến trái tim lúc nào cũng rung động',
  'Cảm ơn vợ yêu vì đã luôn là điều dịu dàng và tuyệt vời nhất trong cuộc đời này',
  'Mỗi lần vợ yêu cười, cả không gian xung quanh như bừng sáng lên hẳn',
  'Không cần cầu kỳ, chỉ cần là chính vợ yêu thôi đã đủ hoàn hảo rồi',
];

export const DEFAULT_CONFIG: AppConfig = {
  title: '60 Giây Dành Riêng Cho Vợ Yêu',
  anniversaryLabel: 'Từ ngày chung đôi · Mãi yêu vợ yêu',
  climaxMessage:
    'Những giây cuối của một phút này chỉ muốn nói với vợ yêu rằng: được yêu và đồng hành cùng vợ yêu là điều hạnh phúc nhất.',
  finaleTitle: 'Một phút vừa trôi qua, nhưng thương vợ yêu thì còn mãi.',
  finaleMessage:
    'Vợ yêu à,\nCảm ơn vợ yêu vì mỗi ngày đều xinh đẹp, dịu dàng và làm thế giới này trở nên ấm áp hơn rất nhiều. Mong rằng từng giây phút sắp tới của chúng ta sẽ luôn đầy ắp tiếng cười và sự bình yên bên nhau.',
  compliments: DEFAULT_COMPLIMENTS,
  photos: DEFAULT_PHOTOS,
  audio: {
    hasCustomAudio: false,
    fileName: '',
    mimeType: '',
  },
};

const LEGACY_TITLE = '60 Giây Dành Riêng Cho Em';
const LEGACY_FINALE_TITLE = 'Một phút vừa trôi qua, nhưng thương em thì còn mãi.';
const LEGACY_PHOTO_CAPTIONS: Record<string, string> = {
  'default-1': 'Những buổi chiều nắm tay nhau đi qua nắng vàng.',
  'default-2': 'Buổi sáng bình yên bên tách cà phê và nụ cười của em.',
  'default-3': 'Hoàng hôn đẹp nhất là khi được ngắm cùng một người.',
};
const LEGACY_FIRST_COMPLIMENT = 'Em luôn xinh xắn và rạng rỡ theo cách rất riêng của mình';

/**
 * Đọc cấu hình từ localStorage, tự động hợp nhất với giá trị mặc định mới
 * và chuyển đổi các câu mẫu cũ (nếu có) sang cách xưng hô "vợ yêu".
 */
export function loadConfig(): AppConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_CONFIG;
    }
    const parsed = JSON.parse(raw) as Partial<AppConfig>;

    const rawTitle = typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title : DEFAULT_CONFIG.title;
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
    const finaleTitle = rawFinaleTitle === LEGACY_FINALE_TITLE ? DEFAULT_CONFIG.finaleTitle : rawFinaleTitle;

    const rawFinaleMessage =
      typeof parsed.finaleMessage === 'string' && parsed.finaleMessage.trim()
        ? parsed.finaleMessage
        : DEFAULT_CONFIG.finaleMessage;
    const finaleMessage = rawFinaleMessage.includes('Cảm ơn em vì mỗi ngày đều xinh đẹp')
      ? DEFAULT_CONFIG.finaleMessage
      : rawFinaleMessage;

    const rawCompliments =
      Array.isArray(parsed.compliments) && parsed.compliments.length > 0
        ? parsed.compliments.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        : DEFAULT_CONFIG.compliments;
    const compliments =
      rawCompliments[0] === LEGACY_FIRST_COMPLIMENT ? DEFAULT_COMPLIMENTS : rawCompliments;

    const rawPhotos =
      Array.isArray(parsed.photos) && parsed.photos.length > 0
        ? parsed.photos.filter(
            (p): p is MemoryPhoto =>
              Boolean(p) && typeof p.id === 'string' && typeof p.src === 'string' && p.src.trim().length > 0
          )
        : DEFAULT_CONFIG.photos;

    const photos: MemoryPhoto[] = rawPhotos.map((p) => {
      const legacyCaption = LEGACY_PHOTO_CAPTIONS[p.id];
      const defaultMatch = DEFAULT_PHOTOS.find((d) => d.id === p.id);
      return {
        ...p,
        fitMode: p.fitMode === 'contain' ? 'contain' : 'cover',
        caption: legacyCaption && p.caption === legacyCaption && defaultMatch ? defaultMatch.caption : p.caption,
      };
    });

    return {
      title,
      anniversaryLabel,
      climaxMessage,
      finaleTitle,
      finaleMessage,
      compliments,
      photos,
      audio: parsed.audio
        ? {
            hasCustomAudio: Boolean(parsed.audio.hasCustomAudio),
            fileName: parsed.audio.fileName || '',
            mimeType: parsed.audio.mimeType || '',
            inlineDataUrl: parsed.audio.inlineDataUrl,
          }
        : DEFAULT_CONFIG.audio,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

/**
 * Lưu cấu hình (câu khen, danh sách ảnh/URL, thông tin nhạc) vào localStorage.
 * Trả về true nếu thành công, false nếu bộ nhớ localStorage bị đầy.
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
 * Nén và thu nhỏ ảnh tải lên từ thiết bị (tối đa 1440px) để hiển thị sắc nét
 * trên khung ảnh lớn mà vẫn lưu trữ gọn nhẹ trong localStorage.
 */
export function optimizeImageFileToDataUrl(file: File, maxDimension = 1440, quality = 0.86): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Định dạng ảnh không hợp lệ.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Tệp ảnh bị lỗi hoặc không được hỗ trợ.'));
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
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const mimeType = file.type === 'image/png' && file.size < 350_000 ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mimeType, quality));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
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
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Lưu tệp nhạc nền vào IndexedDB (hỗ trợ tệp MP3/WAV/M4A dung lượng lớn bền vững qua các lần tải lại trang).
 */
export async function saveAudioBlobToDb(blob: Blob): Promise<void> {
  const db = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    const store = tx.objectStore(AUDIO_STORE);
    store.put(blob, AUDIO_RECORD_KEY);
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
      const store = tx.objectStore(AUDIO_STORE);
      const req = store.get(AUDIO_RECORD_KEY);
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

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc tệp âm thanh.'));
      }
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp âm thanh.'));
    reader.readAsDataURL(file);
  });
}
