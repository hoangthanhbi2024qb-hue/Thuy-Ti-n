import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Database,
  ImagePlus,
  Link2,
  Music,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AppConfig, MemoryPhoto } from '../types';
import {
  clearAllPhotoBlobsFromDb,
  clearAudioBlobFromDb,
  DEFAULT_COMPLIMENTS,
  DEFAULT_CONFIG,
  DEFAULT_INTRO_LINES,
  DEFAULT_PHOTOS,
  deletePhotoBlobFromDb,
  extractFileNameFromUrl,
  getDefaultAudioMetadata,
  isValidMediaUrl,
  optimizeImageFileToBlob,
  saveAudioBlobToDb,
  savePhotoBlobToDb,
} from '../utils/storage';

interface EditorModalProps {
  config: AppConfig;
  resolvedPhotoSrcs: Record<string, string>;
  resolvedAudioUrl: string | null;
  onSaveConfig: (next: AppConfig) => void;
  onPhotoBlobStored: (id: string, blob: Blob) => void;
  onAudioUpdated: (audioUrl: string | null) => void;
  onReplayIntro: () => void;
  onClose: () => void;
}

type EditorTab = 'photos' | 'intro' | 'compliments' | 'messages' | 'music';

export const EditorModal: React.FC<EditorModalProps> = ({
  config,
  resolvedPhotoSrcs,
  resolvedAudioUrl,
  onSaveConfig,
  onPhotoBlobStored,
  onAudioUpdated,
  onReplayIntro,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('photos');
  const [urlInput, setUrlInput] = useState('');
  const [urlCaption, setUrlCaption] = useState('');
  const [musicUrlInput, setMusicUrlInput] = useState(
    config.audio.sourceType === 'url' && config.audio.url ? config.audio.url : ''
  );
  const [newCompliment, setNewCompliment] = useState('');
  const [newIntroLine, setNewIntroLine] = useState('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Quản lý nghe thử nhạc ngay trong bảng cài đặt
  const [previewPlayingUrl, setPreviewPlayingUrl] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMusicUrlInput(config.audio.sourceType === 'url' && config.audio.url ? config.audio.url : '');
  }, [config.audio.sourceType, config.audio.url]);

  const stopPreviewAudio = () => {
    const el = previewAudioRef.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    setPreviewPlayingUrl(null);
  };

  useEffect(() => {
    return () => {
      const el = previewAudioRef.current;
      if (el) {
        el.pause();
        el.removeAttribute('src');
      }
    };
  }, []);

  const togglePreviewAudio = (targetUrl: string | null) => {
    if (!targetUrl) {
      setErrorMsg('Chưa có link hoặc tệp nhạc để nghe thử.');
      return;
    }

    const el = previewAudioRef.current;
    if (!el) return;

    if (previewPlayingUrl === targetUrl && !el.paused) {
      stopPreviewAudio();
      return;
    }

    setErrorMsg('');
    el.src = targetUrl;
    el.currentTime = 0;
    void el
      .play()
      .then(() => {
        setPreviewPlayingUrl(targetUrl);
      })
      .catch(() => {
        setPreviewPlayingUrl(null);
        setErrorMsg(
          'Không thể phát thử đường dẫn nhạc này. Hãy kiểm tra lại link trực tiếp (.mp3, .wav, .m4a, .ogg).'
        );
      });
  };

  const showSavedNotice = (msg: string) => {
    setErrorMsg('');
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? '' : prev));
    }, 3400);
  };

  // Xử lý tải ảnh trực tiếp từ thiết bị -> lưu nhị phân vĩnh viễn vào IndexedDB
  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    setErrorMsg('');
    try {
      const added: MemoryPhoto[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith('image/')) continue;

        const id = `upload-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
        const blob = await optimizeImageFileToBlob(file);
        await savePhotoBlobToDb(id, blob);
        onPhotoBlobStored(id, blob);

        added.push({
          id,
          src: '',
          caption: 'Khoảnh khắc đáng nhớ cùng vợ yêu',
          sourceType: 'upload',
          storageKind: 'indexeddb',
          fileName: file.name,
          fitMode: 'contain',
        });
      }

      if (added.length === 0) {
        setErrorMsg('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP).');
      } else {
        onSaveConfig({
          ...config,
          photos: [...added, ...config.photos],
        });
        showSavedNotice(`Đã lưu vĩnh viễn ${added.length} ảnh vào IndexedDB trên trình duyệt.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu ảnh vào IndexedDB.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  // Xử lý thêm ảnh từ đường link URL vĩnh viễn
  const handleAddPhotoUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;

    if (!isValidMediaUrl(trimmed)) {
      setErrorMsg('Đường dẫn ảnh cần bắt đầu bằng https://, http:// hoặc /media/...');
      return;
    }

    const newPhoto: MemoryPhoto = {
      id: `url-${Date.now()}`,
      src: trimmed,
      caption: urlCaption.trim() || 'Khoảnh khắc ngọt ngào bên vợ yêu',
      sourceType: 'url',
      storageKind: 'url',
      fitMode: 'contain',
    };

    onSaveConfig({
      ...config,
      photos: [newPhoto, ...config.photos],
    });
    setUrlInput('');
    setUrlCaption('');
    showSavedNotice('Đã thêm liên kết ảnh vĩnh viễn và lưu vào bộ nhớ.');
  };

  const handleUpdateCaption = (id: string, caption: string) => {
    onSaveConfig({
      ...config,
      photos: config.photos.map((p) => (p.id === id ? { ...p, caption } : p)),
    });
  };

  const handleRemovePhoto = async (id: string) => {
    if (config.photos.length <= 1) {
      setErrorMsg('Cần giữ lại ít nhất 1 ảnh kỷ niệm trên khung hình.');
      return;
    }
    const target = config.photos.find((p) => p.id === id);
    if (target?.storageKind === 'indexeddb') {
      await deletePhotoBlobFromDb(id);
    }
    onSaveConfig({
      ...config,
      photos: config.photos.filter((p) => p.id !== id),
    });
    showSavedNotice('Đã xóa ảnh khỏi danh sách.');
  };

  const handleRestoreDefaultPhotos = async () => {
    await clearAllPhotoBlobsFromDb();
    onSaveConfig({
      ...config,
      photos: DEFAULT_PHOTOS,
    });
    showSavedNotice('Đã khôi phục bộ ảnh mặc định.');
  };

  // Quản lý câu khen ngợi
  const handleAddCompliment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCompliment.trim();
    if (!trimmed) return;
    onSaveConfig({
      ...config,
      compliments: [trimmed, ...config.compliments],
    });
    setNewCompliment('');
    showSavedNotice('Đã thêm lời khen mới cho vợ yêu.');
  };

  const handleEditCompliment = (idx: number, value: string) => {
    const next = [...config.compliments];
    next[idx] = value;
    onSaveConfig({
      ...config,
      compliments: next,
    });
  };

  const handleRemoveCompliment = (idx: number) => {
    if (config.compliments.length <= 1) {
      setErrorMsg('Cần giữ lại ít nhất 1 câu khen ngợi.');
      return;
    }
    onSaveConfig({
      ...config,
      compliments: config.compliments.filter((_, i) => i !== idx),
    });
    showSavedNotice('Đã xóa lời khen.');
  };

  const handleRestoreDefaultCompliments = () => {
    onSaveConfig({
      ...config,
      compliments: DEFAULT_COMPLIMENTS,
    });
    showSavedNotice('Đã khôi phục danh sách lời khen mẫu.');
  };

  const handleRestoreDefaultMessages = () => {
    onSaveConfig({
      ...config,
      anniversaryLabel: DEFAULT_CONFIG.anniversaryLabel,
      climaxMessage: DEFAULT_CONFIG.climaxMessage,
      finaleTitle: DEFAULT_CONFIG.finaleTitle,
      finaleMessage: DEFAULT_CONFIG.finaleMessage,
    });
    showSavedNotice('Đã khôi phục dòng kỷ niệm và thư nhắn mẫu dành cho vợ yêu.');
  };

  // Quản lý các câu chữ Phần dạo đầu (Intro)
  const handleAddIntroLine = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newIntroLine.trim();
    if (!trimmed) return;
    onSaveConfig({
      ...config,
      introLines: [...config.introLines, trimmed],
    });
    setNewIntroLine('');
    showSavedNotice('Đã thêm câu chữ dạo đầu mới.');
  };

  const handleEditIntroLine = (idx: number, value: string) => {
    const next = [...config.introLines];
    next[idx] = value;
    onSaveConfig({
      ...config,
      introLines: next,
    });
  };

  const handleRemoveIntroLine = (idx: number) => {
    if (config.introLines.length <= 1) {
      setErrorMsg('Cần giữ lại ít nhất 1 dòng chữ trong phần dạo đầu.');
      return;
    }
    onSaveConfig({
      ...config,
      introLines: config.introLines.filter((_, i) => i !== idx),
    });
    showSavedNotice('Đã xóa dòng dạo đầu.');
  };

  const handleRestoreDefaultIntroLines = () => {
    onSaveConfig({
      ...config,
      introLines: DEFAULT_INTRO_LINES,
    });
    showSavedNotice('Đã khôi phục lời dạo đầu mặc định dành cho vợ yêu.');
  };

  // Quản lý file nhạc nền tải từ thiết bị -> lưu trực tiếp Blob vào IndexedDB
  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    stopPreviewAudio();
    setIsProcessing(true);
    setErrorMsg('');
    try {
      await saveAudioBlobToDb(file);
      const objectUrl = URL.createObjectURL(file);

      onSaveConfig({
        ...config,
        audio: {
          sourceType: 'upload',
          hasCustomAudio: true,
          fileName: file.name,
          mimeType: file.type || 'audio/mpeg',
        },
      });
      onAudioUpdated(objectUrl);
      showSavedNotice(`Đã lưu vĩnh viễn nhạc "${file.name}" vào IndexedDB.`);
    } catch {
      setErrorMsg('Không thể lưu tệp âm thanh vào IndexedDB. Hãy thử tệp MP3 hoặc M4A khác.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  // Quản lý link file nhạc vĩnh viễn (.mp3, .wav, .m4a, .ogg...)
  const handleSaveMusicUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = musicUrlInput.trim();
    if (!trimmed) {
      setErrorMsg('Vui lòng nhập đường dẫn link file nhạc vĩnh viễn.');
      return;
    }
    if (!isValidMediaUrl(trimmed)) {
      setErrorMsg('Link nhạc cần bắt đầu bằng https://, http:// hoặc /media/...');
      return;
    }

    stopPreviewAudio();
    await clearAudioBlobFromDb();

    onSaveConfig({
      ...config,
      audio: {
        sourceType: 'url',
        hasCustomAudio: true,
        fileName: extractFileNameFromUrl(trimmed),
        mimeType: 'audio/mpeg',
        url: trimmed,
      },
    });
    onAudioUpdated(trimmed);
    showSavedNotice('Đã lưu link file nhạc vĩnh viễn vào bộ nhớ.');
  };

  const handleClearAudio = async () => {
    stopPreviewAudio();
    await clearAudioBlobFromDb();
    const defaultAudio = getDefaultAudioMetadata();

    onSaveConfig({
      ...config,
      audio: defaultAudio,
    });
    onAudioUpdated(defaultAudio.url || null);
    setMusicUrlInput(defaultAudio.url || '');
    showSavedNotice(
      defaultAudio.url
        ? 'Đã khôi phục link nhạc nền mặc định.'
        : 'Đã xóa nhạc tùy chỉnh, dùng giai điệu piano dịu êm mặc định.'
    );
  };

  const handleRestoreAllDefaults = async () => {
    stopPreviewAudio();
    await Promise.all([clearAllPhotoBlobsFromDb(), clearAudioBlobFromDb()]);
    const defaultAudio = getDefaultAudioMetadata();
    onSaveConfig({
      ...DEFAULT_CONFIG,
      audio: defaultAudio,
    });
    onAudioUpdated(defaultAudio.url || null);
    setMusicUrlInput(defaultAudio.url || '');
    showSavedNotice('Đã khôi phục toàn bộ ảnh, nhạc và lời nhắn về mặc định.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 bg-[#3B1724]/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopPreviewAudio();
          onClose();
        }
      }}
    >
      {/* Thẻ audio ẩn phục vụ nghe thử ngay trong bảng cài đặt */}
      <audio
        ref={previewAudioRef}
        preload="none"
        onEnded={() => setPreviewPlayingUrl(null)}
        onError={() => {
          setPreviewPlayingUrl(null);
          setErrorMsg(
            'Không thể tải âm thanh từ đường dẫn này. Hãy chắc chắn đây là link trực tiếp tới file .mp3/.wav/.m4a/.ogg.'
          );
        }}
      />

      <div className="w-full max-w-3xl max-h-[90dvh] bg-white border border-[#F3D2DE] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header modal */}
        <div className="px-5 sm:px-7 py-4 sm:py-5 border-b border-[#F7E5EC] flex items-center justify-between gap-4 bg-[#FFF9FB]">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#3B1724] truncate">
              Tùy chỉnh kỷ niệm &amp; lời yêu thương cho vợ yêu
            </h2>
            <p className="text-xs text-[#7E4A5C] mt-0.5 truncate">
              Ảnh, nhạc tải lên được lưu vĩnh viễn trong IndexedDB · Link và lời nhắn lưu trong localStorage.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopPreviewAudio();
              onClose();
            }}
            aria-label="Đóng trình chỉnh sửa"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#7E4A5C] hover:text-[#3B1724] hover:bg-[#FFEBF2] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thanh chuyển tab chức năng */}
        <div className="px-4 sm:px-7 pt-3 pb-2 border-b border-[#F7E5EC] bg-[#FFF5F9]">
          <div className="flex sm:inline-flex items-center gap-1 p-1 bg-[#F9E3EC] rounded-xl w-full sm:w-fit overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('photos')}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all ${
                activeTab === 'photos'
                  ? 'bg-white text-[#3B1724] shadow-xs'
                  : 'text-[#7E4A5C] hover:text-[#3B1724]'
              }`}
            >
              Ảnh ({config.photos.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('intro')}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all ${
                activeTab === 'intro'
                  ? 'bg-white text-[#3B1724] shadow-xs'
                  : 'text-[#7E4A5C] hover:text-[#3B1724]'
              }`}
            >
              Dạo đầu ({config.introLines.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('compliments')}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all ${
                activeTab === 'compliments'
                  ? 'bg-white text-[#3B1724] shadow-xs'
                  : 'text-[#7E4A5C] hover:text-[#3B1724]'
              }`}
            >
              Lời khen ({config.compliments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('messages')}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all ${
                activeTab === 'messages'
                  ? 'bg-white text-[#3B1724] shadow-xs'
                  : 'text-[#7E4A5C] hover:text-[#3B1724]'
              }`}
            >
              Lời nhắn
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('music')}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all ${
                activeTab === 'music'
                  ? 'bg-white text-[#3B1724] shadow-xs'
                  : 'text-[#7E4A5C] hover:text-[#3B1724]'
              }`}
            >
              Nhạc nền
            </button>
          </div>
        </div>

        {/* Thông báo trạng thái lưu / lỗi */}
        {(statusMessage || errorMsg) && (
          <div className="px-5 sm:px-7 pt-3">
            {errorMsg ? (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#FFF0F2] border border-[#F8C8D0] text-xs sm:text-sm text-[#B41E3A]">
                {errorMsg}
              </div>
            ) : (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#F2FAF5] border border-[#CBE8D5] text-xs sm:text-sm text-[#1F6A3B] flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}
          </div>
        )}

        {/* Nội dung từng tab */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-6">
          {activeTab === 'photos' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-[#F3D5DF] bg-[#FFF8FA] flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#3B1724]">
                      <ImagePlus className="w-4 h-4 text-[#D6336C]" />
                      <span>Chọn ảnh từ thiết bị (IndexedDB)</span>
                    </div>
                    <p className="mt-1 text-xs text-[#7E4A5C] leading-relaxed">
                      Ảnh tải lên được lưu trực tiếp dạng dữ liệu nhị phân vào IndexedDB, giữ nguyên sau khi tải lại trang (F5) và không làm đầy bộ nhớ.
                    </p>
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleUploadPhotos}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => photoInputRef.current?.click()}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#D6336C] text-white text-xs sm:text-sm font-medium hover:bg-[#B82356] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{isProcessing ? 'Đang lưu vào IndexedDB...' : 'Tải ảnh lên'}</span>
                  </button>
                </div>

                <form
                  onSubmit={handleAddPhotoUrl}
                  className="p-4 rounded-2xl border border-[#F3D5DF] bg-[#FFF8FA] flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#3B1724]">
                    <Link2 className="w-4 h-4 text-[#D6336C]" />
                    <span>Dán link ảnh vĩnh viễn</span>
                  </div>
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/anh-vo-yeu.jpg"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#F0CCD9] text-xs sm:text-sm text-[#3B1724] placeholder:text-[#A87A8B] focus:outline-none focus:border-[#D6336C]"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={urlCaption}
                      onChange={(e) => setUrlCaption(e.target.value)}
                      placeholder="Chú thích ngắn cho vợ yêu (tùy chọn)"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#F0CCD9] text-xs sm:text-sm text-[#3B1724] placeholder:text-[#A87A8B] focus:outline-none focus:border-[#D6336C]"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#3B1724] text-white text-xs sm:text-sm font-medium hover:bg-[#542435] transition-colors shrink-0"
                    >
                      Thêm link
                    </button>
                  </div>
                </form>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[#3B1724]">
                    Danh sách ảnh đang trình chiếu
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleRestoreDefaultPhotos()}
                    className="text-xs text-[#7E4A5C] hover:text-[#D6336C] flex items-center gap-1.5 py-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục ảnh mặc định</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {config.photos.map((photo, index) => {
                    const previewSrc = resolvedPhotoSrcs[photo.id] ?? photo.src;
                    return (
                      <div
                        key={photo.id}
                        className="p-3 rounded-2xl border border-[#F3D5DF] bg-white flex items-center gap-3"
                      >
                        <div className="w-18 h-16 rounded-xl overflow-hidden bg-[#FFF2F6] border border-[#F3D5DF] flex items-center justify-center shrink-0">
                          {previewSrc ? (
                            <img
                              src={previewSrc}
                              alt={photo.caption || `Ảnh kỷ niệm ${index + 1}`}
                              referrerPolicy="no-referrer"
                              className="max-w-full max-h-full object-contain"
                            />
                          ) : (
                            <Database className="w-4 h-4 text-[#D6336C]/60" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-1">
                          <input
                            type="text"
                            value={photo.caption}
                            onChange={(e) => handleUpdateCaption(photo.id, e.target.value)}
                            placeholder="Nhập chú thích kỷ niệm cho vợ yêu..."
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FFF8FA] border border-transparent focus:border-[#F0CCD9] focus:bg-white text-xs sm:text-sm text-[#3B1724] focus:outline-none"
                          />
                          <div className="text-[11px] text-[#8E596B] px-2.5 flex items-center gap-2">
                            <span>Ảnh {index + 1}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {photo.storageKind === 'indexeddb'
                                ? 'Lưu vĩnh viễn IndexedDB'
                                : photo.sourceType === 'url'
                                  ? 'Link ảnh vĩnh viễn'
                                  : 'Ảnh mặc định'}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleRemovePhoto(photo.id)}
                          aria-label={`Xóa ảnh ${index + 1}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8E596B] hover:text-[#B41E3A] hover:bg-[#FFF0F2] transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab === 'intro' && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl border border-[#F3D5DF] bg-[#FFF8FA] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-semibold text-[#3B1724]">
                    Phân cảnh Dạo đầu Điện ảnh (3 nhịp cảm xúc · 8–10 giây)
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-[#7E4A5C] leading-relaxed">
                    3 câu thoại mở đầu xuất hiện nối tiếp với hiệu ứng quét ánh sáng ngay sau mật khẩu 2815, kèm dải lụa trái tim kim tuyến ở nhịp cuối trước khi chuyển cảnh vào 60 giây chính.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopPreviewAudio();
                    onReplayIntro();
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D6336C] hover:bg-[#B82356] text-white text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Xem lại phần dạo đầu</span>
                </button>
              </div>

              <form onSubmit={handleAddIntroLine} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={newIntroLine}
                  onChange={(e) => setNewIntroLine(e.target.value)}
                  placeholder="Viết thêm một dòng chữ dạo đầu dịu dàng cho vợ yêu..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#FFF8FA] border border-[#F0CCD9] text-sm text-[#3B1724] placeholder:text-[#A87A8B] focus:outline-none focus:border-[#D6336C] focus:bg-white"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#3B1724] text-white text-sm font-medium hover:bg-[#542435] transition-colors flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm dòng</span>
                </button>
              </form>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-sm font-semibold text-[#3B1724]">
                    Thứ tự các dòng chữ mở đầu ({config.introLines.length})
                  </h4>
                  <button
                    type="button"
                    onClick={handleRestoreDefaultIntroLines}
                    className="text-xs text-[#7E4A5C] hover:text-[#D6336C] flex items-center gap-1.5 py-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục dạo đầu mẫu</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {config.introLines.map((line, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 text-right font-mono text-xs text-[#8E596B] tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={line}
                        onChange={(e) => handleEditIntroLine(idx, e.target.value)}
                        placeholder={`Dòng dạo đầu số ${idx + 1}...`}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FFF8FA] border border-[#F3D5DF] focus:border-[#D6336C] focus:bg-white text-xs sm:text-sm text-[#3B1724] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveIntroLine(idx)}
                        aria-label={`Xóa dòng dạo đầu số ${idx + 1}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8E596B] hover:text-[#B41E3A] hover:bg-[#FFF0F2] transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'compliments' && (
            <>
              <form onSubmit={handleAddCompliment} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={newCompliment}
                  onChange={(e) => setNewCompliment(e.target.value)}
                  placeholder="Viết thêm một câu khen ngọt ngào dành cho vợ yêu..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#FFF8FA] border border-[#F0CCD9] text-sm text-[#3B1724] placeholder:text-[#A87A8B] focus:outline-none focus:border-[#D6336C] focus:bg-white"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#D6336C] text-white text-sm font-medium hover:bg-[#B82356] transition-colors flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm lời khen</span>
                </button>
              </form>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[#3B1724]">
                    Các câu khen vợ yêu sẽ chạy trên màn hình
                  </h3>
                  <button
                    type="button"
                    onClick={handleRestoreDefaultCompliments}
                    className="text-xs text-[#7E4A5C] hover:text-[#D6336C] flex items-center gap-1.5 py-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục câu mẫu</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {config.compliments.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 text-right font-mono text-xs text-[#8E596B] tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={item}
                        onChange={(e) => handleEditCompliment(idx, e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FFF8FA] border border-[#F3D5DF] focus:border-[#D6336C] focus:bg-white text-xs sm:text-sm text-[#3B1724] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveCompliment(idx)}
                        aria-label={`Xóa câu khen số ${idx + 1}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8E596B] hover:text-[#B41E3A] hover:bg-[#FFF0F2] transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'messages' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#3B1724]">
                  Dòng kỷ niệm, cao trào &amp; Thư nhắn cuối cùng
                </h3>
                <button
                  type="button"
                  onClick={handleRestoreDefaultMessages}
                  className="text-xs text-[#7E4A5C] hover:text-[#D6336C] flex items-center gap-1.5 py-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi phục mẫu</span>
                </button>
              </div>

              {/* Dòng kỷ niệm / ngày yêu nhau */}
              <div className="p-5 rounded-2xl border border-[#F3D5DF] bg-[#FFF8FA] space-y-2">
                <label className="block text-sm font-semibold text-[#3B1724]">
                  Dòng kỷ niệm / ngày yêu nhau
                </label>
                <p className="text-xs text-[#7E4A5C] leading-relaxed">
                  Hiển thị gọn gàng phía trên khung ảnh và trên đầu tấm thiệp tổng kết.
                </p>
                <input
                  type="text"
                  value={config.anniversaryLabel}
                  onChange={(e) => onSaveConfig({ ...config, anniversaryLabel: e.target.value })}
                  placeholder="Ví dụ: Từ 14/02/2023 · 1000 ngày bên vợ yêu"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#F0CCD9] text-sm text-[#3B1724] focus:outline-none focus:border-[#D6336C]"
                />
              </div>

              {/* Thông điệp hiển thị trong 15 giây cuối (Hồi 3 cao trào) */}
              <div className="p-5 rounded-2xl border border-[#F3D5DF] bg-[#FFF8FA] space-y-2.5">
                <label className="block text-sm font-semibold text-[#3B1724]">
                  Thông điệp cao trào ở 15 giây cuối (Hồi 3)
                </label>
                <p className="text-xs text-[#7E4A5C] leading-relaxed">
                  Xuất hiện dịu dàng bên dưới khung ảnh đang tỏa hào quang vàng hồng ấm áp khi bước vào Hồi 3 cao trào lãng mạn (00:45 → 01:00).
                </p>
                <textarea
                  rows={3}
                  value={config.climaxMessage}
                  onChange={(e) => onSaveConfig({ ...config, climaxMessage: e.target.value })}
                  placeholder="Nhập lời nhắn chân thành ở 15 giây cuối dành cho vợ yêu..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#F0CCD9] text-sm text-[#3B1724] focus:outline-none focus:border-[#D6336C] resize-none"
                />
              </div>

              {/* Thư nhắn cuối cùng sau khi hết 60 giây */}
              <div className="p-5 rounded-2xl border border-[#F3D5DF] bg-white space-y-3.5">
                <h4 className="text-sm font-semibold text-[#3B1724]">
                  Thư nhắn cuối cùng dành cho vợ yêu (tấm thiệp khi hết 60 giây)
                </h4>
                <div>
                  <label className="block text-xs text-[#7E4A5C] mb-1">Tiêu đề tấm thiệp</label>
                  <input
                    type="text"
                    value={config.finaleTitle}
                    onChange={(e) => onSaveConfig({ ...config, finaleTitle: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#FFF8FA] border border-[#F0CCD9] text-sm text-[#3B1724] focus:outline-none focus:border-[#D6336C] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#7E4A5C] mb-1">
                    Nội dung Thư nhắn cuối cùng
                  </label>
                  <textarea
                    rows={4}
                    value={config.finaleMessage}
                    onChange={(e) => onSaveConfig({ ...config, finaleMessage: e.target.value })}
                    placeholder="Viết những lời chân thành gửi vợ yêu..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#FFF8FA] border border-[#F0CCD9] text-sm text-[#3B1724] focus:outline-none focus:border-[#D6336C] focus:bg-white resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'music' && (
            <div className="space-y-5">
              {/* Trạng thái nhạc nền hiện tại */}
              <div className="p-5 rounded-2xl border border-[#F3D5DF] bg-[#FFF8FA] space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#FFEAF2] border border-[#F8C4D6] flex items-center justify-center text-[#D6336C] shrink-0">
                    <Music className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm sm:text-base font-semibold text-[#3B1724]">
                      Nhạc nền cho phiên trình diễn 60 giây
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-[#7E4A5C] leading-relaxed">
                      Có thể chọn file nhạc từ thiết bị (lưu nhị phân vĩnh viễn trong IndexedDB) hoặc dán link file nhạc vĩnh viễn (.mp3, .wav, .m4a, .ogg...).
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-[#F3D5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-[#7E4A5C] flex items-center gap-1.5">
                      <span>Nhạc nền hiện tại</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#B82356] font-medium">
                        {config.audio.sourceType === 'upload'
                          ? 'Lưu IndexedDB'
                          : config.audio.sourceType === 'url'
                            ? 'Link vĩnh viễn'
                            : 'Mặc định'}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-[#3B1724] truncate mt-0.5">
                      {config.audio.hasCustomAudio
                        ? config.audio.fileName
                        : 'Giai điệu piano dịu êm mặc định'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {resolvedAudioUrl && (
                      <button
                        type="button"
                        onClick={() => togglePreviewAudio(resolvedAudioUrl)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#F0CCD9] bg-[#FFF8FA] text-xs font-medium text-[#3B1724] hover:border-[#D6336C] transition-colors flex items-center gap-1.5"
                      >
                        {previewPlayingUrl === resolvedAudioUrl ? (
                          <>
                            <Square className="w-3.5 h-3.5 text-[#D6336C] fill-[#D6336C]" />
                            <span>Dừng nghe thử</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 text-[#D6336C] fill-[#D6336C]" />
                            <span>Nghe thử</span>
                          </>
                        )}
                      </button>
                    )}

                    {config.audio.hasCustomAudio && (
                      <button
                        type="button"
                        onClick={() => void handleClearAudio()}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#F0CCD9] text-xs font-medium text-[#7E4A5C] hover:text-[#B41E3A] hover:border-[#F8C8D0] transition-colors flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa nhạc</span>
                      </button>
                    )}

                    <input
                      ref={audioInputRef}
                      type="file"
                      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
                      onChange={handleUploadAudio}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => audioInputRef.current?.click()}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D6336C] text-white text-xs sm:text-sm font-medium hover:bg-[#B82356] disabled:opacity-50 transition-colors flex items-center gap-2"
                    >
                      <Upload className="w-4 h-4" />
                      <span>
                        {isProcessing
                          ? 'Đang lưu...'
                          : config.audio.sourceType === 'upload'
                            ? 'Đổi file nhạc'
                            : 'Chọn file từ máy'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Dán Link file nhạc vĩnh viễn */}
              <form
                onSubmit={(e) => void handleSaveMusicUrl(e)}
                className="p-5 rounded-2xl border border-[#F3D5DF] bg-white space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#3B1724]">
                  <Link2 className="w-4 h-4 text-[#D6336C]" />
                  <span>Gắn Link file nhạc vĩnh viễn (.mp3, .wav, .m4a, .ogg...)</span>
                </div>
                <p className="text-xs text-[#7E4A5C] leading-relaxed">
                  Dán đường dẫn trực tiếp tới tệp nhạc (hoặc đường dẫn /media/nhac.mp3) để phát bền vững qua các lần tải lại trang.
                </p>

                <input
                  type="text"
                  value={musicUrlInput}
                  onChange={(e) => setMusicUrlInput(e.target.value)}
                  placeholder="https://example.com/bai-hat-yeu-thuong.mp3"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8FA] border border-[#F0CCD9] text-xs sm:text-sm text-[#3B1724] placeholder:text-[#A87A8B] focus:outline-none focus:border-[#D6336C] focus:bg-white"
                />

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={!musicUrlInput.trim()}
                    onClick={() => {
                      const trimmed = musicUrlInput.trim();
                      if (!isValidMediaUrl(trimmed)) {
                        setErrorMsg(
                          'Link nhạc cần bắt đầu bằng https://, http:// hoặc /media/...'
                        );
                        return;
                      }
                      togglePreviewAudio(trimmed);
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-[#F0CCD9] bg-[#FFF8FA] text-xs sm:text-sm font-medium text-[#3B1724] hover:border-[#D6336C] disabled:opacity-50 transition-colors flex items-center gap-1.5"
                  >
                    {previewPlayingUrl === musicUrlInput.trim() && musicUrlInput.trim() !== '' ? (
                      <>
                        <Square className="w-3.5 h-3.5 text-[#D6336C] fill-[#D6336C]" />
                        <span>Dừng kiểm tra</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-[#D6336C] fill-[#D6336C]" />
                        <span>Kiểm tra &amp; nghe thử</span>
                      </>
                    )}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] px-5 py-2 rounded-xl bg-[#3B1724] text-white text-xs sm:text-sm font-medium hover:bg-[#542435] transition-colors"
                  >
                    Lưu link nhạc
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-7 py-3.5 border-t border-[#F7E5EC] bg-[#FFF9FB] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void handleRestoreAllDefaults()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#F0CCD9] bg-white text-xs font-medium text-[#7E4A5C] hover:text-[#B41E3A] hover:border-[#F8C8D0] transition-colors flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục mặc định</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopPreviewAudio();
              onClose();
            }}
            className="min-h-[44px] px-6 py-2 rounded-xl bg-[#3B1724] text-white text-sm font-medium hover:bg-[#542435] transition-colors"
          >
            Xong &amp; quay lại trình diễn
          </button>
        </div>
      </div>
    </div>
  );
};
