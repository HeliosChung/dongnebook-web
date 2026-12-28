#!/usr/bin/env node
/**
 * 동네북 매주 월요일 교보문고 추천도서 자동 반영 스크립트
 *
 * 동작 방식:
 * 1. 교보문고 온라인 베스트셀러 API에서 3개 분야별 상위 3권의
 *    도서명, 저자, 출판사, ISBN, 표지 이미지 URL을 가져옵니다.
 * 2. 기존 data/books.json의 책방지기 PICK, 지난달 아카이브, 골라담기 도서는 그대로 유지합니다.
 * 3. 기존에 작성해 둔 동네북 3줄 북코멘트가 있는 책(ISBN 또는 도서명 일치)은 코멘트를 보존합니다.
 * 4. 외부 API 호출이 일시적으로 실패해도 기존 data/books.json을 손상시키지 않습니다.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BOOKS_JSON_PATH = path.resolve(__dirname, '../data/books.json');

// 교보문고 분야 코드 매핑 (국내도서 베스트셀러 기준)
const CATEGORY_TARGETS = [
  {
    category: '소설·인문·에세이',
    categoryLabel: '소설·인문',
    clstCode: '01', // 소설 (필요 시 05 인문 / 03 시·에세이 등으로 조정 가능)
    badge: '교보 베스트',
    limit: 3
  },
  {
    category: '청소년·학습·참고서',
    categoryLabel: '청소년·학습',
    clstCode: '38', // 청소년
    badge: '교보 베스트',
    limit: 3
  },
  {
    category: '어린이·그림책',
    categoryLabel: '어린이·그림책',
    clstCode: '41', // 유아/어린이
    badge: '교보 베스트',
    limit: 3
  }
];

function normalizeTitleKey(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[()[\]·\-:]/g, '');
}

function buildKyoboCoverUrl(isbn) {
  const clean = String(isbn || '').replace(/[^0-9]/g, '');
  if (clean.length !== 13) return '';
  return `https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/${clean}.jpg`;
}

function defaultCommentsFor(category, title) {
  if (category === '청소년·학습·참고서') {
    return [
      '교보문고 주간 추천으로 선정된 청소년·학습 분야 화제작입니다.',
      '학생 눈높이에 맞춰 핵심 내용과 생각의 힘을 함께 길러줍니다.',
      '동네북(042-545-3100)으로 전화 주시면 재고 및 주문을 빠르게 안내해 드립니다.'
    ];
  }
  if (category === '어린이·그림책') {
    return [
      '아이와 함께 읽으며 상상력과 독서 습관을 키우기 좋은 추천작입니다.',
      '교보문고 어린이·그림책 분야에서 꾸준히 사랑받는 인기 도서입니다.',
      '동네북(042-545-3100)에 문의하시면 입고 일정과 재고를 안내해 드립니다.'
    ];
  }
  return [
    `'${title}' — 교보문고 주간 베스트로 주목받는 추천 도서입니다.`,
    '퇴근길과 주말, 조용한 휴식 시간에 깊이 있는 독서의 즐거움을 전합니다.',
    '동네북(042-545-3100)에서 회원 10% 할인 및 바로 주문으로 만나보세요.'
  ];
}

async function fetchKyoboCategory(target) {
  const url =
    `https://store.kyobobook.co.kr/api/gw/best/best-seller/online` +
    `?page=1&per=${target.limit * 2}&period=002&dsplDvsnCode=000&dsplTrgtDvsnCode=001&saleCmdtClstCode=${target.clstCode}`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; DongnebookBot/1.0)',
      Accept: 'application/json'
    }
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${target.category}`);
  }

  const json = await res.json();
  const rows = json?.data?.bestSeller || json?.data?.list || json?.items || [];
  if (!Array.isArray(rows) || !rows.length) {
    throw new Error(`빈 응답 (${target.category})`);
  }

  return rows.slice(0, target.limit).map((item, idx) => {
    const isbn = String(item.cmdtCode || item.isbn || item.isbn13 || '').replace(/[^0-9Xx]/g, '');
    const title = String(item.cmdtName || item.title || '').trim();
    const author = String(item.chrcName || item.author || '').trim();
    const publisher = String(item.pbcmName || item.publisher || '').trim();
    const coverUrl = item.coverUrl || buildKyoboCoverUrl(isbn);

    return {
      id: `kyobo-auto-${target.clstCode}-${idx + 1}`,
      section: 'kyobo',
      category: target.category,
      categoryLabel: target.categoryLabel,
      title,
      author,
      publisher,
      isbn,
      coverUrl,
      badge: target.badge,
      comments: defaultCommentsFor(target.category, title),
      month: new Date().toISOString().slice(0, 7),
      archived: false,
      source: 'kyobo-auto'
    };
  });
}

async function main() {
  if (!fs.existsSync(BOOKS_JSON_PATH)) {
    console.error('[fetch-kyobo] data/books.json 파일을 찾을 수 없습니다.');
    process.exit(1);
  }

  const existingData = JSON.parse(fs.readFileSync(BOOKS_JSON_PATH, 'utf-8'));
  const existingBooks = Array.isArray(existingData.books) ? existingData.books : [];

  // 기존 작성된 동네북 3줄 북코멘트 보존용 인덱스 (ISBN 우선, 도서명 보조)
  const commentByIsbn = new Map();
  const commentByTitle = new Map();
  for (const b of existingBooks) {
    if (Array.isArray(b.comments) && b.comments.length) {
      if (b.isbn) commentByIsbn.set(String(b.isbn).replace(/[^0-9Xx]/g, ''), b.comments);
      if (b.title) commentByTitle.set(normalizeTitleKey(b.title), b.comments);
    }
  }

  const fetchedByCategory = new Map();
  let successCount = 0;

  for (const target of CATEGORY_TARGETS) {
    try {
      const items = await fetchKyoboCategory(target);
      const valid = items.filter((b) => b.title);
      if (valid.length) {
        // 기존 3줄 북코멘트 보존 적용
        const merged = valid.map((book) => {
          const preserved =
            (book.isbn && commentByIsbn.get(book.isbn)) ||
            commentByTitle.get(normalizeTitleKey(book.title));
          return preserved ? { ...book, comments: preserved } : book;
        });
        fetchedByCategory.set(target.category, merged);
        successCount += merged.length;
        console.log(`[fetch-kyobo] ${target.category}: ${merged.length}권 수집 완료`);
      }
    } catch (err) {
      console.warn(`[fetch-kyobo] ${target.category} 수집 건너뜀 (기존 목록 유지): ${err.message}`);
    }
  }

  if (successCount === 0) {
    console.log('[fetch-kyobo] 새로 반영할 교보문고 응답이 없어 기존 data/books.json을 그대로 유지합니다.');
    return;
  }

  // 책방지기 PICK, 아카이브, 매장 입구 '골라담기 추천' 도서는 그대로 보존
  const preservedBooks = existingBooks.filter((b) => {
    if (b.section === 'pick' || b.archived) return true;
    if (String(b.badge || '').includes('골라담기')) return true;
    // 이번에 수집에 실패한 분야의 기존 도서도 보존
    return !fetchedByCategory.has(b.category);
  });

  const updatedKyoboBooks = [];
  for (const target of CATEGORY_TARGETS) {
    if (fetchedByCategory.has(target.category)) {
      updatedKyoboBooks.push(...fetchedByCategory.get(target.category));
    }
  }

  const picks = preservedBooks.filter((b) => b.section === 'pick' && !b.archived);
  const specialKyobo = preservedBooks.filter((b) => b.section !== 'pick' && !b.archived);
  const archives = preservedBooks.filter((b) => b.archived);

  existingData.updatedAt = new Date().toISOString();
  existingData.books = [...picks, ...updatedKyoboBooks, ...specialKyobo, ...archives];

  fs.writeFileSync(BOOKS_JSON_PATH, JSON.stringify(existingData, null, 2) + '\n', 'utf-8');
  console.log(`[fetch-kyobo] data/books.json 갱신 완료 (총 ${existingData.books.length}권)`);
}

main().catch((err) => {
  console.error('[fetch-kyobo] 예기치 않은 오류:', err);
  process.exit(1);
});
