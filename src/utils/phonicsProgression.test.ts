import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JOLLY_PHONICS_STEPS,
  doesWordFeaturePracticedSound,
  getSoundPracticeWords,
  getSoundShortSentences,
} from '../data/jollyPhonicsData';
import { resolveTokensForSegment } from '../services/phonemeAudioEngine';

test('every sound across all 12 Jolly Phonics steps has practice words and short sentences', () => {
  assert.equal(JOLLY_PHONICS_STEPS.length, 12);

  let totalSounds = 0;
  for (const step of JOLLY_PHONICS_STEPS) {
    assert.ok(step.sounds.length > 0, `Step ${step.step_number} must have sounds`);
    for (const sound of step.sounds) {
      totalSounds += 1;
      const words = getSoundPracticeWords(step, sound);
      const sentences = getSoundShortSentences(step, sound);

      assert.ok(
        words.length >= 5,
        `Sound "${sound.grapheme}" in step ${step.step_number} should have >= 5 practice words, got ${words.length}`
      );
      assert.ok(
        sentences.length >= 3,
        `Sound "${sound.grapheme}" in step ${step.step_number} should have >= 3 short sentences, got ${sentences.length}`
      );

      for (const bw of words) {
        assert.ok(bw.word.trim().length > 0, `Empty practice word under "${sound.grapheme}"`);
        assert.ok(bw.segments.length >= 1, `Word "${bw.word}" under "${sound.grapheme}" needs segments`);
        assert.ok(bw.meaning_cue.trim().length > 0, `Word "${bw.word}" needs meaning_cue`);
        for (const seg of bw.segments) {
          const tokens = resolveTokensForSegment(seg, bw.word);
          assert.ok(
            tokens.length >= 1,
            `Segment "${seg}" in word "${bw.word}" (sound "${sound.grapheme}") must resolve to >= 1 phoneme token`
          );
        }
      }

      for (const sent of sentences) {
        const matchedWords = sent
          .split(/\s+/)
          .filter((tok) => doesWordFeaturePracticedSound(tok, sound, words));
        assert.ok(
          matchedWords.length >= 1,
          `Sentence "${sent}" under "${sound.grapheme}" must contain >= 1 word featuring the practiced sound`
        );
      }
    }
  }

  assert.equal(totalSounds, 70);
});

test('resolveTokensForSegment handles magic-e rimes and context-sensitive vowels', () => {
  assert.deepEqual(resolveTokensForSegment('ake', 'cake'), ['ai', 'k']);
  assert.deepEqual(resolveTokensForSegment('ite', 'kite'), ['ie', 't']);
  assert.deepEqual(resolveTokensForSegment('ome', 'home'), ['oa', 'm']);
  assert.deepEqual(resolveTokensForSegment('ute', 'cute'), ['ue', 't']);

  assert.deepEqual(resolveTokensForSegment('y', 'sunny'), ['ee']);
  assert.deepEqual(resolveTokensForSegment('y', 'tidy'), ['ee']);
  assert.deepEqual(resolveTokensForSegment('y', 'yes'), ['y']);
  assert.deepEqual(resolveTokensForSegment('ea', 'bread'), ['e_short']);
  assert.deepEqual(resolveTokensForSegment('ea', 'feather'), ['e_short']);
  assert.deepEqual(resolveTokensForSegment('ea', 'read'), ['ee']);
  assert.deepEqual(resolveTokensForSegment('oo', 'book'), ['oo_short']);
  assert.deepEqual(resolveTokensForSegment('oo', 'moon'), ['oo_long']);
  assert.deepEqual(resolveTokensForSegment('th', 'this'), ['th_voiced']);
  assert.deepEqual(resolveTokensForSegment('th', 'thin'), ['th_unvoiced']);
  assert.deepEqual(resolveTokensForSegment('un', 'unhappy'), ['u_short', 'n']);
  assert.deepEqual(resolveTokensForSegment('un', 'untidy'), ['u_short', 'n']);
});

test('doesWordFeaturePracticedSound distinguishes digraphs and minimal pairs', () => {
  const step1 = JOLLY_PHONICS_STEPS[0];
  const sSound = step1.sounds.find((s) => s.grapheme === 's')!;
  assert.equal(doesWordFeaturePracticedSound('sat', sSound), true);
  assert.equal(doesWordFeaturePracticedSound('ship', sSound), false);
  assert.equal(doesWordFeaturePracticedSound('is', sSound), false);

  const step5 = JOLLY_PHONICS_STEPS[4];
  const ooShort = step5.sounds.find((s) => s.grapheme === 'oo (short)')!;
  const ooLong = step5.sounds.find((s) => s.grapheme === 'oo (long)')!;
  assert.equal(doesWordFeaturePracticedSound('book', ooShort), true);
  assert.equal(doesWordFeaturePracticedSound('moon', ooShort), false);
  assert.equal(doesWordFeaturePracticedSound('moon', ooLong), true);
  assert.equal(doesWordFeaturePracticedSound('book', ooLong), false);

  const step6 = JOLLY_PHONICS_STEPS[5];
  const thUnvoiced = step6.sounds.find((s) => s.grapheme === 'th (unvoiced)')!;
  const thVoiced = step6.sounds.find((s) => s.grapheme === 'th (voiced)')!;
  assert.equal(doesWordFeaturePracticedSound('thin', thUnvoiced), true);
  assert.equal(doesWordFeaturePracticedSound('this', thUnvoiced), false);
  assert.equal(doesWordFeaturePracticedSound('this', thVoiced), true);
  assert.equal(doesWordFeaturePracticedSound('thin', thVoiced), false);

  const step8 = JOLLY_PHONICS_STEPS[7];
  const aMagicE = step8.sounds.find((s) => s.grapheme === 'a_e')!;
  assert.equal(doesWordFeaturePracticedSound('cake', aMagicE), true);
  assert.equal(doesWordFeaturePracticedSound('cat', aMagicE), false);
});
