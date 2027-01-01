{
const KEY = 'maple-challengers-checklist', KEYAPI = 'maple-nx-key';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const num = v => { const n = parseFloat(v); return v === '' || v == null || !isFinite(n) || n < 0 ? null : n; };
const sgn = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const str = (v, n) => String(v ?? '').slice(0, n);
const r1 = n => Math.round(n * 10) / 10;
// 억 단위 표기. 1만억(1조) 이상은 조로 묶는다
const fmt = n => { const a = Math.abs(n), sg = n < 0 ? '-' : ''; if (a < 10000) return sg + r1(a).toLocaleString('ko-KR') + '억'; const jo = Math.floor(a / 10000), ek = Math.round(a % 10000); return sg + jo.toLocaleString('ko-KR') + '조' + (ek ? ' ' + ek.toLocaleString('ko-KR') + '억' : ''); };
// 억 칸에 메소 단위 숫자(1만 이상)를 넣으면 억으로 바꾼다. 예: 5000000000 → 50
const eokFix = v => v != null && v >= 1e4 ? v / 1e8 : v;
const clone = o => JSON.parse(JSON.stringify(o));
const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d);
// 한국 시간 기준
const kst = () => new Date(Date.now() + 9 * 36e5).toISOString();
const today = () => kst().slice(0, 10);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const daysTo = d => gap(today(), d);
const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const validPhase = p => S.phases.some(x => x.id === p) ? p : S.phases[0].id;
const short = p => p.name.replace(/\s*목표$/, '') || p.name;
const ymOf = d => d.slice(0, 7);
const nextYm = ym => { let [y, m] = ym.split('-').map(Number); if (++m > 12) { m = 1; y++; } return `${y}-${String(m).padStart(2, '0')}`; };
const isYm = v => /^\d{4}-\d\d$/.test(v);
const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const addYm = (ym, n) => { const [y, m] = ym.split('-').map(Number), t = y * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
const monthLabel = (a, b) => { const m1 = +a.slice(5), m2 = +b.slice(5); return a === b ? `${m1}월 목표` : `${m1}~${m2}월 목표`; };
const AUTO = /^\d{1,2}(~\d{1,2})?월 목표$/;
// "2027-02"~"2027-03" → 2~3월 목표, 마감 3월 31일
function monthPhase(from, to, color) {
  if (to < from) [from, to] = [to, from];
  return { id: 'm' + from.replace('-', '') + (to === from ? '' : '_' + to.replace('-', '')), name: monthLabel(from, to), end: monthEnd(to), color, from, to };
}

// 아케인심볼: 20레벨까지 남은 메소(억)와 심볼 개수
function symLeft(sym) {
  let meso = 0, need = 0;
  sym.lv.forEach((lv, r) => {
    for (let l = lv; l < 20; l++) { meso += SYM.cost[l - 1][r] * 1000; need += SYM.need[l - 1]; }
    if (lv < 20) need -= Math.min(sym.g[r], SYM.need[lv - 1]);
  });
  return { meso: meso / 1e8, need };
}

// 목표 스펙
const keyName = (list, k) => (list.find(x => x[0] === k) || [, k])[1];
const specRows = a => (Array.isArray(a) ? a : []).slice(0, 6).filter(x => x && POT_KEYS.concat(OPT_KEYS).some(k => k[0] === x.k)).map(x => ({ k: x.k, v: num(x.v) }));
const specEmpty = sp => !sp || (!sp.pg && !sp.ag && !sp.pot.length && !sp.add.length && !sp.opt.length);
const mainsOf = () => S.main ? [S.main] : MAINS.slice(0, 4);
const statLabel = m => m === 'HP' ? '최대 HP' : m;
// 잠재 줄들("DEX : +12%")에서 항목 합계
function lineSum(lines, k) {
  const get = re => lines.reduce((t, L) => { const m = String(L).match(re); return t + (m ? +m[1] : 0); }, 0);
  const one = { 'all%': /^올스탯\s*:?\s*\+(\d+)%$/, 'atk%': /^공격력\s*:?\s*\+(\d+)%$/, 'mag%': /^마력\s*:?\s*\+(\d+)%$/, atk: /^공격력\s*:?\s*\+(\d+)$/, mag: /^마력\s*:?\s*\+(\d+)$/,
    crit: /^크리티컬 데미지\s*:?\s*\+(\d+)%/, boss: /^보스 몬스터 (?:공격 시 )?데미지\s*:?\s*\+(\d+)%/, ied: /^몬스터 방어율 무시\s*:?\s*\+(\d+)%/, dmg: /^데미지\s*:?\s*\+(\d+)%/,
    cd: /재사용 대기시간\s*:?\s*-(\d+)초/, 'hp%': /^최대 HP\s*:?\s*\+(\d+)%$/, meso: /^메소 획득량\s*:?\s*\+(\d+)%/, drop: /^아이템 드롭률\s*:?\s*\+(\d+)%/ }[k];
  if (one) return get(one);
  if (k === 'main%') return Math.max(...mainsOf().map(m => get(new RegExp(`^${statLabel(m)}\\s*:?\\s*\\+(\\d+)%$`)))) + (S.main === 'HP' ? 0 : get(/^올스탯\s*:?\s*\+(\d+)%$/));
  if (k === 'lv') return Math.max(...mainsOf().map(m => get(new RegExp(`레벨 당 ${statLabel(m)}\\s*:?\\s*\\+(\\d+)`))));
  return 0;
}
function optVal(o, k) {
  const n = x => +(o?.[x] ?? 0) || 0;
  return { main: Math.max(...mainsOf().map(m => n(m === 'HP' ? 'max_hp' : m.toLowerCase()))), 'all%': n('all_stat'), atk: n('attack_power'), mag: n('magic_power'), boss: n('boss_damage'), dmg: n('damage'), hp: n('max_hp') }[k] ?? 0;
}
const fv = (f, v) => f.replace('{v}', v ?? 0);
// "각각": 조건 하나에 잠재 한 줄씩 맞춘다 (큰 조건부터, 겨우 넘는 줄을 먼저 씀)
function matchEach(lines, rows) {
  const used = new Set(), res = [];
  rows.map((x, ix) => ix).sort((a, b) => (rows[b].v ?? 0) - (rows[a].v ?? 0)).forEach(ix => {
    const x = rows[ix]; let best = -1, bv = 0;
    lines.forEach((L, li) => { if (used.has(li)) return; const v = lineSum([L], x.k); if (v >= (x.v ?? 0) && v > 0 && (best < 0 || v < bv)) { best = li; bv = v; } });
    if (best >= 0) { used.add(best); res[ix] = { ok: true, now: bv }; }
    else res[ix] = { ok: false, now: Math.max(0, ...lines.map((L, li) => used.has(li) ? 0 : lineSum([L], x.k))) };
  });
  return res;
}
const nowTxt = (f, v) => fv(f, v).replace(/^\S+( \S+)? /, '');
function potCheck(out, rows, lines, mode, pre) {
  if (mode === 'each') {
    const m = lines ? matchEach(lines, rows) : [];
    rows.forEach((x, ix) => out.push({ t: pre + fv(SHORT[x.k], x.v) + ' 한 줄', now: lines ? nowTxt(SHORT[x.k], m[ix].now) : null, ok: lines ? m[ix].ok : null }));
  } else rows.forEach(x => { const v = lines ? lineSum(lines, x.k) : null; out.push({ t: pre + fv(SHORT[x.k], x.v), now: v == null ? null : nowTxt(SHORT[x.k], v), ok: lines ? v >= (x.v ?? 0) : null }); });
}
// 목표 스펙의 각 조건과 지금 장비 값. eq가 없으면 now는 null
function specCheck(i) {
  const sp = i.spec, eq = i.eq, out = [];
  if (!sp) return out;
  const rank = g => GRADES.indexOf(g);
  if (sp.pg) out.push({ t: sp.pg, now: eq ? eq.grade || '없음' : null, ok: eq ? rank(eq.grade) >= rank(sp.pg) : null });
  potCheck(out, sp.pot, eq ? eq.lines : null, sp.pm, '');
  if (sp.ag) out.push({ t: `에디 ${sp.ag}`, now: eq ? eq.add || '없음' : null, ok: eq ? rank(eq.add) >= rank(sp.ag) : null });
  potCheck(out, sp.add, eq ? eq.alines || [] : null, sp.am, '에디 ');
  for (const x of sp.opt) { const v = eq?.opt ? optVal(eq.opt, x.k) : null; out.push({ t: '추옵 ' + fv(OPT_SHORT[x.k], x.v), now: v == null ? null : fv(OPT_SHORT[x.k], v).replace(/^\S+( \S+)? /, ''), ok: eq?.opt ? v >= (x.v ?? 0) : null }); }
  return out;
}

// 내 장비 탭: 넥슨 API에서 불러온 착용 장비·프리셋·능력치 사본
const OPTS = ['str', 'dex', 'int', 'luk', 'max_hp', 'attack_power', 'magic_power', 'boss_damage', 'damage', 'all_stat'];
const GEAR_ORDER = ['무기', '보조무기', '엠블렘', '모자', '상의', '하의', '신발', '장갑', '망토', '어깨장식', '얼굴장식', '눈장식', '귀고리', '반지1', '반지2', '반지3', '반지4', '펜던트', '펜던트2', '벨트', '포켓 아이템', '뱃지', '훈장', '기계 심장'];
const GEAR_STATS = ['전투력', '보스 몬스터 데미지', '데미지', '최종 데미지', '방어율 무시', '크리티컬 데미지', '크리티컬 확률', '공격력', '마력', '재사용 대기시간 감소 (초)', '재사용 대기시간 감소 (%)', '스타포스', '아케인포스', '어센틱포스', 'STR', 'DEX', 'INT', 'LUK', 'HP'];
const nxImg = u => /^https:\/\/open\.api\.nexon\.com\/[^\s"'<>]+$/.test(u) ? String(u).slice(0, 600) : '';
const txts = (a, n = 3) => (Array.isArray(a) ? a : []).slice(0, n).map(x => str(x, 40));
const optsOf = o => Object.fromEntries(OPTS.map(k => [k, +(o?.[k]) || 0]).filter(x => x[1]));
function cleanGear(g) {
  if (!g || typeof g !== 'object' || !Array.isArray(g.pool)) return null;
  const pool = g.pool.slice(0, 120).filter(x => x && typeof x === 'object').map(x => ({
    slot: str(x.slot, 20), name: str(x.name, 40), icon: nxImg(x.icon), star: num(x.star) ?? 0, lv: num(x.lv) ?? 0, grade: str(x.grade, 10), lines: txts(x.lines), add: str(x.add, 10), alines: txts(x.alines),
    opt: optsOf(x.opt), scr: num(x.scr) ?? 0, soul: str(x.soul, 40), ring: num(x.ring) ?? 0 }));
  const ix = a => (Array.isArray(a) ? a : []).slice(0, 30).filter(n => Number.isInteger(n) && pool[n]);
  return {
    name: str(g.name, 20), lv: num(g.lv) ?? 0, job: str(g.job, 20), world: str(g.world, 20), img: nxImg(g.img), at: str(g.at, 16), pool, now: ix(g.now), pre: [0, 1, 2].map(k => ix(g.pre?.[k])), no: [1, 2, 3].includes(g.no) ? g.no : 0,
    stat: Object.fromEntries(GEAR_STATS.filter(k => g.stat?.[k] != null).map(k => [k, str(g.stat[k], 20)])),
    sets: (Array.isArray(g.sets) ? g.sets : []).slice(0, 20).map(x => ({ n: str(x?.n, 30), c: num(x?.c) ?? 0 })),
  };
}
// API 응답 → 저장 형식. 프리셋끼리 겹치는 장비는 한 번만 저장한다
function gearFrom(eq, basic, stat, sets, name, at) {
  const pool = [], seen = new Map();
  const put = list => (Array.isArray(list) ? list : []).map(g => {
    const x = { slot: g.item_equipment_slot, name: g.item_name, icon: g.item_icon, star: +g.starforce || 0, lv: +g.item_base_option?.base_equipment_level || 0, grade: g.potential_option_grade, lines: [g.potential_option_1, g.potential_option_2, g.potential_option_3].filter(Boolean),
      add: g.additional_potential_option_grade, alines: [g.additional_potential_option_1, g.additional_potential_option_2, g.additional_potential_option_3].filter(Boolean), opt: g.item_add_option, scr: +g.scroll_upgrade || 0, soul: g.soul_option, ring: +g.special_ring_level || 0 };
    const { icon, ...rest } = x, k = JSON.stringify(rest);
    if (!seen.has(k)) { seen.set(k, pool.length); pool.push(x); }
    return seen.get(k);
  });
  const now = put(eq?.item_equipment), pre = [1, 2, 3].map(k => put(eq?.['item_equipment_preset_' + k]));
  return cleanGear({ name, lv: basic?.character_level, job: basic?.character_class || eq?.character_class, world: basic?.world_name, img: basic?.character_image, at, pool, now, pre, no: +eq?.preset_no || 0,
    stat: Object.fromEntries((Array.isArray(stat?.final_stat) ? stat.final_stat : []).map(x => [x.stat_name, x.stat_value])),
    sets: (Array.isArray(sets?.set_effect) ? sets.set_effect : []).filter(x => +x.total_set_count > 0).map(x => ({ n: x.set_name, c: x.total_set_count })) });
}

const fresh = () => clean(DEFAULTS);
// 저장본, 붙여넣은 백업, 동기화된 데이터는 모두 이 함수를 거친다
function clean(d) {
  if (!d || !Array.isArray(d.items)) throw new Error('형식');
  const v = d.v | 0, seen = new Set(), pseen = new Set();
  const src = Array.isArray(d.phases) && d.phases.length ? d.phases : v && v < 3 ? LEGACY_PHASES : [];
  let phases = src.slice(0, 24).filter(p => p && typeof p === 'object').map((p, n) => {
    let id = String(p.id ?? '').replace(/[^\w-]/g, '') || 'p' + n;
    while (pseen.has(id)) id += 'x';
    pseen.add(id);
    const o = { id, name: str(p.name, 30) || '이름 없는 기간', end: isDate(p.end) ? p.end : null, color: Math.min(7, Math.max(0, Math.round(num(p.color) ?? n % 8))) };
    if (isYm(p.from) && isYm(p.to)) { o.from = p.from; o.to = p.to; }
    else if (o.end && AUTO.test(o.name)) {
      // 예전 기간은 이름과 마감일로 월을 추정 ("2~3월 목표", 3/17 → 2027-02~2027-03)
      const [m1, m2 = m1] = o.name.match(/\d+/g).map(Number);
      o.to = ymOf(o.end); o.from = addYm(o.to, -((m2 - m1 + 12) % 12));
    }
    return o;
  });
  // v3 이전 저장본은 예전 고정 기간, 새로 온 사람은 이번 달·다음 달
  if (!phases.length) phases = [monthPhase(ymOf(today()), ymOf(today()), 0), monthPhase(nextYm(ymOf(today())), nextYm(ymOf(today())), 1)];
  const vp = p => phases.some(x => x.id === p) ? p : phases[0].id;
  // 사용자가 만든 체크 항목. 예전 저장본은 "첫 샤타에 강화" 하나로 시작
  const tseen = new Set();
  const tags = (Array.isArray(d.tags) ? d.tags : [{ id: 'first', name: '첫 샤타에 강화' }]).slice(0, 20).filter(t => t && typeof t === 'object').map((t, n) => {
    let id = String(t.id ?? '').replace(/[^\w-]/g, '') || 't' + n;
    while (tseen.has(id)) id += 'x';
    tseen.add(id);
    return { id, name: str(t.name, 20) || '이름 없는 항목' };
  });
  const items = d.items.slice(0, 200).filter(i => i && typeof i === 'object').map((i, n) => {
    let id = String(i.id ?? '').replace(/[^\w-]/g, '') || 'i' + n;
    while (seen.has(id)) id += 'x';
    seen.add(id);
    const price = num(i.price);
    const o = {
      id, name: str(i.name || '이름 없음', 40), slot: str(i.slot, 20), phase: vp(i.phase),
      lv: num(i.lv) ?? 0, sf: !!i.sf, tags: (Array.isArray(i.tags) ? i.tags : i.first ? ['first'] : []).filter(t => tseen.has(t)), star: star(i.star), pot: '',
      price, base: 'base' in i ? num(i.base) : price, memo: str(i.memo, 200), done: !!i.done,
      kind: i.kind === 'sym' ? 'sym' : 'gear', match: str(i.match, 40), cur: i.cur == null || i.cur === '' ? null : Math.min(30, Math.round(num(i.cur) ?? 0)),
      sfc: num(i.sfc),
    };
    if (Array.isArray(i.opts)) { o.opts = i.opts.slice(0, 8).map(x => str(x, 20)); o.opt = o.opts.includes(i.opt) ? i.opt : null; }
    if (i.add) { o.add = str(i.add, 40); o.addDone = !!i.addDone; }
    if (i.alt && typeof i.alt === 'object') o.alt = { star: star(i.alt.star), price: num(i.alt.price), base: num(i.alt.base) };
    if (i.sfo && typeof i.sfo === 'object') o.sfo = { lv: num(i.sfo.lv) ?? 0, cur: num(i.sfo.cur) ?? 0, to: num(i.sfo.to) ?? 0, shine: !!i.sfo.shine, guard: !!i.sfo.guard, spare: eokFix(num(i.sfo.spare)) ?? 0 };
    // 예전 버그로 스페어를 메소 단위로 계산한 강화 비용(10조억 이상)은 지우고 다시 계산하게 한다
    if (o.sfc != null && o.sfc >= 1e5) o.sfc = null;
    const sp = i.spec && typeof i.spec === 'object' ? i.spec : null;
    o.spec = { pg: GRADES.includes(sp?.pg) ? sp.pg : '', ag: GRADES.includes(sp?.ag) ? sp.ag : '', pm: sp?.pm === 'each' ? 'each' : 'sum', am: sp?.am === 'each' ? 'each' : 'sum', pot: specRows(sp?.pot), add: specRows(sp?.add), opt: specRows(sp?.opt) };
    // 예전 "27%" 같은 잠재 메모는 주스탯 % 목표로 옮긴다
    const old = String(i.pot ?? '').match(/(\d+)\s*%/);
    if (!sp && old) o.spec.pot.push({ k: 'main%', v: +old[1] });
    else if (!sp && i.pot) o.memo = (o.memo ? o.memo + ' ' : '') + '잠재 ' + str(i.pot, 30);
    if (i.eq && typeof i.eq === 'object') o.eq = { star: num(i.eq.star) ?? 0, name: str(i.eq.name, 40), grade: str(i.eq.grade, 10), lines: (Array.isArray(i.eq.lines) ? i.eq.lines : []).slice(0, 3).map(x => str(x, 40)), add: str(i.eq.add, 10), alines: (Array.isArray(i.eq.alines) ? i.eq.alines : []).slice(0, 3).map(x => str(x, 40)), opt: i.eq.opt && typeof i.eq.opt === 'object' ? Object.fromEntries(['str', 'dex', 'int', 'luk', 'max_hp', 'attack_power', 'magic_power', 'boss_damage', 'damage', 'all_stat'].map(k => [k, String(num(i.eq.opt[k]) ?? 0)])) : null, at: str(i.eq.at, 16) };
    if (o.kind === 'sym') {
      const s = i.sym || {};
      o.sym = { lv: SYM.names.map((_, r) => Math.min(20, Math.max(1, Math.round(num(s.lv?.[r]) ?? 1)))), g: SYM.names.map((_, r) => Math.round(num(s.g?.[r]) ?? 0)) };
      o.price = o.base = Math.round(symLeft(o.sym).meso * 100) / 100;
      o.sf = false;
    }
    return o;
  });
  // v1 → v2: 기본 아이템에 API 이름 채우고 아케인심볼 추가
  if (v < 2) {
    for (const it of items) { const def = LEGACY.items.find(x => x.id === it.id); if (def?.match && !it.match) it.match = def.match; }
    if (!items.some(i => i.kind === 'sym')) {
      const def = clean({ items: [LEGACY.items.find(x => x.kind === 'sym')], v: 2, phases }).items[0];
      const last = items.map(i => i.phase).lastIndexOf(def.phase);
      items.splice(last + 1, 0, def);
    }
  }
  const byDate = new Map();
  for (const l of Array.isArray(d.log) ? d.log : []) if (l && isDate(l.d) && num(l.m) != null) byDate.set(l.d, num(l.m));
  return {
    v: 3, phases, tags, t: num(d.t) ?? 0, meso: num(d.meso) ?? 0, priceDate: str(d.priceDate, 30), items,
    log: [...byDate].sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-400).map(([d, m]) => ({ d, m })),
    spend: (Array.isArray(d.spend) ? d.spend : []).filter(s => s && isDate(s.d)).slice(-400).map(s => ({ d: s.d, a: sgn(s.a) })),
    inc: (Array.isArray(d.inc) ? d.inc : []).slice(0, 100).filter(x => x && typeof x === 'object').map(x => ({ id: str(x.id, 30).replace(/[^\w-]/g, '') || uid('n'), name: str(x.name, 40), amt: num(x.amt), phase: vp(x.phase), done: !!x.done })),
    events: (Array.isArray(d.events) ? d.events : []).slice(0, 100).filter(x => x && isDate(x.d)).map(x => ({ id: str(x.id, 30).replace(/[^\w-]/g, '') || uid('e'), d: x.d, t: str(x.t, 20), memo: str(x.memo, 60) })),
    api: { name: str(d.api?.name, 20), at: str(d.api?.at, 16) }, main: MAINS.includes(d.main) ? d.main : '', gear: cleanGear(d.gear),
  };
}
function star(v) { const n = num(v); return n ? Math.min(30, Math.round(n)) : null; }

let S;
try { S = clean(JSON.parse(localStorage.getItem(KEY))); } catch { S = fresh(); }
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const save = () => { S.t = Date.now(); saveLocal(); sync.push(); };
const ordered = () => S.phases.flatMap(p => S.items.filter(i => i.phase === p.id));
const find = id => S.items.find(i => i.id === id);
const cost = i => (i.price ?? 0) + (i.sfc ?? 0);
const priced = i => i.price != null || i.sfc != null;

// 보유 메소를 바꾸면 그날 기록도 같이 바뀐다
function setMeso(m) {
  S.meso = Math.max(0, Math.round(m * 100) / 100);
  const d = today(), l = S.log.find(x => x.d === d);
  if (l) l.m = S.meso; else { S.log.push({ d, m: S.meso }); S.log.sort((a, b) => a.d < b.d ? -1 : 1); }
}
// 최근 14일 하루 평균 수입. 지출(구매)은 더하고, 들어온 메소(판매)는 뺀다
function rate() {
  const from = addDays(today(), -14), L = S.log.filter(l => l.d >= from);
  if (L.length < 2) return null;
  const a = L[0], b = L[L.length - 1], days = gap(a.d, b.d);
  if (days < 1) return null;
  const sp = S.spend.filter(s => s.d > a.d && s.d <= b.d).reduce((t, s) => t + s.a, 0);
  return { r: (b.m - a.m + sp) / days, days };
}
function daily() {
  const out = [];
  for (let k = 1; k < S.log.length; k++) {
    const a = S.log[k - 1], b = S.log[k], days = gap(a.d, b.d);
    const sp = S.spend.filter(s => s.d > a.d && s.d <= b.d).reduce((t, s) => t + s.a, 0);
    out.push({ d: b.d, v: (b.m - a.m + sp) / days, days });
  }
  return out.slice(-14);
}

function top() {
  const list = ordered(), left = list.filter(i => !i.done);
  const d = daysTo(SEASON.end);
  $('season').textContent = SEASON.name + (d > 0 ? `, 종료까지 ${d}일` : ' 종료');
  const ev = S.events.filter(e => daysTo(e.d) >= 0).sort((a, b) => a.d < b.d ? -1 : 1)[0];
  $('nextev').textContent = ev ? `다음 ${ev.t} ${md(ev.d)} (${daysTo(ev.d) ? 'D-' + daysTo(ev.d) : '오늘'})` : '';

  const n = left[0];
  $('next').textContent = !list.length ? '아이템을 추가해서\n로드맵을 시작해.' : !n ? '로드맵 전부 완료!'
    : !priced(n) ? `다음은 ${n.name}.\n시세부터 넣어줘.`
    : S.meso >= cost(n) ? `${n.name}, 지금 ${n.kind === 'sym' ? '다 올릴' : '살'} 수 있어.\n${n.kind === 'sym' ? '올리고' : '사고'} 나면 ${fmt(S.meso - cost(n))} 남아.`
    : `다음은 ${n.name}.\n${fmt(cost(n) - S.meso)} 더 모으면 돼.`;

  // 보유 메소를 순서대로 부어서 어디까지 닿는지
  let pool = S.meso;
  $('road').innerHTML = S.phases.map(p => {
    const its = list.filter(i => i.phase === p.id);
    if (!its.length) return '';
    const sum = its.reduce((t, i) => t + cost(i), 0);
    return `<div class="mon" style="flex-grow:${sum || 1};--c:var(--p${p.color})"><p>${esc(short(p))}<small>${sum ? fmt(sum) : '시세 미입력'}</small></p><div>${its.map(i => {
      let w = 0;
      if (!i.done && cost(i)) { const use = Math.min(pool, cost(i)); pool -= use; w = use / cost(i) * 100; }
      return `<i class="${i.done ? 'done' : !priced(i) ? 'none' : ''}" style="flex-grow:${cost(i) || 1}" title="${esc(i.name)} ${priced(i) ? fmt(cost(i)) : '시세 미입력'}"><b style="width:${w}%"></b><span>${esc(i.name)}</span></i>`;
    }).join('')}</div></div>`;
  }).join('');
  const sum = a => a.reduce((t, i) => t + cost(i), 0);
  const total = sum(list), got = sum(list.filter(i => i.done)), rest = total - got, none = left.filter(i => !priced(i)).length;
  $('road').setAttribute('aria-label', `전체 ${fmt(total)} 중 ${fmt(got)} 완료`);
  $('roadkey').innerHTML = '<span class="k1">샀음</span><span class="k2">보유 메소로 닿는 데까지</span><span class="k3">남음</span>' + (none ? '<span class="k4">시세 미입력</span>' : '');
  const rt = rate();
  $('sum').textContent = `전체 ${fmt(total)}, 남은 금액 ${fmt(rest)}` + (none ? ` (시세 안 넣은 ${none}개 제외)` : '') + (rt ? `. 최근 ${rt.days}일 하루 평균 ${fmt(rt.r)} 벌었어.` : '');
}

// 시기별 남은 금액. 입력 중에는 행을 다시 그리지 않고 글자만 바꾼다 (다시 그리면 바로 이어진 클릭이 사라짐)
function heads() {
  let cum = -S.meso; // 앞 시기 목표까지 다 사는 데 더 필요한 메소
  const rt = rate();
  for (const p of S.phases) {
    const its = S.items.filter(i => i.phase === p.id), left = its.filter(i => !i.done);
    const rest = left.reduce((t, i) => t + cost(i), 0), d = p.end ? daysTo(p.end) + 1 : 0;
    const inc = S.inc.filter(x => !x.done && x.phase === p.id).reduce((t, x) => t + (x.amt ?? 0), 0);
    cum += rest - inc;
    let t = !its.length ? '' : !left.length ? '완료' : !rest ? '시세 미입력'
      : `${fmt(rest)} 남음` + (!p.end ? '' : d <= 0 ? ', 기한 지남' : cum <= 0 ? ', 보유 메소로 충분' : `, 맞추려면 하루 ${fmt(cum / d)}씩`);
    if (rest && left.length && cum > 0 && rt) {
      if (rt.r <= 0) t += ', 최근 수입이 없어';
      else { const eta = addDays(today(), Math.ceil(cum / rt.r)); t += `, 지금 속도면 ${md(eta)}` + (p.end && eta > p.end ? ` (${gap(p.end, eta)}일 늦음)` : ''); }
    }
    const el = document.querySelector(`[data-head="${p.id}"]`);
    if (el) el.textContent = t;
  }
}
function diffTag(i) {
  if (i.kind === 'sym') return '';
  const d = i.price != null && i.base != null ? r1(i.price - i.base) : 0;
  return d ? `<small class="${d > 0 ? 'up' : 'down'}">기준보다 ${d > 0 ? '+' : '−'}${fmt(Math.abs(d))}</small>` : '';
}
const stars = (n, cls = '') => `<div class="stars ${cls}"><em>${n}성</em>${Array.from({ length: Math.ceil(n / 5) }, (_, g) => `<s aria-hidden="true">${'★'.repeat(Math.min(5, n - g * 5))}</s>`).join('')}</div>`;

function specView(i) {
  const c = specCheck(i);
  if (!c.length) return '';
  return `<div class="spec">${c.map(x => `<span class="${x.ok === true ? 'ok' : x.ok === false ? 'no' : ''}">${esc(x.t)}${x.ok === false ? ` <small>(지금 ${esc(x.now)})</small>` : ''}</span>`).join('')}</div>`;
}
function row(i) {
  if (i.kind === 'sym') {
    const L = symLeft(i.sym);
    return `<li class="it${i.done ? ' done' : ''}" data-id="${i.id}">
      <input type="checkbox" class="chk" data-a="done" aria-label="${esc(i.name)} 완료" ${i.done ? 'checked' : ''}>
      <div><h3>${esc(i.name)}<small>${esc(i.slot)}</small></h3>
        <div class="syms">${SYM.short.map((s, r) => `<span class="${i.sym.lv[r] >= 20 ? 'max' : ''}">${s} <b>${i.sym.lv[r]}</b></span>`).join('')}</div>
        <div class="memo">20레벨까지 심볼 ${L.need.toLocaleString('ko-KR')}개 더 필요</div>
        ${i.memo ? `<div class="memo">${esc(i.memo)}</div>` : ''}
      </div>
      <div class="price"><span class="calc">${fmt(L.meso)}</span><small>레벨로 자동 계산</small></div>
      <button class="edit" data-a="edit" aria-label="${esc(i.name)} 수정">수정</button></li>`;
  }
  const eq = i.eq ? `<div class="eq">착용 중${i.sf || i.eq.star ? ` ${i.eq.star}성` : ''}${i.eq.grade ? `, ${esc(i.eq.grade)}` : ''}${i.eq.lines.length ? ` (${i.eq.lines.map(esc).join(', ')})` : ''}${i.eq.add ? `, 에디 ${esc(i.eq.add)}` : ''}</div>` : '';
  return `<li class="it${i.done ? ' done' : ''}" data-id="${i.id}">
    <input type="checkbox" class="chk" data-a="done" aria-label="${esc(i.name)} 완료" ${i.done ? 'checked' : ''}>
    <div><h3>${esc(i.name)}${i.slot && i.slot !== i.name ? `<small>${esc(i.slot)}</small>` : ''}</h3>
      ${i.star ? stars(i.star) : i.sf ? '<div class="stars">목표 성 미정</div>' : ''}${specView(i)}
      ${eq}${i.tags.length ? `<div class="chips">${i.tags.map(t => S.tags.find(x => x.id === t)).filter(Boolean).map(t => `<span>${esc(t.name)}</span>`).join('')}</div>` : ''}
      ${i.opts || i.add ? `<div class="opts">${(i.opts ?? []).map(o => `<button data-a="opt" data-v="${esc(o)}" aria-pressed="${i.opt === o}">${esc(o)}</button>`).join('')}${i.add ? `<button data-a="add" aria-pressed="${!!i.addDone}">${esc(i.add)}</button>` : ''}</div>` : ''}
      ${i.memo ? `<div class="memo">${esc(i.memo)}</div>` : ''}
      <div class="acts">${i.alt && !i.done ? `<button class="swap" data-a="swap">${i.alt.star}성으로 ${i.alt.star < i.star ? '낮추기' : '되돌리기'}</button>` : ''}${i.sf && i.star && !i.done ? `<button class="swap" data-a="sfcalc">강화 비용${i.sfc != null ? ` +${fmt(i.sfc)}` : ''}</button>` : ''}</div>
    </div>
    <div class="price"><span><input type="number" inputmode="decimal" min="0" step="any" data-a="price" aria-label="${esc(i.name)} 시세(억)" placeholder="시세" value="${i.price ?? ''}">억</span><div class="diff">${diffTag(i)}</div>${i.sfc != null ? `<small class="tot">강화 포함 <b>${fmt(cost(i))}</b></small>` : ''}</div>
    <button class="edit" data-a="edit" aria-label="${esc(i.name)} 수정">수정</button></li>`;
}

function renderIncome() {
  const rt = rate(), dl = daily();
  $('rate').innerHTML = rt ? `<p class="big">하루 평균 <b>${fmt(rt.r)}</b></p><p class="note">최근 ${rt.days}일 기록 기준</p>`
    : '<p class="note">기록이 이틀 이상 쌓이면 하루 평균 수입이 나와. 매일 보유 메소만 고쳐줘.</p>';
  const mx = Math.max(...dl.map(x => Math.abs(x.v)), 0.01);
  $('bars').innerHTML = dl.length ? dl.map(x => `<div class="bx"><span>${md(x.d)}${x.days > 1 ? ` (${x.days}일)` : ''}</span><i><b class="${x.v < 0 ? 'neg' : ''}" style="width:${Math.abs(x.v) / mx * 100}%"></b></i><span>${x.v < 0 ? '−' : ''}${fmt(Math.abs(x.v))}</span></div>`).join('') : '';
  $('loglist').innerHTML = [...S.log].reverse().slice(0, 30).map(l => {
    const sp = S.spend.filter(s => s.d === l.d).reduce((t, s) => t + s.a, 0);
    return `<li class="ln" data-d="${l.d}"><span>${l.d}</span><span>${fmt(l.m)}</span><span class="memo">${sp > 0 ? `지출 ${fmt(sp)}` : sp < 0 ? `들어온 메소 ${fmt(-sp)}` : ''}</span><button data-a="logdel" aria-label="${l.d} 기록 삭제">삭제</button></li>`;
  }).join('');
}
function renderInc() {
  $('inclist').innerHTML = S.inc.map(x => `<li class="ln inc${x.done ? ' done' : ''}" data-id="${x.id}">
    <input type="checkbox" class="chk" data-a="incdone" aria-label="${esc(x.name)} 받음" ${x.done ? 'checked' : ''}>
    <input data-a="incname" aria-label="이름" placeholder="예: 가엔링 팔기" maxlength="40" value="${esc(x.name)}">
    <span class="amt"><input type="number" inputmode="decimal" min="0" step="any" data-a="incamt" aria-label="금액(억)" placeholder="금액" value="${x.amt ?? ''}">억</span>
    <select data-a="incphase" aria-label="들어올 시기">${S.phases.map(p => `<option value="${p.id}" ${p.id === x.phase ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
    <button data-a="incdel" aria-label="삭제">삭제</button></li>`).join('') || '<li class="empty">아직 없어.</li>';
}
function renderEvents() {
  const t = today(), list = [...S.events].sort((a, b) => a.d < b.d ? -1 : 1), up = list.filter(e => e.d >= t), past = list.filter(e => e.d < t);
  $('evlist').innerHTML = [...up, ...past.slice(-3)].map(e => {
    const d = daysTo(e.d);
    return `<li class="ln${d < 0 ? ' done' : ''}" data-id="${e.id}"><span class="dd">${d > 0 ? 'D-' + d : d === 0 ? '오늘' : '지남'}</span><span>${md(e.d)} <b>${esc(e.t)}</b>${e.memo ? ` <span class="memo">${esc(e.memo)}</span>` : ''}</span><button data-a="evdel" aria-label="일정 삭제">삭제</button></li>`;
  }).join('') || '<li class="empty">등록된 일정이 없어. 샤타나 미라클 공지가 뜨면 넣어줘.</li>';
}
function renderSf() {
  const sf = ordered().filter(i => i.sf);
  const li = i => `<li class="${i.done ? 'done' : ''}"><span>${esc(i.name)}${i.lv ? ` <small>${i.lv}제</small>` : ''}</span><span>${i.eq ? i.eq.star + ' → ' : ''}${i.star ? i.star + '성' : '미정'}</span></li>`;
  const groups = [...S.tags.map(t => [t.name, sf.filter(i => i.tags.includes(t.id))]), ['나머지 (레벨 낮은 순)', sf.filter(i => !i.tags.length).sort((a, b) => (a.lv || 999) - (b.lv || 999))]];
  $('sf').innerHTML = groups.map(([h, a]) => `<div><h3>${esc(h)}</h3><ol>${a.map(li).join('') || '<li>없음</li>'}</ol></div>`).join('');
  $('taglist').innerHTML = S.tags.map((t, k) => `<li data-id="${t.id}"><input data-a="tagname" maxlength="20" aria-label="항목 이름" value="${esc(t.name)}"><span class="row"><button data-a="tagup" ${k ? '' : 'disabled'} aria-label="${esc(t.name)} 위로">위로</button><button data-a="tagdown" ${k < S.tags.length - 1 ? '' : 'disabled'} aria-label="${esc(t.name)} 아래로">아래로</button><button class="del" data-a="tagdel">삭제</button></span></li>`).join('') || '<li class="empty">아직 없어.</li>';
}

// 내 장비 탭
let gearTab = 0; // 0 = 지금 착용, 1~3 = 프리셋
const lineShort = t => t.replace(/보스 몬스터 (?:공격 시 )?데미지/, '보공').replace('몬스터 방어율 무시', '방무').replace('크리티컬 데미지', '크뎀').replace('캐릭터 기준 ', '').replace('모든 스킬의 재사용 대기시간', '쿨감');
const OPT_NAMES = { str: 'STR', dex: 'DEX', int: 'INT', luk: 'LUK', max_hp: 'HP', attack_power: '공', magic_power: '마', boss_damage: '보공', damage: '뎀', all_stat: '올스탯' };
const gradeCls = g => 'g' + GRADES.indexOf(g);
function bigNum(v) { const n = Math.round(+v || 0); return n < 1e4 ? n.toLocaleString('ko-KR') : n >= 1e8 ? `${Math.floor(n / 1e8).toLocaleString('ko-KR')}억 ${Math.floor(n % 1e8 / 1e4)}만` : `${Math.floor(n / 1e4)}만 ${n % 1e4}`; }
function gearCard(x) {
  const pot = (g, lines, h) => lines.length ? `<div class="gp ${gradeCls(g)}"><b>${h}${g ? ` ${esc(g)}` : ''}</b>${lines.map(l => `<span>${esc(lineShort(l))}</span>`).join('')}</div>` : '';
  const opt = Object.entries(x.opt).map(([k, v]) => `${OPT_NAMES[k]} ${v.toLocaleString('ko-KR')}${['boss_damage', 'damage', 'all_stat'].includes(k) ? '%' : ''}`).join(', ');
  const more = [x.scr ? `작 ${x.scr}회` : '', x.soul ? `소울 ${lineShort(x.soul).replace(" : ", " ")}` : ''].filter(Boolean).join(', ');
  return `<li class="gc ${gradeCls(x.grade)}"><span class="gi">${x.icon ? `<img src="${esc(x.icon)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>
    <div class="gh"><small>${esc(x.slot)}</small><h3>${esc(x.name)}${x.ring ? ` ${x.ring}레벨` : ''}</h3>${x.star ? `<p class="gs"><span aria-hidden="true">★</span> ${x.star}성</p>` : ''}</div>
    ${pot(x.grade, x.lines, '잠재')}${pot(x.add, x.alines, '에디')}${opt ? `<p class="go"><b>추옵</b> ${opt}</p>` : ''}${more ? `<p class="go">${esc(more)}</p>` : ''}</li>`;
}
function renderGear() {
  const g = S.gear, box = $('gearbox');
  if (document.activeElement !== $('g-name')) $('g-name').value = S.api.name;
  if (!g) { box.innerHTML = '<p class="empty">캐릭터 이름을 넣고 불러오기를 누르면 착용 장비가 여기 떠.</p>'; return; }
  if (gearTab && !g.pre[gearTab - 1].length) gearTab = 0;
  const list = (gearTab ? g.pre[gearTab - 1] : g.now).map(n => g.pool[n]).sort((a, b) => (GEAR_ORDER.indexOf(a.slot) + 99) % 99 - (GEAR_ORDER.indexOf(b.slot) + 99) % 99);
  const pots = list.flatMap(x => [...x.lines, ...x.alines]), mag = lineSum(pots, 'mag%') > lineSum(pots, 'atk%');
  const st = g.stat, pc = v => `${+(+v).toFixed(2)}%`;
  const stats = [['보공', '보스 몬스터 데미지', pc], ['데미지', '데미지', pc], ['최종 데미지', '최종 데미지', pc], ['방무', '방어율 무시', pc], ['크뎀', '크리티컬 데미지', pc], ['크확', '크리티컬 확률', pc], mag ? ['마력', '마력', bigNum] : ['공격력', '공격력', bigNum], ['스타포스', '스타포스', bigNum], ['아케인포스', '아케인포스', bigNum], ['어센틱포스', '어센틱포스', bigNum]]
    .filter(x => st[x[1]] != null).map(([t, k, f]) => `<div><dt>${t}</dt><dd>${f(st[k])}</dd></div>`).join('');
  const sums = [['주스탯', 'main%'], mag ? ['마력', 'mag%'] : ['공격력', 'atk%'], ['보공', 'boss'], ['크뎀', 'crit']].map(([t, k]) => `<div><dt>${t}</dt><dd>${lineSum(pots, k)}%</dd></div>`).join('');
  box.innerHTML = `<div class="gtop">${g.img ? `<img class="gface" src="${esc(g.img)}" alt="" referrerpolicy="no-referrer">` : ''}<div><h3 class="gname">${esc(g.name)}</h3><p>${[g.lv && `Lv.${g.lv}`, g.job, g.world].filter(Boolean).map(esc).join(', ')}</p>${st['전투력'] ? `<p>전투력 <b>${bigNum(st['전투력'])}</b></p>` : ''}<p class="memo">${esc(g.at)}에 불러옴</p></div></div>
    ${stats ? `<h3 class="gsub">캐릭터 능력치</h3><dl class="gst">${stats}</dl>` : ''}
    ${g.sets.length ? `<h3 class="gsub">세트 효과</h3><div class="chips">${g.sets.map(x => `<span>${esc(x.n.replace(/ 세트.*$/, ''))} ${x.c}</span>`).join('')}</div>` : ''}
    <div class="gpre" role="group" aria-label="장비 프리셋">${[['지금 착용', g.now], ...g.pre.map((p, k) => [`프리셋 ${k + 1}`, p])].map(([t, p], k) => p.length ? `<button data-g="${k}" aria-pressed="${gearTab === k}">${t}${k && k === g.no ? ' (적용 중)' : ''}</button>` : '').join('')}</div>
    <h3 class="gsub">이 장비들 잠재·에디 합계</h3><dl class="gst">${sums}</dl>
    <ul class="gear">${list.map(gearCard).join('')}</ul>`;
}

function render() {
  const f = document.activeElement, fid = f?.closest?.('[data-id]')?.dataset.id, fa = f?.dataset?.a, fv = f?.dataset?.v;
  top();
  if (document.activeElement !== $('meso')) $('meso').value = S.meso || '';
  $('pricedate').textContent = S.priceDate ? `시세 기준 ${S.priceDate}` : '';
  $('phases').innerHTML = S.phases.map(p => `<section class="phase" style="--c:var(--p${p.color})"><div><h2>${esc(p.name)}</h2><p data-head="${p.id}"></p></div><ul>${S.items.filter(i => i.phase === p.id).map(row).join('') || '<li class="empty">비어 있어. 아이템 추가로 채워.</li>'}</ul></section>`).join('');
  $('start').innerHTML = S.items.length ? '' : `<h2>처음이면 이렇게 시작해</h2><ol><li>"기간 관리"에서 목표 기간을 정해. 지금은 ${S.phases.map(p => esc(p.name)).join(', ')}이 있어.</li><li>"아이템 추가"로 살 템, 시세, 목표 성을 넣어.</li><li>맨 위에 보유 메소를 적어. 매일 고치면 하루 수입이 계산돼.</li></ol>`;
  heads(); renderIncome(); renderInc(); renderEvents(); renderSf(); renderGear();
  if (document.activeElement !== $('api-name')) $('api-name').value = S.api.name;
  $('api-main').value = S.main;
  $('apistat').textContent = S.api.at ? `마지막으로 불러온 때: ${S.api.at}` : $('apistat').textContent;
  if (fid && fa) [...document.querySelectorAll(`[data-id="${fid}"] [data-a="${fa}"]`)].find(e => e.dataset.v === fv)?.focus();
}
const commit = () => { save(); render(); };
const light = () => { save(); top(); heads(); renderIncome(); };

let timer;
function toast(msg, label, fn) {
  clearTimeout(timer);
  const t = $('toast'); t.textContent = '';
  const s = document.createElement('span'); s.textContent = msg; t.append(s);
  if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.textContent = ''; fn(); }; t.append(b); }
  timer = setTimeout(() => { t.textContent = ''; }, 9000);
}
const undoable = (msg, fn) => { const old = clone(S); fn(); commit(); toast(msg, '되돌리기', () => { S = old; commit(); }); };

$('meso').addEventListener('input', e => { setMeso(num(e.target.value) ?? 0); light(); });
$('phases').addEventListener('change', e => {
  const a = e.target.dataset.a, i = find(e.target.closest('.it')?.dataset.id);
  if (!i) return;
  if (a === 'price') { i.price = num(e.target.value); if (i.base == null) i.base = i.price; save(); top(); heads(); e.target.closest('.price').querySelector('.diff').innerHTML = diffTag(i); }
  if (a === 'done') {
    i.done = e.target.checked; commit();
    const c = cost(i);
    if (i.done && c && S.meso >= c) toast(`${i.name} 완료.`, `보유 메소에서 ${fmt(c)} 빼기`, () => { setMeso(S.meso - c); S.spend.push({ d: today(), a: c }); commit(); });
    else $('toast').textContent = '';
  }
});
$('phases').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'), i = b && find(b.closest('.it').dataset.id);
  if (!i) return;
  const a = b.dataset.a;
  if (a === 'opt') i.opt = i.opt === b.dataset.v ? null : b.dataset.v;
  if (a === 'add') i.addDone = !i.addDone;
  if (a === 'swap') { const { star, price, base } = i; Object.assign(i, i.alt); i.alt = { star, price, base }; }
  if (a === 'edit') return edit(i);
  if (a === 'sfcalc') return sfDialog(i);
  commit();
});

