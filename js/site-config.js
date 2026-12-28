/**
 * 동네북 통합 사이트 운영 설정 모듈 (SiteConfig)
 * - 4자리 PIN 보안(초기값 3100), 매장 사진·배너, 공지·FAQ, 43인치 사이니지 문구를 통합 관리합니다.
 * - 관리자(admin.html)에서 수정한 값은 localStorage에 즉시 반영되며,
 *   정적 배포 시 data/site-config.json 파일로 내보내 교체할 수 있습니다.
 */
(function (global) {
  'use strict';

  const CONFIG_KEY = 'dongnebook_site_config_v3';

  const DEFAULT_CONFIG = {
    pin: '3100',
    showPhotoCredit: true,
    images: {
      heroMain: 'images/store-exterior.jpg',
      cornerStudy: 'images/store-interior.jpg',
      cornerKids: 'images/store-window.jpg',
      locationMain: 'images/store-exterior.jpg',
      locationCorner: 'images/2_건물 코너 전경.jpg',
      cultureBanner: 'images/Gemini_Generated_Image_ee0d9a093b1c55f0.png'
    },
    notice: {
      enabled: false,
      badge: '매장 공지',
      text: '2026년 문화누리카드 잔액은 12월 31일(목)까지 사용하실 수 있습니다. 문의: 042-545-3100'
    },
    faqs: [
      {
        id: 'faq-1',
        question: "대전 서구 '희망도서 바로대출'은 어떻게 이용하나요?",
        answer: '대전 서구도서관 홈페이지에서 원하시는 책을 신청하신 뒤 수령 서점으로 동네북을 선택하시면 됩니다. 도서가 준비되었다는 안내를 받으신 후 매장에 방문해 대출하시고, 다 읽으신 책은 다시 동네북으로 반납해 주시면 됩니다.'
      },
      {
        id: 'faq-2',
        question: '회원 10% 할인과 지역화폐·문화누리카드 사용이 가능한가요?',
        answer: '네, 동네북 회원으로 가입하시면 10% 자체 할인 혜택을 받으실 수 있으며, 지역화폐와 문화누리카드 결제도 모두 가능합니다. 특히 2026년 문화누리카드 잔액은 12월 31일(목)까지 사용하지 않으면 자동 소멸되므로 기한 내에 알차게 이용해 보시기 바랍니다.'
      },
      {
        id: 'faq-3',
        question: '매장에 없는 참고서나 단행본도 주문할 수 있나요?',
        answer: '네, 교보문고 메인 공급 시스템을 통해 원하시는 도서를 빠르게 주문해 드립니다. 유선 전화(042-545-3100)로 도서명·저자·출판사(참고서는 과목·학년·출판사)를 알려주시면, 입고 예상 일정 확인 후 도착 즉시 안내해 드립니다.'
      },
      {
        id: 'faq-4',
        question: "어린이 도서 '내 맘대로 골라담기(3개 1만 원)'는 어떻게 이용하나요?",
        answer: '매장 내 어린이 도서 행사 코너에서 아이 취향에 맞는 책이나 활동북 3권을 자유롭게 고르시면 총 1만 원에 구매하실 수 있습니다. 아이들이 직접 책을 고르는 재미를 느낄 수 있어 학부모님들께 꾸준히 사랑받는 상시 혜택입니다.'
      },
      {
        id: 'faq-5',
        question: '동네북 위치와 영업시간은 어떻게 되나요?',
        answer: '대전광역시 서구 관저로 3-4 다온빌딩 105호에 위치해 있으며, 오전 7시부터 밤 11시까지 연중무휴로 문을 엽니다. 등굣길 참고서 준비부터 퇴근길 단행본 구경까지 언제든 편하게 들러주시기 바랍니다.'
      }
    ],
    signage: {
      intervalSec: 7,
      showBannerSlide: true,
      slides: [
        {
          kicker: '365일 연중무휴 · 관저동 9년 차 동네서점',
          title: '매일 07시~23시',
          line1: '등굣길 참고서부터 퇴근길 단행본까지,',
          line2: '동네북은 365일 연중무휴로 문을 엽니다.'
        },
        {
          kicker: '교보문고 메인 공급 · 끝까지 찾아드리는 정성',
          title: '주문도서 책임공급',
          line1: '매장에 없는 책도 교보문고 메인 공급으로 빠르게 구해드립니다.',
          line2: '카운터 또는 전화(042-545-3100)로 편하게 문의하세요.'
        },
        {
          kicker: '대전 서구도서관 연계 서비스',
          title: '희망도서 바로대출',
          line1: '대전 서구도서관 홈페이지에서 신청하고 동네북에서 바로 빌리세요.',
          line2: '다 읽은 책도 가까운 우리 동네북에 반납하시면 됩니다.'
        },
        {
          kicker: '동네북 회원 & 결제 혜택 안내',
          title: '회원 10% 할인',
          line1: '동네북 회원 가입 시 10% 자체 할인 혜택을 드립니다.',
          line2: '지역화폐와 문화누리카드 결제도 모두 가능합니다.'
        }
      ]
    }
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeConfig(base, override) {
    if (!override || typeof override !== 'object') return clone(base);
    return {
      pin: typeof override.pin === 'string' && /^\d{4}$/.test(override.pin) ? override.pin : base.pin,
      showPhotoCredit:
        typeof override.showPhotoCredit === 'boolean' ? override.showPhotoCredit : base.showPhotoCredit,
      images: {
        ...base.images,
        ...(override.images || {})
      },
      notice: {
        ...base.notice,
        ...(override.notice || {})
      },
      faqs: Array.isArray(override.faqs) ? clone(override.faqs) : clone(base.faqs),
      signage: {
        intervalSec: Number(override.signage?.intervalSec) || base.signage.intervalSec,
        showBannerSlide:
          typeof override.signage?.showBannerSlide === 'boolean'
            ? override.signage.showBannerSlide
            : base.signage.showBannerSlide,
        slides:
          Array.isArray(override.signage?.slides) && override.signage.slides.length
            ? clone(override.signage.slides)
            : clone(base.signage.slides)
      }
    };
  }

  async function load() {
    // 1. Check localStorage admin override
    try {
      const saved = localStorage.getItem(CONFIG_KEY);
      if (saved) {
        return mergeConfig(DEFAULT_CONFIG, JSON.parse(saved));
      }
    } catch (_) {
      // ignore
    }

    // 2. Try static data/site-config.json on http/https
    if (location.protocol !== 'file:') {
      try {
        const res = await fetch('./data/site-config.json', { cache: 'no-store' });
        if (res.ok) {
          const remote = await res.json();
          return mergeConfig(DEFAULT_CONFIG, remote);
        }
      } catch (_) {
        // fallback to default
      }
    }

    return clone(DEFAULT_CONFIG);
  }

  function save(config) {
    const merged = mergeConfig(DEFAULT_CONFIG, config);
    localStorage.setItem(CONFIG_KEY, JSON.stringify(merged));
    return merged;
  }

  function reset() {
    try {
      localStorage.removeItem(CONFIG_KEY);
    } catch (_) {
      // ignore
    }
    return clone(DEFAULT_CONFIG);
  }

  /**
   * 업로드 이미지를 브라우저에서 적정 크기로 리사이즈해 Data URL로 변환 (localStorage 용량 보호)
   */
  function compressImageFile(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('이미지 파일만 선택할 수 있습니다.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('이미지를 불러오지 못했습니다.'));
        img.onload = () => {
          const limit = maxWidth || 1200;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > limit) {
            h = Math.round((h * limit) / w);
            w = limit;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const mime = file.type === 'image/png' ? 'image/jpeg' : file.type;
          resolve(canvas.toDataURL(mime === 'image/webp' ? 'image/webp' : 'image/jpeg', quality || 0.82));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  global.SiteConfig = {
    DEFAULT_CONFIG,
    load,
    save,
    reset,
    mergeConfig,
    compressImageFile
  };
})(window);
