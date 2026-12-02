import { MemoryPhoto } from './types';
import defaultGoldenHourImg from './assets/images/memory_golden_hour_1796131430902.jpg';
import defaultCoffeeMorningImg from './assets/images/memory_coffee_morning_1796131429757.jpg';
import defaultEveningSkyImg from './assets/images/memory_evening_sky_1796131430764.jpg';

/**
 * ============================================================================
 * KHU VỰC CẤU HÌNH TÀI NGUYÊN VĨNH VIỄN MẶC ĐỊNH (HARDCODED PERMANENT ASSETS)
 * ============================================================================
 * Hướng dẫn dành cho chủ sở hữu trước khi đẩy lên GitHub / triển khai Vercel:
 *
 * 1. Đổi hoặc thêm ảnh vĩnh viễn:
 *    - Dán trực tiếp link ảnh HTTPS vĩnh viễn (ví dụ: link Cloudinary, GitHub Raw,
 *      Imgur trực tiếp đuôi .jpg/.png/.webp...) vào trường `src` bên dưới,
 *      hoặc đặt file ảnh vào thư mục `public/media/` rồi dùng đường dẫn `/media/ten-anh.jpg`.
 *
 * 2. Gắn sẵn link nhạc nền MP3 vĩnh viễn:
 *    - Dán link trực tiếp file nhạc (.mp3, .wav, .m4a, .ogg) vào hằng số
 *      `DEFAULT_PERMANENT_MUSIC_URL` bên dưới (hoặc đặt file vào `public/media/nhac.mp3`
 *      rồi điền `'/media/nhac.mp3'`).
 *    - Nếu để chuỗi rỗng `''`, ứng dụng sẽ phát giai điệu piano/harp dịu êm mặc định
 *      (hoặc phát file nhạc do vợ yêu / bạn tự tải lên lưu trong IndexedDB).
 * ============================================================================
 */

export const DEFAULT_PERMANENT_MUSIC_URL: string = '/assets/aistudio/H_nh_ph_c___n_s__b155998e.mp3';

export const DEFAULT_PERMANENT_PHOTOS: MemoryPhoto[] = [
  {
    id: 'default-1',
    src: defaultGoldenHourImg,
    caption: 'Những buổi chiều nắm tay vợ yêu đi qua nắng vàng.',
    sourceType: 'default',
    fitMode: 'contain',
  },
  {
    id: 'default-2',
    src: defaultCoffeeMorningImg,
    caption: 'Buổi sáng bình yên bên tách cà phê và nụ cười của vợ yêu.',
    sourceType: 'default',
    fitMode: 'contain',
  },
  {
    id: 'default-3',
    src: defaultEveningSkyImg,
    caption: 'Hoàng hôn đẹp nhất là khi được ngắm cùng vợ yêu.',
    sourceType: 'default',
    fitMode: 'contain',
  },
];

export const DEFAULT_PERMANENT_INTRO_LINES: string[] = [
  'Giữa thế giới rộng lớn ngoài kia...',
  'Có một người khiến mọi khoảnh khắc của Bi trở nên dịu dàng...',
  '60 giây này, Bi dành trọn vẹn cho vợ yêu ❤️',
];

export const DEFAULT_PERMANENT_COMPLIMENTS: string[] = [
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
