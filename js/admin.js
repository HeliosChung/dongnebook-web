/**
 * 동네북 전용 관리자 대시보드 (admin.html) 스크립트
 */
(function () {
  'use strict';

  const SESSION_KEY = 'dongnebook_admin_authed_v2';

  const IMAGE_SLOTS = [
    { key: 'heroMain', label: '1. 메인 대표 사진 (매장 외관 · store-exterior.jpg)', group: '메인 대표', full: false },
    { key: 'locationMain', label: '2-1. 찾아오시는 길 외관 (노란 간판 · store-exterior.jpg)', group: '매장 외관/서가', full: false },
    { key: 'cornerStudy', label: '2-2. 매장 소개 내부 전경 (원목 서가 · store-interior.jpg)', group: '매장 외관/서가', full: false },
    { key: 'cornerKids', label: '2-3. 매장 공간 서브 갤러리 (창가 잡지·어린이 코너 · store-window.jpg)', group: '매장 외관/서가', full: false },
    { key: 'locationCorner', label: '2-4. 큰길 코너 건물 위치 (오시는 길 보조)', group: '매장 외관/서가', full: false },
    { key: 'cultureBanner', label: '3. 문화 프로그램 & 이벤트 가로형 배너 (홈페이지 + 43인치 5번 슬라이드)', group: '가로형 배너', full: true }
  ];

  const state = {
    config: null,
    books: [],
    bookSettings: {},
    bookFilter: 'all',
    bookSearch: ''
  };

  let toastTimer = null;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const t = document.getElementById('adminToast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
  }

  function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* ==========================================================================
     PIN Login & Session
     ========================================================================== */
  function showDashboard() {
    document.getElementById('pinGate').classList.add('hidden');
    document.getElementById('adminApp').classList.remove('hidden');
    renderAllPanels();
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    document.getElementById('adminApp').classList.add('hidden');
    document.getElementById('pinGate').classList.remove('hidden');
    const pinInput = document.getElementById('pinInput');
    pinInput.value = '';
    document.getElementById('pinError').classList.add('hidden');
    pinInput.focus();
  }

  function setupPinGate() {
    const form = document.getElementById('pinLoginForm');
    const input = document.getElementById('pinInput');
    const errEl = document.getElementById('pinError');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const entered = input.value.trim();
      const expected = state.config.pin || '3100';
      if (entered === expected) {
        sessionStorage.setItem(SESSION_KEY, '1');
        errEl.classList.add('hidden');
        showDashboard();
        showToast('관리자 모드로 로그인했습니다.');
      } else {
        errEl.classList.remove('hidden');
        input.select();
      }
    });

    if (sessionStorage.getItem(SESSION_KEY) === '1') {
      showDashboard();
    } else {
      setTimeout(() => input.focus(), 60);
    }
  }

  /* ==========================================================================
     Tabs Navigation
     ========================================================================== */
  function setupTabs() {
    const tabsEl = document.getElementById('adminTabs');
    tabsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.admin-tab');
      if (!btn) return;
      const target = btn.getAttribute('data-tab');

      tabsEl.querySelectorAll('.admin-tab').forEach((t) => {
        const active = t === btn;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });

      document.querySelectorAll('.admin-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.getAttribute('data-panel') === target);
      });
    });
  }

  /* ==========================================================================
     Tab 1: 도서·표지 관리
     ========================================================================== */
  function getCoverThemeClass(book) {
    if (book.section === 'pick') return 'theme-pick';
    if (book.category === '청소년·학습·참고서') return 'theme-edu';
    if (book.category === '어린이·그림책') return 'theme-kids';
    return 'theme-lit';
  }

  function buildTypoCoverHtml(book) {
    const theme = getCoverThemeClass(book);
    return `
      <div class="typo-cover ${theme}">
        <span class="typo-cover-cat">${escapeHtml(book.categoryLabel || book.category || '추천')}</span>
        <strong class="typo-cover-title">${escapeHtml(book.title || '도서명')}</strong>
        <span class="typo-cover-author">${escapeHtml(book.author || book.publisher || '동네북')}</span>
      </div>
    `;
  }

  function buildCoverPreviewHtml(book) {
    if (book.coverUrl) {
      return `<img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)} 표지" data-fallback-book="${escapeHtml(book.id || 'preview')}" />`;
    }
    return buildTypoCoverHtml(book);
  }

  function renderBookList() {
    const container = document.getElementById('adminBookList');
    const q = state.bookSearch.trim().toLowerCase();

    const filtered = state.books.filter((b) => {
      if (state.bookFilter === 'pick' && (b.section !== 'pick' || b.archived)) return false;
      if (state.bookFilter === 'archived' && !b.archived) return false;
      if (state.bookFilter === 'hidden' && b.visible !== false) return false;
      if (
        ['소설·인문·에세이', '청소년·학습·참고서', '어린이·그림책'].includes(state.bookFilter) &&
        (b.category !== state.bookFilter || b.archived)
      ) {
        return false;
      }

      if (q) {
        const hay = [b.title, b.author, b.publisher, b.isbn, b.category].join(' ').toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    if (!filtered.length) {
      container.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><p>조건에 맞는 도서가 없습니다.</p></div>';
      return;
    }

    container.innerHTML = filtered
      .map((book) => {
        const authorLine = [book.author, book.publisher].filter(Boolean).join(' · ');
        const firstComment = (book.comments && book.comments[0]) || '';
        const sectionTag = book.archived
          ? '아카이브'
          : book.section === 'pick'
            ? '책방지기 PICK'
            : book.category;

        const isVisible = book.visible !== false;

        return `
          <article class="admin-book-row ${isVisible ? '' : 'is-hidden-book'}">
            <div class="book-cover-wrap">${buildCoverPreviewHtml(book)}</div>
            <div class="admin-book-info">
              <div class="book-badges" style="margin-bottom:5px;">
                <span class="book-badge ${book.section === 'pick' ? 'badge-pick' : ''}">${escapeHtml(sectionTag)}</span>
                ${isVisible ? '' : '<span class="book-badge badge-hidden">숨김</span>'}
                ${book.coverUrl ? '<span class="book-badge">실제 표지</span>' : '<span class="book-month-tag">기본 북커버</span>'}
              </div>
              <h4>${escapeHtml(book.title)}</h4>
              <p class="admin-book-sub">${escapeHtml(authorLine || '저자/출판사 미입력')}</p>
              <p class="admin-book-isbn">ISBN: ${escapeHtml(book.isbn || '미입력')}</p>
              <p class="admin-book-comment-preview">${escapeHtml(firstComment)}</p>
              <div class="admin-row-actions">
                <button type="button" class="btn-mini ${isVisible ? 'btn-vis-on' : 'btn-vis-off'}" data-book-action="toggle-visible" data-id="${escapeHtml(book.id)}">
                  ${isVisible ? '노출 ON' : '노출 OFF'}
                </button>
                <button type="button" class="btn-mini" data-book-action="edit" data-id="${escapeHtml(book.id)}">수정·표지</button>
                <button type="button" class="btn-mini" data-book-action="toggle-pick" data-id="${escapeHtml(book.id)}">
                  ${book.section === 'pick' ? '하단 탭 이동' : 'PICK 승격'}
                </button>
                <button type="button" class="btn-mini btn-mini-danger" data-book-action="delete" data-id="${escapeHtml(book.id)}">삭제</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('.book-cover-wrap img').forEach((img) => {
      img.addEventListener('error', () => {
        const id = img.getAttribute('data-fallback-book');
        const book = state.books.find((b) => b.id === id);
        const wrap = img.closest('.book-cover-wrap');
        if (wrap && book) wrap.innerHTML = buildTypoCoverHtml(book);
      });
    });
  }

  function updateBookModalPreview() {
    const previewWrap = document.getElementById('fCoverPreview');
    const isbnVal = document.getElementById('fIsbn').value.trim();
    const rawCover = document.getElementById('fCoverUrl').value.trim();
    const draft = {
      id: 'preview',
      section: document.getElementById('fSection').value,
      category: document.getElementById('fCategory').value,
      title: document.getElementById('fTitle').value.trim() || '도서명 미리보기',
      author: document.getElementById('fAuthor').value.trim(),
      publisher: document.getElementById('fPublisher').value.trim(),
      isbn: isbnVal,
      coverUrl: rawCover || BookProvider.buildKyoboCoverUrl(isbnVal)
    };
    previewWrap.innerHTML = buildCoverPreviewHtml(draft);
    const img = previewWrap.querySelector('img');
    if (img) {
      img.addEventListener('error', () => {
        previewWrap.innerHTML = buildTypoCoverHtml(draft);
      });
    }
  }

  function autoFillCoverFromIsbn() {
    const isbnEl = document.getElementById('fIsbn');
    const coverEl = document.getElementById('fCoverUrl');
    const digits = isbnEl.value.replace(/[^0-9]/g, '');
    if (digits.length !== 13) return;

    isbnEl.value = digits;
    const autoUrl = BookProvider.buildKyoboCoverUrl(digits);
    const currentCover = coverEl.value.trim();
    const isKyoboAuto = currentCover.includes('contents.kyobobook.co.kr/sih/fit-in/');

    if (!currentCover || isKyoboAuto) {
      coverEl.value = autoUrl;
      updateBookModalPreview();
      showToast('ISBN 13자리로 교보문고 표지 주소를 자동 완성했습니다.');
    }
  }

  function openBookModal(book) {
    const modal = document.getElementById('adminBookModal');
    const titleEl = document.getElementById('adminBookModalTitle');

    if (book) {
      titleEl.textContent = '추천 도서 수정 · 표지 설정';
      document.getElementById('fBookId').value = book.id;
      document.getElementById('fSection').value = book.section;
      document.getElementById('fCategory').value = book.category;
      document.getElementById('fTitle').value = book.title || '';
      document.getElementById('fAuthor').value = book.author || '';
      document.getElementById('fPublisher').value = book.publisher || '';
      document.getElementById('fIsbn').value = book.isbn || '';
      document.getElementById('fBadge').value = book.badge || '';
      document.getElementById('fCoverUrl').value = book.coverUrl || '';
      document.getElementById('fComment1').value = (book.comments && book.comments[0]) || '';
      document.getElementById('fComment2').value = (book.comments && book.comments[1]) || '';
      document.getElementById('fComment3').value = (book.comments && book.comments[2]) || '';
      document.getElementById('fMonth').value = book.month || new Date().toISOString().slice(0, 7);
      document.getElementById('fVisible').checked = book.visible !== false;
      document.getElementById('fArchived').checked = Boolean(book.archived);
    } else {
      titleEl.textContent = '추천 도서 추가';
      document.getElementById('adminBookForm').reset();
      document.getElementById('fBookId').value = '';
      document.getElementById('fSection').value = 'kyobo';
      document.getElementById('fVisible').checked = true;
      document.getElementById('fMonth').value = new Date().toISOString().slice(0, 7);
    }

    updateBookModalPreview();
    modal.classList.remove('hidden');
  }

  function closeBookModal() {
    document.getElementById('adminBookModal').classList.add('hidden');
  }

  function saveBooks() {
    BookProvider.saveBooksLocal(state.books);
    renderBookList();
  }

  /* ==========================================================================
     Tab 2: 매장 사진·배너 관리
     ========================================================================== */
  function renderImageManager() {
    const creditToggle = document.getElementById('showPhotoCreditInput');
    if (creditToggle) {
      creditToggle.checked = state.config.showPhotoCredit !== false;
    }

    const grid = document.getElementById('imageManagerGrid');
    grid.innerHTML = IMAGE_SLOTS.map((slot) => {
      const currentVal = state.config.images[slot.key] || SiteConfig.DEFAULT_CONFIG.images[slot.key];
      return `
        <div class="img-manage-card ${slot.full ? 'full-span' : ''}" data-img-key="${slot.key}">
          <div class="img-manage-head">
            <strong>${escapeHtml(slot.label)}</strong>
            <span>${escapeHtml(slot.group)}</span>
          </div>
          <div class="img-preview-box">
            <img src="${escapeHtml(currentVal)}" alt="${escapeHtml(slot.label)}" data-preview-img="${slot.key}" />
          </div>
          <label class="form-field">
            <span>이미지 경로 또는 URL</span>
            <input type="text" class="img-url-input" data-url-input="${slot.key}" value="${escapeHtml(currentVal)}" placeholder="images/... 또는 https://..." />
          </label>
          <div class="img-manage-btns">
            <label class="btn btn-secondary btn-sm file-btn">
              이미지 파일 선택
              <input type="file" accept="image/*" data-file-input="${slot.key}" hidden />
            </label>
            <button type="button" class="btn btn-ghost btn-sm" data-reset-img="${slot.key}">기본 이미지 복원</button>
          </div>
        </div>
      `;
    }).join('');
  }

  /* ==========================================================================
     Tab 3: 공지·FAQ 관리
     ========================================================================== */
  function renderFaqManager() {
    document.getElementById('noticeEnabledInput').checked = Boolean(state.config.notice.enabled);
    document.getElementById('noticeBadgeInput').value = state.config.notice.badge || '매장 공지';
    document.getElementById('noticeTextInput').value = state.config.notice.text || '';

    const listEl = document.getElementById('adminFaqList');
    listEl.innerHTML = state.config.faqs
      .map(
        (faq, idx) => `
        <div class="admin-faq-card" data-faq-index="${idx}">
          <div class="admin-faq-head">
            <strong>Q${idx + 1}</strong>
            <button type="button" class="btn-mini btn-mini-danger" data-delete-faq="${idx}">삭제</button>
          </div>
          <label class="form-field">
            <span>질문</span>
            <input type="text" data-faq-q="${idx}" value="${escapeHtml(faq.question)}" />
          </label>
          <label class="form-field">
            <span>답변</span>
            <textarea data-faq-a="${idx}">${escapeHtml(faq.answer)}</textarea>
          </label>
        </div>
      `
      )
      .join('');
  }

  function collectFaqFromDom() {
    const cards = document.querySelectorAll('.admin-faq-card');
    const list = [];
    cards.forEach((card, i) => {
      const q = card.querySelector(`[data-faq-q]`).value.trim();
      const a = card.querySelector(`[data-faq-a]`).value.trim();
      if (q || a) {
        list.push({ id: `faq-${i + 1}`, question: q, answer: a });
      }
    });
    return list;
  }

  /* ==========================================================================
     Tab 4: 43인치 모니터(signage.html) 문구 관리
     ========================================================================== */
  function renderSignageEditor() {
    document.getElementById('signageIntervalInput').value = state.config.signage.intervalSec || 7;
    document.getElementById('signageShowBannerInput').checked = Boolean(state.config.signage.showBannerSlide);

    const grid = document.getElementById('signageSlidesEditor');
    grid.innerHTML = state.config.signage.slides
      .map(
        (s, idx) => `
        <div class="signage-slide-box" data-slide-idx="${idx}">
          <h4>슬라이드 ${idx + 1}</h4>
          <label class="form-field">
            <span>상단 소제목 (배지)</span>
            <input type="text" data-s-kicker="${idx}" value="${escapeHtml(s.kicker)}" />
          </label>
          <label class="form-field">
            <span>큰 제목</span>
            <input type="text" data-s-title="${idx}" value="${escapeHtml(s.title)}" />
          </label>
          <label class="form-field">
            <span>설명 첫째 줄</span>
            <input type="text" data-s-line1="${idx}" value="${escapeHtml(s.line1)}" />
          </label>
          <label class="form-field">
            <span>설명 둘째 줄</span>
            <input type="text" data-s-line2="${idx}" value="${escapeHtml(s.line2)}" />
          </label>
        </div>
      `
      )
      .join('');
  }

  function collectSignageFromDom() {
    const boxes = document.querySelectorAll('.signage-slide-box');
    const slides = [];
    boxes.forEach((box) => {
      slides.push({
        kicker: box.querySelector('[data-s-kicker]').value.trim(),
        title: box.querySelector('[data-s-title]').value.trim(),
        line1: box.querySelector('[data-s-line1]').value.trim(),
        line2: box.querySelector('[data-s-line2]').value.trim()
      });
    });
    return {
      intervalSec: Math.max(3, Math.min(30, Number(document.getElementById('signageIntervalInput').value) || 7)),
      showBannerSlide: document.getElementById('signageShowBannerInput').checked,
      slides
    };
  }

  function renderAllPanels() {
    renderBookList();
    renderImageManager();
    renderFaqManager();
    renderSignageEditor();
  }

  /* ==========================================================================
     Event Bindings
     ========================================================================== */
  function bindEvents() {
    // Logout buttons
    document.getElementById('btnHeaderLogout').addEventListener('click', logout);
    document.getElementById('btnSecurityLogout').addEventListener('click', logout);

    // Tab 1: Books
    document.getElementById('bookFilterPills').addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-pill');
      if (!btn) return;
      state.bookFilter = btn.getAttribute('data-filter');
      document.querySelectorAll('.filter-pill').forEach((p) => p.classList.toggle('active', p === btn));
      renderBookList();
    });

    document.getElementById('adminBookSearch').addEventListener('input', (e) => {
      state.bookSearch = e.target.value;
      renderBookList();
    });

    document.getElementById('btnAddBook').addEventListener('click', () => openBookModal(null));
    document.getElementById('btnCloseBookModal').addEventListener('click', closeBookModal);
    document.getElementById('btnCancelBookModal').addEventListener('click', closeBookModal);

    ['fSection', 'fCategory', 'fTitle', 'fAuthor', 'fPublisher', 'fCoverUrl'].forEach((id) => {
      document.getElementById(id).addEventListener('input', updateBookModalPreview);
    });

    const isbnInput = document.getElementById('fIsbn');
    isbnInput.addEventListener('blur', autoFillCoverFromIsbn);
    isbnInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        autoFillCoverFromIsbn();
      }
    });

    document.getElementById('fCoverFile').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await SiteConfig.compressImageFile(file, 480, 0.84);
        document.getElementById('fCoverUrl').value = dataUrl;
        updateBookModalPreview();
        showToast('표지 이미지를 불러왔습니다. [도서 저장]을 눌러 반영하세요.');
      } catch (err) {
        alert(err.message);
      }
      e.target.value = '';
    });

    document.getElementById('fClearCover').addEventListener('click', () => {
      document.getElementById('fCoverUrl').value = '';
      updateBookModalPreview();
    });

    document.getElementById('adminBookForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('fBookId').value.trim();
      const section = document.getElementById('fSection').value;
      const category = document.getElementById('fCategory').value;
      const comments = [
        document.getElementById('fComment1').value.trim(),
        document.getElementById('fComment2').value.trim(),
        document.getElementById('fComment3').value.trim()
      ].filter(Boolean);

      const normalized = BookProvider.normalizeBook({
        id: id || 'book-' + Date.now(),
        section,
        category,
        categoryLabel: category,
        title: document.getElementById('fTitle').value.trim(),
        author: document.getElementById('fAuthor').value.trim(),
        publisher: document.getElementById('fPublisher').value.trim(),
        isbn: document.getElementById('fIsbn').value.trim(),
        coverUrl: document.getElementById('fCoverUrl').value.trim(),
        badge: document.getElementById('fBadge').value.trim() || (section === 'pick' ? '책방지기 PICK' : '교보 추천'),
        comments,
        month: document.getElementById('fMonth').value || new Date().toISOString().slice(0, 7),
        visible: document.getElementById('fVisible').checked,
        archived: document.getElementById('fArchived').checked
      });

      if (id) {
        const idx = state.books.findIndex((b) => b.id === id);
        if (idx !== -1) state.books[idx] = normalized;
        showToast(`'${normalized.title}' 도서를 수정했습니다.`);
      } else {
        state.books.unshift(normalized);
        showToast(`'${normalized.title}' 도서를 추가했습니다.`);
      }

      closeBookModal();
      saveBooks();
    });

    document.getElementById('adminBookList').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-book-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-book-action');
      const id = btn.getAttribute('data-id');
      const idx = state.books.findIndex((b) => b.id === id);
      if (idx === -1) return;

      if (action === 'edit') {
        openBookModal(state.books[idx]);
      } else if (action === 'toggle-visible') {
        const b = state.books[idx];
        b.visible = b.visible === false ? true : false;
        saveBooks();
        showToast(`'${b.title}' 도서를 손님 화면에 ${b.visible ? '노출(ON)' : '숨김(OFF)'} 처리했습니다.`);
      } else if (action === 'toggle-pick') {
        const b = state.books[idx];
        b.section = b.section === 'pick' ? 'kyobo' : 'pick';
        if (b.section === 'pick') {
          b.archived = false;
          b.badge = '책방지기 PICK';
        }
        saveBooks();
        showToast(`'${b.title}' 노출 위치를 변경했습니다.`);
      } else if (action === 'delete') {
        if (!confirm(`'${state.books[idx].title}' 도서를 삭제하시겠습니까?`)) return;
        state.books.splice(idx, 1);
        saveBooks();
        showToast('도서를 삭제했습니다.');
      }
    });

    document.getElementById('btnExportBooks').addEventListener('click', () => {
      const payload = BookProvider.exportPayload(state.books, state.bookSettings);
      downloadJson('books.json', payload);
      showToast('books.json 파일을 내보냈습니다.');
    });

    document.getElementById('inputImportBooks').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          const list = Array.isArray(parsed) ? parsed : parsed.books;
          if (!Array.isArray(list) || !list.length) throw new Error('유효한 도서 배열이 없습니다.');
          state.books = list.map(BookProvider.normalizeBook);
          saveBooks();
          showToast(`도서 ${state.books.length}권을 불러왔습니다.`);
        } catch (err) {
          alert('JSON 불러오기 실패: ' + err.message);
        }
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    // Tab 2: Images
    const imgGrid = document.getElementById('imageManagerGrid');
    imgGrid.addEventListener('input', (e) => {
      const input = e.target.closest('[data-url-input]');
      if (!input) return;
      const key = input.getAttribute('data-url-input');
      state.config.images[key] = input.value.trim();
      const preview = imgGrid.querySelector(`[data-preview-img="${key}"]`);
      if (preview) preview.src = state.config.images[key];
    });

    imgGrid.addEventListener('change', async (e) => {
      const fileInput = e.target.closest('[data-file-input]');
      if (!fileInput) return;
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const key = fileInput.getAttribute('data-file-input');
      try {
        const maxW = key === 'cultureBanner' ? 1400 : 1100;
        const dataUrl = await SiteConfig.compressImageFile(file, maxW, 0.82);
        state.config.images[key] = dataUrl;
        const urlInput = imgGrid.querySelector(`[data-url-input="${key}"]`);
        const preview = imgGrid.querySelector(`[data-preview-img="${key}"]`);
        if (urlInput) urlInput.value = dataUrl;
        if (preview) preview.src = dataUrl;
        showToast('이미지를 미리보기에 적용했습니다. [사진 변경사항 저장]을 눌러주세요.');
      } catch (err) {
        alert(err.message);
      }
      fileInput.value = '';
    });

    imgGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-reset-img]');
      if (!btn) return;
      const key = btn.getAttribute('data-reset-img');
      const def = SiteConfig.DEFAULT_CONFIG.images[key];
      state.config.images[key] = def;
      const urlInput = imgGrid.querySelector(`[data-url-input="${key}"]`);
      const preview = imgGrid.querySelector(`[data-preview-img="${key}"]`);
      if (urlInput) urlInput.value = def;
      if (preview) preview.src = def;
      showToast('기본 이미지로 복원했습니다.');
    });

    document.getElementById('btnSaveImages').addEventListener('click', () => {
      try {
        const creditToggle = document.getElementById('showPhotoCreditInput');
        if (creditToggle) {
          state.config.showPhotoCredit = creditToggle.checked;
        }
        state.config = SiteConfig.save(state.config);
        showToast('매장 사진·배너 및 출처 표시 설정을 저장했습니다.');
      } catch (_) {
        alert('이미지 용량이 브라우저 저장 한도를 초과했습니다. 더 작은 이미지나 URL 경로를 사용해 주세요.');
      }
    });

    // Tab 3: Notice & FAQ
    document.getElementById('btnAddFaq').addEventListener('click', () => {
      state.config.faqs = collectFaqFromDom();
      state.config.faqs.push({ id: 'faq-' + Date.now(), question: '', answer: '' });
      renderFaqManager();
    });

    document.getElementById('adminFaqList').addEventListener('click', (e) => {
      const del = e.target.closest('[data-delete-faq]');
      if (!del) return;
      const idx = Number(del.getAttribute('data-delete-faq'));
      state.config.faqs = collectFaqFromDom();
      state.config.faqs.splice(idx, 1);
      renderFaqManager();
    });

    document.getElementById('btnSaveFaqNotice').addEventListener('click', () => {
      state.config.notice = {
        enabled: document.getElementById('noticeEnabledInput').checked,
        badge: document.getElementById('noticeBadgeInput').value.trim() || '매장 공지',
        text: document.getElementById('noticeTextInput').value.trim()
      };
      state.config.faqs = collectFaqFromDom();
      state.config = SiteConfig.save(state.config);
      showToast('공지 및 FAQ 설정을 저장했습니다.');
    });

    // Tab 4: Signage
    document.getElementById('btnSaveSignage').addEventListener('click', () => {
      state.config.signage = collectSignageFromDom();
      state.config = SiteConfig.save(state.config);
      showToast('43인치 모니터 문구를 저장했습니다. signage.html에 즉시 반영됩니다.');
    });

    // Tab 5: Security & Backup
    document.getElementById('pinChangeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const cur = document.getElementById('currentPinInput').value.trim();
      const next = document.getElementById('newPinInput').value.trim();
      const conf = document.getElementById('confirmPinInput').value.trim();

      if (cur !== state.config.pin) {
        alert('현재 PIN 번호가 일치하지 않습니다.');
        return;
      }
      if (!/^\d{4}$/.test(next)) {
        alert('새 PIN은 숫자 4자리로 입력해 주세요.');
        return;
      }
      if (next !== conf) {
        alert('새 PIN 확인이 일치하지 않습니다.');
        return;
      }

      state.config.pin = next;
      state.config = SiteConfig.save(state.config);
      e.target.reset();
      showToast('4자리 관리자 PIN 번호가 변경되었습니다.');
    });

    const exportSiteConfigFn = () => {
      downloadJson('site-config.json', state.config);
      showToast('site-config.json 파일을 내보냈습니다.');
    };

    document.getElementById('btnExportSiteConfig').addEventListener('click', exportSiteConfigFn);
    document.getElementById('btnExportSiteConfigFromImg').addEventListener('click', exportSiteConfigFn);

    document.getElementById('inputImportSiteConfig').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          const cfg = parsed.siteConfig || parsed;
          state.config = SiteConfig.save(cfg);
          if (Array.isArray(parsed.books)) {
            state.books = parsed.books.map(BookProvider.normalizeBook);
            BookProvider.saveBooksLocal(state.books);
          }
          renderAllPanels();
          showToast('설정 JSON을 성공적으로 불러왔습니다.');
        } catch (err) {
          alert('설정 JSON 불러오기 실패: ' + err.message);
        }
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    document.getElementById('btnExportFullBackup').addEventListener('click', () => {
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      downloadJson(`dongnebook-full-backup-${stamp}.json`, {
        exportedAt: new Date().toISOString(),
        siteConfig: state.config,
        books: state.books
      });
      showToast('전체 통합 백업 JSON 파일을 내보냈습니다.');
    });

    document.getElementById('btnResetAllConfig').addEventListener('click', () => {
      if (!confirm('사진·공지·FAQ·모니터 문구·PIN을 초기값(PIN: 3100)으로 되돌릴까요?')) return;
      state.config = SiteConfig.reset();
      renderAllPanels();
      showToast('모든 설정을 초기값으로 복원했습니다.');
    });
  }

  async function init() {
    state.config = await SiteConfig.load();
    const catalog = await BookProvider.loadCatalog();
    state.books = catalog.books;
    state.bookSettings = catalog.settings;

    setupTabs();
    bindEvents();
    setupPinGate();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
