'use strict';
// ====================================================================
// hand pick / octave shift / sound wiring
// ====================================================================
function applyShift(k) {
  k = Math.max(-4, Math.min(4, k));
  octShift = k; $('octV').textContent = (k > 0 ? '+' : '') + k;
  let folded = 0;                                   // notes that would leave the keyboard wrap by an octave
  score.notes.forEach(n => {
    let m = n.m0 + 12 * k;
    while (m < 21) { m += 12; folded++; }
    while (m > 108) { m -= 12; folded++; }
    n.midi = m;
  });
  score.lo = Math.min(...score.notes.map(n => n.midi)); score.hi = Math.max(...score.notes.map(n => n.midi));
  buildKeyboard(); resizeCanvases(); sizeAnalyser(); fingerAll(score); buildSteps(); handSig = '';
  resetRange(); drawOverviewBase(); preloadSamples();
  $('fb').textContent = folded ? `${folded} notes moved an octave to stay on the keyboard` : '';
}
$('octDn').onclick = () => applyShift(octShift - 1);
$('octUp').onclick = () => applyShift(octShift + 1);
$('handSel').onchange = $('otherSel').onchange = () => {
  handPick = $('handSel').value; otherPick = $('otherSel').value;
  buildSteps(); resetRange(); drawOverviewBase();
};
$('inst').onchange = () => { preloadSamples(); tone(60, 0.7); };

