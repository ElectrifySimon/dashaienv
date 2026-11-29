/* DashAI calculator.
 *
 * Indexed to the 2024 portfolio = 100, the same basis as Table 4 of
 * Desroches et al. (2026). Every coefficient below is a published ratio:
 *
 *   reference point      Intermediate scenario, energy index 755 (Table 4)
 *   GenAI multiplier     2.55 at 47 per cent CAGR, solved from the ratio of the
 *                        High adoption row to the Intermediate row (2440 / 755)
 *                        after removing the agentic component
 *   agentic multiplier   quadratic through the five published agent CAGR points
 *                        in Table 5 (25, 35, 45, 55, 65)
 *   model size, output   unit elasticity, Table 5 (+10 per cent gives +10 per cent)
 *   hardware efficiency  4.4 / h, since the offset rows hold hardware at 4.4
 *   PUE                  linear against 1.15
 *   criteria ratios      GHG, water and primary energy as fixed fractions of
 *                        energy, solved from the Intermediate row
 *   resources            embodied, so it tracks scale and hardware volume and
 *                        does not fall with power efficiency (Table 3: 88.9 per
 *                        cent of resource depletion is embodied)
 */
(function (root) {
  var REF = { energy: 755, ghg: 576, water: 650, pe: 573, res: 732 };
  var GEN_ANCHOR = 47, GEN_FACTOR = 2.55;
  var AGENT_POINTS = [[25, 512], [35, 612], [45, 755], [55, 958], [65, 1237]];
  var RATIO = { ghg: 0.763, water: 0.861, pe: 0.759, res: 0.969 };
  var REF_PUE = 1.15, REF_HW = 4.4, REF_GRID = 0.41;

  // Least squares quadratic through the agent points, evaluated as a multiplier
  // on the value at 45 per cent.
  function quadFit(points) {
    var n = points.length, sx = 0, sx2 = 0, sx3 = 0, sx4 = 0, sy = 0, sxy = 0, sx2y = 0;
    points.forEach(function (p) {
      var x = p[0], y = p[1];
      sx += x; sx2 += x * x; sx3 += x * x * x; sx4 += x * x * x * x;
      sy += y; sxy += x * y; sx2y += x * x * y;
    });
    // normal equations for y = a + b x + c x^2
    var m = [[n, sx, sx2, sy], [sx, sx2, sx3, sxy], [sx2, sx3, sx4, sx2y]];
    for (var i = 0; i < 3; i++) {
      var piv = m[i][i];
      for (var j = i; j < 4; j++) m[i][j] /= piv;
      for (var k = 0; k < 3; k++) {
        if (k === i) continue;
        var f = m[k][i];
        for (var l = i; l < 4; l++) m[k][l] -= f * m[i][l];
      }
    }
    return [m[0][3], m[1][3], m[2][3]];
  }

  var coef = quadFit(AGENT_POINTS);
  function agentCurve(x) { return coef[0] + coef[1] * x + coef[2] * x * x; }
  var agentAt45 = agentCurve(45);

  function compute(inp) {
    var gen = inp.gen, agent = inp.agent, size = inp.size, tokens = inp.tokens;
    var hw = inp.hw, pue = inp.pue, grid = inp.grid;
    var genM = Math.pow(GEN_FACTOR, (gen - 40) / (GEN_ANCHOR - 40));
    var agentM = agentCurve(agent) / agentAt45;
    var sizeM = 1 + size / 100;
    var tokM = 1 + tokens / 100;
    var scale = genM * agentM * sizeM * tokM;
    var eff = (REF_HW / hw) * (pue / REF_PUE);
    var energy = REF.energy * scale * eff;
    var hwRel = Math.pow(REF_HW / hw, 1.0);
    return {
      energy: energy,
      ghg: energy * RATIO.ghg * (grid / REF_GRID),
      // Water and primary energy fall slightly faster than energy as hardware
      // efficiency improves. Exponents fitted to the two breakthrough rows.
      water: energy * RATIO.water * Math.pow(hwRel, 0.09),
      pe: energy * RATIO.pe * Math.pow(hwRel, 0.15),
      // Resources are 88.9 per cent embodied, so they follow hardware volume as
      // well as scale. The 1.10 exponent is fitted to the two efficiency
      // breakthrough rows of Table 4 (30 to 25 and 402 to 325).
      res: REF.res * scale * Math.pow(hwRel, 1.10)
    };
  }

  var DEFAULTS = { gen: 40, agent: 45, size: 0, tokens: 0, hw: 4.4, pue: 1.15, grid: 0.41 };

  var PRESETS = [
    { key: 'inter', name: 'Intermediate', gen: 40, agent: 45, size: 0, tokens: 0, hw: 4.4, pue: 1.15, grid: 0.41 },
    { key: 'high', name: 'High adoption', gen: 47, agent: 55, size: 0, tokens: 0, hw: 4.4, pue: 1.15, grid: 0.41 },
    { key: 'steady', name: 'Steady ascent', gen: 38.52, agent: 40, size: 0, tokens: 0, hw: 4.4, pue: 1.15, grid: 0.41 },
    { key: 'limited', name: 'Limited growth', gen: 32, agent: 35, size: 0, tokens: 0, hw: 30.46, pue: 1.15, grid: 0.30 },
    { key: 'tech', name: 'Technological breakthrough', gen: 47, agent: 55, size: 0, tokens: 0, hw: 26.92, pue: 1.15, grid: 0.30 }
  ];

  function grade(kwh) {
    var t = [1e-8, 1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2];
    var g = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    for (var i = 0; i < t.length; i++) if (kwh < t[i]) return g[i];
    return 'H';
  }

  var api = { compute: compute, presets: PRESETS, defaults: DEFAULTS, grade: grade, ref: REF, ratio: RATIO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DASHAI_MODEL = api;
})(typeof window !== 'undefined' ? window : globalThis);
