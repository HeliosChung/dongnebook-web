/**
 * 동네북 도서 데이터 연동 어댑터 (BookProvider)
 *
 * 데이터 소스 우선순위 설계:
 * 1순위: 교보문고 서점 도서공급 사이트 연동 (mode: 'kyoboSupplier', endpoint 설정 시)
 * 2순위: 정적 JSON 데이터 파일 연동 (mode: 'json', './data/books.json')
 * 3순위: 외부 도서 API 연동 (mode: 'api', 알라딘/카카오/네이버 도서 API 프록시)
 * 기본값: 로컬 내장 데이터 + 브라우저 localStorage 관리자 편집본 병합
 *
 * ※ 정적 환경(file:// 직접 열기 포함)에서도 CORS 오류 없이 즉시 동작하도록
 *   DEFAULT_CATALOG를 기본 폴백으로 내장하고 있습니다.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'dongnebook_catalog_v6';
  const SETTINGS_KEY = 'dongnebook_settings_v1';

  const DEFAULT_SETTINGS = {
    popQrUrl: '',
    slideIntervalSec: 8,
    dataMode: 'local', // 'kyoboSupplier' | 'json' | 'api' | 'local'
    kyoboFeedEndpoint: '',
    bookApiEndpoint: '',
    channels: {
      instagram: '',
      blog: '',
      naverPlace: 'https://map.naver.com/p/search/%EB%8C%80%EC%A0%84%20%EC%84%9C%EA%B5%AC%20%EA%B4%80%EC%A0%80%EB%A1%9C%203-4%20%EB%8F%99%EB%84%A4%EB%B6%81'
    }
  };

  const DEFAULT_BOOKS = [
    {
      id: 'pick-1',
      section: 'pick',
      category: '소설·인문·에세이',
      categoryLabel: '소설·인문',
      title: '소년이 온다',
      author: '한강',
      publisher: '창비',
      isbn: '9788936434120',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788936434120.jpg',
      badge: '책방지기 PICK',
      comments: [
        '세대가 함께 읽고 오래도록 이야기를 나누기 좋은 현대문학입니다.',
        '쉽게 지나칠 수 없는 기억과 사람의 온기를 깊이 있게 마주하게 합니다.',
        '청소년과 학부모가 함께 읽으며 생각의 폭을 넓히는 추천작입니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'pick'
    },
    {
      id: 'pick-2',
      section: 'pick',
      category: '소설·인문·에세이',
      categoryLabel: '소설·에세이',
      title: '불편한 편의점',
      author: '김호연',
      publisher: '나무옆의자',
      coverUrl: '',
      badge: '책방지기 PICK',
      comments: [
        '일상 속 작은 위로가 필요한 모든 이들에게 권하는 다정한 이야기입니다.',
        '하루를 마치고 집으로 돌아오는 퇴근길, 지친 마음을 따뜻하게 채워줍니다.',
        '가볍게 펼쳤다가 묵직한 온기를 안고 덮게 되는 동네북 추천작입니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'pick'
    },
    {
      id: 'kids-1',
      section: 'kyobo',
      category: '어린이·그림책',
      categoryLabel: '어린이·그림책',
      title: '영혼으로 그린 그림 (고흐)',
      author: '이금룡 글 · 최현묵 그림',
      publisher: '여원미디어',
      coverUrl: '',
      badge: '골라담기 추천',
      comments: [
        '아이와 함께 명화 속 색감과 화가의 이야기를 만나는 그림책입니다.',
        '그림 한 장에 담긴 열정과 감정을 아이 눈높이에서 자연스럽게 전합니다.',
        "매장 입구 '내 맘대로 골라담기' 코너에서 바로 만나보실 수 있습니다."
      ],
      month: '2026-12',
      archived: false,
      visible: false,
      source: 'kyobo'
    },
    {
      id: 'kids-2',
      section: 'kyobo',
      category: '어린이·그림책',
      categoryLabel: '어린이·그림책',
      title: '불가사리 체조',
      author: '동네북 어린이 추천',
      publisher: '그림책 큐레이션',
      coverUrl: '',
      badge: '골라담기 추천',
      comments: [
        '호기심 많은 아이의 시선을 단번에 사로잡는 유쾌한 그림책입니다.',
        '재미있는 상상력과 함께 책 읽는 즐거움을 자연스럽게 키워줍니다.',
        '3권에 1만 원 골라담기 이벤트와 함께 가볍게 골라 담기 좋습니다.'
      ],
      month: '2026-12',
      archived: false,
      visible: false,
      source: 'kyobo'
    },
    {
      id: 'kids-3',
      section: 'kyobo',
      category: '어린이·그림책',
      categoryLabel: '어린이·그림책',
      title: '한눈에 쏙 세계사 시리즈',
      author: '어린이 교양 편집부',
      publisher: '교양 입문 시리즈',
      coverUrl: '',
      badge: '골라담기 추천',
      comments: [
        '어렵게 느껴지는 세계 역사의 흐름을 아이 눈높이에 맞춰 풀어낸 시리즈입니다.',
        '초등학생이 배경지식을 차곡차곡 쌓기에 좋은 입문 교양서입니다.',
        '주제별로 골라 읽으며 스스로 독서 습관을 기르기에 알맞습니다.'
      ],
      month: '2026-12',
      archived: false,
      visible: false,
      source: 'kyobo'
    },
    {
      id: 'kyobo-lit-1',
      section: 'kyobo',
      category: '소설·인문·에세이',
      categoryLabel: '소설·SF',
      title: '프로젝트 헤일메리',
      author: '앤디 위어',
      publisher: '알에이치코리아',
      isbn: '9788925588735',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788925588735.jpg',
      badge: '교보 베스트',
      comments: [
        '낯선 우주에서 홀로 깨어난 과학자의 생존기입니다.',
        '유쾌한 유머와 짜릿한 과학적 상상이 가득합니다.',
        '퇴근길 지친 일상에 기분 좋은 몰입을 권합니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'kyobo'
    },
    {
      id: 'kyobo-lit-2',
      section: 'kyobo',
      category: '소설·인문·에세이',
      categoryLabel: '인문·고전',
      title: '오뒷세이아',
      author: '호메로스 글 · 김헌 옮김',
      publisher: '을유문화사',
      isbn: '9788932476469',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788932476469.jpg',
      badge: '교보 추천',
      comments: [
        '고전의 매력을 오늘의 언어로 생생히 옮겼습니다.',
        '끝없는 여정 속 인간이 품은 용기를 만납니다.',
        '올겨울 깊이 있는 인문 독서로 적극 권합니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'kyobo'
    },
    {
      id: 'kyobo-lit-3',
      section: 'kyobo',
      category: '소설·인문·에세이',
      categoryLabel: '소설·문학',
      title: '모순',
      author: '양귀자',
      publisher: '쓰다',
      isbn: '9788998441012',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788998441012.jpg',
      badge: '교보 베스트',
      comments: [
        '시대를 넘어 꾸준히 사랑받는 한국 소설입니다.',
        '삶의 양면성을 주인공의 시선으로 담아냈습니다.',
        '나를 돌아보고 싶은 날 가볍게 펼치기 권합니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'kyobo'
    },
    {
      id: 'kyobo-edu-1',
      section: 'kyobo',
      category: '청소년·학습·참고서',
      categoryLabel: '청소년 교양',
      title: '세상이 그대를 속일지라도',
      author: '김상욱',
      publisher: '동아시아',
      isbn: '9788962627145',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788962627145.jpg',
      badge: '교보 베스트',
      comments: [
        '다정한 물리학자가 들려주는 과학 이야기입니다.',
        '복잡한 세상을 바라보는 명쾌한 눈을 키워줍니다.',
        '중·고등학생과 학부모의 필독 교양으로 권합니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'kyobo'
    },
    {
      id: 'kyobo-edu-2',
      section: 'kyobo',
      category: '청소년·학습·참고서',
      categoryLabel: '청소년 문학',
      title: '소년이 온다',
      author: '한강',
      publisher: '창비',
      isbn: '9788936434120',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788936434120.jpg',
      badge: '청소년 필독',
      comments: [
        '우리가 결코 잊지 말아야 할 역사의 기록입니다.',
        '아픔 속에서도 꺼지지 않는 인간의 온기입니다.',
        '청소년의 깊은 공감과 문해력을 위해 권합니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'kyobo'
    },
    {
      id: 'kyobo-edu-3',
      section: 'kyobo',
      category: '청소년·학습·참고서',
      categoryLabel: '수능·내신 참고서',
      title: '2028 수능 대비 자이스토리 고3 미적분Ⅰ',
      author: '수경출판사 편집부',
      publisher: '수경출판사',
      isbn: '9791175801707',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791175801707.jpg',
      badge: '참고서 베스트',
      comments: [
        '수능과 내신을 함께 대비하는 대표 기출서입니다.',
        '단계별 풀이로 혼자 공부하는 힘을 길러줍니다.',
        '동네북 매장에서 학년별로 직접 고르길 권합니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'kyobo'
    },
    {
      id: 'kyobo-kids-1',
      section: 'kyobo',
      category: '어린이·그림책',
      categoryLabel: '어린이·그림책',
      title: '구멍청',
      author: '백희나 글·그림',
      publisher: '스토리보울',
      isbn: '9791194344438',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791194344438.jpg',
      badge: '교보 신간',
      comments: [
        '지친 마음을 토닥이는 백희나 작가의 신간입니다.',
        '거창한 해답 대신 다정한 작은 위로를 건넵니다.',
        '아이와 어른이 함께 읽는 그림책으로 권합니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'kyobo'
    },
    {
      id: 'kyobo-kids-2',
      section: 'kyobo',
      category: '어린이·그림책',
      categoryLabel: '어린이·그림책',
      title: '나뭇잎 프레디 이야기',
      author: '레오 버스카글리아 글 · 엄유진 옮김·그림',
      publisher: '윌북',
      isbn: '9791155819807',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791155819807.jpg',
      badge: '교보 추천',
      comments: [
        '자연의 순환 속에서 삶의 의미를 배우는 책입니다.',
        '아름다운 계절의 변화가 따뜻한 여운을 줍니다.',
        '아이와 소중한 대화를 나눌 그림책으로 권합니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'kyobo'
    },
    {
      id: 'kyobo-kids-3',
      section: 'kyobo',
      category: '어린이·그림책',
      categoryLabel: '어린이 교양',
      title: '흔한남매의 흔한 고민 상담소 1',
      author: '이단비',
      publisher: '미래엔아이세움',
      isbn: '9791175486515',
      coverUrl: 'https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791175486515.jpg',
      badge: '교보 베스트',
      comments: [
        '초등학생 친구들의 크고 작은 고민을 담았습니다.',
        '유쾌한 웃음 속에 스스로 크는 지혜가 있습니다.',
        '책 읽기에 재미를 붙이고 싶은 아이에게 권합니다.'
      ],
      month: '2026-12',
      archived: false,
      source: 'kyobo'
    },
    {
      id: 'archive-1',
      section: 'pick',
      category: '소설·인문·에세이',
      categoryLabel: '소설·문학',
      title: '지구 끝의 온실',
      author: '김초엽',
      publisher: '자이언트북스',
      coverUrl: '',
      badge: '11월 책방지기 PICK',
      comments: [
        '폐허 속에서도 다시 피어나는 연대와 희망을 아름답게 그린 SF 소설입니다.',
        '청소년과 어른 모두 상상력을 펼치며 함께 이야기 나누기 좋은 작품입니다.',
        '지난달 동네북 큐레이션에서 가장 많은 공감을 받았던 추천작입니다.'
      ],
      month: '2026-11',
      archived: true,
      source: 'pick'
    },
    {
      id: 'archive-2',
      section: 'kyobo',
      category: '청소년·학습·참고서',
      categoryLabel: '청소년 교양',
      title: '청소년을 위한 철학 에세이',
      author: '강신주 외',
      publisher: '교양 큐레이션',
      coverUrl: '',
      badge: '11월 추천',
      comments: [
        '스스로 질문하고 생각하는 힘을 길러주는 청소년 눈높이 인문 입문서입니다.',
        '입시 공부 사이사이 마음을 환기하고 사고의 깊이를 더해줍니다.',
        '동네북 아카이브에서 언제든 다시 찾아보실 수 있습니다.'
      ],
      month: '2026-11',
      archived: true,
      source: 'kyobo'
    },
    {
      id: 'archive-3',
      section: 'kyobo',
      category: '어린이·그림책',
      categoryLabel: '어린이·그림책',
      title: '알사탕',
      author: '백희나',
      publisher: '책읽는곰',
      coverUrl: '',
      badge: '10월 추천',
      comments: [
        '마음속 소리를 들려주는 신비한 알사탕을 통해 소통의 기쁨을 전합니다.',
        '아이와 부모가 함께 읽으며 서로의 마음을 돌아보게 되는 따뜻한 그림책입니다.',
        '지난달 어린이 코너에서 학부모님들께 큰 사랑을 받았습니다.'
      ],
      month: '2026-10',
      archived: true,
      source: 'kyobo'
    }
  ];

  /**
   * 1순위: 교보문고 도서공급 사이트(B2B/피드) 어댑터
   * 추후 서버리스 프록시(예: Netlify Function) 또는 공급 피드 URL 연결 시 사용
   */
  async function fetchFromKyoboSupplier(endpoint) {
    if (!endpoint) throw new Error('교보문고 공급 피드 엔드포인트가 설정되지 않았습니다.');
    const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('교보문고 공급 피드 응답 오류: ' + res.status);
    const raw = await res.json();
    const list = Array.isArray(raw) ? raw : (raw.books || raw.items || []);
    return list.map(normalizeBook);
  }

  /**
   * 2순위: 정적 JSON 파일(./data/books.json) 로더
   */
  async function fetchFromJsonFile(url) {
    const res = await fetch(url || './data/books.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('JSON 파일 로드 실패: ' + res.status);
    const data = await res.json();
    return {
      books: (data.books || []).map(normalizeBook),
      settings: data.settings || null
    };
  }

  /**
   * 3순위: 외부 도서 API(알라딘/카카오/네이버 등 프록시) 어댑터
   */
  async function fetchFromExternalApi(endpoint) {
    if (!endpoint) throw new Error('외부 도서 API 엔드포인트가 설정되지 않았습니다.');
    const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('외부 도서 API 오류: ' + res.status);
    const raw = await res.json();
    const list = Array.isArray(raw) ? raw : (raw.item || raw.documents || raw.books || []);
    return list.map(normalizeBook);
  }

  function buildKyoboCoverUrl(isbn) {
    const clean = String(isbn || '').replace(/[^0-9]/g, '');
    if (clean.length === 13) {
      return `https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/${clean}.jpg`;
    }
    return '';
  }

  function normalizeBook(b, idx) {
    let comments = [];
    if (Array.isArray(b.comments)) {
      comments = b.comments.filter(Boolean).slice(0, 3);
    } else if (typeof b.comment === 'string' && b.comment.trim()) {
      comments = b.comment
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 3);
    } else {
      comments = [b.comment1, b.comment2, b.comment3].filter(Boolean);
    }
    const isbn = String(b.isbn || b.isbn13 || '').replace(/[^0-9Xx]/g, '').trim();
    const rawCoverUrl = String(b.coverUrl || b.cover || b.image || '').trim();
    const coverUrl = rawCoverUrl || buildKyoboCoverUrl(isbn);
    return {
      id: b.id || 'book-' + Date.now() + '-' + (idx || 0),
      section: b.section === 'pick' ? 'pick' : 'kyobo',
      category: b.category || '소설·인문·에세이',
      categoryLabel: b.categoryLabel || b.category || '추천 도서',
      title: String(b.title || '').trim(),
      author: String(b.author || '').trim(),
      publisher: String(b.publisher || '').trim(),
      isbn,
      coverUrl,
      badge: String(b.badge || (b.section === 'pick' ? '책방지기 PICK' : '교보 추천')).trim(),
      comments: comments.length ? comments : ['동네북이 정성껏 권해드리는 추천 도서입니다.'],
      month: b.month || new Date().toISOString().slice(0, 7),
      archived: Boolean(b.archived),
      visible: b.visible !== false,
      source: b.source || (b.section === 'pick' ? 'pick' : 'kyobo')
    };
  }

  function loadSettings() {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          channels: {
            ...DEFAULT_SETTINGS.channels,
            ...(parsed.channels || {})
          }
        };
      }
    } catch (_) {
      // ignore storage errors
    }
    return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {
      // ignore storage errors
    }
  }

  function saveBooksLocal(books) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    } catch (_) {
      // ignore storage errors
    }
  }

  function clearLocalOverrides() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      // ignore
    }
  }

  /**
   * 통합 로더:
   * - 관리자가 localStorage에 저장한 변경본이 있으면 최우선 적용 (즉시 테스트/편집용)
   * - 없으면 설정된 mode(kyoboSupplier -> json -> api -> built-in default) 순으로 로드
   */
  async function loadCatalog() {
    const settings = loadSettings();

    // 1. Check localStorage admin-edited catalog
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return {
            books: parsed.map(normalizeBook),
            settings,
            activeSource: 'local-edited'
          };
        }
      }
    } catch (_) {
      // fallback
    }

    // 2. Priority 1: Kyobo Supplier feed
    if (settings.dataMode === 'kyoboSupplier' && settings.kyoboFeedEndpoint) {
      try {
        const kyoboBooks = await fetchFromKyoboSupplier(settings.kyoboFeedEndpoint);
        if (kyoboBooks.length) {
          return { books: kyoboBooks, settings, activeSource: 'kyoboSupplier' };
        }
      } catch (err) {
        console.warn('[BookProvider] 교보문고 공급 피드 폴백:', err.message);
      }
    }

    // 3. Priority 2: External Book API
    if (settings.dataMode === 'api' && settings.bookApiEndpoint) {
      try {
        const apiBooks = await fetchFromExternalApi(settings.bookApiEndpoint);
        if (apiBooks.length) {
          return { books: apiBooks, settings, activeSource: 'api' };
        }
      } catch (err) {
        console.warn('[BookProvider] 외부 도서 API 폴백:', err.message);
      }
    }

    // 4. Priority 3: Static JSON file (works on http/https hosting)
    if (location.protocol !== 'file:') {
      try {
        const jsonData = await fetchFromJsonFile('./data/books.json');
        if (jsonData.books && jsonData.books.length) {
          return {
            books: jsonData.books,
            settings: jsonData.settings
              ? { ...settings, ...jsonData.settings, popQrUrl: settings.popQrUrl || jsonData.settings.popQrUrl || '' }
              : settings,
            activeSource: 'json'
          };
        }
      } catch (_) {
        // fallback to built-in default
      }
    }

    // 5. Built-in default dataset
    return {
      books: DEFAULT_BOOKS.map(normalizeBook),
      settings,
      activeSource: 'default'
    };
  }

  function exportPayload(books, settings) {
    return {
      exportedAt: new Date().toISOString(),
      store: {
        name: '동네북',
        subName: '동네북서점',
        address: '대전광역시 서구 관저로 3-4 다온빌딩 105호 (관저2동)',
        phone: '042-545-3100',
        hours: '07:00 ~ 23:00 (연중무휴)'
      },
      settings,
      books
    };
  }

  global.BookProvider = {
    DEFAULT_BOOKS,
    DEFAULT_SETTINGS,
    loadCatalog,
    loadSettings,
    saveSettings,
    saveBooksLocal,
    clearLocalOverrides,
    normalizeBook,
    buildKyoboCoverUrl,
    exportPayload,
    fetchFromKyoboSupplier,
    fetchFromJsonFile,
    fetchFromExternalApi
  };
})(window);
