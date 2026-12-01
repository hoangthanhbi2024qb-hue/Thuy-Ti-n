import React, { useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Link2,
  Music,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AppConfig, MemoryPhoto } from '../types';
import {
  clearAudioBlobFromDb,
  DEFAULT_COMPLIMENTS,
  DEFAULT_CONFIG,
  DEFAULT_PHOTOS,
  fileToDataUrl,
  optimizeImageFileToDataUrl,
  saveAudioBlobToDb,
} from '../utils/storage';

interface EditorModalProps {
  config: AppConfig;
  onSaveConfig: (next: AppConfig) => void;
  onAudioUpdated: (audioUrl: string | null) => void;
  onClose: () => void;
}

type EditorTab = 'photos' | 'compliments' | 'messages' | 'music';

export const EditorModal: React.FC<EditorModalProps> = ({
  config,
  onSaveConfig,
  onAudioUpdated,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('photos');
  const [urlInput, setUrlInput] = useState('');
  const [urlCaption, setUrlCaption] = useState('');
  const [newCompliment, setNewCompliment] = useState('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const showSavedNotice = (msg: string) => {
    setErrorMsg('');
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? '' : prev));
    }, 3000);
  };

  // Xử lý tải ảnh trực tiếp từ thiết bị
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
        const dataUrl = await optimizeImageFileToDataUrl(file);
        added.push({
          id: `upload-${Date.now()}-${i}`,
          src: dataUrl,
          caption: 'Khoảnh khắc đáng nhớ cùng vợ yêu',
          sourceType: 'upload',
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
        showSavedNotice(`Đã thêm ${added.length} ảnh kỷ niệm của vợ yêu vào bộ nhớ.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xử lý ảnh tải lên.');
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

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setErrorMsg('Đường dẫn ảnh cần bắt đầu bằng https:// hoặc http://');
        return;
      }
    } catch {
      setErrorMsg('Đường dẫn ảnh chưa đúng định dạng URL.');
      return;
    }

    const newPhoto: MemoryPhoto = {
      id: `url-${Date.now()}`,
      src: trimmed,
      caption: urlCaption.trim() || 'Khoảnh khắc ngọt ngào bên vợ yêu',
      sourceType: 'url',
      fitMode: 'contain',
    };

    onSaveConfig({
      ...config,
      photos: [newPhoto, ...config.photos],
    });
    setUrlInput('');
    setUrlCaption('');
    showSavedNotice('Đã thêm liên kết ảnh và lưu cấu hình.');
  };

  const handleUpdateCaption = (id: string, caption: string) => {
    onSaveConfig({
      ...config,
      photos: config.photos.map((p) => (p.id === id ? { ...p, caption } : p)),
    });
  };

  const handleRemovePhoto = (id: string) => {
    if (config.photos.length <= 1) {
      setErrorMsg('Cần giữ lại ít nhất 1 ảnh kỷ niệm trên khung hình.');
      return;
    }
    onSaveConfig({
      ...config,
      photos: config.photos.filter((p) => p.id !== id),
    });
    showSavedNotice('Đã xóa ảnh khỏi danh sách.');
  };

  const handleRestoreDefaultPhotos = () => {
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

  // Quản lý file nhạc nền (MP3, WAV, M4A...)
  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setErrorMsg('');
    try {
      await saveAudioBlobToDb(file);

      let inlineDataUrl: string | undefined;
      if (file.size < 1_500_000) {
        inlineDataUrl = await fileToDataUrl(file);
      }

      const objectUrl = URL.createObjectURL(file);
      onSaveConfig({
        ...config,
        audio: {
          hasCustomAudio: true,
          fileName: file.name,
          mimeType: file.type || 'audio/mpeg',
          inlineDataUrl,
        },
      });
      onAudioUpdated(objectUrl);
      showSavedNotice(`Đã tải lên nhạc nền "${file.name}".`);
    } catch {
      setErrorMsg('Không thể lưu tệp âm thanh này. Hãy thử tệp MP3 hoặc M4A khác.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleClearAudio = async () => {
    await clearAudioBlobFromDb();
    onSaveConfig({
      ...config,
      audio: {
        hasCustomAudio: false,
        fileName: '',
        mimeType: '',
      },
    });
    onAudioUpdated(null);
    showSavedNotice('Đã gỡ file nhạc tùy chỉnh, dùng giai điệu dịu êm mặc định.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 bg-[#3B1724]/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90dvh] bg-white border border-[#F3D2DE] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header modal */}
        <div className="px-5 sm:px-7 py-4 sm:py-5 border-b border-[#F7E5EC] flex items-center justify-between gap-4 bg-[#FFF9FB]">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#3B1724] truncate">
              Tùy chỉnh kỷ niệm &amp; lời yêu thương cho vợ yêu
            </h2>
            <p className="text-xs text-[#7E4A5C] mt-0.5 truncate">
              Mọi thay đổi được tự động lưu vào trình duyệt để giữ lại khi tải lại trang.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình chỉnh sửa"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#7E4A5C] hover:text-[#3B1724] hover:bg-[#FFEBF2] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thanh chuyển tab chức năng */}
        <div className="px-4 sm:px-7 pt-3 pb-2 border-b border-[#F7E5EC] bg-[#FFF5F9]">
          <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-[#F9E3EC] rounded-xl w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('photos')}
              className={`px-2 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-sm font-medium whitespace-nowrap transition-all ${
                activeTab === 'photos'
                  ? 'bg-white text-[#3B1724] shadow-xs'
                  : 'text-[#7E4A5C] hover:text-[#3B1724]'
              }`}
            >
              Ảnh ({config.photos.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('compliments')}
              className={`px-2 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-sm font-medium whitespace-nowrap transition-all ${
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
              className={`px-2 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-sm font-medium whitespace-nowrap transition-all ${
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
              className={`px-2 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-sm font-medium whitespace-nowrap transition-all ${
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
                      <span>Chọn ảnh từ thiết bị</span>
                    </div>
                    <p className="mt-1 text-xs text-[#7E4A5C] leading-relaxed">
                      Khung ảnh tự động ôm gọn theo đúng tỷ lệ dọc hoặc ngang của ảnh gốc, chuyển cảnh mượt mà kiểu thước phim.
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
                    <span>{isProcessing ? 'Đang xử lý ảnh...' : 'Tải ảnh lên'}</span>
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
                    type="url"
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
                    onClick={handleRestoreDefaultPhotos}
                    className="text-xs text-[#7E4A5C] hover:text-[#D6336C] flex items-center gap-1.5 py-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục ảnh mẫu</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {config.photos.map((photo, index) => (
                    <div
                      key={photo.id}
                      className="p-3 rounded-2xl border border-[#F3D5DF] bg-white flex items-center gap-3"
                    >
                      <div className="w-18 h-16 rounded-xl overflow-hidden bg-[#FFF2F6] border border-[#F3D5DF] flex items-center justify-center shrink-0">
                        <img
                          src={photo.src}
                          alt={photo.caption || `Ảnh kỷ niệm ${index + 1}`}
                          referrerPolicy="no-referrer"
                          className="max-w-full max-h-full object-contain"
                        />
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
                            {photo.sourceType === 'upload'
                              ? 'Tải từ thiết bị'
                              : photo.sourceType === 'url'
                                ? 'Link ảnh ngoài'
                                : 'Ảnh mẫu'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(photo.id)}
                        aria-label={`Xóa ảnh ${index + 1}`}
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

              {/* Thông điệp hiển thị trong 10 giây cuối trên sân khấu */}
              <div className="p-5 rounded-2xl border border-[#F3D5DF] bg-[#FFF8FA] space-y-2.5">
                <label className="block text-sm font-semibold text-[#3B1724]">
                  Thông điệp cao trào ở 10 giây cuối
                </label>
                <p className="text-xs text-[#7E4A5C] leading-relaxed">
                  Xuất hiện dịu dàng bên dưới khung ảnh đang tỏa sáng ấm áp khi đồng hồ bước vào 10 giây cuối cùng (00:10 → 00:00).
                </p>
                <textarea
                  rows={3}
                  value={config.climaxMessage}
                  onChange={(e) => onSaveConfig({ ...config, climaxMessage: e.target.value })}
                  placeholder="Nhập lời nhắn chân thành ở 10 giây cuối dành cho vợ yêu..."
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
                      Tải lên bài hát yêu thích dành cho vợ yêu (MP3, WAV, M4A, OGG...). Nhạc sẽ tự động phát ngay sau khi mở khóa mật khẩu và lặp lại dịu êm trong suốt 1 phút.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-[#F3D5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-[#7E4A5C]">Nhạc nền hiện tại</div>
                    <div className="text-sm font-medium text-[#3B1724] truncate mt-0.5">
                      {config.audio.hasCustomAudio
                        ? config.audio.fileName
                        : 'Giai điệu piano dịu êm mặc định'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {config.audio.hasCustomAudio && (
                      <button
                        type="button"
                        onClick={handleClearAudio}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#F0CCD9] text-xs font-medium text-[#7E4A5C] hover:text-[#B41E3A] hover:border-[#F8C8D0] transition-colors"
                      >
                        Gỡ file nhạc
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
                      <span>{config.audio.hasCustomAudio ? 'Đổi bài khác' : 'Chọn file nhạc'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-7 py-3.5 border-t border-[#F7E5EC] bg-[#FFF9FB] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2 rounded-xl bg-[#3B1724] text-white text-sm font-medium hover:bg-[#542435] transition-colors"
          >
            Xong &amp; quay lại trình diễn
          </button>
        </div>
      </div>
    </div>
  );
};
