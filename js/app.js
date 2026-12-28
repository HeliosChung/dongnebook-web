/**
 * 동네북 (동네북서점) 공식 홈페이지 & 매장 연동형 북큐레이션 앱
 */
(function () {
  'use strict';

  const ADMIN_SESSION_KEY = 'dongnebook_admin_authed_v2';

  const state = {
    books: [],
    settings: {},
    siteConfig: null,
    activeCategory: '소설·인문·에세이',
    searchQuery: '',
    archiveMode: false,
    isAdmin: false,
    selectedPopIds: new Set(),
    display: {
      open: false,
      slides: [],
      index: 0,
      paused: false,
      timerId: null
    }
  };

  // DOM References
  const el = {
    adminBar: document.getElementById('adminBar'),
    btnAdminLoginOpen: document.getElementById('btnAdminLoginOpen'),
    btnAdminLogout: document.getElementById('btnAdminLogout'),
    btnAddBook: document.getElementById('btnAddBook'),
    btnOpenDisplay: document.getElementById('btnOpenDisplay'),
    btnOpenPopPrint: document.getElementById('btnOpenPopPrint'),
    btnToggleSelectAll: document.getElementById('btnToggleSelectAll'),
    selectedPopCount: document.getElementById('selectedPopCount'),
    adminPopQrUrl: document.getElementById('adminPopQrUrl'),
    btnExportJson: document.getElementById('btnExportJson'),
    inputImportJson: document.getElementById('inputImportJson'),
    btnResetData: document.getElementById('btnResetData'),

    navToggle: document.getElementById('navToggle'),
    mainNav: document.getElementById('mainNav'),

    pickBookGrid: document.getElementById('pickBookGrid'),
    kyoboBookGrid: document.getElementById('kyoboBookGrid'),
    emptyBookState: document.getElementById('emptyBookState'),
    categoryTabs: document.getElementById('categoryTabs'),
    bookSearchInput: document.getElementById('bookSearchInput'),
    btnToggleArchive: document.getElementById('btnToggleArchive'),
    btnCloseArchive: document.getElementById('btnCloseArchive'),
    archiveBanner: document.getElementById('archiveBanner'),

    channelLinks: document.getElementById('channelLinks'),
    faqList: document.getElementById('faqList'),
    footerYear: document.getElementById('footerYear'),

    adminLoginModal: document.getElementById('adminLoginModal'),
    adminLoginForm: document.getElementById('adminLoginForm'),
    adminPasswordInput: document.getElementById('adminPasswordInput'),
    adminLoginError: document.getElementById('adminLoginError'),

    bookFormModal: document.getElementById('bookFormModal'),
    bookFormTitle: document.getElementById('bookFormTitle'),
    bookForm: document.getElementById('bookForm'),
    bookIdInput: document.getElementById('bookIdInput'),
    bookSectionInput: document.getElementById('bookSectionInput'),
    bookCategoryInput: document.getElementById('bookCategoryInput'),
    bookTitleInput: document.getElementById('bookTitleInput'),
    bookAuthorInput: document.getElementById('bookAuthorInput'),
    bookPublisherInput: document.getElementById('bookPublisherInput'),
    bookCategoryLabelInput: document.getElementById('bookCategoryLabelInput'),
    bookBadgeInput: document.getElementById('bookBadgeInput'),
    bookCoverUrlInput: document.getElementById('bookCoverUrlInput'),
    bookComment1: document.getElementById('bookComment1'),
    bookComment2: document.getElementById('bookComment2'),
    bookComment3: document.getElementById('bookComment3'),
    bookMonthInput: document.getElementById('bookMonthInput'),
    bookArchivedInput: document.getElementById('bookArchivedInput'),

    popPreviewModal: document.getElementById('popPreviewModal'),
    modalPopQrUrl: document.getElementById('modalPopQrUrl'),
    btnExecutePrint: document.getElementById('btnExecutePrint'),
    popPreviewContainer: document.getElementById('popPreviewContainer'),
    printPopArea: document.getElementById('printPopArea'),

    displayOverlay: document.getElementById('displayOverlay'),
    displayStage: document.getElementById('displayStage'),
    displayProgressBar: document.getElementById('displayProgressBar'),
    displayDots: document.getElementById('displayDots'),
    btnSlidePrev: document.getElementById('btnSlidePrev'),
    btnSlidePause: document.getElementById('btnSlidePause'),
    btnSlideNext: document.getElementById('btnSlideNext'),
    slideIntervalSelect: document.getElementById('slideIntervalSelect'),
    btnFullscreenToggle: document.getElementById('btnFullscreenToggle'),
    btnCloseDisplay: document.getElementById('btnCloseDisplay'),

    toast: document.getElementById('toast')
  };

  let toastTimer = null;

  /* ==========================================================================
     Utilities
     ========================================================================== */
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 2800);
  }

  function openModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.add('hidden');
    const anyOpen = document.querySelector('.modal-overlay:not(.hidden)');
    if (!anyOpen && !state.display.open) {
      document.body.style.overflow = '';
    }
  }

  function getCoverThemeClass(book) {
    if (book.section === 'pick') return 'theme-pick';
    if (book.category === '청소년·학습·참고서') return 'theme-edu';
    if (book.category === '어린이·그림책') return 'theme-kids';
    return 'theme-lit';
  }

  function buildTypoCoverHtml(book) {
    const theme = getCoverThemeClass(book);
    const catText = escapeHtml(book.categoryLabel || book.category || '동네북 추천');
    const titleText = escapeHtml(book.title);
    const authorText = escapeHtml(book.author || book.publisher || '동네북서점');

    return `
      <div class="typo-cover ${theme}">
        <span class="typo-cover-cat">${catText}</span>
        <strong class="typo-cover-title">${titleText}</strong>
        <span class="typo-cover-author">${authorText}</span>
      </div>
    `;
  }

  function buildBookCoverHtml(book) {
    if (book.coverUrl) {
      return `
        <div class="book-cover-wrap" data-cover-fallback="true">
          <img
            src="${escapeHtml(book.coverUrl)}"
            alt="${escapeHtml(book.title)} 표지"
            loading="lazy"
            data-book-id="${escapeHtml(book.id)}"
          />
        </div>
      `;
    }
    return `<div class="book-cover-wrap">${buildTypoCoverHtml(book)}</div>`;
  }

  function bindCoverImageFallbacks(container) {
    if (!container) return;
    container.querySelectorAll('.book-cover-wrap img').forEach((img) => {
      img.addEventListener('error', () => {
        const bookId = img.getAttribute('data-book-id');
        const book = state.books.find((b) => b.id === bookId);
        const wrap = img.closest('.book-cover-wrap');
        if (wrap && book) {
          wrap.innerHTML = buildTypoCoverHtml(book);
        }
      });
    });
  }

  function setupStaticImageFallbacks() {
    document.querySelectorAll('img[data-fallback-label]').forEach((img) => {
      const replaceWithPlaceholder = () => {
        const label = img.getAttribute('data-fallback-label') || img.alt || '매장 사진';
        const box = document.createElement('div');
        box.className = 'img-fallback-box';
        box.innerHTML = `<strong>동네북 매장 사진</strong><small>${escapeHtml(label)}</small>`;
        img.replaceWith(box);
      };
      img.addEventListener('error', replaceWithPlaceholder, { once: true });
      if (img.complete && img.naturalWidth === 0) {
        replaceWithPlaceholder();
      }
    });
  }

  /* ==========================================================================
     Rendering: Books
     ========================================================================== */
  function buildAdminControlsHtml(book) {
    const checked = state.selectedPopIds.has(book.id) ? 'checked' : '';
    const toggleSectionLabel = book.section === 'pick' ? '하단 탭 이동' : 'PICK 승격';
    const toggleArchiveLabel = book.archived ? '이달로 복구' : '아카이브';

    return `
      <div class="admin-card-controls">
        <label class="pop-select-label">
          <input type="checkbox" class="pop-checkbox" data-book-id="${escapeHtml(book.id)}" ${checked} />
          <span>POP 선택</span>
        </label>
        <div class="admin-card-btns">
          <button type="button" class="btn-mini" data-action="edit" data-book-id="${escapeHtml(book.id)}">수정</button>
          <button type="button" class="btn-mini" data-action="toggle-section" data-book-id="${escapeHtml(book.id)}">${toggleSectionLabel}</button>
          <button type="button" class="btn-mini" data-action="toggle-archive" data-book-id="${escapeHtml(book.id)}">${toggleArchiveLabel}</button>
          <button type="button" class="btn-mini btn-mini-danger" data-action="delete" data-book-id="${escapeHtml(book.id)}">삭제</button>
        </div>
      </div>
    `;
  }

  function buildAuthorLine(book) {
    return [book.author, book.publisher].filter(Boolean).join(' · ');
  }

  function renderPickBooks() {
    const picks = state.books.filter((b) => b.section === 'pick' && !b.archived && b.visible !== false);

    if (!picks.length) {
      el.pickBookGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <p>등록된 책방지기 PICK 도서가 없습니다.</p>
          <p class="empty-sub">관리자 모드에서 추천 도서를 추가하거나 하단 도서를 PICK으로 승격해 보세요.</p>
        </div>
      `;
      return;
    }

    el.pickBookGrid.innerHTML = picks
      .map((book) => {
        const authorLine = buildAuthorLine(book);
        const commentsHtml = (book.comments || [])
          .slice(0, 3)
          .map((c) => `<li>${escapeHtml(c)}</li>`)
          .join('');

        return `
          <article class="pick-card" data-book-id="${escapeHtml(book.id)}">
            ${buildBookCoverHtml(book)}
            <div class="book-meta">
              <div class="book-badges">
                <span class="book-badge badge-pick">${escapeHtml(book.badge || '책방지기 PICK')}</span>
                <span class="book-badge">${escapeHtml(book.categoryLabel || book.category)}</span>
              </div>
              <h4 class="book-title">${escapeHtml(book.title)}</h4>
              ${authorLine ? `<p class="book-author">${escapeHtml(authorLine)}</p>` : ''}
              <ul class="book-comments">${commentsHtml}</ul>
              <div class="book-actions">
                <a href="tel:042-545-3100" class="btn-call-book">
                  전화 문의·예약 (042-545-3100)
                </a>
              </div>
              ${buildAdminControlsHtml(book)}
            </div>
          </article>
        `;
      })
      .join('');

    bindCoverImageFallbacks(el.pickBookGrid);
  }

  function getFilteredKyoboBooks() {
    const q = state.searchQuery.trim().toLowerCase();

    return state.books.filter((book) => {
      if (book.visible === false) return false;
      if (state.archiveMode) {
        if (!book.archived) return false;
      } else {
        if (book.archived || book.section !== 'kyobo') return false;
        if (!q && book.category !== state.activeCategory) return false;
      }

      if (q) {
        const haystack = [
          book.title,
          book.author,
          book.publisher,
          book.category,
          book.categoryLabel,
          ...(book.comments || [])
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }

      return true;
    });
  }

  function renderKyoboBooks() {
    const list = getFilteredKyoboBooks();

    if (state.archiveMode) {
      list.sort((a, b) => String(b.month || '').localeCompare(String(a.month || '')));
    }

    el.categoryTabs.classList.toggle('hidden', state.archiveMode);
    el.archiveBanner.classList.toggle('hidden', !state.archiveMode);
    el.btnToggleArchive.classList.toggle('active', state.archiveMode);
    el.btnToggleArchive.setAttribute('aria-pressed', String(state.archiveMode));

    if (!list.length) {
      el.kyoboBookGrid.innerHTML = '';
      el.emptyBookState.classList.remove('hidden');
      return;
    }

    el.emptyBookState.classList.add('hidden');

    el.kyoboBookGrid.innerHTML = list
      .map((book) => {
        const authorLine = buildAuthorLine(book);
        const commentsHtml = (book.comments || [])
          .slice(0, 3)
          .map((c) => `<li>${escapeHtml(c)}</li>`)
          .join('');

        return `
          <article class="book-card" data-book-id="${escapeHtml(book.id)}">
            <div class="book-card-top">
              ${buildBookCoverHtml(book)}
              <div class="book-meta">
                <div class="book-badges">
                  <span class="book-badge">${escapeHtml(book.badge || '교보 추천')}</span>
                  ${book.archived && book.month ? `<span class="book-month-tag">${escapeHtml(book.month)}</span>` : ''}
                </div>
                <h4 class="book-title">${escapeHtml(book.title)}</h4>
                ${authorLine ? `<p class="book-author">${escapeHtml(authorLine)}</p>` : ''}
              </div>
            </div>
            <ul class="book-comments">${commentsHtml}</ul>
            <div class="book-actions">
              <a href="tel:042-545-3100" class="btn-call-book">
                재고·주문 전화 문의
              </a>
            </div>
            ${buildAdminControlsHtml(book)}
          </article>
        `;
      })
      .join('');

    bindCoverImageFallbacks(el.kyoboBookGrid);
  }

  function updatePopCountUi() {
    el.selectedPopCount.textContent = String(state.selectedPopIds.size);
  }

  function renderAll() {
    renderPickBooks();
    renderKyoboBooks();
    updatePopCountUi();
  }

  /* ==========================================================================
     Admin Mode & Book CRUD
     ========================================================================== */
  function setAdminMode(active) {
    state.isAdmin = active;
    document.body.classList.toggle('admin-active', active);
    el.adminBar.classList.toggle('hidden', !active);
    if (!active) {
      state.selectedPopIds.clear();
      updatePopCountUi();
    }
    renderAll();
  }

  function persistBooks() {
    BookProvider.saveBooksLocal(state.books);
    renderAll();
  }

  function openBookForm(book) {
    if (book) {
      el.bookFormTitle.textContent = '추천 도서 수정';
      el.bookIdInput.value = book.id;
      el.bookSectionInput.value = book.section;
      el.bookCategoryInput.value = book.category;
      el.bookTitleInput.value = book.title;
      el.bookAuthorInput.value = book.author || '';
      el.bookPublisherInput.value = book.publisher || '';
      el.bookCategoryLabelInput.value = book.categoryLabel || '';
      el.bookBadgeInput.value = book.badge || '';
      el.bookCoverUrlInput.value = book.coverUrl || '';
      el.bookComment1.value = (book.comments && book.comments[0]) || '';
      el.bookComment2.value = (book.comments && book.comments[1]) || '';
      el.bookComment3.value = (book.comments && book.comments[2]) || '';
      el.bookMonthInput.value = book.month || new Date().toISOString().slice(0, 7);
      el.bookArchivedInput.checked = Boolean(book.archived);
    } else {
      el.bookFormTitle.textContent = '추천 도서 추가';
      el.bookForm.reset();
      el.bookIdInput.value = '';
      el.bookSectionInput.value = 'pick';
      el.bookCategoryInput.value = state.activeCategory;
      el.bookMonthInput.value = new Date().toISOString().slice(0, 7);
      el.bookArchivedInput.checked = false;
    }
    openModal(el.bookFormModal);
    el.bookTitleInput.focus();
  }

  function handleBookCardClick(e) {
    const checkbox = e.target.closest('.pop-checkbox');
    if (checkbox) {
      const id = checkbox.getAttribute('data-book-id');
      if (checkbox.checked) {
        state.selectedPopIds.add(id);
      } else {
        state.selectedPopIds.delete(id);
      }
      updatePopCountUi();
      return;
    }

    const btn = e.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-book-id');
    const idx = state.books.findIndex((b) => b.id === id);
    if (idx === -1) return;

    const book = state.books[idx];

    if (action === 'edit') {
      openBookForm(book);
    } else if (action === 'toggle-section') {
      book.section = book.section === 'pick' ? 'kyobo' : 'pick';
      if (book.section === 'pick') {
        book.archived = false;
        if (!book.badge || book.badge.includes('교보')) {
          book.badge = '책방지기 PICK';
        }
        showToast(`'${book.title}'을(를) 책방지기 PICK으로 승격했습니다.`);
      } else {
        if (book.badge === '책방지기 PICK') {
          book.badge = '교보 추천';
        }
        showToast(`'${book.title}'을(를) 하단 탭 목록으로 이동했습니다.`);
      }
      persistBooks();
    } else if (action === 'toggle-archive') {
      book.archived = !book.archived;
      showToast(
        book.archived
          ? `'${book.title}'을(를) 지난달 아카이브로 이동했습니다.`
          : `'${book.title}'을(를) 이달의 추천으로 복구했습니다.`
      );
      persistBooks();
    } else if (action === 'delete') {
      if (!confirm(`'${book.title}' 도서를 목록에서 삭제하시겠습니까?`)) return;
      state.books.splice(idx, 1);
      state.selectedPopIds.delete(id);
      persistBooks();
      showToast('도서를 삭제했습니다.');
    }
  }

  function handleExportJson() {
    const payload = BookProvider.exportPayload(state.books, state.settings);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.href = url;
    a.download = `dongnebook-data-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('도서 데이터 JSON 파일을 내보냈습니다.');
  }

  function handleImportJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const list = Array.isArray(parsed) ? parsed : parsed.books;
        if (!Array.isArray(list) || !list.length) {
          throw new Error('유효한 books 배열이 없습니다.');
        }
        state.books = list.map(BookProvider.normalizeBook);
        if (parsed.settings && typeof parsed.settings === 'object') {
          state.settings = { ...state.settings, ...parsed.settings };
          BookProvider.saveSettings(state.settings);
          syncQrUrlInputs(state.settings.popQrUrl || '');
        }
        state.selectedPopIds.clear();
        persistBooks();
        showToast(`도서 ${state.books.length}권을 성공적으로 불러왔습니다.`);
      } catch (err) {
        alert('JSON 파일을 불러오지 못했습니다: ' + err.message);
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ==========================================================================
     A7 POP Print & QR Code Generation
     ========================================================================== */
  function syncQrUrlInputs(url) {
    const val = String(url || '').trim();
    state.settings.popQrUrl = val;
    if (el.adminPopQrUrl && el.adminPopQrUrl.value !== val) {
      el.adminPopQrUrl.value = val;
    }
    if (el.modalPopQrUrl && el.modalPopQrUrl.value !== val) {
      el.modalPopQrUrl.value = val;
    }
    BookProvider.saveSettings(state.settings);
  }

  function createQrSvg(url) {
    if (!url || typeof window.qrcode !== 'function') return '';
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      return qr.createSvgTag({ scalable: true, margin: 1 });
    } catch (_) {
      return '';
    }
  }

  function buildPopCardHtml(book, qrUrl) {
    const authorLine = buildAuthorLine(book);
    const commentsHtml = (book.comments || [])
      .slice(0, 3)
      .map((c) => `<li>· ${escapeHtml(c)}</li>`)
      .join('');

    const qrSvg = qrUrl ? createQrSvg(qrUrl) : '';
    const footerHtml = qrSvg
      ? `
        <div class="pop-a7-footer">
          <div class="pop-a7-footer-text">
            <strong>동네북 | 042-545-3100</strong><br />
            <span>QR로 이달의 추천 도서 더 보기 · 연중무휴 07~23시</span>
          </div>
          <div class="pop-a7-qr" aria-label="홈페이지 QR코드">${qrSvg}</div>
        </div>
      `
      : `
        <div class="pop-a7-footer">
          <div class="pop-a7-footer-text">
            <strong>동네북 | 042-545-3100</strong>
          </div>
          <div class="pop-a7-footer-text">관저동 9년 차 동네서점 · 연중무휴</div>
        </div>
      `;

    return `
      <div class="pop-card-a7">
        <div class="pop-a7-header">
          <span class="pop-a7-brand">동네북서점 추천</span>
          <span class="pop-a7-badge">${escapeHtml(book.badge || '책방지기 PICK')}</span>
        </div>
        <div class="pop-a7-main">
          <h4 class="pop-a7-title">${escapeHtml(book.title)}</h4>
          ${authorLine ? `<p class="pop-a7-author">${escapeHtml(authorLine)}</p>` : ''}
          <ul class="pop-a7-comments">${commentsHtml}</ul>
        </div>
        ${footerHtml}
      </div>
    `;
  }

  function buildPopSheetsHtml(books, qrUrl) {
    const sheets = [];
    for (let i = 0; i < books.length; i += 4) {
      const chunk = books.slice(i, i + 4);
      const cards = chunk.map((b) => buildPopCardHtml(b, qrUrl));
      while (cards.length < 4) {
        cards.push('<div class="pop-card-a7 pop-card-empty">재단 여백 (A7 · 105×74mm)</div>');
      }
      sheets.push(`<div class="pop-a4-sheet">${cards.join('')}</div>`);
    }
    return sheets.join('');
  }

  function getSelectedPopBooks() {
    return state.books.filter((b) => state.selectedPopIds.has(b.id));
  }

  function renderPopPreview() {
    const selected = getSelectedPopBooks();
    const qrUrl = (state.settings.popQrUrl || '').trim();
    const sheetsHtml = buildPopSheetsHtml(selected, qrUrl);
    el.popPreviewContainer.innerHTML = sheetsHtml;
    el.printPopArea.innerHTML = sheetsHtml;
  }

  function openPopPreview() {
    let selected = getSelectedPopBooks();
    if (!selected.length) {
      // 아무것도 체크하지 않았으면 노출 중인 책방지기 PICK 도서를 자동 선택해 편리하게 미리보기
      const picks = state.books.filter((b) => b.section === 'pick' && !b.archived && b.visible !== false);
      if (!picks.length) {
        showToast('인쇄할 도서를 먼저 체크박스로 선택해 주세요.');
        return;
      }
      picks.forEach((b) => state.selectedPopIds.add(b.id));
      renderAll();
      showToast('선택된 도서가 없어 책방지기 PICK 도서를 자동 선택했습니다.');
    }
    el.modalPopQrUrl.value = state.settings.popQrUrl || '';
    renderPopPreview();
    openModal(el.popPreviewModal);
  }

  /* ==========================================================================
     43-inch Store Display Slide Mode
     ========================================================================== */
  function getDisplaySlides() {
    const picks = state.books.filter((b) => b.section === 'pick' && !b.archived && b.visible !== false);
    const others = state.books.filter((b) => b.section !== 'pick' && !b.archived && b.visible !== false);
    return [...picks, ...others];
  }

  function renderDisplaySlide() {
    const slides = state.display.slides;
    if (!slides.length) {
      el.displayStage.innerHTML = '<p>표시할 추천 도서가 없습니다.</p>';
      return;
    }

    const book = slides[state.display.index];
    const authorLine = buildAuthorLine(book);
    const commentsHtml = (book.comments || [])
      .slice(0, 3)
      .map((c) => `<li>“${escapeHtml(c)}”</li>`)
      .join('');

    const coverInner = book.coverUrl
      ? `<img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)} 표지" data-book-id="${escapeHtml(book.id)}" />`
      : buildTypoCoverHtml(book);

    el.displayStage.innerHTML = `
      <div class="display-slide">
        <div class="display-cover-box book-cover-wrap">${coverInner}</div>
        <div class="display-info">
          <span class="display-info-badge">${escapeHtml(book.badge || '동네북 추천')} · ${escapeHtml(book.categoryLabel || book.category)}</span>
          <h2 class="display-info-title">${escapeHtml(book.title)}</h2>
          ${authorLine ? `<p class="display-info-author">${escapeHtml(authorLine)}</p>` : ''}
          <ul class="display-comments">${commentsHtml}</ul>
        </div>
      </div>
    `;

    bindCoverImageFallbacks(el.displayStage);

    el.displayDots.innerHTML = slides
      .map(
        (_, i) =>
          `<button type="button" class="disp-dot ${i === state.display.index ? 'active' : ''}" data-slide-index="${i}" aria-label="${i + 1}번 도서로 이동"></button>`
      )
      .join('');

    restartDisplayTimer();
  }

  function restartDisplayTimer() {
    clearTimeout(state.display.timerId);
    const sec = Number(el.slideIntervalSelect.value || state.settings.slideIntervalSec || 8);

    el.displayProgressBar.style.transition = 'none';
    el.displayProgressBar.style.width = '0%';

    if (!state.display.open || state.display.paused || state.display.slides.length <= 1) {
      return;
    }

    // Force reflow for smooth progress animation
    void el.displayProgressBar.offsetWidth;
    el.displayProgressBar.style.transition = `width ${sec}s linear`;
    el.displayProgressBar.style.width = '100%';

    state.display.timerId = setTimeout(() => {
      moveDisplaySlide(1);
    }, sec * 1000);
  }

  function moveDisplaySlide(delta) {
    const len = state.display.slides.length;
    if (!len) return;
    state.display.index = (state.display.index + delta + len) % len;
    renderDisplaySlide();
  }

  function openDisplayMode() {
    const slides = getDisplaySlides();
    if (!slides.length) {
      showToast('디스플레이에 표시할 추천 도서가 없습니다.');
      return;
    }
    state.display.open = true;
    state.display.slides = slides;
    state.display.index = 0;
    state.display.paused = false;
    el.btnSlidePause.textContent = '일시정지';
    el.slideIntervalSelect.value = String(state.settings.slideIntervalSec || 8);
    el.displayOverlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    renderDisplaySlide();
  }

  function closeDisplayMode() {
    state.display.open = false;
    clearTimeout(state.display.timerId);
    el.displayOverlay.classList.add('hidden');
    document.body.style.overflow = '';
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  /* ==========================================================================
     Event Listeners
     ========================================================================== */
  function bindEvents() {
    // Mobile nav toggle
    el.navToggle.addEventListener('click', () => {
      const open = el.mainNav.classList.toggle('open');
      el.navToggle.setAttribute('aria-expanded', String(open));
    });

    el.mainNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        el.mainNav.classList.remove('open');
        el.navToggle.setAttribute('aria-expanded', 'false');
      });
    });

    // Category tabs
    el.categoryTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      state.activeCategory = btn.getAttribute('data-category');
      el.categoryTabs.querySelectorAll('.tab-btn').forEach((t) => {
        const isCurrent = t === btn;
        t.classList.toggle('active', isCurrent);
        t.setAttribute('aria-selected', String(isCurrent));
      });
      renderKyoboBooks();
    });

    // Search input
    el.bookSearchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderKyoboBooks();
    });

    // Archive toggle
    el.btnToggleArchive.addEventListener('click', () => {
      state.archiveMode = !state.archiveMode;
      renderKyoboBooks();
    });

    el.btnCloseArchive.addEventListener('click', () => {
      state.archiveMode = false;
      renderKyoboBooks();
    });

    // Book grids delegation (Admin checkboxes & actions)
    el.pickBookGrid.addEventListener('click', handleBookCardClick);
    el.kyoboBookGrid.addEventListener('click', handleBookCardClick);

    // FAQ Accordion toggle
    if (el.faqList) {
      el.faqList.addEventListener('click', (e) => {
        const btn = e.target.closest('.faq-question');
        if (!btn) return;
        const item = btn.closest('.faq-item');
        if (!item) return;
        const willOpen = !item.classList.contains('open');

        // 다른 열린 항목을 닫아 깔끔한 아코디언 유지
        el.faqList.querySelectorAll('.faq-item.open').forEach((openItem) => {
          openItem.classList.remove('open');
          const openBtn = openItem.querySelector('.faq-question');
          if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
        });

        if (willOpen) {
          item.classList.add('open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    }

    // Channel links (준비 중 안내)
    el.channelLinks.addEventListener('click', (e) => {
      const link = e.target.closest('a[data-channel]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href === '#') {
        e.preventDefault();
        const name = link.querySelector('span:nth-child(2)')?.textContent || '해당 채널';
        showToast(`${name} 공식 채널은 준비 중입니다. 매장 전화(042-545-3100)로 편하게 문의해 주세요.`);
      }
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-close-modal');
        closeModal(document.getElementById(targetId));
      });
    });

    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal(overlay);
      });
    });

    // Admin Login Modal (if inline button exists)
    if (el.btnAdminLoginOpen) {
      el.btnAdminLoginOpen.addEventListener('click', () => {
        if (state.isAdmin) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          showToast('이미 관리자 모드가 활성화되어 있습니다.');
          return;
        }
        el.adminPasswordInput.value = '';
        el.adminLoginError.classList.add('hidden');
        openModal(el.adminLoginModal);
        setTimeout(() => el.adminPasswordInput.focus(), 50);
      });
    }

    el.adminLoginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const expectedPin = (state.siteConfig && state.siteConfig.pin) || '3100';
      if (el.adminPasswordInput.value.trim() === expectedPin) {
        sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
        closeModal(el.adminLoginModal);
        setAdminMode(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast('관리자 모드가 활성화되었습니다.');
      } else {
        el.adminLoginError.classList.remove('hidden');
        el.adminPasswordInput.select();
      }
    });

    el.btnAdminLogout.addEventListener('click', () => {
      setAdminMode(false);
      showToast('POP 편집 모드를 종료했습니다.');
    });

    // Admin Bar Actions
    el.btnAddBook.addEventListener('click', () => openBookForm(null));

    el.bookForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = el.bookIdInput.value.trim();
      const comments = [
        el.bookComment1.value.trim(),
        el.bookComment2.value.trim(),
        el.bookComment3.value.trim()
      ].filter(Boolean);

      const section = el.bookSectionInput.value;
      const category = el.bookCategoryInput.value;

      const bookData = BookProvider.normalizeBook({
        id: id || 'book-' + Date.now(),
        section,
        category,
        categoryLabel: el.bookCategoryLabelInput.value.trim() || category,
        title: el.bookTitleInput.value.trim(),
        author: el.bookAuthorInput.value.trim(),
        publisher: el.bookPublisherInput.value.trim(),
        coverUrl: el.bookCoverUrlInput.value.trim(),
        badge: el.bookBadgeInput.value.trim() || (section === 'pick' ? '책방지기 PICK' : '교보 추천'),
        comments,
        month: el.bookMonthInput.value || new Date().toISOString().slice(0, 7),
        archived: el.bookArchivedInput.checked
      });

      if (id) {
        const idx = state.books.findIndex((b) => b.id === id);
        if (idx !== -1) state.books[idx] = bookData;
        showToast(`'${bookData.title}' 정보를 수정했습니다.`);
      } else {
        state.books.unshift(bookData);
        showToast(`'${bookData.title}' 도서를 추가했습니다.`);
      }

      closeModal(el.bookFormModal);
      persistBooks();
    });

    el.btnToggleSelectAll.addEventListener('click', () => {
      const visibleIds = [
        ...state.books.filter((b) => b.section === 'pick' && !b.archived && b.visible !== false).map((b) => b.id),
        ...getFilteredKyoboBooks().map((b) => b.id)
      ];
      const allSelected = visibleIds.length > 0 && visibleIds.every((id) => state.selectedPopIds.has(id));
      if (allSelected) {
        visibleIds.forEach((id) => state.selectedPopIds.delete(id));
      } else {
        visibleIds.forEach((id) => state.selectedPopIds.add(id));
      }
      renderAll();
    });

    el.adminPopQrUrl.addEventListener('input', (e) => {
      syncQrUrlInputs(e.target.value);
    });

    el.modalPopQrUrl.addEventListener('input', (e) => {
      syncQrUrlInputs(e.target.value);
      renderPopPreview();
    });

    el.btnOpenPopPrint.addEventListener('click', openPopPreview);

    el.btnExecutePrint.addEventListener('click', () => {
      renderPopPreview();
      window.print();
    });

    el.btnExportJson.addEventListener('click', handleExportJson);

    el.inputImportJson.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      handleImportJson(file);
      e.target.value = '';
    });

    el.btnResetData.addEventListener('click', async () => {
      if (!confirm('브라우저에 저장된 편집 내용을 지우고 초기 기본 도서 데이터로 되돌릴까요?')) return;
      BookProvider.clearLocalOverrides();
      const loaded = await BookProvider.loadCatalog();
      state.books = loaded.books;
      state.selectedPopIds.clear();
      renderAll();
      showToast('초기 기본 도서 데이터로 복원했습니다.');
    });

    // 43-inch Display Mode
    el.btnOpenDisplay.addEventListener('click', openDisplayMode);
    el.btnCloseDisplay.addEventListener('click', closeDisplayMode);
    el.btnSlidePrev.addEventListener('click', () => moveDisplaySlide(-1));
    el.btnSlideNext.addEventListener('click', () => moveDisplaySlide(1));

    el.btnSlidePause.addEventListener('click', () => {
      state.display.paused = !state.display.paused;
      el.btnSlidePause.textContent = state.display.paused ? '재생' : '일시정지';
      restartDisplayTimer();
    });

    el.slideIntervalSelect.addEventListener('change', (e) => {
      state.settings.slideIntervalSec = Number(e.target.value) || 8;
      BookProvider.saveSettings(state.settings);
      restartDisplayTimer();
    });

    el.btnFullscreenToggle.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        el.displayOverlay.requestFullscreen?.().catch(() => {
          showToast('전체화면 전환이 지원되지 않는 환경입니다.');
        });
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    el.displayDots.addEventListener('click', (e) => {
      const dot = e.target.closest('.disp-dot');
      if (!dot) return;
      state.display.index = Number(dot.getAttribute('data-slide-index')) || 0;
      renderDisplaySlide();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (state.display.open) {
        if (e.key === 'Escape') closeDisplayMode();
        else if (e.key === 'ArrowRight') moveDisplaySlide(1);
        else if (e.key === 'ArrowLeft') moveDisplaySlide(-1);
        else if (e.key === ' ') {
          e.preventDefault();
          el.btnSlidePause.click();
        }
        return;
      }

      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay:not(.hidden)').forEach((m) => closeModal(m));
      }
    });
  }

  function applySiteConfig(cfg) {
    if (!cfg) return;

    // 1. 매장 사진·배너 및 사진 출처 표기 반영
    if (cfg.images) {
      document.querySelectorAll('img[data-site-image]').forEach((img) => {
        const key = img.getAttribute('data-site-image');
        if (cfg.images[key]) {
          img.setAttribute('src', cfg.images[key]);
        }
      });
    }

    const showCredit = cfg.showPhotoCredit !== false;
    document.querySelectorAll('[data-photo-credit]').forEach((badge) => {
      badge.classList.toggle('hidden', !showCredit);
    });

    // 2. 상단 한 줄 공지 배너 반영
    const noticeBar = document.getElementById('siteNoticeBar');
    const noticeBadge = document.getElementById('siteNoticeBadge');
    const noticeText = document.getElementById('siteNoticeText');
    if (noticeBar && cfg.notice && cfg.notice.enabled && cfg.notice.text) {
      noticeBadge.textContent = cfg.notice.badge || '매장 공지';
      noticeText.textContent = cfg.notice.text;
      noticeBar.classList.remove('hidden');
    }

    // 3. FAQ 목록 동적 반영
    if (el.faqList && Array.isArray(cfg.faqs) && cfg.faqs.length) {
      el.faqList.innerHTML = cfg.faqs
        .map((faq, idx) => {
          const n = idx + 1;
          const answerHtml = escapeHtml(faq.answer).replace(
            /042-545-3100/g,
            '<a href="tel:042-545-3100" class="faq-tel-link">042-545-3100</a>'
          );
          return `
            <div class="faq-item">
              <button type="button" class="faq-question" aria-expanded="false" aria-controls="faq-ans-${n}" id="faq-q-${n}">
                <span class="faq-q-badge" aria-hidden="true">Q</span>
                <span class="faq-q-text">${escapeHtml(faq.question)}</span>
                <span class="faq-chevron" aria-hidden="true"></span>
              </button>
              <div class="faq-answer" id="faq-ans-${n}" role="region" aria-labelledby="faq-q-${n}">
                <div class="faq-answer-inner">
                  <span class="faq-a-badge" aria-hidden="true">A</span>
                  <p>${answerHtml}</p>
                </div>
              </div>
            </div>
          `;
        })
        .join('');
    }
  }

  /* ==========================================================================
     Bootstrap
     ========================================================================== */
  async function init() {
    if (el.footerYear) {
      el.footerYear.textContent = String(new Date().getFullYear());
    }

    const params = new URLSearchParams(window.location.search);
    const adminModeParam = params.get('adminMode');

    if (adminModeParam === 'pop' && sessionStorage.getItem(ADMIN_SESSION_KEY) !== '1') {
      window.location.replace('./admin.html');
      return;
    }

    if (window.SiteConfig) {
      const siteCfg = await window.SiteConfig.load();
      state.siteConfig = siteCfg;
      applySiteConfig(siteCfg);
    }

    setupStaticImageFallbacks();

    const loaded = await BookProvider.loadCatalog();
    state.books = loaded.books;
    state.settings = loaded.settings;

    syncQrUrlInputs(state.settings.popQrUrl || '');
    bindEvents();
    renderAll();

    if (adminModeParam === 'pop' && sessionStorage.getItem(ADMIN_SESSION_KEY) === '1') {
      setAdminMode(true);
      showToast('A7 POP 인쇄 모드가 활성화되었습니다. 인쇄할 도서를 선택해 주세요.');
      const curationEl = document.getElementById('curation');
      if (curationEl) {
        setTimeout(() => {
          curationEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
