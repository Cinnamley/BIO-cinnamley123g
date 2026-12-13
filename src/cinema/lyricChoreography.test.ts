import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIO_SHATTER_PIECE_SPECS,
  computeDecoPhaseState,
  computeJizuraRulePlayhead,
  computeJizuraSwipeBar,
  computeJizuraTokenPose,
  computeLyricPhaseEnvelope,
  computeLyricScratchBounds,
  computeWireframeShockwave,
  getLyricPalette,
  pickChoreographyStyle,
  splitLyricKineticTokens,
  type LyricHoldStyle,
  type LyricInStyle,
  type LyricOutStyle,
} from './lyricChoreography';
import {
  CAROUSEL_VI_TRANSLATIONS,
  FINALE_VI_TRANSLATIONS,
  classifySpecialLyricWord,
  getSubtitleTranslation,
  tokenizeSpecialSubtitleText,
} from './subtitleTranslations';

test('computeLyricPhaseEnvelope cleanly transitions inactive -> in -> hold -> out -> inactive', () => {
  const base = {
    start: 10,
    inDur: 0.4,
    outStart: 12.0,
    outDur: 0.5,
    dur: 2.0,
    phase: 0.8,
    act: 2 as const,
    weight: 2,
    isThai: true,
    bass: 0.35,
    exitAngle: 0.4,
    baseAlpha: 1,
    inStyle: 'silk-rise' as const,
    holdStyle: 'serene-float' as const,
    outStyle: 'vapor-lift' as const,
  };

  const before = computeLyricPhaseEnvelope({ ...base, nowSec: 9.9 });
  assert.equal(before.phaseName, 'inactive');
  assert.equal(before.active, false);
  assert.equal(before.alpha, 0);

  const inEarly = computeLyricPhaseEnvelope({ ...base, nowSec: 10.08 });
  const inLate = computeLyricPhaseEnvelope({ ...base, nowSec: 10.35 });
  assert.equal(inEarly.phaseName, 'in');
  assert.equal(inLate.phaseName, 'in');
  assert.ok(inLate.alpha > inEarly.alpha, 'Alpha should rise monotonically during IN');
  assert.ok(inEarly.offsetY > inLate.offsetY, 'Text should glide upward smoothly toward rest during IN');

  const holdMid = computeLyricPhaseEnvelope({ ...base, nowSec: 11.1 });
  assert.equal(holdMid.phaseName, 'hold');
  assert.equal(holdMid.active, true);
  assert.ok(holdMid.alpha > 0.95, 'Full visibility during HOLD');
  assert.ok(holdMid.underlineProgress > 0.95, 'Underline DECO fully drawn in HOLD');
  assert.ok(holdMid.bracketReveal > 0.95, 'Corner brackets fully open in HOLD');
  assert.ok(holdMid.vocalSweep > 0.35 && holdMid.vocalSweep < 0.8, 'Vocal sweep progresses smoothly across HOLD');
  assert.ok(Math.abs(holdMid.offsetY) < 6, 'HOLD buoyancy remains serene with zero shake');

  const outMid = computeLyricPhaseEnvelope({ ...base, nowSec: 12.25 });
  assert.equal(outMid.phaseName, 'out');
  assert.ok(outMid.alpha < holdMid.alpha && outMid.alpha > 0, 'Alpha dissolves smoothly during OUT');
  assert.ok(outMid.scaleX > 1, 'Graceful slight vapor expansion on OUT');
  assert.ok(outMid.underlineProgress < holdMid.underlineProgress, 'Underline retracts smoothly on OUT');

  const after = computeLyricPhaseEnvelope({ ...base, nowSec: 12.52 });
  assert.equal(after.phaseName, 'inactive');
  assert.equal(after.active, false);
  assert.equal(after.alpha, 0);
});

