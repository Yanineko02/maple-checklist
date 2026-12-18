// 스타포스 확률·비용 (2025년 3월 개편 이후, 스타캐치 기본 적용 확률). 인덱스 = 현재 성
const SF = {
  ps: [.9975, .945, .8925, .8925, .84, .7875, .735, .6825, .63, .5775, .525, .4725, .42, .3675, .315, .315, .315, .1575, .1575, .1575, .315, .1575, .1575, .105, .105, .105, .0735, .0525, .0315, .0105],
  pd: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .02055, .02055, .0674, .0674, .08425, .10275, .126375, .1685, .179, .179, .179, .1853, .1895, .1937, .1979],
  den: { 10: 571, 11: 314, 12: 214, 13: 157, 14: 107, 15: 200, 16: 200, 17: 150, 18: 70, 19: 45, 20: 200, 21: 125 },
};
// 1회 강화 비용(메소). L은 착용 레벨을 10 단위로 내린 값
function sfCost(L, s) {
  const c = s < 10 ? 1000 + L ** 3 * (s + 1) / 36 : 1000 + L ** 3 * Math.pow(s + 1, 2.7) / (SF.den[s] || 200);
  return Math.round(c / 100) * 100;
}
// 몬테카를로. 파괴되면 스페어 1개로 12성 복구한다고 본다
// o: { lv, cur, to, shine(샤타), guard(15~17 파괴방지), n, costMul, desMul }
function sfSim(o) {
  const L = Math.floor(o.lv / 10) * 10, to = o.to, n = o.n || 20000;
  const cm = o.costMul ?? (o.shine ? .7 : 1), dm = o.desMul ?? (o.shine ? .7 : 1);
  const C = [], P = [], D = [];
  for (let s = 0; s < to; s++) {
    const base = sfCost(L, s), g = o.guard && s >= 15 && s <= 17;
    C[s] = base * cm + (g ? base * 2 : 0);
    P[s] = SF.ps[s];
    D[s] = g ? 0 : SF.pd[s] * (s <= 21 ? dm : 1);
  }
  const cost = new Float64Array(n);
  let des = 0, clean = 0, tries = 0;
  for (let t = 0; t < n; t++) {
    let s = o.cur, c = 0, d = 0, k = 0;
    while (s < to && k < 2e5) {
      k++; c += C[s];
      const r = Math.random();
      if (r < P[s]) s++;
      else if (r < P[s] + D[s]) { d++; s = 12; }
    }
    cost[t] = c; des += d; tries += k; if (!d) clean++;
  }
  cost.sort();
  return { avg: cost.reduce((a, b) => a + b, 0) / n, mid: cost[n >> 1], p90: cost[Math.floor(n * .9)], des: des / n, clean: clean / n, tries: tries / n };
}
if (typeof module !== 'undefined') module.exports = { sfSim, sfCost };