// 아이템 추가·수정
let editing;
const tagRow = (t, on) => `<div class="tagrow" data-tid="${t.id}"><label class="ck"><input type="checkbox" data-tag="${t.id}" ${on ? 'checked' : ''}>${esc(t.name)}</label><button type="button" class="tx" aria-label="${esc(t.name)} 항목 삭제">삭제</button></div>`;
const gradeOpts = sel => ['', ...GRADES].map(g => `<option value="${g}" ${g === (sel || '') ? 'selected' : ''}>${g || '상관없음'}</option>`).join('');
const srow = (keys, x = { k: keys[0][0], v: null }) => `<div class="srow"><select aria-label="옵션">${keys.map(([k, t]) => `<option value="${k}" ${k === x.k ? 'selected' : ''}>${t}</option>`).join('')}</select><input type="number" inputmode="numeric" min="0" step="any" placeholder="최소값" aria-label="최소값" value="${x.v ?? ''}"><button type="button" class="sx" aria-label="이 줄 삭제">삭제</button></div>`;
function edit(i, kind = 'gear') {
  editing = i?.id ?? null;
  const v = i ?? (kind === 'sym' ? { kind: 'sym', name: '아케인심볼 20레벨', slot: '심볼', phase: S.phases[0].id, memo: '', sym: { lv: [1, 1, 1, 1, 1, 1], g: [0, 0, 0, 0, 0, 0] } }
    : { name: '', slot: '', phase: S.phases[0].id, lv: '', sf: kind === 'gear', star: null, pot: '', price: null, memo: '', match: '' });
  const f = (id, label, val, attr = '') => `<label>${label}<input id="${id}" ${attr} value="${esc(val ?? '')}"></label>`;
  const nums = 'type="number" inputmode="decimal" min="0" step="any"';
  const symFields = v.kind === 'sym' ? `<fieldset><legend>지역별 현재 레벨과 모은 심볼 (목표 20레벨)</legend><div class="symgrid">${SYM.names.map((n, r) => `<span>${n}</span>${f('f-sl' + r, '레벨', v.sym.lv[r], 'type="number" inputmode="numeric" min="1" max="20"')}${f('f-sg' + r, '모은 개수', v.sym.g[r] || '', nums)}`).join('')}</div></fieldset>` : '';
  $('form').innerHTML = `<h2>${i ? '아이템 수정' : '아이템 추가'}</h2>
    ${i ? '' : `<label>종류<select id="f-kind">${[['gear', '장비 (스타포스 있음)'], ['etc', '기타 (스타포스 없는 템, 비용)'], ['sym', '아케인심볼']].map(([k, t]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}
    ${v.kind === 'sym' ? `<div class="two">${f('f-name', '이름', v.name, 'maxlength="40" required')}${f('f-slot', '부위', v.slot, 'maxlength="20"')}</div>`
    : `<div class="two"><label>부위<select id="f-slot">${['', ...SLOTS, ...(v.slot && !SLOTS.includes(v.slot) ? [v.slot] : [])].map(o => `<option value="${esc(o)}" ${o === (v.slot || '') ? 'selected' : ''}>${o ? esc(o) : '고르기'}</option>`).join('')}</select></label>
    <label>아이템 목록에서 고르기<select id="f-pick"></select></label></div>
    ${f('f-name', '이름 (줄임말로 바꿔도 돼)', v.name, 'maxlength="40" required')}<p id="f-set" class="note"></p>`}
    <div class="two"><label>시기<select id="f-phase">${S.phases.map(p => `<option value="${p.id}" ${p.id === v.phase ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>${v.kind === 'sym' ? '' : f('f-price', '시세(억)', v.price, nums)}</div>
    ${symFields}
    ${v.kind === 'sym' ? '' : `<div class="two">${f('f-star', '목표 성', v.star, 'type="number" inputmode="numeric" min="0" max="30"')}${f('f-lv', '착용 레벨', v.lv || '', 'type="number" inputmode="numeric" min="0" max="300"')}</div>
    <fieldset class="specf"><legend>목표 잠재·추가 옵션</legend>
      <div class="two"><label>잠재 등급<select id="f-pg">${gradeOpts(v.spec?.pg)}</select></label><label>에디셔널 등급<select id="f-ag">${gradeOpts(v.spec?.ag)}</select></label></div>
      ${[['pot', '잠재능력', POT_KEYS, 'pm'], ['add', '에디셔널 잠재능력', POT_KEYS, 'am'], ['opt', '추가 옵션', OPT_KEYS]].map(([g, h, keys, mk]) => `<div class="sgrp" data-g="${g}"><div class="sh"><span>${h}</span>${mk ? `<label class="tog"><input type="checkbox" class="sum" ${v.spec?.[mk] === 'each' ? '' : 'checked'}><span>${v.spec?.[mk] === 'each' ? '각각' : '합산'}</span></label>` : ''}<button type="button" class="plus" data-add="${g}" aria-label="${h} 줄 추가">+</button></div>${(v.spec?.[g] || []).map(x => srow(keys, x)).join('')}</div>`).join('')}
    </fieldset>
    ${f('f-match', '게임 속 아이템 이름 (넥슨 API로 찾을 때)', v.match, 'maxlength="40" placeholder="예: 커맨더 포스 이어링"')}`}
    ${f('f-memo', '메모', v.memo, 'maxlength="200"')}
    ${v.kind === 'sym' ? '' : `<label class="ck"><input id="f-sf" type="checkbox" ${v.sf ? 'checked' : ''}>스타포스 순서에 넣기 (강화 비용 계산, 스타포스 탭)</label>
    <fieldset><legend>체크 항목</legend><div id="f-tags">${S.tags.map(t => tagRow(t, (v.tags || []).includes(t.id))).join('') || '<p class="note none">아직 없어. 아래에서 만들어.</p>'}</div>
    <div class="row newtag"><input id="f-newtag" maxlength="20" placeholder="새 항목, 예: 두 번째 샤타" aria-label="새 체크 항목 이름"><button type="button" id="f-addtag">항목 추가</button></div></fieldset>`}
    ${i ? '<div class="row"><button type="button" id="f-up">순서 위로</button><button type="button" id="f-down">순서 아래로</button></div>' : ''}
    <div class="row end">${i ? '<button type="button" id="f-del" class="del">삭제</button>' : ''}<button type="button" id="f-x">취소</button><button class="main" value="ok">저장</button></div>`;
  $('f-x').onclick = () => $('dlg').close();
  if (!i) $('f-kind').onchange = e => edit(null, e.target.value);
  $('form').querySelectorAll('.sum').forEach(c => c.onchange = () => { c.nextElementSibling.textContent = c.checked ? '합산' : '각각'; });
  $('form').querySelectorAll('.sgrp').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.add) { if (g.querySelectorAll('.srow').length >= 6) return; g.insertAdjacentHTML('beforeend', srow(b.dataset.add === 'opt' ? OPT_KEYS : POT_KEYS)); g.querySelector('.srow:last-child select').focus(); }
    if (b.classList.contains('sx')) { b.closest('.srow').remove(); g.querySelector('.plus').focus(); }
  }));
  if ($('f-pick')) {
    const fill = () => {
      const list = CATALOG.filter(c => c.slot === $('f-slot').value);
      $('f-pick').innerHTML = `<option value="">${list.length ? '직접 입력' : '이 부위는 목록 없음'}</option>` + list.map((c, k) => `<option value="${k}" ${c.name === v.name || c.short === v.name ? 'selected' : ''}>${esc(c.name)}${c.short ? ` (${esc(c.short)})` : ''}${c.lv ? `, ${c.lv}제` : ''}</option>`).join('');
      $('f-pick').disabled = !list.length;
      return list;
    };
    let list = fill();
    $('f-slot').onchange = () => { list = fill(); $('f-set').textContent = ''; };
    $('f-pick').onchange = () => {
      const c = list[+$('f-pick').value];
      if (!c) return;
      $('f-name').value = c.short || c.name;
      if ($('f-lv')) $('f-lv').value = c.lv || '';
      if ($('f-match')) $('f-match').value = c.match;
      if ($('f-sf')) $('f-sf').checked = c.sf;
      $('f-set').textContent = [c.set && `${c.set} 세트`, c.lv && `착용 레벨 ${c.lv}`, c.sf ? `최대 ${c.max}성` : '스타포스 강화 불가'].filter(Boolean).join(', ');
      if ($('f-star')) $('f-star').max = c.max || 30;
    };
  }
  if ($('f-addtag')) {
    const add = () => {
      const name = $('f-newtag').value.trim().slice(0, 20);
      if (!name) return $('f-newtag').focus();
      const t = { id: uid('t'), name };
      S.tags.push(t); save(); render();
      $('f-tags').querySelector('.none')?.remove();
      $('f-tags').insertAdjacentHTML('beforeend', tagRow(t, true));
      $('f-newtag').value = ''; $('f-newtag').focus();
    };
    $('f-addtag').onclick = add;
    // 창 안에서 항목 삭제·되돌리기 (모든 아이템에서 빠진다)
    $('f-tags').addEventListener('click', e => {
      const row = e.target.closest('.tagrow'); if (!row) return;
      const id = row.dataset.tid;
      if (e.target.closest('.tx')) {
        const k = S.tags.findIndex(x => x.id === id); if (k < 0) return;
        row._undo = { t: S.tags[k], k, on: row.querySelector('input').checked, items: S.items.filter(i => i.tags.includes(id)).map(i => i.id) };
        S.tags.splice(k, 1); S.items.forEach(i => { i.tags = i.tags.filter(x => x !== id); }); save(); render();
        row.innerHTML = `<span class="memo">"${esc(row._undo.t.name)}" 삭제함. 다른 아이템에서도 빠졌어.</span><button type="button" class="tu">되돌리기</button>`;
        row.querySelector('.tu').focus();
      } else if (e.target.closest('.tu') && row._undo) {
        const u = row._undo;
        S.tags.splice(Math.min(u.k, S.tags.length), 0, u.t); S.items.forEach(i => { if (u.items.includes(i.id)) i.tags.push(u.t.id); }); save(); render();
        row.outerHTML = tagRow(u.t, u.on);
      }
    });
    $('f-newtag').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  }
  if (i) {
    $('f-del').onclick = () => { $('dlg').close(); undoable(`${i.name} 삭제함.`, () => { S.items = S.items.filter(x => x.id !== i.id); }); };
    $('f-up').onclick = () => move(i.id, -1); $('f-down').onclick = () => move(i.id, 1);
  }
  if (!$('dlg').open) $('dlg').showModal();
  $('f-name').focus();
}
function move(id, dir) {
  const it = find(id), same = S.items.filter(x => x.phase === it.phase), to = same[same.indexOf(it) + dir];
  if (!to) return;
  const a = S.items.indexOf(it), b = S.items.indexOf(to);
  [S.items[a], S.items[b]] = [to, it]; commit();
}
function readSpec() {
  const rows = g => [...$('form').querySelectorAll(`.sgrp[data-g=${g}] .srow`)].map(rw => ({ k: rw.querySelector('select').value, v: num(rw.querySelector('input').value) })).filter(x => x.v != null);
  const mode = g => $('form').querySelector(`.sgrp[data-g=${g}] .sum`)?.checked === false ? 'each' : 'sum';
  return { pg: $('f-pg')?.value || '', ag: $('f-ag')?.value || '', pm: mode('pot'), am: mode('add'), pot: rows('pot'), add: rows('add'), opt: rows('opt') };
}
$('form').addEventListener('submit', () => {
  const old = editing && find(editing), val = id => $(id)?.value ?? '';
  if (old ? old.kind === 'sym' : val('f-kind') === 'sym') {
    const it = old ?? { id: uid('u'), kind: 'sym', done: false, sf: false, tags: [], lv: 0, star: null, pot: '', match: '', cur: null, sfc: null };
    Object.assign(it, { name: val('f-name').trim() || '아케인심볼 20레벨', slot: val('f-slot').trim(), phase: validPhase(val('f-phase')), memo: val('f-memo').trim() });
    it.sym = { lv: SYM.names.map((_, r) => Math.min(20, Math.max(1, Math.round(num(val('f-sl' + r)) ?? 1)))), g: SYM.names.map((_, r) => Math.round(num(val('f-sg' + r)) ?? 0)) };
    it.price = it.base = Math.round(symLeft(it.sym).meso * 100) / 100;
    if (!old) S.items.push(it);
    return commit();
  }
  const price = num(val('f-price'));
  const n = { name: val('f-name').trim() || '이름 없음', slot: val('f-slot').trim(), phase: validPhase(val('f-phase')), price, star: star(val('f-star')), lv: num(val('f-lv')) ?? 0, spec: readSpec(), memo: val('f-memo').trim(), match: val('f-match').trim(), sf: $('f-sf').checked, tags: [...$('form').querySelectorAll('[data-tag]:checked')].map(c => c.dataset.tag).filter(t => S.tags.some(x => x.id === t)) };
  if (old) { Object.assign(old, n); if (old.base == null) old.base = price; }
  else S.items.push({ id: uid('u'), base: price, done: false, kind: 'gear', cur: null, sfc: null, ...n });
  commit();
});
$('add').onclick = () => edit();