test('all 5 IN, 4 HOLD, and 4 OUT choreography styles remain finite, bounded, and boost special words', () => {
  const inStyles: LyricInStyle[] = [
    'silk-rise',
    'curtain-unfurl',
    'spiral-arrive',
    'petal-settle',
    'iris-bloom',
  ];
  const holdStyles: LyricHoldStyle[] = [
    'serene-float',
    'pendulum-sway',
    'zenith-breath',
    'orbital-drift',
  ];
  const outStyles: LyricOutStyle[] = [
    'vapor-lift',
    'petal-drift',
    'velvet-expand',
    'eclipse-recede',
  ];

  for (const inStyle of inStyles) {
    const env = computeLyricPhaseEnvelope({
      nowSec: 10.16,
      start: 10,
      inDur: 0.4,
      outStart: 12,
      outDur: 0.5,
      dur: 2,
      phase: 1.1,
      act: 2,
      weight: 2,
      isThai: false,
      bass: 0.4,
      exitAngle: 0.6,
      baseAlpha: 1,
      inStyle,
      specialKind: 'self',
    });
    assert.equal(env.phaseName, 'in');
    assert.ok(Number.isFinite(env.offsetX) && Number.isFinite(env.offsetY));
    assert.ok(env.specialBloom > 0.35, `specialBloom should activate for self word on ${inStyle}`);
  }

  for (const holdStyle of holdStyles) {
    const env = computeLyricPhaseEnvelope({
      nowSec: 11.0,
      start: 10,
      inDur: 0.4,
      outStart: 12,
      outDur: 0.5,
      dur: 2,
      phase: 0.7,
      act: 3,
      weight: 2,
      isThai: true,
      bass: 0.5,
      exitAngle: 0.3,
      baseAlpha: 1,
      holdStyle,
      specialKind: 'self',
    });
    assert.equal(env.phaseName, 'hold');
    assert.ok(Math.abs(env.offsetX) < 12 && Math.abs(env.offsetY) < 12);
    assert.ok(env.specialBloom > 0.65, `specialBloom should peak during HOLD on ${holdStyle}`);
  }

  for (const outStyle of outStyles) {
    const env = computeLyricPhaseEnvelope({
      nowSec: 12.25,
      start: 10,
      inDur: 0.4,
      outStart: 12,
      outDur: 0.5,
      dur: 2,
      phase: 0.4,
      act: 4,
      weight: 2,
      isThai: false,
      bass: 0.4,
      exitAngle: 0.9,
      baseAlpha: 1,
      outStyle,
    });
    assert.equal(env.phaseName, 'out');
    assert.ok(env.alpha > 0 && env.alpha < 1);
    assert.ok(Number.isFinite(env.scaleX) && Number.isFinite(env.scaleY));
  }

  const pickedSelf = pickChoreographyStyle({ seedIdx: 42, act: 2, specialKind: 'self' });
  assert.equal(pickedSelf.inStyle, 'iris-bloom');
  assert.equal(pickedSelf.holdStyle, 'zenith-breath');
});

test('computeDecoPhaseState smoothly draws on IN, pulses in HOLD, animates wave/bloom, and retracts on OUT', () => {
  const early = computeDecoPhaseState(5.1, 5.0, 7.0, 0.45);
  const hold = computeDecoPhaseState(6.0, 5.0, 7.0, 0.45);
  const out = computeDecoPhaseState(7.3, 5.0, 7.0, 0.45);
  const done = computeDecoPhaseState(7.5, 5.0, 7.0, 0.45);

  assert.equal(early.active, true);
  assert.ok(hold.drawSpan > early.drawSpan);
  assert.ok(hold.alpha > 0.98);
  assert.ok(hold.holdPulse >= 0.44 && hold.holdPulse <= 1.0);
  assert.ok(hold.wavePhase > early.wavePhase);
  assert.ok(hold.bloomRingProgress > early.bloomRingProgress && hold.bloomRingProgress < 1);
  assert.ok(out.drawSpan < hold.drawSpan);
  assert.equal(done.active, false);
  assert.equal(done.alpha, 0);
});

test('classifySpecialLyricWord & tokenizeSpecialSubtitleText detect "tôi", Thai self/carousel words, and English anchors', () => {
  assert.equal(classifySpecialLyricWord('tôi'), 'self');
  assert.equal(classifySpecialLyricWord('Tôi'), 'self');
  assert.equal(classifySpecialLyricWord('หนู'), 'self');
  assert.equal(classifySpecialLyricWord('เรา'), 'self');
  assert.equal(classifySpecialLyricWord('ม้าหมุน'), 'carousel');
  assert.equal(classifySpecialLyricWord('ember'), 'emotion');
  assert.equal(classifySpecialLyricWord('stars'), 'emotion');
  assert.equal(classifySpecialLyricWord('please'), 'plea');

  const tokens = tokenizeSpecialSubtitleText(
    '“Ôi, vòng quay ngựa gỗ… xin hãy đưa tôi trở về nơi người đã rời xa.”',
  );
  assert.ok(
    tokens.some((tok) => tok.special === 'self' && tok.text.toLowerCase() === 'tôi'),
    'Vietnamese first-person "tôi" must be tagged as special kind "self"',
  );
  assert.ok(
    tokens.some((tok) => tok.special === 'carousel'),
    'Carousel phrase should be tagged as special kind "carousel"',
  );
  assert.ok(
    tokens.some((tok) => tok.special === 'plea'),
    'Plea phrase should be tagged as special kind "plea"',
  );
});

