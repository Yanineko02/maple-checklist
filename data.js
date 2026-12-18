// 처음 들어온 사람은 빈 로드맵(이번 달, 다음 달 기간만 있음)으로 시작한다.
// 아래 LEGACY_*는 예전 버전 저장본을 옮길 때만 쓴다.
// 가격 단위: 억 메소. 시세 모르면 null. lv: 착용 레벨(160 이하 먼저 강화). sf: 스타포스 되는 장비인지.
const SEASON = { name: '챌린저스 월드 시즌 5', end: '2027-03-18' };
const LEGACY_PHASES = [
  { id: 'dec', name: '12월 목표', color: 0, end: '2026-12-31' },
  { id: 'jan', name: '1월 목표', color: 1, end: '2027-01-31' },
  { id: 'cube', name: '미라클 타임 이후', color: 2, end: null },
  { id: 'feb', name: '2~3월 목표', color: 3, end: '2027-03-17' },
];
const LEGACY = {
  v: 2, meso: 0, priceDate: '2026-12-18 01:43',
  items: [
    { id: 'book', match: '마도서', name: '마도서', slot: '포켓', phase: 'dec', lv: 160, sf: false, star: null, pot: '', price: 40 },
    { id: 'dbp', match: '데이브레이크 펜던트', name: '데브펜', slot: '펜던트', phase: 'dec', lv: 140, sf: true, star: 22, pot: '27%', price: 100 },
    { id: 'lcm', match: '루즈 컨트롤 머신 마크', name: '루컨마', slot: '얼굴장식', phase: 'dec', lv: 160, sf: true, star: 18, pot: '27%', price: 65 },
    { id: 'sym', kind: 'sym', name: '아케인심볼 20레벨', slot: '심볼', phase: 'dec', sym: { lv: [13, 12, 12, 12, 12, 12], g: [0, 0, 0, 0, 0, 0] } },
    { id: 'gar', match: '가디언 엔젤 링', name: '가엔링', slot: '반지', phase: 'jan', lv: 160, sf: true, star: 22, pot: '27%', price: 117,
      memo: '돈 안 되면 21성으로', alt: { star: 21, price: null, base: null } },
    { id: 'cfe', match: '커맨더 포스 이어링', name: '커포링', slot: '귀고리', phase: 'jan', lv: 200, sf: true, star: 18, pot: '27%', price: 70, first: true, memo: '첫 샤타 때 18성 예정' },
    { id: 'sub', match: 'slot:보조무기', name: '보조무기', slot: '보조무기', phase: 'cube', lv: 0, sf: false, star: null, pot: '', price: null,
      opts: ['공보보', '공공보', '공공공'], add: '에디 레전 공 21%' },
    { id: 'mitra', match: '미트라의 분노', name: '미트라', slot: '엠블렘', phase: 'cube', lv: 200, sf: false, star: null, pot: '', price: null,
      opts: ['공공방'], add: '에디 공 21%' },
    { id: 'mst', match: '마이스터링', name: '마이스터링', slot: '반지', phase: 'feb', lv: 140, sf: true, star: 22, pot: '27%', price: 100 },
    { id: 'eye', match: '마력이 깃든 안대', name: '마깃안', slot: '눈장식', phase: 'feb', lv: 160, sf: true, star: null, pot: '27%', price: 85 },
    { id: 'ter', match: '거대한 공포', name: '거공', slot: '반지', phase: 'feb', lv: 200, sf: true, star: null, pot: '27%', price: 120 },
    { id: 'belt', match: '몽환의 벨트', name: '몽벨', slot: '벨트', phase: 'feb', lv: 200, sf: true, star: null, pot: '27%', price: 105 },
    { id: 'src', match: '고통의 근원', name: '고근', slot: '펜던트', phase: 'feb', lv: 160, sf: true, star: null, pot: '27%', price: 120 },
  ],
};
const DEFAULTS = { v: 3, meso: 0, items: [] };
// 기간 색 (style.css의 --p0~--p7)
const COLORS = ['빨강', '파랑', '보라', '초록', '주황', '청록', '분홍', '갈색'];

// 아케인심볼 강화 메소 (천 메소 단위). 행 = n→n+1 레벨(1→2부터), 열 = SYM.names 순서
const SYM = {
  names: ['소멸의 여로', '츄츄 아일랜드', '레헬른', '아르카나', '모라스', '에스페라'],
  short: ['여로', '츄츄', '레헬른', '아르카나', '모라스', '에스페라'],
  cost: [
    [670, 840, 1010, 1180, 1350, 1510], [860, 1070, 1280, 1490, 1700, 1910], [1160, 1440, 1720, 2000, 2280, 2560],
    [1580, 1960, 2330, 2710, 3090, 3470], [2140, 2640, 3150, 3650, 4150, 4660], [2820, 3480, 4140, 4800, 5460, 6110],
    [3650, 4490, 5330, 6170, 7010, 7850], [4620, 5670, 6720, 7770, 8820, 9870], [5720, 7010, 8300, 9590, 10870, 12160],
    [6990, 8540, 10100, 11650, 13200, 14760], [8400, 10250, 12100, 13950, 15790, 17640], [9980, 12150, 14320, 16490, 18660, 20830],
    [11710, 14230, 16750, 19270, 21790, 24310], [13610, 16510, 19410, 22300, 25200, 28100], [15690, 18990, 22300, 25600, 28910, 32210],
    [17940, 21670, 25410, 29150, 32890, 36630], [20370, 24570, 28770, 32970, 37170, 41370], [22980, 27670, 32360, 37050, 41740, 46430],
    [25770, 30980, 36190, 41390, 46600, 51810],
  ],
  // n→n+1 필요 심볼 개수
  need: [12, 15, 20, 27, 36, 47, 60, 75, 92, 111, 132, 155, 180, 207, 236, 267, 300, 335, 372],
};
// 강화 이벤트 종류
const EVENT_TYPES = ['샤이닝 스타포스', '미라클 타임', '파괴 확률 감소', '강화 비용 할인', '기타'];
