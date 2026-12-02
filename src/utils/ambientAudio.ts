/**
 * Bộ tổng hợp giai điệu piano/harp nhẹ nhàng bằng Web Audio API
 * Kết hợp bộ phân tích nhịp điệu (AnalyserNode) cho cả nhạc nền mặc định và file nhạc tải lên,
 * giúp viền hào quang khung ảnh phập phồng mượt mà theo từng nhịp nhạc.
 */
class GentleAmbientPlayer {
  private ctx: AudioContext | null = null;
  private timerId: number | null = null;
  private masterGain: GainNode | null = null;
  private synthAnalyser: AnalyserNode | null = null;
  private elementAnalyser: AnalyserNode | null = null;
  private connectedAudioElements = new WeakSet<HTMLAudioElement>();
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private step = 0;
  private isPlaying = false;
  private lastNoteTimeMs = 0;
  private audioFadeRafId: number | null = null;

  // Chuỗi hợp âm lãng mạn Fmaj7 -> G6 -> Em7 -> Am9 (tần số Hz)
  private readonly chords: number[][] = [
    [349.23, 440.0, 523.25, 659.25], // Fmaj7
    [392.0, 493.88, 587.33, 659.25], // G6
    [329.63, 392.0, 493.88, 587.33], // Em7
    [220.0, 329.63, 440.0, 493.88], // Am9
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.16;

      this.synthAnalyser = this.ctx.createAnalyser();
      this.synthAnalyser.fftSize = 64;
      this.synthAnalyser.smoothingTimeConstant = 0.78;

      this.masterGain.connect(this.synthAnalyser);
      this.synthAnalyser.connect(this.ctx.destination);

      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.synthAnalyser.frequencyBinCount));
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Kiểm tra nguồn âm thanh có cùng origin / blob / data hay không để tránh bị trình duyệt tắt tiếng
   * khi kết nối MediaElementSource tới link MP3 ngoài không bật CORS.
   */
  public canAnalyzeSrc(src: string): boolean {
    if (!src) return false;
    if (src.startsWith('blob:') || src.startsWith('data:') || src.startsWith('/')) {
      return true;
    }
    try {
      const parsed = new URL(src, window.location.origin);
      return parsed.origin === window.location.origin;
    } catch {
      return false;
    }
  }

  /**
   * Kết nối thẻ <audio> cùng nguồn/IndexedDB vào Web Audio AnalyserNode để đọc nhịp điệu thực tế.
   */
  public attachAudioElement(audioEl: HTMLAudioElement | null): void {
    if (!audioEl || this.connectedAudioElements.has(audioEl)) return;
    const src = audioEl.currentSrc || audioEl.src;
    if (!this.canAnalyzeSrc(src)) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const source = ctx.createMediaElementSource(audioEl);
      if (!this.elementAnalyser) {
        this.elementAnalyser = ctx.createAnalyser();
        this.elementAnalyser.fftSize = 64;
        this.elementAnalyser.smoothingTimeConstant = 0.76;
        this.elementAnalyser.connect(ctx.destination);
      }
      source.connect(this.elementAnalyser);
      this.connectedAudioElements.add(audioEl);
      if (!this.freqBuffer) {
        this.freqBuffer = new Uint8Array(new ArrayBuffer(this.elementAnalyser.frequencyBinCount));
      }
    } catch {
      // Nếu trình duyệt hạn chế MediaElementSource trên nguồn phát hiện tại, sẽ dùng nhịp dự phòng mượt mà
    }
  }

  private playNote(freq: number, duration = 2.6): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    this.lastNoteTimeMs = performance.now();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const noteGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(freq * 2, now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.08, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(0.28, now + 0.08);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(noteGain);
    subOsc.connect(subGain);
    subGain.connect(noteGain);
    noteGain.connect(master);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + duration + 0.05);
    subOsc.stop(now + duration + 0.05);
  }

  public start(fadeInSeconds = 2.2, targetGain = 0.16): void {
    const clampedTarget = Math.min(0.24, Math.max(0.01, targetGain));
    if (this.isPlaying) {
      this.setSynthGain(clampedTarget, Math.max(0.4, fadeInSeconds));
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    if (fadeInSeconds > 0) {
      this.masterGain.gain.setValueAtTime(0.0005, now);
      this.masterGain.gain.linearRampToValueAtTime(clampedTarget, now + fadeInSeconds);
    } else {
      this.masterGain.gain.setValueAtTime(clampedTarget, now);
    }

    this.isPlaying = true;
    const tick = () => {
      if (!this.isPlaying) return;
      const chordIndex = Math.floor(this.step / 4) % this.chords.length;
      const noteIndex = this.step % 4;
      const freq = this.chords[chordIndex][noteIndex];
      this.playNote(freq, noteIndex === 0 ? 3.2 : 2.4);
      this.step += 1;
    };

    tick();
    this.timerId = window.setInterval(tick, 750);
  }

  public setSynthGain(targetGain: number, fadeSeconds = 1.0): void {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;
    const clamped = Math.min(0.24, Math.max(0.01, targetGain));
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0005, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(clamped, now + Math.max(0.08, fadeSeconds));
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  /**
   * Điều chỉnh âm lượng thẻ <audio> mượt mà (hoặc tức thì khi durationMs <= 0)
   * giúp không bị kẹt âm lượng nhỏ khi tạm dừng/tiếp tục hoặc dịu xuống ở màn kết thúc.
   */
  public setAudioElementVolume(
    audioEl: HTMLAudioElement | null,
    targetVolume: number,
    durationMs = 0
  ): void {
    if (!audioEl || typeof window === 'undefined') return;
    this.cancelAudioElementFade();

    const clampedTarget = Math.min(1, Math.max(0, targetVolume));
    let startVolume = clampedTarget;
    try {
      startVolume = audioEl.volume;
    } catch {
      return;
    }

    if (durationMs <= 0 || Math.abs(startVolume - clampedTarget) < 0.01) {
      try {
        audioEl.volume = clampedTarget;
      } catch {
        // Bỏ qua nếu thiết bị iOS khóa volume phần cứng
      }
      return;
    }

    const startTime = performance.now();
    const stepVolume = (now: number) => {
      const t = Math.min(1, (now - startTime) / Math.max(1, durationMs));
      const eased = 1 - Math.pow(1 - t, 2);
      const nextVol = startVolume + (clampedTarget - startVolume) * eased;
      try {
        audioEl.volume = Math.min(1, Math.max(0, nextVol));
      } catch {
        this.audioFadeRafId = null;
        return;
      }
      if (t < 1 && !audioEl.paused) {
        this.audioFadeRafId = window.requestAnimationFrame(stepVolume);
      } else {
        this.audioFadeRafId = null;
      }
    };

    this.audioFadeRafId = window.requestAnimationFrame(stepVolume);
  }

  /**
   * Hiệu ứng tăng dần âm lượng (audio fade-in) mượt mà cho thẻ <audio> khi bắt đầu phần dạo đầu.
   */
  public fadeInAudioElement(
    audioEl: HTMLAudioElement | null,
    durationMs = 2400,
    targetVolume = 1
  ): void {
    if (!audioEl || typeof window === 'undefined') return;
    this.cancelAudioElementFade();

    try {
      audioEl.volume = 0.02;
    } catch {
      return;
    }

    const clampedTarget = Math.min(1, Math.max(0.05, targetVolume));
    const startTime = performance.now();
    const stepVolume = (now: number) => {
      const t = Math.min(1, (now - startTime) / Math.max(1, durationMs));
      const eased = 1 - Math.pow(1 - t, 2.2);
      try {
        audioEl.volume = Math.min(clampedTarget, Math.max(0.02, eased * clampedTarget));
      } catch {
        this.audioFadeRafId = null;
        return;
      }
      if (t < 1 && !audioEl.paused) {
        this.audioFadeRafId = window.requestAnimationFrame(stepVolume);
      } else {
        this.audioFadeRafId = null;
      }
    };

    this.audioFadeRafId = window.requestAnimationFrame(stepVolume);
  }

  public cancelAudioElementFade(): void {
    if (this.audioFadeRafId !== null) {
      window.cancelAnimationFrame(this.audioFadeRafId);
      this.audioFadeRafId = null;
    }
  }

  /**
   * Trả về mức năng lượng âm thanh chuẩn hóa trong khoảng [0, 1] cho hiệu ứng Audio-Reactive Glow.
   * Luôn có cơ chế nhịp điệu dự phòng dịu êm khi người dùng tắt tiếng hoặc trình duyệt chưa giải phóng audio.
   */
  public getBeatLevel(
    nowMs: number,
    isStagePlaying: boolean,
    isMuted: boolean,
    audioEl: HTMLAudioElement | null
  ): number {
    if (!isStagePlaying) return 0;

    if (!isMuted && this.freqBuffer) {
      const customPlaying = Boolean(audioEl && !audioEl.paused && audioEl.readyState >= 2);
      const activeAnalyser = customPlaying ? this.elementAnalyser : this.synthAnalyser;

      if (activeAnalyser) {
        activeAnalyser.getByteFrequencyData(this.freqBuffer);
        // Tập trung vào dải âm trầm & trung ấm (bins 0..10) để bắt nhịp dịu dàng, không giật cục
        const count = Math.min(10, this.freqBuffer.length);
        let weightedSum = 0;
        let weightTotal = 0;
        for (let i = 0; i < count; i++) {
          const weight = 1.25 - i * 0.08;
          weightedSum += this.freqBuffer[i] * weight;
          weightTotal += weight;
        }
        const avg = weightTotal > 0 ? weightedSum / (weightTotal * 255) : 0;
        if (avg > 0.015) {
          return Math.min(1, Math.pow(avg * 2.15, 1.15));
        }
      }
    }

    // Cơ chế dự phòng mượt mà đồng bộ nhịp điệu giai điệu 750ms khi tắt tiếng hoặc chưa phát audio
    const t = nowMs * 0.001;
    const sinceNote = this.lastNoteTimeMs > 0 ? (nowMs - this.lastNoteTimeMs) / 750 : t * 1.333;
    const notePhase = sinceNote % 1;
    const softEnvelope = Math.sin(Math.PI * Math.min(1, notePhase));
    const slowWave = 0.5 + 0.5 * Math.sin(t * 2.1);
    return 0.14 + 0.24 * softEnvelope + 0.12 * slowWave;
  }
}

export const gentleAmbientPlayer = new GentleAmbientPlayer();