test('Vietnamese subtitle translations match cue counts and naturally contain "tôi"', () => {
  assert.equal(CAROUSEL_VI_TRANSLATIONS.length, 72);
  assert.equal(FINALE_VI_TRANSLATIONS.length, 42);
  const viLine = getSubtitleTranslation('carousel', 0, 'Wanna get on a carousel?', 'vi');
  const enLine = getSubtitleTranslation('carousel', 0, 'Wanna get on a carousel?', 'en');
  assert.match(viLine, /tôi/i);
  assert.equal(enLine, 'Wanna get on a carousel?');
});

test('getLyricPalette returns lilac-plum and rose-porcelain accents across acts', () => {
  const act1 = getLyricPalette(1, false);
  const act4 = getLyricPalette(4, true);

  assert.equal(act1.accent, '#d4a6f4');
  assert.equal(act4.accent, '#d45276');
  assert.match(act1.strokeSoft(0.5), /^rgba\(212, 166, 244,/);
  assert.match(act4.strokeAccent(0.6), /^rgba\(212, 82, 118,/);
});

test('computeLyricScratchBounds provides unclipped padding for glow shadows and elastic scale', () => {
  const smallThai = computeLyricScratchBounds(120, 18, 20);
  assert.ok(smallThai.padX >= 60, 'Small glyphs still need >= 60px horizontal pad for shadowBlur=20');
  assert.ok(smallThai.padY >= 56, 'Small glyphs still need >= 56px vertical pad for Thai tone marks + shadowBlur');
  assert.equal(smallThai.bw, Math.ceil(120 + smallThai.padX * 2));

  const wideClause = computeLyricScratchBounds(520, 44, 20);
  assert.ok(wideClause.padX >= Math.ceil(520 * 0.14), 'Wide clauses include elastic ECHO_CASCADE horizontal headroom');
  assert.ok(wideClause.bh > 44 * 4.5, 'Vertical buffer keeps tall Thai ascenders/descenders and glow unclipped');
});

test('BIO_SHATTER_PIECE_SPECS covers flip back button, mobile hide/more toggle, pinned chibi, and back face', () => {
  const selectors = new Set(BIO_SHATTER_PIECE_SPECS.map((p) => p.sel));
  assert.ok(selectors.has('.dc-front-face .dc-flip-btn'), 'Front ✦ back button must shatter with the card');
  assert.ok(selectors.has('.dc-mobile-toggle'), 'Mobile more/less bio toggle button must shatter with the card');
  assert.ok(selectors.has('.dc-pinned-chibi'), 'Pinned chibi keepsake sticker must shatter with the card');
  assert.ok(selectors.has('.dc-back-face'), 'Flipped back face must shatter when card is flipped');

  const backFace = BIO_SHATTER_PIECE_SPECS.find((p) => p.sel === '.dc-back-face');
  assert.equal(backFace?.onlyWhenFlipped, true, 'Back face shatter transform only runs when card is flipped');
});

test('splitLyricKineticTokens preserves Thai micro segments and splits English primary vocal words', () => {
  assert.deepEqual(
    splitLyricKineticTokens('อยากขึ้นม้าหมุนไหม', ['อยากขึ้น', 'ม้าหมุน', 'ไหม'], true),
    ['อยากขึ้น', 'ม้าหมุน', 'ไหม'],
  );
  assert.deepEqual(
    splitLyricKineticTokens('dancing with my nightmares', null, true),
    ['dancing ', 'with ', 'my ', 'nightmares'],
  );
  assert.deepEqual(
    splitLyricKineticTokens('dancing with my nightmares', null, false),
    ['dancing with my nightmares'],
  );
  assert.deepEqual(
    splitLyricKineticTokens('alone', null, true),
    ['alone'],
  );
});

test('computeJizuraSwipeBar reveals text directly behind early IN bar, peels cleanly off before HOLD, and wipes left-to-right on OUT', () => {
  const earlyIn = computeJizuraSwipeBar(0.18, 0);
  assert.equal(earlyIn.active, true);
  assert.equal(earlyIn.leftFrac, 0);
  assert.ok(earlyIn.rightFrac > 0.5 && earlyIn.rightFrac < 1, 'Bar shoots rapidly from left to right during early IN');
  assert.equal(earlyIn.textStartFrac, 0);
  assert.equal(earlyIn.textEndFrac, earlyIn.rightFrac, 'Text reveals directly up to the bar leading edge with no blank delay');

  const lateIn = computeJizuraSwipeBar(0.58, 0);
  assert.equal(lateIn.active, true);
  assert.equal(lateIn.rightFrac, 1);
  assert.ok(lateIn.leftFrac > 0.5 && lateIn.leftFrac < 1, 'Bar peels rapidly left-to-right during late IN');
  assert.equal(lateIn.textRevealFrac, 1, 'Underlying text is fully revealed while bar peels off');
  assert.equal(lateIn.textStartFrac, 0);
  assert.equal(lateIn.textEndFrac, 1);

  const hold = computeJizuraSwipeBar(1, 0);
  assert.equal(hold.active, false, 'Bar deactivates cleanly once fully peeled in HOLD');
  assert.equal(hold.textRevealFrac, 1);
  assert.equal(hold.textStartFrac, 0);
  assert.equal(hold.textEndFrac, 1);

  const out = computeJizuraSwipeBar(1, 0.35);
  assert.equal(out.active, true, 'Bar sweeps cleanly across during OUT');
  assert.ok(out.rightFrac > out.leftFrac);
  assert.equal(out.textEndFrac, 1, 'Remaining right side of text stays intact until the bar edge crosses it');
  assert.ok(out.textStartFrac > 0 && out.textStartFrac < 1, 'Left-to-right OUT wipe advances textStartFrac smoothly');
  assert.ok(out.textRevealFrac > 0.1, 'Text does not instantly vanish at the start of OUT');
});

test('computeJizuraTokenPose staggers tokens monotonically, keeps tokens visible during IN, and peaks karaoke activeGlow at vocalSweep', () => {
  const earlyTok = computeJizuraTokenPose(0, 4, 0.28, 0.1, 0.2);
  const lateTok = computeJizuraTokenPose(3, 4, 0.28, 0.1, 0.2);
  assert.ok(earlyTok.clipReveal > lateTok.clipReveal, 'Earlier token must reveal before later token');
  assert.ok(earlyTok.offsetY < lateTok.offsetY, 'Earlier token settles higher than still-entering later token');
  assert.ok(lateTok.alpha >= 0.12, 'Even the last token never lingers completely invisible during IN');

  const glowAt0 = computeJizuraTokenPose(0, 4, 1, 0.625, 1.0).activeGlow;
  const glowAt2 = computeJizuraTokenPose(2, 4, 1, 0.625, 1.0).activeGlow;
  const glowAt3 = computeJizuraTokenPose(3, 4, 1, 0.625, 1.0).activeGlow;
  assert.ok(glowAt2 > glowAt0 && glowAt2 > glowAt3, 'Token 2 (center 0.625) must peak in activeGlow when vocalSweep=0.625');
});

test('computeWireframeShockwave fires only on weight >= 3 during IN and settles cleanly', () => {
  assert.equal(computeWireframeShockwave(0.35, 2).active, false);
  const mid = computeWireframeShockwave(0.35, 3);
  assert.equal(mid.active, true);
  assert.ok(mid.scale > 1.05, 'Shockwave expands outward cleanly');
  assert.ok(mid.alpha > 0 && mid.alpha <= 0.62);
  assert.equal(computeWireframeShockwave(1, 3).active, false);
});

test('computeJizuraRulePlayhead tracks underline expansion and linear vocal playhead motion', () => {
  const start = computeJizuraRulePlayhead(1, 0, 120);
  const mid = computeJizuraRulePlayhead(1, 0.5, 120);
  const end = computeJizuraRulePlayhead(1, 1, 120);
  assert.equal(start.lineLeft, -120);
  assert.equal(start.lineRight, 120);
  assert.equal(start.playheadX, -120);
  assert.equal(mid.playheadX, 0);
  assert.equal(end.playheadX, 120);

  const halfDrawn = computeJizuraRulePlayhead(0.5, 1, 120);
  assert.equal(halfDrawn.lineLeft, -60);
  assert.equal(halfDrawn.lineRight, 60);
  assert.equal(halfDrawn.playheadX, 60);
});