// 기간 관리
function phRender() {
  const last = [...S.phases].reverse().find(p => p.to || p.end), ym = last ? nextYm(last.to || ymOf(last.end)) : ymOf(today());
  $('phform').innerHTML = `<h2>기간 관리</h2>
    <p class="note">목표를 묶는 기간이야. 위에 있는 기간부터 메소를 채워서 계산해. 마감일을 비우면 "하루 필요 메소"는 안 나와.</p>
    <ul class="phl">${S.phases.map((p, k) => `<li data-id="${p.id}"><span class="sw" style="--c:var(--p${p.color})"></span>
      <label class="grow">이름<input data-a="phname" maxlength="30" value="${esc(p.name)}"></label>
      <label>월<span class="mm"><input type="month" data-a="phfrom" aria-label="${esc(p.name)} 시작 월" placeholder="2027-01" value="${p.from || ''}"><span>~</span><input type="month" data-a="phto" aria-label="${esc(p.name)} 끝 월" placeholder="2027-01" value="${p.to || ''}"></span></label>
      <label>마감<input type="date" data-a="phend" value="${p.end || ''}"></label>
      <label>색<select data-a="phcolor">${COLORS.map((c, ci) => `<option value="${ci}" ${ci === p.color ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <span class="row"><button type="button" data-a="phup" ${k ? '' : 'disabled'} aria-label="${esc(p.name)} 위로">위로</button><button type="button" data-a="phdown" ${k < S.phases.length - 1 ? '' : 'disabled'} aria-label="${esc(p.name)} 아래로">아래로</button><button type="button" class="del" data-a="phdel" ${S.phases.length > 1 ? '' : 'disabled'}>삭제</button></span></li>`).join('')}</ul>
    <h3>새 기간</h3>
    <div class="row add"><label>시작 월<input type="month" id="ph-m" placeholder="2027-01" value="${ym}"></label><label>끝 월 (한 달이면 비워)<input type="month" id="ph-m2" placeholder="2027-02"></label><button type="button" id="ph-addm" class="main">월로 추가</button></div>
    <div class="row add"><button type="button" id="ph-add">월 없이 이름만 정해서 추가</button></div>
    <p id="ph-err" class="err" role="alert"></p>
    <div class="row end"><button class="main" value="ok">완료</button></div>`;
}
const freeColor = () => { const used = new Set(S.phases.map(p => p.color)); return [0, 1, 2, 3, 4, 5, 6, 7].find(c => !used.has(c)) ?? S.phases.length % 8; };
$('phmgr').onclick = () => { phRender(); $('phdlg').showModal(); };
$('phform').addEventListener('change', e => {
  const p = S.phases.find(x => x.id === e.target.closest('[data-id]')?.dataset.id), a = e.target.dataset.a;
  if (!p) return;
  if (a === 'phname') p.name = e.target.value.trim().slice(0, 30) || p.name;
  if (a === 'phend') p.end = isDate(e.target.value) ? e.target.value : null;
  if (a === 'phfrom' || a === 'phto') {
    const v = e.target.value;
    if (!isYm(v)) { if (!v) { delete p.from; delete p.to; } commit(); phRender(); return; }
    let from = a === 'phfrom' ? v : p.from || v, to = a === 'phto' ? v : p.to || v;
    if (to < from) [from, to] = a === 'phfrom' ? [from, from] : [to, to];
    const auto = AUTO.test(p.name) || !p.name;
    Object.assign(p, { from, to, end: monthEnd(to) });
    if (auto) p.name = monthLabel(from, to);
    commit(); phRender(); $('phform').querySelector(`[data-id="${p.id}"] [data-a=${a}]`)?.focus(); return;
  }
  if (a === 'phcolor') { p.color = +e.target.value; e.target.closest('li').querySelector('.sw').style.setProperty('--c', `var(--p${p.color})`); }
  commit();
});
$('phform').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $('ph-err').textContent = '';
  if (b.id === 'ph-addm') {
    const ym = $('ph-m').value, ym2 = $('ph-m2').value || ym;
    if (!isYm(ym) || !isYm(ym2)) { $('ph-err').textContent = '월을 2027-01처럼 골라줘.'; return; }
    const p = monthPhase(ym, ym2, freeColor());
    if (S.phases.some(x => x.id === p.id)) { $('ph-err').textContent = `${p.name}은 이미 있어.`; return; }
    const at = S.phases.findIndex(x => x.end && x.end > p.end);
    S.phases.splice(at < 0 ? S.phases.length : at, 0, p);
    commit(); phRender(); return;
  }
  if (b.id === 'ph-add') {
    S.phases.push({ id: uid('p'), name: '새 기간', end: null, color: freeColor() });
    commit(); phRender();
    const inp = $('phform').querySelector('li:last-child [data-a=phname]'); inp.focus(); inp.select(); return;
  }
  const li = b.closest('[data-id]'); if (!li) return;
  const k = S.phases.findIndex(x => x.id === li.dataset.id), a = b.dataset.a;
  if (a === 'phup' || a === 'phdown') {
    const j = a === 'phup' ? k - 1 : k + 1;
    [S.phases[k], S.phases[j]] = [S.phases[j], S.phases[k]];
    commit(); phRender(); $('phform').querySelector(`[data-id="${li.dataset.id}"] [data-a=${a}]`)?.focus(); return;
  }
  if (a === 'phdel' && S.phases.length > 1) {
    const p = S.phases[k], to = S.phases[k - 1] || S.phases[k + 1], n = S.items.filter(i => i.phase === p.id).length;
    undoable(`${p.name} 삭제함.` + (n ? ` 안에 있던 ${n}개는 ${to.name}으로 옮겼어.` : ''), () => {
      S.items.forEach(i => { if (i.phase === p.id) i.phase = to.id; });
      S.inc.forEach(x => { if (x.phase === p.id) x.phase = to.id; });
      S.phases.splice(k, 1);
    });
    phRender();
  }
});

$('reset').onclick = () => undoable('처음 상태로 돌림.', () => { S = fresh(); });

// 체크 항목 관리
$('taglist').addEventListener('change', e => {
  const t = S.tags.find(x => x.id === e.target.closest('[data-id]')?.dataset.id);
  if (t && e.target.dataset.a === 'tagname') { t.name = e.target.value.trim().slice(0, 20) || t.name; commit(); }
});
$('taglist').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const id = b.closest('[data-id]').dataset.id, k = S.tags.findIndex(x => x.id === id), a = b.dataset.a;
  if (a === 'tagup' || a === 'tagdown') { const j = a === 'tagup' ? k - 1 : k + 1; [S.tags[k], S.tags[j]] = [S.tags[j], S.tags[k]]; commit(); $('taglist').querySelector(`[data-id="${id}"] [data-a=${a}]`)?.focus(); }
  if (a === 'tagdel') { const t = S.tags[k]; undoable(`"${t.name}" 항목 삭제함.`, () => { S.tags.splice(k, 1); S.items.forEach(i => { i.tags = i.tags.filter(x => x !== id); }); }); }
});
$('tagform').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('tag-new').value.trim().slice(0, 20); if (!name) return;
  S.tags.push({ id: uid('t'), name }); $('tag-new').value = ''; commit();
});

// 스타포스 기대 비용
let sfItem, sfLast;
function sfDialog(i) {
  sfItem = i; sfLast = null;
  const o = i.sfo ?? { lv: i.lv || 200, cur: i.cur ?? i.eq?.star ?? 0, to: i.star, shine: true, guard: false, spare: 0 };
  $('sform').innerHTML = `<h2>${esc(i.name)} 강화 비용</h2>
    <div class="three"><label>착용 레벨<input id="s-lv" type="number" inputmode="numeric" min="0" max="300" value="${o.lv}"></label>
    <label>현재 성<input id="s-cur" type="number" inputmode="numeric" min="0" max="24" value="${o.cur}"></label>
    <label>목표 성<input id="s-to" type="number" inputmode="numeric" min="1" max="25" value="${o.to}"></label></div>
    <label>스페어(노작) 가격 (억 단위, 예: 50)<input id="s-spare" type="number" inputmode="decimal" min="0" step="any" value="${o.spare || ''}" placeholder="0"></label>
    <div><label class="ck"><input id="s-shine" type="checkbox" ${o.shine ? 'checked' : ''}>샤이닝 스타포스 (비용 30% 할인, 21성 이하 파괴 30% 감소)</label>
    <label class="ck"><input id="s-guard" type="checkbox" ${o.guard ? 'checked' : ''}>15~17성 파괴 방지 (비용 +200%)</label></div>
    <p class="note">파괴되면 스페어 1개로 12성 복구한다고 보고 2만 번 돌려본 결과야. 흔적 복구(파괴 직전 성으로 복구)와 할인 쿠폰, 5·10·15성 100% 이벤트는 안 넣었어.</p>
    <div id="s-out" aria-live="polite"></div>
    <div class="row end">${i.sfc != null ? '<button type="button" id="s-rm" class="del">목표 금액에서 빼기</button>' : ''}<button type="button" id="s-x">닫기</button><button type="button" id="s-run">계산</button><button class="main" id="s-ok" value="ok" disabled>목표 금액에 더하기</button></div>`;
  $('s-x').onclick = () => $('sdlg').close();
  $('s-run').onclick = sfRun;
  if ($('s-rm')) $('s-rm').onclick = () => { $('sdlg').close(); i.sfc = null; commit(); };
  $('sdlg').showModal();
  sfRun();
}
function sfRun() {
  const lv = num($('s-lv').value) ?? 0, cur = Math.round(num($('s-cur').value) ?? 0), to = Math.round(num($('s-to').value) ?? 0);
  const out = $('s-out'), max = lv >= 138 ? 25 : lv >= 128 ? 20 : lv >= 118 ? 15 : lv >= 108 ? 10 : lv >= 95 ? 8 : 5;
  if (!lv || to <= cur || to > max) { out.innerHTML = `<p class="err">${!lv ? '착용 레벨을 넣어줘.' : to > max ? `이 레벨은 ${max}성까지만 계산돼.` : '목표 성이 현재 성보다 높아야 해.'}</p>`; $('s-ok').disabled = true; return; }
  const o = { lv, cur, to, shine: $('s-shine').checked, guard: $('s-guard').checked, spare: eokFix(num($('s-spare').value)) ?? 0 };
  if ((num($('s-spare').value) ?? 0) >= 1e4) $('s-spare').value = o.spare;
  out.innerHTML = '<p class="note">계산 중…</p>';
  setTimeout(() => {
    const r = sfSim({ ...o, n: to > 22 ? 5000 : 20000 }), eok = x => x / 1e8, sp = r.des * o.spare;
    sfLast = { o, v: r1(eok(r.avg) + sp) };
    out.innerHTML = `<div class="res"><div><span>평균</span><b>${fmt(eok(r.avg))}</b></div><div><span>절반은 이 안에서 끝남</span><b>${fmt(eok(r.mid))}</b></div><div><span>운 나쁘면 (10명 중 1명)</span><b>${fmt(eok(r.p90))}</b></div><div><span>평균 파괴</span><b>${r1(r.des)}번</b></div><div><span>한 번도 안 터질 확률</span><b>${Math.round(r.clean * 100)}%</b></div><div><span>평균 시도</span><b>${Math.round(r.tries)}번</b></div></div>
      <p>${o.spare ? `스페어 ${r1(r.des)}개 값 ${fmt(sp)} 포함해서 평균 <b>${fmt(sfLast.v)}</b>.` : '스페어 가격을 넣으면 파괴 비용까지 합쳐줘.'}</p>`;
    $('s-ok').disabled = false;
  }, 30);
}
$('sform').addEventListener('submit', () => { if (!sfLast) return; sfItem.sfc = sfLast.v; sfItem.sfo = sfLast.o; sfItem.cur = sfLast.o.cur; commit(); });

// 메소 기록
$('lg-d').value = today();
$('logform').addEventListener('submit', e => {
  e.preventDefault();
  const d = $('lg-d').value, m = num($('lg-m').value);
  if (!isDate(d) || m == null) return;
  const l = S.log.find(x => x.d === d);
  if (l) l.m = m; else { S.log.push({ d, m }); S.log.sort((a, b) => a.d < b.d ? -1 : 1); }
  if (d === today()) S.meso = m;
  $('lg-m').value = ''; commit();
});
$('loglist').addEventListener('click', e => {
  const b = e.target.closest('[data-a=logdel]'); if (!b) return;
  const d = b.closest('[data-d]').dataset.d;
  undoable(`${d} 기록 삭제함.`, () => { S.log = S.log.filter(l => l.d !== d); S.spend = S.spend.filter(s => s.d !== d); });
});

// 들어올 메소
$('incadd').onclick = () => { S.inc.push({ id: uid('n'), name: '', amt: null, phase: S.phases[0].id, done: false }); commit(); $('inclist').lastElementChild?.querySelector('[data-a=incname]')?.focus(); };
$('inclist').addEventListener('input', e => {
  const x = S.inc.find(n => n.id === e.target.closest('[data-id]')?.dataset.id), a = e.target.dataset.a;
  if (!x) return;
  if (a === 'incname') x.name = e.target.value.slice(0, 40);
  if (a === 'incamt') x.amt = num(e.target.value);
  if (a === 'incname' || a === 'incamt') { save(); top(); heads(); }
});
$('inclist').addEventListener('change', e => {
  const x = S.inc.find(n => n.id === e.target.closest('[data-id]')?.dataset.id), a = e.target.dataset.a;
  if (!x) return;
  if (a === 'incphase') { x.phase = validPhase(e.target.value); commit(); }
  if (a === 'incdone') {
    x.done = e.target.checked; commit();
    if (x.done && x.amt) toast(`${x.name || '들어올 메소'} 받음.`, `보유 메소에 ${fmt(x.amt)} 더하기`, () => { setMeso(S.meso + x.amt); S.spend.push({ d: today(), a: -x.amt }); commit(); });
  }
});
$('inclist').addEventListener('click', e => {
  const b = e.target.closest('[data-a=incdel]'); if (!b) return;
  const id = b.closest('[data-id]').dataset.id;
  undoable('삭제함.', () => { S.inc = S.inc.filter(n => n.id !== id); });
});

// 강화 이벤트
$('ev-t').innerHTML = EVENT_TYPES.map(t => `<option>${t}</option>`).join('');
$('ev-d').value = today();
$('evform').addEventListener('submit', e => {
  e.preventDefault();
  if (!isDate($('ev-d').value)) return;
  S.events.push({ id: uid('e'), d: $('ev-d').value, t: $('ev-t').value, memo: $('ev-m').value.trim().slice(0, 60) });
  $('ev-m').value = ''; commit();
});
$('evlist').addEventListener('click', e => {
  const b = e.target.closest('[data-a=evdel]'); if (!b) return;
  const id = b.closest('[data-id]').dataset.id;
  undoable('일정 삭제함.', () => { S.events = S.events.filter(x => x.id !== id); });
});

// 넥슨 오픈 API
try { $('api-key').value = localStorage.getItem(KEYAPI) || ''; } catch {}
$('api-main').innerHTML = `<option value="">자동 (가장 높은 스탯)</option>` + MAINS.map(m => `<option>${m}</option>`).join('');
$('api-main').onchange = e => { S.main = MAINS.includes(e.target.value) ? e.target.value : ''; commit(); };
const API = 'https://open.api.nexon.com/maplestory/v1/';
async function nx(path, key, again) {
  let res;
  try { res = await fetch(API + path, { headers: { 'x-nxopen-api-key': key } }); }
  catch { throw new Error('넥슨 서버에 연결하지 못했어. Claude 안에서 열었다면 외부 연결이 막혀 있어서 그래. 폴더의 index.html이나 GitHub Pages 주소로 열어서 해줘.'); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const c = j?.error?.name || '';
    // 개발용 키는 1초에 5번까지라 잠깐 쉬고 한 번만 다시 시도
    if (c === 'OPENAPI00007' && !again) { await new Promise(r => setTimeout(r, 1200)); return nx(path, key, true); }
    throw new Error(c === 'OPENAPI00005' ? 'API 키가 틀렸어. 키를 다시 복사해 넣어줘.' : c === 'OPENAPI00007' ? '호출 한도를 넘었어. 잠시 뒤에 다시 해줘.' : c === 'OPENAPI00003' || c === 'OPENAPI00004' ? '캐릭터를 못 찾았어. 이름을 확인해줘.' : `넥슨 API 오류 (${res.status} ${esc(c)}).`);
  }
  return j;
}
$('apiform').addEventListener('submit', e => {
  e.preventDefault();
  const key = $('api-key').value.trim(), name = $('api-name').value.trim();
  if (!key || !name) return;
  try { localStorage.setItem(KEYAPI, key); } catch {}
  apiLoad(key, name);
});
// 내 장비 탭. 저장된 키가 없을 때만 키 칸을 보여준다
const hasKey = () => { try { return !!localStorage.getItem(KEYAPI); } catch { return false; } };
$('g-keyl').hidden = hasKey();
$('gearform').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('g-name').value.trim(), key = ($('g-keyl').hidden ? $('api-key').value : $('g-key').value).trim();
  if (!key) { $('g-keyl').hidden = false; $('g-key').focus(); $('gearstat').textContent = 'API 키를 넣어줘.'; return; }
  if (!name) { $('g-name').focus(); return; }
  try { localStorage.setItem(KEYAPI, key); } catch {}
  $('api-key').value = key; $('g-key').value = ''; $('g-keyl').hidden = true;
  apiLoad(key, name);
});
$('gearbox').addEventListener('click', e => {
  const b = e.target.closest('[data-g]'); if (!b) return;
  gearTab = +b.dataset.g; renderGear(); $('gearbox').querySelector(`[data-g="${gearTab}"]`)?.focus();
});
// 아이콘을 못 불러오면(Claude 안에서는 외부 이미지가 막힘) 빈 칸으로 둔다
$('gearbox').addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
// 로드맵 탭의 "API 갱신": 저장된 키와 캐릭터 이름으로 다시 불러온다
$('apisync').onclick = () => {
  let key = ''; try { key = localStorage.getItem(KEYAPI) || ''; } catch {}
  if (!key || !S.api.name) { location.hash = '#api'; toast('넥슨 API 탭에서 API 키랑 캐릭터 이름부터 넣어줘.'); $(key ? 'api-name' : 'api-key').focus(); return; }
  apiLoad(key, S.api.name, true);
};
async function apiLoad(key, name, quick) {
  const st = $('apistat'), go = $('api-go'), sb = $('apisync'), gb = $('g-go'), gs = $('gearstat');
  go.disabled = sb.disabled = gb.disabled = true; st.textContent = gs.textContent = '불러오는 중…'; sb.textContent = '불러오는 중…';
  try {
    const { ocid } = await nx('id?character_name=' + encodeURIComponent(name), key);
    if (!ocid) throw new Error('캐릭터를 못 찾았어. 이름을 확인해줘.');
    const q = 'ocid=' + encodeURIComponent(ocid);
    const [eq, sym] = await Promise.all([nx('character/item-equipment?' + q, key), nx('character/symbol-equipment?' + q, key)]);
    // 내 장비 탭에만 쓰는 정보라 실패해도 장비는 그대로 불러온다
    const more = [];
    for (const u of ['basic', 'stat', 'set-effect']) more.push(await nx(`character/${u}?${q}`, key).catch(() => null));
    const old = clone(S), at = kst().slice(0, 16).replace('T', ' ');
    const gear = Array.isArray(eq?.item_equipment) ? eq.item_equipment : [];
    const found = [], done = [];
    for (const i of S.items) {
      if (i.kind !== 'gear' || !i.match) continue;
      const m = i.match.startsWith('slot:') ? gear.filter(g => g.item_equipment_slot === i.match.slice(5) || g.item_equipment_part === i.match.slice(5)) : gear.filter(g => String(g.item_name ?? '').includes(i.match));
      if (!m.length) { delete i.eq; continue; }
      const g = m.sort((a, b) => (+b.starforce || 0) - (+a.starforce || 0))[0], s = +g.starforce || 0;
      i.eq = { star: s, name: str(g.item_name, 40), grade: str(g.potential_option_grade, 10), lines: [g.potential_option_1, g.potential_option_2, g.potential_option_3].filter(Boolean).map(x => str(x, 40)), add: str(g.additional_potential_option_grade, 10), alines: [g.additional_potential_option_1, g.additional_potential_option_2, g.additional_potential_option_3].filter(Boolean).map(x => str(x, 40)), opt: g.item_add_option && typeof g.item_add_option === 'object' ? Object.fromEntries(['str', 'dex', 'int', 'luk', 'max_hp', 'attack_power', 'magic_power', 'boss_damage', 'damage', 'all_stat'].map(k => [k, String(+g.item_add_option[k] || 0)])) : null, at };
      i.cur = s; found.push(i.name);
      const spOk = specCheck(i).every(x => x.ok !== false), hasSpec = !specEmpty(i.spec);
      const ok = spOk && (i.star ? s >= i.star : hasSpec || (!i.sf && !i.opts));
      if (ok && !i.done) { i.done = true; done.push(i.name); }
    }
    const syms = Array.isArray(sym?.symbol) ? sym.symbol : [];
    let symN = 0;
    for (const it of S.items.filter(i => i.kind === 'sym')) {
      SYM.names.forEach((n, r) => {
        const s = syms.find(x => String(x.symbol_name ?? '').includes(n));
        if (!s) return;
        symN++;
        it.sym.lv[r] = Math.min(20, Math.max(1, +s.symbol_level || 1));
        it.sym.g[r] = Math.max(0, +s.symbol_growth_count || 0);
      });
      it.price = it.base = Math.round(symLeft(it.sym).meso * 100) / 100;
      if (it.sym.lv.every(l => l >= 20) && !it.done) { it.done = true; done.push(it.name); }
    }
    S.gear = gearFrom(eq, ...more, name, at); gearTab = 0;
    S.api = { name, at };
    commit();
    st.textContent = `불러옴 (${at}). 장비 ${found.length}개, 아케인심볼 ${symN}개 확인.` + (done.length ? ` 완료 처리: ${done.join(', ')}.` : '');
    gs.textContent = '';
    if (done.length) toast(`API 갱신함. ${done.length}개 완료 처리: ${done.join(', ')}.`, '되돌리기', () => { S = old; commit(); });
    else if (quick) toast(`API 갱신함. 장비 ${found.length}개, 심볼 ${symN}개 확인.`);
  } catch (err) {
    st.textContent = gs.textContent = err.message || '불러오지 못했어.';
    if (quick) toast(err.message || 'API를 불러오지 못했어.');
  } finally { go.disabled = sb.disabled = gb.disabled = false; sb.textContent = 'API 갱신'; sb.title = S.api.at ? `마지막 갱신 ${S.api.at}` : ''; }
}

// 백업
$('copy').onclick = async () => {
  const t = JSON.stringify(S);
  try { await navigator.clipboard.writeText(t); toast('백업 복사함. 메모장 같은 데 붙여넣어 둬.'); }
  catch { $('ptext').value = t; $('perr').textContent = '자동 복사가 막혔어. 위 내용을 직접 복사해.'; $('pdlg').showModal(); $('ptext').select(); }
};
$('paste').onclick = () => { $('ptext').value = ''; $('perr').textContent = ''; $('pdlg').showModal(); };
$('pok').onclick = e => {
  e.preventDefault();
  try { const n = clean(JSON.parse($('ptext').value)); $('pdlg').close(); undoable('백업 불러옴.', () => { S = n; }); }
  catch { $('perr').textContent = '백업 내용이 아니야. 복사한 전체를 그대로 붙여넣어.'; }
};
addEventListener('storage', e => { if (e.key === KEY && e.newValue) try { S = clean(JSON.parse(e.newValue)); render(); } catch {} });

// 기기 동기화: Claude에서 열었을 때만. 내 계정 전용 문서에 저장하고, 더 최근 것이 이긴다
var sync = { ready: false, ref: null, busy: false, again: false, push() {} };
const syncStat = t => { $('syncstat').textContent = t; };
syncStat('이 페이지에선 기기 간 자동 동기화가 안 돼. 다른 기기로 옮길 땐 백업 복사 후 붙여넣기 해줘. Claude에서 열면 같은 계정끼리 자동으로 맞춰져.');
sync.push = () => {
  if (!sync.ready) return;
  clearTimeout(sync.tm);
  sync.tm = setTimeout(async () => {
    if (sync.busy) { sync.again = true; return; }
    sync.busy = true;
    try { await sync.ref.set({ t: S.t, s: JSON.stringify(S) }); syncStat(`동기화됨. 같은 Claude 계정으로 여는 기기끼리 자동으로 맞춰져. (${kst().slice(11, 16)})`); }
    catch { syncStat('동기화 저장에 실패했어. 이 기기에는 저장돼 있어.'); }
    sync.busy = false;
    if (sync.again) { sync.again = false; sync.push(); }
  }, 800);
};
(async () => {
  const c = window.claude;
  if (!c?.use) return;
  const [db, user] = await Promise.all([c.use('db'), c.use('user')]).catch(() => []);
  if (!db || !user) return;
  const me = await user.id?.().catch(() => null);
  if (!me) return;
  syncStat('동기화 연결 중…');
  const wait = setTimeout(() => { if (!sync.ready) syncStat('동기화 서버가 응답하지 않아. 이 기기에는 저장돼 있어.'); }, 10000);
  sync.ref = db.doc(`data/users/${me}/main`);
  sync.ref.onSnapshot(snap => {
    if (snap.metadata?.fromCache) return;
    clearTimeout(wait);
    const first = !sync.ready;
    sync.ready = true;
    const r = snap.exists ? snap.data() : null;
    if (r?.s && (r.t || 0) > (S.t || 0)) {
      try { S = clean(JSON.parse(r.s)); S.t = r.t; saveLocal(); render(); syncStat('다른 기기에서 바꾼 내용을 가져왔어.'); } catch {}
    } else if (!r || (S.t || 0) > (r.t || 0)) sync.push();
    else if (first) syncStat('동기화됨. 같은 Claude 계정으로 여는 기기끼리 자동으로 맞춰져.');
  }, () => { clearTimeout(wait); syncStat('동기화에 연결하지 못했어. 이 기기에는 저장돼 있어.'); });
})();

// 탭: 한 번에 한 섹션만 보여준다. 주소 끝의 #이름으로 열 탭을 기억한다
const TABS = [...document.querySelectorAll('section.tab')].map(s => s.id);
function showTab(scroll) {
  const id = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : TABS[0];
  for (const t of TABS) $(t).hidden = t !== id;
  for (const a of $('tabs').querySelectorAll('a')) a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + id) || a.removeAttribute('aria-current');
  const cur = $('tabs').querySelector('[aria-current]');
  cur?.setAttribute('aria-current', 'page');
  if (cur) $('tabs').scrollLeft = Math.max(0, cur.offsetLeft - ($('tabs').clientWidth - cur.offsetWidth) / 2);
  const nav = $('tabs'), y = nav.getBoundingClientRect().top + scrollY;
  if (scroll && scrollY > y) scrollTo({ top: y });
}
$('tabs').addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  e.preventDefault();
  history.replaceState(null, '', a.getAttribute('href'));
  showTab(true);
});
addEventListener('hashchange', () => showTab(true));
showTab(false);
render();
}
