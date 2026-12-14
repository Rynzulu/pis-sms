// Natural British English Primary Teacher Phonics Audio Engine
// Serves pre-recorded British RP female teacher WAV recordings (voices Kore & Zephyr)
// with in-memory AudioBuffer & Blob-URL caching, pitch-preserved beginner slow mode (0.75x),
// live speaking state subscription, strict single-channel non-overlapping playback, and
// authenticated server-side Gemini neural TTS fallback for unbaked custom text.
import { apiClient } from './apiClient';

export type PhonicsFemaleVoiceName = 'Kore' | 'Zephyr';

export interface PhonicsPlaybackState {
  isPlaying: boolean;
  activeKey: string | null;
  activeLabel: string | null;
  errorMessage: string | null;
  updatedAt: number;
}

export interface PhonemeArticulationInfo {
  ipa: string;
  soundType:
    | 'Continuous Sound'
    | 'Crisp Stop'
    | 'Voiced Consonant'
    | 'Short Vowel'
    | 'Long Vowel Digraph'
    | 'Split Digraph (Magic-e)'
    | 'Consonant Blend'
    | 'Diphthong'
    | 'R-Controlled Vowel'
    | 'Trigraph / Silent Team'
    | 'Syllable / Affix';
  voicing: 'Voiced' | 'Unvoiced' | 'Voiced Vowel';
  mouthCue: string;
}

type CanonicalPhonemeId =
  | 's'
  | 'a_short'
  | 't'
  | 'i_short'
  | 'p'
  | 'n'
  | 'k'
  | 'e_short'
  | 'h'
  | 'r'
  | 'm'
  | 'd'
  | 'g'
  | 'o_short'
  | 'u_short'
  | 'l'
  | 'f'
  | 'b'
  | 'ai'
  | 'j'
  | 'oa'
  | 'ie'
  | 'ee'
  | 'or'
  | 'z'
  | 'w'
  | 'ng'
  | 'v'
  | 'oo_short'
  | 'oo_long'
  | 'y'
  | 'x'
  | 'ch'
  | 'sh'
  | 'th_unvoiced'
  | 'th_voiced'
  | 'qu'
  | 'ou'
  | 'oi'
  | 'ue'
  | 'er'
  | 'ar'
  | 'air'
  | 'ear'
  | 'shun';

let sharedAudioCtx: AudioContext | null = null;
let sharedAudioGain: GainNode | null = null;

function getSharedAudioOutput(): { ctx: AudioContext; destination: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;

    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new Ctor();
      sharedAudioGain = null;
    }

    if (!sharedAudioGain) {
      const gain = sharedAudioCtx.createGain();
      gain.gain.value = 1.0;
      gain.connect(sharedAudioCtx.destination);
      sharedAudioGain = gain;
    }

    return { ctx: sharedAudioCtx, destination: sharedAudioGain };
  } catch {
    return null;
  }
}

/**
 * Synchronously unlocks WebAudio inside a user tap/click handler for iOS / mobile browsers
 * before any async audio decode or fetch awaits run.
 */
export function unlockPhonicsAudio(): void {
  if (typeof window === 'undefined') return;
  try {
    const out = getSharedAudioOutput();
    if (out && out.ctx.state === 'suspended') {
      void out.ctx.resume().catch(() => {});
    }
  } catch {
    // ignore unlock failures
  }
}

const SINGLE_PHONEME_ALIASES: Record<string, CanonicalPhonemeId> = {
  s: 's',
  ss: 's',
  ce: 's',
  ci: 's',
  cy: 's',
  'c (soft)': 's',
  a: 'a_short',
  a_short: 'a_short',
  t: 't',
  tt: 't',
  i: 'i_short',
  i_short: 'i_short',
  p: 'p',
  pp: 'p',
  n: 'n',
  nn: 'n',
  kn: 'n',
  c: 'k',
  k: 'k',
  ck: 'k',
  e: 'e_short',
  e_short: 'e_short',
  'ea (short /e/)': 'e_short',
  h: 'h',
  r: 'r',
  rr: 'r',
  wr: 'r',
  m: 'm',
  mm: 'm',
  mb: 'm',
  d: 'd',
  dd: 'd',
  g: 'g',
  gg: 'g',
  o: 'o_short',
  o_short: 'o_short',
  u: 'u_short',
  u_short: 'u_short',
  l: 'l',
  ll: 'l',
  le: 'l',
  f: 'f',
  ff: 'f',
  ph: 'f',
  b: 'b',
  bb: 'b',
  ai: 'ai',
  ay: 'ai',
  a_e: 'ai',
  'a-e': 'ai',
  a_long: 'ai',
  j: 'j',
  dge: 'j',
  ge: 'j',
  'g (soft)': 'j',
  oa: 'oa',
  o_e: 'oa',
  'o-e': 'oa',
  'ow (long)': 'oa',
  o_long: 'oa',
  ie: 'ie',
  igh: 'ie',
  i_e: 'ie',
  'i-e': 'ie',
  'y (as /ie/)': 'ie',
  i_long: 'ie',
  ee: 'ee',
  ea: 'ee',
  e_e: 'ee',
  'y (as /ee/)': 'ee',
  e_long: 'ee',
  or: 'or',
  aw: 'or',
  au: 'or',
  ore: 'or',
  z: 'z',
  zz: 'z',
  w: 'w',
  wh: 'w',
  ng: 'ng',
  v: 'v',
  ve: 'v',
  'oo (short)': 'oo_short',
  oo_short: 'oo_short',
  'oo (long)': 'oo_long',
  oo_long: 'oo_long',
  oo: 'oo_long',
  ew: 'oo_long',
  u_e: 'ue',
  'u-e': 'ue',
  u_long: 'ue',
  y: 'y',
  x: 'x',
  ch: 'ch',
  tch: 'ch',
  sh: 'sh',
  'th (unvoiced)': 'th_unvoiced',
  th_unvoiced: 'th_unvoiced',
  'th (voiced)': 'th_voiced',
  th_voiced: 'th_voiced',
  th: 'th_unvoiced',
  q: 'qu',
  qu: 'qu',
  ou: 'ou',
  ow: 'ou',
  oi: 'oi',
  oy: 'oi',
  ue: 'ue',
  er: 'er',
  ir: 'er',
  ur: 'er',
  ar: 'ar',
  air: 'air',
  ear: 'ear',
  tion: 'shun',
  shun: 'shun',
};

const MULTI_PART_GRAPHEMES: Record<string, CanonicalPhonemeId[]> = {
  bl: ['b', 'l'],
  cl: ['k', 'l'],
  fl: ['f', 'l'],
  gl: ['g', 'l'],
  pl: ['p', 'l'],
  sl: ['s', 'l'],
  br: ['b', 'r'],
  cr: ['k', 'r'],
  dr: ['d', 'r'],
  fr: ['f', 'r'],
  gr: ['g', 'r'],
  pr: ['p', 'r'],
  tr: ['t', 'r'],
  sc: ['s', 'k'],
  sk: ['s', 'k'],
  sm: ['s', 'm'],
  sn: ['s', 'n'],
  sp: ['s', 'p'],
  st: ['s', 't'],
  sw: ['s', 'w'],
  tw: ['t', 'w'],
  scr: ['s', 'k', 'r'],
  spl: ['s', 'p', 'l'],
  spr: ['s', 'p', 'r'],
  str: ['s', 't', 'r'],
  nd: ['n', 'd'],
  nt: ['n', 't'],
  mp: ['m', 'p'],
  nk: ['ng', 'k'],
  ft: ['f', 't'],
  lt: ['l', 't'],
  pt: ['p', 't'],
  lk: ['l', 'k'],
  un: ['u_short', 'n'],
  re: ['r', 'ee'],
  ing: ['i_short', 'ng'],
  ed: ['e_short', 'd'],
  ful: ['f', 'oo_short', 'l'],
  bit: ['b', 'i_short', 't'],
  rab: ['r', 'a_short', 'b'],
  mar: ['m', 'ar'],
  ket: ['k', 'e_short', 't'],
  sun: ['s', 'u_short', 'n'],
  shine: ['sh', 'ie', 'n'],
  win: ['w', 'i_short', 'n'],
  ter: ['t', 'er'],
  gar: ['g', 'ar'],
  den: ['d', 'e_short', 'n'],
  help: ['h', 'e_short', 'l', 'p'],
  kind: ['k', 'ie', 'n', 'd'],
  play: ['p', 'l', 'ai'],
  ake: ['ai', 'k'],
  ame: ['ai', 'm'],
  ane: ['ai', 'n'],
  ape: ['ai', 'p'],
  ate: ['ai', 't'],
  ide: ['ie', 'd'],
  ike: ['ie', 'k'],
  ine: ['ie', 'n'],
  ite: ['ie', 't'],
  oke: ['oa', 'k'],
  ome: ['oa', 'm'],
  one: ['oa', 'n'],
  ote: ['oa', 't'],
  ube: ['ue', 'b'],
  ute: ['ue', 't'],
};

export const PHONEME_ARTICULATION_META: Record<string, PhonemeArticulationInfo> = {
  s: { ipa: '/s/', soundType: 'Continuous Sound', voicing: 'Unvoiced', mouthCue: 'Teeth close together; push cool air out in a long hiss.' },
  a: { ipa: '/æ/', soundType: 'Short Vowel', voicing: 'Voiced Vowel', mouthCue: 'Open mouth wide, tongue low and flat; short crisp sound.' },
  t: { ipa: '/t/', soundType: 'Crisp Stop', voicing: 'Unvoiced', mouthCue: 'Tongue tip taps ridge behind top teeth, release quick puff cleanly.' },
  i: { ipa: '/ɪ/', soundType: 'Short Vowel', voicing: 'Voiced Vowel', mouthCue: 'Lips relaxed, short crisp vowel in the middle of "ink".' },
  p: { ipa: '/p/', soundType: 'Crisp Stop', voicing: 'Unvoiced', mouthCue: 'Press lips gently together and release a light puff cleanly.' },
  n: { ipa: '/n/', soundType: 'Voiced Consonant', voicing: 'Voiced', mouthCue: 'Tongue tip pressed behind top teeth; hum through nose.' },
  c: { ipa: '/k/', soundType: 'Crisp Stop', voicing: 'Unvoiced', mouthCue: 'Back of tongue lifts gently and clicks air cleanly as in "cat".' },
  k: { ipa: '/k/', soundType: 'Crisp Stop', voicing: 'Unvoiced', mouthCue: 'Back of tongue lifts gently and clicks air cleanly as in "kick".' },
  ck: { ipa: '/k/', soundType: 'Crisp Stop', voicing: 'Unvoiced', mouthCue: 'Back of tongue lifts gently and clicks air cleanly at the end of "kick".' },
  e: { ipa: '/e/', soundType: 'Short Vowel', voicing: 'Voiced Vowel', mouthCue: 'Mouth slightly open, short crisp British sound as in "egg".' },
  'ea (short /e/)': { ipa: '/e/', soundType: 'Short Vowel', voicing: 'Voiced Vowel', mouthCue: 'In words like "bread" and "weather", ea makes the short /e/ sound.' },
  h: { ipa: '/h/', soundType: 'Continuous Sound', voicing: 'Unvoiced', mouthCue: 'Open mouth softly and breathe warm air out like misting glass.' },
  r: { ipa: '/r/', soundType: 'Continuous Sound', voicing: 'Voiced', mouthCue: 'Curl tongue tip slightly back without touching roof of mouth.' },
  m: { ipa: '/m/', soundType: 'Continuous Sound', voicing: 'Voiced', mouthCue: 'Close both lips gently and hum softly through your nose.' },
  d: { ipa: '/d/', soundType: 'Crisp Stop', voicing: 'Voiced', mouthCue: 'Tap tongue behind top teeth with gentle voice cleanly.' },
  g: { ipa: '/ɡ/', soundType: 'Crisp Stop', voicing: 'Voiced', mouthCue: 'Back of tongue taps soft palate cleanly with voice.' },
  o: { ipa: '/ɒ/', soundType: 'Short Vowel', voicing: 'Voiced Vowel', mouthCue: 'Round lips lightly open, short British sound as in "on" and "dog".' },
  u: { ipa: '/ʌ/', soundType: 'Short Vowel', voicing: 'Voiced Vowel', mouthCue: 'Relax jaw centrally, short sound as in "up" and "sun".' },
  l: { ipa: '/l/', soundType: 'Continuous Sound', voicing: 'Voiced', mouthCue: 'Touch tongue tip behind top teeth while air flows around sides.' },
  f: { ipa: '/f/', soundType: 'Continuous Sound', voicing: 'Unvoiced', mouthCue: 'Top teeth rest lightly on bottom lip; blow smooth air.' },
  ph: { ipa: '/f/', soundType: 'Continuous Sound', voicing: 'Unvoiced', mouthCue: 'Digraph p-h makes the soft continuous /f/ sound as in "phone".' },
  b: { ipa: '/b/', soundType: 'Crisp Stop', voicing: 'Voiced', mouthCue: 'Press lips together, add voice pulse, pop open cleanly.' },
  ai: { ipa: '/eɪ/', soundType: 'Long Vowel Digraph', voicing: 'Voiced Vowel', mouthCue: 'Two letters make one smooth long sound like "rain".' },
  j: { ipa: '/dʒ/', soundType: 'Crisp Stop', voicing: 'Voiced', mouthCue: 'Press tongue to roof and release with gentle voiced buzz.' },
  oa: { ipa: '/əʊ/', soundType: 'Long Vowel Digraph', voicing: 'Voiced Vowel', mouthCue: 'Round lips cleanly in British RP as in "boat".' },
  ie: { ipa: '/aɪ/', soundType: 'Diphthong', voicing: 'Voiced Vowel', mouthCue: 'Open mouth wide then glide upward as in "tie".' },
  ee: { ipa: '/iː/', soundType: 'Long Vowel Digraph', voicing: 'Voiced Vowel', mouthCue: 'Stretch lips in a wide smile for long /ee/ as in "bee".' },
  or: { ipa: '/ɔː/', soundType: 'R-Controlled Vowel', voicing: 'Voiced Vowel', mouthCue: 'Round lips cleanly for non-rhotic British RP /ɔː/ as in "fork".' },
  z: { ipa: '/z/', soundType: 'Continuous Sound', voicing: 'Voiced', mouthCue: 'Same mouth shape as /s/, but turn voice box buzz ON.' },
  w: { ipa: '/w/', soundType: 'Voiced Consonant', voicing: 'Voiced', mouthCue: 'Pucker lips into a tight circle and glide open cleanly.' },
  wh: { ipa: '/w/', soundType: 'Voiced Consonant', voicing: 'Voiced', mouthCue: 'Round lips into a clean /w/ glide as in "wheel" and "whale".' },
  ng: { ipa: '/ŋ/', soundType: 'Continuous Sound', voicing: 'Voiced', mouthCue: 'Back of tongue rises to soft palate; let sound ring in nose.' },
  v: { ipa: '/v/', soundType: 'Continuous Sound', voicing: 'Voiced', mouthCue: 'Same lip-teeth shape as /f/, but feel your bottom lip vibrate.' },
  'oo (short)': { ipa: '/ʊ/', soundType: 'Short Vowel', voicing: 'Voiced Vowel', mouthCue: 'Quick relaxed rounded lips as in "book".' },
  'oo (long)': { ipa: '/uː/', soundType: 'Long Vowel Digraph', voicing: 'Voiced Vowel', mouthCue: 'Tightly rounded lips held smoothly as in "moon".' },
  y: { ipa: '/j/', soundType: 'Voiced Consonant', voicing: 'Voiced', mouthCue: 'Raise middle of tongue toward roof and glide forward as in "yes".' },
  'y (as /ee/)': { ipa: '/iː/', soundType: 'Long Vowel Digraph', voicing: 'Voiced Vowel', mouthCue: 'At the end of happy or sunny, y sounds like long /ee/.' },
  x: { ipa: '/ks/', soundType: 'Consonant Blend', voicing: 'Unvoiced', mouthCue: 'Quick /k/ stop blending straight into /s/ hiss as in "box".' },
  ch: { ipa: '/tʃ/', soundType: 'Crisp Stop', voicing: 'Unvoiced', mouthCue: 'Round lips forward and pop a crisp train sound (no voice).' },
  sh: { ipa: '/ʃ/', soundType: 'Continuous Sound', voicing: 'Unvoiced', mouthCue: 'Round lips softly forward and push warm quiet air.' },
  'th (unvoiced)': { ipa: '/θ/', soundType: 'Continuous Sound', voicing: 'Unvoiced', mouthCue: 'Tip of tongue gently between teeth; blow soft air.' },
  'th (voiced)': { ipa: '/ð/', soundType: 'Continuous Sound', voicing: 'Voiced', mouthCue: 'Tongue tip between teeth with gentle throat vibration.' },
  qu: { ipa: '/kw/', soundType: 'Consonant Blend', voicing: 'Voiced', mouthCue: 'Say crisp /k/ quickly gliding into lip-rounded /w/.' },
  ou: { ipa: '/aʊ/', soundType: 'Diphthong', voicing: 'Voiced Vowel', mouthCue: 'Open wide then round lips forward cleanly as in "cloud".' },
  ow: { ipa: '/aʊ/', soundType: 'Diphthong', voicing: 'Voiced Vowel', mouthCue: 'Open wide then round lips forward cleanly as in "owl" and "cow".' },
  oi: { ipa: '/ɔɪ/', soundType: 'Diphthong', voicing: 'Voiced Vowel', mouthCue: 'Start with rounded lips then pull into a smile as in "coin".' },
  oy: { ipa: '/ɔɪ/', soundType: 'Diphthong', voicing: 'Voiced Vowel', mouthCue: 'Rounded lips gliding into a smile at the end of "boy" and "toy".' },
  ue: { ipa: '/juː/', soundType: 'Long Vowel Digraph', voicing: 'Voiced Vowel', mouthCue: 'Glide smoothly into long rounded /oo/ as in "blue" or "cue".' },
  er: { ipa: '/ɜː/', soundType: 'R-Controlled Vowel', voicing: 'Voiced Vowel', mouthCue: 'Relax lips centrally for smooth British RP /ɜː/ as in "fern" and "mixer".' },
  ar: { ipa: '/ɑː/', soundType: 'R-Controlled Vowel', voicing: 'Voiced Vowel', mouthCue: 'Open wide and hold steady warm British /ɑː/ as in "star".' },
  air: { ipa: '/eə/', soundType: 'R-Controlled Vowel', voicing: 'Voiced Vowel', mouthCue: 'Open slightly and glide smoothly as in British RP "chair".' },
  ear: { ipa: '/ɪə/', soundType: 'R-Controlled Vowel', voicing: 'Voiced Vowel', mouthCue: 'Start with clear /i/ and glide softly as in British RP "ear".' },
  ew: { ipa: '/uː/', soundType: 'Long Vowel Digraph', voicing: 'Voiced Vowel', mouthCue: 'Round lips smoothly forward as in "new" and "stew".' },
  wr: { ipa: '/r/', soundType: 'Trigraph / Silent Team', voicing: 'Voiced', mouthCue: 'The w stays completely silent; pronounce pure smooth /r/ as in "write".' },
  tion: { ipa: '/ʃən/', soundType: 'Syllable / Affix', voicing: 'Voiced', mouthCue: 'Blends /sh/ + soft schwa + /n/ smoothly at the end of "station".' },
};

export function getPhonemeArticulationInfo(grapheme: string): PhonemeArticulationInfo {
  const key = grapheme.trim().toLowerCase();
  if (PHONEME_ARTICULATION_META[key]) {
    return PHONEME_ARTICULATION_META[key];
  }
  const base = key.split(' ')[0];
  if (PHONEME_ARTICULATION_META[base]) {
    return PHONEME_ARTICULATION_META[base];
  }
  if (key.includes('_e') || key.includes('-e')) {
    return {
      ipa: '/long vowel/',
      soundType: 'Split Digraph (Magic-e)',
      voicing: 'Voiced Vowel',
      mouthCue: 'Silent final e reaches back so the first vowel produces its long smooth sound.',
    };
  }
  if (/^(ir|ur|air|ear|or|ar|er)/.test(key)) {
    return {
      ipa: `/${base}/`,
      soundType: 'R-Controlled Vowel',
      voicing: 'Voiced Vowel',
      mouthCue: 'Vowel teams smoothly with r to form one steady controlled British RP sound.',
    };
  }
  if (/^(aw|au|ew|ow|igh)/.test(key)) {
    return {
      ipa: `/${base}/`,
      soundType: 'Diphthong',
      voicing: 'Voiced Vowel',
      mouthCue: 'Two or three letters team together to glide cleanly as one vowel sound.',
    };
  }
  if (/^(bl|cl|fl|gl|pl|sl|br|cr|tr|dr|fr|gr|pr|sc|sk|sp|sn|sm|st|sw|tw|scr|spl|spr|str|nd|nt|mp|nk|ft|lt|pt|lk)/.test(key)) {
    return {
      ipa: `/${base.split('').join('·')}/`,
      soundType: 'Consonant Blend',
      voicing: 'Voiced',
      mouthCue: 'Blend both consonant sounds closely together without dropping either sound.',
    };
  }
  if (/^(kn|wr|mb|c \(soft\)|g \(soft\))/.test(key)) {
    return {
      ipa: `/${base}/`,
      soundType: 'Trigraph / Silent Team',
      voicing: 'Voiced',
      mouthCue: 'One letter stays silent or shifts softly based on the vowel beside it.',
    };
  }
  return {
    ipa: `/${base}/`,
    soundType: 'Syllable / Affix',
    voicing: 'Voiced',
    mouthCue: 'Chunk the word cleanly into sound syllables and read smoothly across.',
  };
}

function resolveWordContextOverride(cleanSeg: string, wordContext?: string): CanonicalPhonemeId | null {
  if (!wordContext) return null;
  const w = wordContext.trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return null;

  if (cleanSeg === 'oo' && /^(book|notebook|notebooks|good|foot|look|wood|wooden|took)$/.test(w)) {
    return 'oo_short';
  }
  if (cleanSeg === 'ea' && /^(weather|breakfast|head|bread|heavy|feather|ready|already)$/.test(w)) {
    return 'e_short';
  }
  if (cleanSeg === 'th' && /^(weather|feather|this|that|the|them|they|there|their|with|without|together)$/.test(w)) {
    return 'th_voiced';
  }
  if (cleanSeg === 'o' && /^(wonderful|son|come|some)$/.test(w)) {
    return 'u_short';
  }
  if (cleanSeg === 'a' && /^(classroom|after|afternoon|past|bath|path)$/.test(w)) {
    return 'ar';
  }
  if (cleanSeg === 'a' && /^(station|nation|paper)$/.test(w)) {
    return 'ai';
  }
  if (cleanSeg === 'i' && /^(kind|unkind|find|bright|high)$/.test(w)) {
    return 'ie';
  }
  if (cleanSeg === 'ow' && /^(snow|show|showed|know|knew|slow|yellow)$/.test(w)) {
    return 'oa';
  }
  if (cleanSeg === 's' && /^(is|his|was|has|as|please|raise|reuse)$/.test(w)) {
    return 'z';
  }
  if (
    cleanSeg === 'y' &&
    /^(happy|unhappy|sunny|funny|story|family|friendly|city|tidy|untidy|heavy|carefully|proudly|softly|gently)$/.test(w)
  ) {
    return 'ee';
  }
  if (cleanSeg === 'y' && /^(my|by|fly|cry)$/.test(w)) {
    return 'ie';
  }
  return null;
}

export function resolveTokensForSegment(raw: string, wordContext?: string): CanonicalPhonemeId[] {
  const clean = raw.trim().toLowerCase();
  if (!clean) return [];

  const contextual = resolveWordContextOverride(clean, wordContext);
  if (contextual) return [contextual];

  if (SINGLE_PHONEME_ALIASES[clean]) {
    return [SINGLE_PHONEME_ALIASES[clean]];
  }

  // Handle compound displays like "a_e / i_e" or "bl / cl / fl" -> pick first grapheme for pure demo
  if (clean.includes('/')) {
    const first = clean.split('/')[0].trim();
    return resolveTokensForSegment(first, wordContext);
  }

  // Handle split digraph pattern like "k_e" / "c_e" / "t_e"
  const splitMatch = clean.match(/^([aeiou])_e$/);
  if (splitMatch) {
    const mapSplit: Record<string, CanonicalPhonemeId> = {
      a: 'ai',
      e: 'ee',
      i: 'ie',
      o: 'oa',
      u: 'ue',
    };
    if (mapSplit[splitMatch[1]]) return [mapSplit[splitMatch[1]]];
  }

  if (MULTI_PART_GRAPHEMES[clean]) {
    return MULTI_PART_GRAPHEMES[clean];
  }

  const baseClean = clean.split(' ')[0];
  const baseContext = resolveWordContextOverride(baseClean, wordContext);
  if (baseContext) return [baseContext];

  if (SINGLE_PHONEME_ALIASES[baseClean]) {
    return [SINGLE_PHONEME_ALIASES[baseClean]];
  }
  if (MULTI_PART_GRAPHEMES[baseClean]) {
    return MULTI_PART_GRAPHEMES[baseClean];
  }

  // Decompose unknown letter sequences character-by-character using digraph priority
  const result: CanonicalPhonemeId[] = [];
  let i = 0;
  while (i < baseClean.length) {
    const three = baseClean.slice(i, i + 3);
    const two = baseClean.slice(i, i + 2);
    const one = baseClean.slice(i, i + 1);
    if (three.length === 3 && SINGLE_PHONEME_ALIASES[three]) {
      result.push(SINGLE_PHONEME_ALIASES[three]);
      i += 3;
    } else if (two.length === 2 && SINGLE_PHONEME_ALIASES[two]) {
      result.push(SINGLE_PHONEME_ALIASES[two]);
      i += 2;
    } else if (SINGLE_PHONEME_ALIASES[one]) {
      result.push(SINGLE_PHONEME_ALIASES[one]);
      i += 1;
    } else {
      i += 1;
    }
  }
  return result;
}

let preferredFemaleVoice: PhonicsFemaleVoiceName = 'Kore';
let activeAudioEl: HTMLAudioElement | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activePlaybackSeq = 0;

let playbackState: PhonicsPlaybackState = {
  isPlaying: false,
  activeKey: null,
  activeLabel: null,
  errorMessage: null,
  updatedAt: 0,
};
const playbackListeners = new Set<(state: PhonicsPlaybackState) => void>();

function updatePlaybackState(patch: Partial<PhonicsPlaybackState>) {
  playbackState = {
    ...playbackState,
    ...patch,
    updatedAt: Date.now(),
  };
  playbackListeners.forEach((cb) => {
    try {
      cb(playbackState);
    } catch {
      // ignore listener errors
    }
  });
}

export function getPhonicsPlaybackState(): PhonicsPlaybackState {
  return playbackState;
}

export function subscribePhonicsPlayback(
  listener: (state: PhonicsPlaybackState) => void
): () => void {
  playbackListeners.add(listener);
  listener(playbackState);
  return () => {
    playbackListeners.delete(listener);
  };
}

export function clearPhonicsPlaybackError(): void {
  if (playbackState.errorMessage) {
    updatePlaybackState({ errorMessage: null });
  }
}

const clientWavCache = new Map<string, string>();
const inFlightWavRequests = new Map<string, Promise<string | null>>();
const staticBlobUrlCache = new Map<string, string>();
const inFlightBlobRequests = new Map<string, Promise<string | null>>();
const decodedBufferCache = new Map<string, AudioBuffer>();
const normalizedPhonemeCache = new Map<string, AudioBuffer>();
const inFlightBufferRequests = new Map<string, Promise<AudioBuffer | null>>();

const MAX_PHONEME_BUFFER_SEC = 1.65;

const STATIC_PHONICS_WORDS = new Set<string>([
  'a', 'above', 'across', 'action', 'addition', 'after', 'afternoon', 'air', 'an', 'and', 'at',
  'baked', 'bank', 'bath', 'beach', 'beat', 'bed', 'before', 'bell', 'beside', 'best', 'big', 'bike',
  'boatman', 'boil', 'bone', 'books', 'boot', 'bought', 'brown', 'busy', 'buzz', 'by',
  'came', 'camp', 'can', 'cap', 'car', 'careful', 'carefully', 'carried', 'cat', 'chapters', 'chat',
  'chip', 'chipo', 'chop', 'clap', 'class', 'clay', 'clean', 'club', 'coat', 'coin', 'colorful',
  'cool', 'corn', 'crab', 'cried', 'cue', 'cup',
  'dad', 'dan', 'dark', 'dawn', 'day', 'did', 'dig', 'dip', 'door', 'down', 'drawing', 'drip',
  'enter', 'every',
  'face', 'fair', 'family', 'farm', 'favorite', 'fern', 'field', 'fig', 'fit', 'flew', 'food', 'foot',
  'for', 'found', 'four', 'fresh', 'friend', 'friendly',
  'gap', 'gate', 'gently', 'get', 'girl', 'glue', 'goat', 'good', 'got', 'grade', 'green', 'grew',
  'had', 'happy', 'has', 'hat', 'he', 'head', 'hear', 'heard', 'held', 'helper', 'helpful', 'helping',
  'hen', 'her', 'hid', 'high', 'hill', 'hip', 'his', 'hit', 'hope', 'horn', 'hot', 'house',
  'in', 'ink', 'inside', 'into', 'it',
  'jam', 'jet', 'job', 'joyful', 'jug',
  'king', 'knew', 'knife', 'know',
  'labels', 'lamp', 'later', 'laugh', 'leaf', 'learner', 'learners', 'lie', 'lip', 'little', 'long',
  'look', 'loud',
  'mad', 'make', 'mat', 'men', 'met', 'mix', 'mud', 'mug', 'mulenga', 'my',
  'name', 'nap', 'near', 'neat', 'night', 'nip', 'notebook',
  'off', 'oil', 'onto', 'open', 'opened', 'our', 'out',
  'pain', 'park', 'past', 'pat', 'path', 'peg', 'pen', 'pencil', 'pick', 'pie', 'pip', 'pit',
  'playing', 'please', 'pond', 'pot', 'proud', 'proudly', 'puff', 'pupils', 'put',
  'quack', 'questions', 'quick', 'quiet', 'quiz',
  'raise', 'ran', 'rat', 'reeds', 'return', 'reuse', 'rewrite', 'rich', 'river', 'road', 'round',
  'rushing',
  'said', 'sail', 'sat', 'saturday', 'see', 'seed', 'set', 'shelf', 'shelves', 'shin', 'shiny',
  'shirt', 'shop', 'short', 'show', 'showed', 'sing', 'singing', 'sink', 'sip', 'sit', 'six',
  'smile', 'snap', 'snow', 'so', 'soft', 'softly', 'song', 'soon', 'sorted', 'spin', 'spoon',
  'stairs', 'stamp', 'stick', 'stir', 'stone', 'stopped', 'store', 'story', 'storybooks', 'straw',
  'string', 'strong', 'sweet',
  'tall', 'ten', 'thank', 'thankful', 'that', 'them', 'thick', 'thought', 'thoughtful', 'tightly',
  'time', 'together', 'took', 'toward', 'town', 'train', 'true', 'tub', 'turn',
  'unfair', 'unkind', 'untidy',
  'vest', 'vet', 'visit',
  'walk', 'walked', 'warm', 'water', 'web', 'wet', 'where', 'who', 'whole', 'win', 'wind', 'wish',
  'with', 'without', 'wonderful', 'wood', 'wooden', 'worked', 'wrap', 'wrist', 'write', 'wrong', 'wrote',
  'yak', 'yam', 'year', 'yell', 'yes', 'your',
  'zebra', 'zip', 'zoo',
]);

const STATIC_PHONICS_SENTENCES: Record<string, string> = {
  'i sat in a pan.': '1041fdf48a1dc0c3',
  'pat the tin tap.': '356f20dedff7286a',
  'pip can nap at the pit.': 'b7dc191b3553d965',
  'he had a red hen.': 'ba401debc6c54c1a',
  'she can pick up the sack.': '54502b88631c0b5c',
  'dan met me at the mat.': '4eb6368150c27df2',
  'the big dog sat on a log.': 'd98119dc34e3a73e',
  'we got on the red bus in the sun.': '6fd234143f3fd0fa',
  'a little frog was in the mud.': '99d768a012c534bd',
  'see the goat sail in the boat.': 'dcbcef3ef99714eb',
  'we put sweet jam on the pie in the rain.': '2045749f90cba0f4',
  'look at the tall green tree by the road.': '55ef2e40e0785f34',
  'look at the bright moon at the zoo.': '7289c55854858ef3',
  'the king can sing a long song.': 'e1f4edfd6af8b90f',
  'you can read a good book in the van.': 'f6bd7e624140b376',
  'this shop has six fresh fish in a box.': 'ed324d749d1479f2',
  'we walk down the path with a thick stick.': '85e5b904c62b76d5',
  'she said, "come chat with me by the ship!"': '7c3629864de77fc1',
  'the queen sat in a blue car near the park.': '723c899a2e2c0f25',
  'my sister found a shiny coin in the dark soil.': 'f48b0303f6638ee4',
  'look up! they saw a bright star above the cloud.': '38f9ada47297ee32',
  'we play with a bright kite near our home.': 'd5a43621c9aafedc',
  'once we clean our books, we sit down to read.': 'e4925f6a291655b4',
  'she baked a sweet cake because her friend came.': 'bee59c8443498473',
  'stop by the green plant and raise the school flag.': 'f09ef3f7ff9d945b',
  'we jump on the soft sand near the pond.': '6add4853cbf9b79e',
  'drink fresh water at the camp and thank your helper.': '4133eec1483ba1d2',
  'the girl sat on a wooden chair to draw a brown bird.': '63caf6d488588531',
  'please knock softly before you enter the city classroom.': 'b2fb1cdb3c5fe1f4',
  'they bought fresh rice and clean water in town.': '8d5bc26bb7e674e5',
  'helpful learners always reread their story carefully at school.': 'a0478229e6a0e4d2',
  'we walked past the busy market toward the train station in warm sunshine.': '03d18b912a3ff117',
  'my friend was thankful because we unlocked the classroom reading shelf.': '5cbd8e824dd0f88b',
  'in the clear morning weather, our class walked into the school garden.': 'cf1ec69aedb7b5be',
  'after breakfast, she opened her new notebook to write a wonderful story.': 'a42e804493a7d66e',
  'we read through four short chapters together inside the quiet library.': '54348711f2bb4076',
  'pip had a big red bag and a tin cup. he sat on a log in the warm sun. soon the red school bus came up the hill. dan and pip got on the bus with a friendly dog! at school, pip set his cap on the peg and did his best on the mat.': 'd06370450c6b5909',
  'on a cool morning after the rain, chipo and her sister took a wooden boat across the clear river. they saw six bright fish swim beside a tall green tree and heard a bee buzz near the reeds. near the park bank, chipo found a shiny round coin in the dark soil and showed the boatman with a proud smile.': '9099f556adf8e778',
  'on saturday afternoon, mulenga carried his bright red kite past the busy town market to an open field. the wind was strong, so he held the string tightly and stopped near a green plant beside a wooden chair. later, his friend knocked gently on the classroom door to show a brown bird drawing inside her notebook.': 'b308e9990439c431',
  'every morning after breakfast, the grade 3 reading club unlocked the school library in the warm sunshine. helpful pupils sorted colorful storybooks onto neat wooden shelves and wrote clear labels in their notebooks. because the whole class worked together without rushing, every learner could reread favorite chapters and answer thoughtful questions proudly.': '4f1e338953cc3bf7',
};

const STATIC_BLEND_PHONEME_KEYS = new Set<string>([
  'bit', 'br', 'cl', 'den', 'ed', 'fl', 'fr', 'ft', 'ful', 'gar', 'gr', 'help', 'ing', 'ket',
  'kind', 'lt', 'mar', 'mp', 'nd', 'nk', 'nt', 'pl', 'play', 'pr', 'rab', 'sc', 'scr', 'shine',
  'sk', 'sm', 'sn', 'sp', 'spl', 'spr', 'st', 'str', 'sun', 'sw', 'ter', 'tr', 'un', 'win',
]);

let serverTtsAvailableCache: boolean | null = null;
async function isServerTtsAvailable(): Promise<boolean> {
  if (serverTtsAvailableCache !== null) return serverTtsAvailableCache;
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) {
      serverTtsAvailableCache = false;
      return false;
    }
    const data = await res.json();
    serverTtsAvailableCache = Boolean(data?.has_api_key);
    return serverTtsAvailableCache;
  } catch {
    serverTtsAvailableCache = false;
    return false;
  }
}

function getPhonicsAssetBaseUrl(): string {
  try {
    const base = (import.meta as unknown as { env?: { BASE_URL?: string } })?.env?.BASE_URL || './';
    return base.endsWith('/') ? base : `${base}/`;
  } catch {
    return './';
  }
}

const PHONICS_ASSET_VERSION = '20261208';

function getStaticPhonemeUrl(token: string, voice: PhonicsFemaleVoiceName): string {
  return `${getPhonicsAssetBaseUrl()}phonics-audio/${voice.toLowerCase()}/${token}.wav?v=${PHONICS_ASSET_VERSION}`;
}

function getStaticWordUrl(word: string): string | null {
  const clean = word.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!clean || !STATIC_PHONICS_WORDS.has(clean)) return null;
  return `${getPhonicsAssetBaseUrl()}phonics-audio/words/${clean}.wav?v=${PHONICS_ASSET_VERSION}`;
}

function getStaticSentenceUrl(text: string): string | null {
  const hash = STATIC_PHONICS_SENTENCES[text.trim().toLowerCase()];
  if (!hash) return null;
  return `${getPhonicsAssetBaseUrl()}phonics-audio/sentences/${hash}.wav?v=${PHONICS_ASSET_VERSION}`;
}

function getOrCreateRawAudioContext(): AudioContext | null {
  return getSharedAudioOutput()?.ctx || null;
}

async function fetchValidWavArrayBuffer(url: string): Promise<ArrayBuffer | null> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const arr = await resp.arrayBuffer();
    if (arr.byteLength < 44) return null;
    const header = new Uint8Array(arr, 0, 4);
    if (header[0] !== 0x52 || header[1] !== 0x49 || header[2] !== 0x46 || header[3] !== 0x46) {
      return null;
    }
    return arr;
  } catch {
    return null;
  }
}

async function loadStaticBlobUrl(url: string): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const cached = staticBlobUrlCache.get(url);
  if (cached) return cached;

  const existing = inFlightBlobRequests.get(url);
  if (existing) return existing;

  const req = (async () => {
    try {
      const arr = await fetchValidWavArrayBuffer(url);
      if (!arr) return null;
      const objUrl = URL.createObjectURL(new Blob([arr], { type: 'audio/wav' }));
      if (staticBlobUrlCache.size >= 300) {
        const oldestKey = staticBlobUrlCache.keys().next().value;
        if (oldestKey) {
          const oldUrl = staticBlobUrlCache.get(oldestKey);
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          staticBlobUrlCache.delete(oldestKey);
        }
      }
      staticBlobUrlCache.set(url, objUrl);
      return objUrl;
    } catch {
      return null;
    } finally {
      inFlightBlobRequests.delete(url);
    }
  })();

  inFlightBlobRequests.set(url, req);
  return req;
}

async function loadDecodedAudioBuffer(url: string): Promise<AudioBuffer | null> {
  if (typeof window === 'undefined') return null;
  const cached = decodedBufferCache.get(url);
  if (cached) return cached;

  const existing = inFlightBufferRequests.get(url);
  if (existing) return existing;

  const req = (async () => {
    try {
      const ctx = getOrCreateRawAudioContext();
      if (!ctx) return null;
      const arr = await fetchValidWavArrayBuffer(url);
      if (!arr) return null;
      const audioBuf = await ctx.decodeAudioData(arr.slice(0));
      if (decodedBufferCache.size >= 300) {
        const oldestKey = decodedBufferCache.keys().next().value;
        if (oldestKey) decodedBufferCache.delete(oldestKey);
      }
      decodedBufferCache.set(url, audioBuf);
      return audioBuf;
    } catch {
      return null;
    } finally {
      inFlightBufferRequests.delete(url);
    }
  })();

  inFlightBufferRequests.set(url, req);
  return req;
}

/**
 * Trims sluggish leading/trailing dead air, normalizes perceived loudness across phonemes,
 * and adds a tiny 8ms zero lead-in pad + 4ms/12ms cosine fade envelope so stops and blends play cleanly.
 */
function prepareNormalizedPhonemeBuffer(ctx: AudioContext, raw: AudioBuffer): AudioBuffer {
  const chCount = Math.max(1, raw.numberOfChannels);
  const sr = raw.sampleRate;
  const len = raw.length;
  if (len === 0) return raw;

  let firstActive = len;
  let lastActive = 0;
  let peak = 0;
  const threshold = 0.012;

  for (let ch = 0; ch < chCount; ch++) {
    const data = raw.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const abs = Math.abs(data[i]);
      if (abs > peak) peak = abs;
      if (abs > threshold) {
        if (i < firstActive) firstActive = i;
        if (i > lastActive) lastActive = i;
      }
    }
  }

  if (firstActive >= lastActive) {
    return raw;
  }

  const keepLead = Math.round(sr * 0.006);
  const keepTail = Math.round(sr * 0.018);
  const startSample = Math.max(0, firstActive - keepLead);
  const endSample = Math.min(len, lastActive + keepTail);
  const trimmedLen = Math.max(Math.round(sr * 0.07), endSample - startSample);
  const padSamples = Math.round(sr * 0.008);
  const outLen = padSamples + trimmedLen;

  const targetPeak = 0.86;
  const gainScale = peak > 0.03 ? Math.min(1.55, Math.max(0.85, targetPeak / peak)) : 1.0;

  const fadeInSamples = Math.min(Math.round(sr * 0.004), Math.floor(trimmedLen / 4));
  const fadeOutSamples = Math.min(Math.round(sr * 0.012), Math.floor(trimmedLen / 3));

  const outBuf = ctx.createBuffer(chCount, outLen, sr);
  for (let ch = 0; ch < chCount; ch++) {
    const src = raw.getChannelData(ch);
    const dst = outBuf.getChannelData(ch);
    for (let i = 0; i < trimmedLen && startSample + i < len; i++) {
      let sample = src[startSample + i] * gainScale;
      if (i < fadeInSamples && fadeInSamples > 0) {
        sample *= i / fadeInSamples;
      }
      if (i >= trimmedLen - fadeOutSamples && fadeOutSamples > 0) {
        const rem = trimmedLen - i;
        sample *= rem / fadeOutSamples;
      }
      dst[padSamples + i] = Math.max(-0.98, Math.min(0.98, sample));
    }
  }
  return outBuf;
}

async function loadNormalizedPhonemeBuffer(url: string): Promise<AudioBuffer | null> {
  const cachedNorm = normalizedPhonemeCache.get(url);
  if (cachedNorm) return cachedNorm;
  const raw = await loadDecodedAudioBuffer(url);
  if (!raw) return null;
  // Reject corrupt/hallucinated TTS phoneme recordings (e.g., >1.65s babbling) so fallback voice or decomposition takes over cleanly.
  if (raw.duration > MAX_PHONEME_BUFFER_SEC) {
    return null;
  }
  const ctx = getOrCreateRawAudioContext();
  if (!ctx) return raw;
  const normalized = prepareNormalizedPhonemeBuffer(ctx, raw);
  if (normalizedPhonemeCache.size >= 300) {
    const oldestKey = normalizedPhonemeCache.keys().next().value;
    if (oldestKey) normalizedPhonemeCache.delete(oldestKey);
  }
  normalizedPhonemeCache.set(url, normalized);
  return normalized;
}

let activeScheduledSources: AudioBufferSourceNode[] = [];

function stopActiveScheduledSources() {
  for (const s of activeScheduledSources) {
    try {
      s.onended = null;
      s.stop();
      s.disconnect();
    } catch {
      // ignore
    }
  }
  activeScheduledSources = [];
}

async function playBufferSequence(
  buffers: AudioBuffer[],
  seqId: number,
  options?: { playbackRate?: number; overlapSec?: number }
): Promise<boolean> {
  if (buffers.length === 0 || seqId !== activePlaybackSeq) return false;
  const out = getSharedAudioOutput();
  if (!out) return false;

  if (out.ctx.state === 'suspended') {
    try {
      await out.ctx.resume();
    } catch {
      // ignore resume failure
    }
  }
  if (seqId !== activePlaybackSeq) return false;

  return new Promise((resolve) => {
    try {
      if (activeBufferSource) {
        try {
          activeBufferSource.onended = null;
          activeBufferSource.stop();
        } catch {
          // ignore
        }
        activeBufferSource = null;
      }
      stopActiveScheduledSources();

      const safeRate = clampPhonicsRate(options?.playbackRate ?? 1);
      const overlapSec = Math.max(-0.04, Math.min(0.02, options?.overlapSec ?? 0.008));
      let cursor = out.ctx.currentTime + 0.01;
      const startBase = cursor;
      const spawned: AudioBufferSourceNode[] = [];

      for (let i = 0; i < buffers.length; i++) {
        const buffer = buffers[i];
        const source = out.ctx.createBufferSource();
        source.buffer = buffer;
        // Keep short transient stops at natural articulation speed so plosives stay crisp even in 0.75x slow mode.
        const effectiveRate = buffer.duration < 0.24 ? Math.max(0.92, safeRate) : safeRate;
        source.playbackRate.value = effectiveRate;

        const gain = out.ctx.createGain();
        gain.gain.setValueAtTime(1.0, cursor);
        source.connect(gain);
        gain.connect(out.destination);

        source.start(cursor);
        spawned.push(source);
        const playDur = buffer.duration / effectiveRate;
        cursor += Math.max(0.05, playDur - (i < buffers.length - 1 ? overlapSec : 0));
      }

      activeScheduledSources = spawned;
      const lastSource = spawned[spawned.length - 1];
      activeBufferSource = lastSource;

      let finished = false;
      const finish = (played: boolean) => {
        if (finished) return;
        finished = true;
        if (activeBufferSource === lastSource) {
          activeBufferSource = null;
        }
        activeScheduledSources = activeScheduledSources.filter((s) => !spawned.includes(s));
        for (const s of spawned) {
          try {
            s.disconnect();
          } catch {
            // ignore
          }
        }
        resolve(played);
      };

      lastSource.onended = () => finish(true);
      const totalMs = Math.ceil((cursor - startBase) * 1000) + 180;
      window.setTimeout(() => finish(true), totalMs);
    } catch {
      resolve(false);
    }
  });
}

async function playDecodedBuffer(buffer: AudioBuffer, seqId: number, playbackRate = 1): Promise<boolean> {
  return playBufferSequence([buffer], seqId, { playbackRate, overlapSec: 0 });
}

function clampPhonicsRate(playbackRate = 1): number {
  return Math.max(0.65, Math.min(1.35, playbackRate || 1));
}

async function playStaticWavUrl(
  url: string,
  seqId: number,
  playbackRate = 1,
  isPhonemeClip = false
): Promise<boolean> {
  if (seqId !== activePlaybackSeq) return false;
  const safeRate = clampPhonicsRate(playbackRate);

  if (isPhonemeClip) {
    const normBuf = await loadNormalizedPhonemeBuffer(url);
    if (seqId !== activePlaybackSeq) return false;
    if (normBuf) {
      const ok = await playDecodedBuffer(normBuf, seqId, safeRate < 0.9 ? 0.9 : 1.0);
      if (ok) return true;
    }
    return false;
  }

  // For full spoken words/sentences in Slow mode (0.75x), use HTMLAudioElement with preservesPitch = true
  // backed by cached Blob URLs so voice timbre stays natural.
  if (Math.abs(safeRate - 1) > 0.025) {
    const blobUrl = await loadStaticBlobUrl(url);
    if (!blobUrl || seqId !== activePlaybackSeq) return false;
    const ok = await playObjectUrl(blobUrl, seqId, safeRate);
    if (ok || seqId !== activePlaybackSeq) return ok;
  }
  const decoded = await loadDecodedAudioBuffer(url);
  if (seqId !== activePlaybackSeq) return false;
  if (decoded) {
    const ok = await playDecodedBuffer(decoded, seqId, 1.0);
    if (ok) return true;
  }
  const fallbackBlobUrl = await loadStaticBlobUrl(url);
  if (!fallbackBlobUrl || seqId !== activePlaybackSeq) return false;
  return playObjectUrl(fallbackBlobUrl, seqId, safeRate);
}

export function getPhonicsFemaleVoice(): PhonicsFemaleVoiceName {
  return preferredFemaleVoice;
}

export function setPhonicsFemaleVoice(voice: PhonicsFemaleVoiceName) {
  preferredFemaleVoice = voice === 'Zephyr' ? 'Zephyr' : 'Kore';
}

function buildAudioCacheKey(params: {
  voiceName: PhonicsFemaleVoiceName;
  kind: 'phoneme' | 'word' | 'cue';
  grapheme?: string;
  text?: string;
  anchorWord?: string;
}): string {
  return [
    params.voiceName,
    params.kind,
    (params.grapheme || '').trim().toLowerCase(),
    (params.anchorWord || '').trim().toLowerCase(),
    (params.text || '').trim().toLowerCase(),
  ].join('::');
}

function base64WavToObjectUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

async function fetchHumanPhonicsAudioUrl(params: {
  kind: 'phoneme' | 'word' | 'cue';
  grapheme?: string;
  text?: string;
  anchorWord?: string;
}): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const voiceName = preferredFemaleVoice;
  const key = buildAudioCacheKey({ voiceName, ...params });

  const cached = clientWavCache.get(key);
  if (cached) return cached;

  const existing = inFlightWavRequests.get(key);
  if (existing) return existing;

  const reqPromise = (async () => {
    try {
      const res = await apiClient.generatePhonicsSpeech({
        kind: params.kind,
        grapheme: params.grapheme,
        text: params.text,
        anchorWord: params.anchorWord,
        voiceName,
      });
      if (!res.success || !res.audioBase64) return null;
      const objUrl = base64WavToObjectUrl(res.audioBase64, res.mimeType || 'audio/wav');
      if (clientWavCache.size >= 250) {
        const oldestKey = clientWavCache.keys().next().value;
        if (oldestKey) {
          const oldUrl = clientWavCache.get(oldestKey);
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          clientWavCache.delete(oldestKey);
        }
      }
      clientWavCache.set(key, objUrl);
      return objUrl;
    } catch {
      return null;
    } finally {
      inFlightWavRequests.delete(key);
    }
  })();

  inFlightWavRequests.set(key, reqPromise);
  return reqPromise;
}

function playObjectUrl(
  url: string,
  seqId: number,
  playbackRate = 1
): Promise<boolean> {
  return new Promise((resolve) => {
    if (seqId !== activePlaybackSeq) {
      resolve(false);
      return;
    }
    try {
      if (activeAudioEl) {
        activeAudioEl.pause();
        activeAudioEl.currentTime = 0;
        activeAudioEl = null;
      }
      const audio = new Audio(url);
      const safeRate = clampPhonicsRate(playbackRate);
      const pitchAudio = audio as HTMLAudioElement & {
        preservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
        mozPreservesPitch?: boolean;
      };
      pitchAudio.preservesPitch = true;
      pitchAudio.webkitPreservesPitch = true;
      pitchAudio.mozPreservesPitch = true;
      audio.playbackRate = safeRate;
      audio.volume = 1.0;
      activeAudioEl = audio;

      let finished = false;
      const finish = (played: boolean) => {
        if (finished) return;
        finished = true;
        if (activeAudioEl === audio) {
          activeAudioEl = null;
        }
        resolve(played);
      };

      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => finish(false));
      }
    } catch {
      resolve(false);
    }
  });
}

function selectBritishFemaleSpeechVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const preferredPatterns = [
    /google uk english female/i,
    /microsoft libby/i,
    /microsoft sonia/i,
    /microsoft hazel/i,
    /kate|serena|martha|stephanie/i,
  ];
  for (const pat of preferredPatterns) {
    const match = voices.find((v) => pat.test(v.name) && /en[-_]?gb/i.test(v.lang));
    if (match) return match;
  }
  const anyGb = voices.find((v) => /en[-_]?gb/i.test(v.lang) && !/male/i.test(v.name));
  if (anyGb) return anyGb;
  const anyGbVoice = voices.find((v) => /en[-_]?gb/i.test(v.lang));
  if (anyGbVoice) return anyGbVoice;
  const anyEnFemale = voices.find((v) => /^en/i.test(v.lang) && /female|samantha|victoria|karen|zira|aria/i.test(v.name));
  if (anyEnFemale) return anyEnFemale;
  return voices.find((v) => /^en/i.test(v.lang)) || voices[0] || null;
}

function speakViaWebSpeechFallback(
  text: string,
  seqId: number,
  playbackRate = 1
): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || seqId !== activePlaybackSeq) {
      resolve(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-GB';
      const voice = selectBritishFemaleSpeechVoice();
      if (voice) utter.voice = voice;
      utter.rate = clampPhonicsRate(playbackRate);
      utter.pitch = 1.06;

      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };

      utter.onend = () => done(true);
      utter.onerror = () => done(false);
      window.speechSynthesis.speak(utter);
      const maxWait = Math.max(2000, Math.min(18000, text.length * 140));
      window.setTimeout(() => done(true), maxWait);
    } catch {
      resolve(false);
    }
  });
}

export function stopAllPhonicsAudio() {
  activePlaybackSeq += 1;
  try {
    stopActiveScheduledSources();
    if (activeBufferSource) {
      try {
        activeBufferSource.onended = null;
        activeBufferSource.stop();
        activeBufferSource.disconnect();
      } catch {
        // ignore
      }
      activeBufferSource = null;
    }
    if (activeAudioEl) {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
      activeAudioEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
  updatePlaybackState({
    isPlaying: false,
    activeKey: null,
    activeLabel: null,
  });
}

export function playSoftFeedbackChime(freq = 660, duration = 0.14) {
  const out = getSharedAudioOutput();
  if (!out) return;
  try {
    if (out.ctx.state === 'suspended') {
      void out.ctx.resume().catch(() => {});
    }
    const now = out.ctx.currentTime;
    const osc = out.ctx.createOscillator();
    const gain = out.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(out.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // ignore
  }
}

/**
 * Pre-warms static local British English teacher WAV clips (and when authenticated, server Gemini TTS clips)
 * into memory so tapping any letter, blend, word, or sentence plays instantaneously.
 */
export function preloadPhonicsAudio(
  items: Array<{
    kind: 'phoneme' | 'word' | 'cue';
    grapheme?: string;
    text?: string;
    anchorWord?: string;
  }>
) {
  if (typeof window === 'undefined' || items.length === 0) return;
  const voice = preferredFemaleVoice;
  const urls = new Set<string>();
  const serverWarmupItems: Array<{
    kind: 'word' | 'cue';
    grapheme?: string;
    text?: string;
    anchorWord?: string;
  }> = [];

  for (const item of items.slice(0, 80)) {
    if ((item.kind === 'phoneme' || item.kind === 'cue') && item.grapheme) {
      const cleanG = item.grapheme.trim().toLowerCase();
      if (STATIC_BLEND_PHONEME_KEYS.has(cleanG)) {
        urls.add(getStaticPhonemeUrl(cleanG, voice));
      } else {
        const tokens = resolveTokensForSegment(item.grapheme);
        for (const tok of tokens) {
          urls.add(getStaticPhonemeUrl(tok, voice));
        }
      }
    }
    const wordCandidate = item.kind === 'word' ? item.text : item.anchorWord;
    if (wordCandidate) {
      const sentUrl = getStaticSentenceUrl(wordCandidate);
      if (sentUrl) {
        urls.add(sentUrl);
      } else {
        const wordUrl = getStaticWordUrl(wordCandidate);
        if (wordUrl) {
          urls.add(wordUrl);
        } else if (serverWarmupItems.length < 14) {
          serverWarmupItems.push({
            kind: item.kind === 'cue' && item.grapheme ? 'cue' : 'word',
            grapheme: item.grapheme,
            text: wordCandidate,
            anchorWord: item.anchorWord,
          });
        }
      }
    }
  }

  const queue = Array.from(urls);
  let idx = 0;
  const runWorker = async () => {
    while (idx < queue.length) {
      const url = queue[idx++];
      if (url) {
        await loadDecodedAudioBuffer(url);
        await loadStaticBlobUrl(url);
      }
    }
  };
  void Promise.all([runWorker(), runWorker()]);

  if (serverWarmupItems.length > 0 && apiClient.hasStoredToken()) {
    void (async () => {
      const hasTts = await isServerTtsAvailable();
      if (!hasTts) return;
      for (const warm of serverWarmupItems) {
        await fetchHumanPhonicsAudioUrl(warm);
      }
    })();
  }
}

async function speakWholePhonicsWordInternal(
  text: string,
  rate: number,
  seqId: number
): Promise<boolean> {
  const cleaned = text.trim();
  if (!cleaned || seqId !== activePlaybackSeq) return false;

  // 1) Check bundled human teacher sentence/passage WAV library first
  const staticSentenceUrl = getStaticSentenceUrl(cleaned);
  if (staticSentenceUrl) {
    const ok = await playStaticWavUrl(staticSentenceUrl, seqId, rate);
    if (ok || seqId !== activePlaybackSeq) return ok;
  }

  // 2) Check bundled human teacher single-word WAV library
  if (!/\s/.test(cleaned)) {
    const staticWordUrl = getStaticWordUrl(cleaned);
    if (staticWordUrl) {
      const ok = await playStaticWavUrl(staticWordUrl, seqId, rate);
      if (ok || seqId !== activePlaybackSeq) return ok;
    }
  }

  // 3) Fall back cleanly to server-side neural British English human TTS (with caching) when authenticated & configured
  if (apiClient.hasStoredToken() && (await isServerTtsAvailable())) {
    if (seqId !== activePlaybackSeq) return false;
    const url = await fetchHumanPhonicsAudioUrl({
      kind: 'word',
      text: cleaned,
    });
    if (seqId !== activePlaybackSeq) return false;

    if (url) {
      const ok = await playObjectUrl(url, seqId, rate);
      if (ok || seqId !== activePlaybackSeq) return ok;
    }
  }

  if (seqId !== activePlaybackSeq) return false;

  // 4) Always-available British English Web Speech API fallback so words & short sentences never go silent offline
  return speakViaWebSpeechFallback(cleaned, seqId, rate);
}

/**
 * Plays a pure phoneme sound (or blend/syllable) using the pre-recorded British English human female teacher voice,
 * returning a Promise that resolves cleanly when spoken audio finishes or fails safely.
 */
export async function playPurePhonemeSoundAsync(
  graphemeOrSegment: string,
  options?: {
    rate?: number;
    anchorWord?: string;
    includeWordCue?: boolean;
    wordContext?: string;
  }
): Promise<void> {
  unlockPhonicsAudio();
  stopAllPhonicsAudio();
  const seqId = activePlaybackSeq;
  const speed = clampPhonicsRate(options?.rate ?? 1);
  const voice = preferredFemaleVoice;
  const cleanBlendKey = graphemeOrSegment.trim().toLowerCase();

  updatePlaybackState({
    isPlaying: true,
    activeKey: cleanBlendKey,
    activeLabel: `Sound "${graphemeOrSegment.replace(/\s*\([^)]*\)$/, '')}"`,
    errorMessage: null,
  });

  try {
    let playedHumanPhoneme = false;
    const altVoice: PhonicsFemaleVoiceName = voice === 'Zephyr' ? 'Kore' : 'Zephyr';

    // 1) Direct pre-recorded human blend / syllable chunk if available in verified bank (with duration guard + altVoice fallback)
    if (STATIC_BLEND_PHONEME_KEYS.has(cleanBlendKey)) {
      let ok = await playStaticWavUrl(getStaticPhonemeUrl(cleanBlendKey, voice), seqId, speed, true);
      if (!ok && seqId === activePlaybackSeq) {
        ok = await playStaticWavUrl(getStaticPhonemeUrl(cleanBlendKey, altVoice), seqId, speed, true);
      }
      if (seqId !== activePlaybackSeq) return;
      playedHumanPhoneme = ok;
    }

    // 2) Single pre-recorded canonical phoneme WAVs or seamless WebAudio-stitched cluster/rime buffers
    const tokens = resolveTokensForSegment(graphemeOrSegment, options?.wordContext);
    if (!playedHumanPhoneme && tokens.length > 0 && seqId === activePlaybackSeq) {
      const resolvedBuffers: AudioBuffer[] = [];
      let allLoaded = true;
      for (const tok of tokens) {
        if (seqId !== activePlaybackSeq) return;
        let buf = await loadNormalizedPhonemeBuffer(getStaticPhonemeUrl(tok, voice));
        if (!buf && seqId === activePlaybackSeq) {
          buf = await loadNormalizedPhonemeBuffer(getStaticPhonemeUrl(tok, altVoice));
        }
        if (!buf) {
          allLoaded = false;
          break;
        }
        resolvedBuffers.push(buf);
      }
      if (seqId !== activePlaybackSeq) return;
      if (allLoaded && resolvedBuffers.length > 0) {
        const isCluster = resolvedBuffers.length > 1;
        const ok = await playBufferSequence(resolvedBuffers, seqId, {
          playbackRate: speed < 0.9 ? 0.92 : 1.0,
          overlapSec: isCluster ? 0.01 : 0,
        });
        if (seqId !== activePlaybackSeq) return;
        playedHumanPhoneme = ok;
      }
    }

    // 3) Server-side neural British English human TTS fallback for custom graphemes (when authenticated & configured)
    if (!playedHumanPhoneme && seqId === activePlaybackSeq && apiClient.hasStoredToken() && (await isServerTtsAvailable())) {
      const kind: 'phoneme' | 'cue' =
        options?.includeWordCue && options?.anchorWord ? 'cue' : 'phoneme';
      const url = await fetchHumanPhonicsAudioUrl({
        kind,
        grapheme: graphemeOrSegment,
        anchorWord: options?.anchorWord,
      });
      if (seqId !== activePlaybackSeq) return;
      if (url) {
        const ok = await playObjectUrl(url, seqId, speed);
        if (ok) {
          playedHumanPhoneme = true;
        }
      }
    }

    // 4) Last-resort British English SpeechSynthesis cue if audio files were unreachable
    if (!playedHumanPhoneme && seqId === activePlaybackSeq) {
      const fallbackText = options?.anchorWord || graphemeOrSegment.replace(/\s*\([^)]*\)$/, '');
      playedHumanPhoneme = await speakViaWebSpeechFallback(fallbackText, seqId, speed);
    }

    if (seqId !== activePlaybackSeq) return;

    if (!playedHumanPhoneme) {
      updatePlaybackState({
        errorMessage: `Unable to play teacher voice for "${graphemeOrSegment}". Check audio settings and tap Replay.`,
      });
      return;
    }

    if (seqId === activePlaybackSeq && options?.includeWordCue && options.anchorWord) {
      await new Promise((r) => window.setTimeout(r, Math.round(130 / speed)));
      if (seqId === activePlaybackSeq) {
        await speakWholePhonicsWordInternal(options.anchorWord.trim(), speed, seqId);
      }
    }
  } finally {
    if (seqId === activePlaybackSeq) {
      updatePlaybackState({
        isPlaying: false,
        activeKey: null,
        activeLabel: null,
      });
    }
  }
}

/**
 * Plays ONLY the pure phoneme sound(s) for a letter, digraph, blend, or sound button
 * using the British English human female teacher voice (cached for instant replay).
 */
export function playPurePhonemeSound(
  graphemeOrSegment: string,
  options?: {
    rate?: number;
    anchorWord?: string;
    includeWordCue?: boolean;
    wordContext?: string;
  }
): number {
  unlockPhonicsAudio();
  void playPurePhonemeSoundAsync(graphemeOrSegment, options);
  const speed = clampPhonicsRate(options?.rate ?? 1);
  return Math.round((options?.includeWordCue ? 950 : 480) / speed);
}

/**
 * Speaks a real whole English word or decodable reading sentence in a warm British English female teacher voice.
 */
export async function speakWholePhonicsWordAsync(text: string, rate = 1.0): Promise<void> {
  const cleaned = text.trim();
  if (!cleaned) return;
  unlockPhonicsAudio();
  stopAllPhonicsAudio();
  const seqId = activePlaybackSeq;
  const speed = clampPhonicsRate(rate);

  updatePlaybackState({
    isPlaying: true,
    activeKey: cleaned.toLowerCase(),
    activeLabel: cleaned.length > 36 ? `${cleaned.slice(0, 34)}...` : cleaned,
    errorMessage: null,
  });

  try {
    const ok = await speakWholePhonicsWordInternal(cleaned, speed, seqId);
    if (!ok && seqId === activePlaybackSeq) {
      updatePlaybackState({
        errorMessage: 'Voice audio could not play right now. Check connection and tap Replay.',
      });
    }
  } finally {
    if (seqId === activePlaybackSeq) {
      updatePlaybackState({
        isPlaying: false,
        activeKey: null,
        activeLabel: null,
      });
    }
  }
}

export function speakWholePhonicsWord(text: string, rate = 1.0) {
  unlockPhonicsAudio();
  void speakWholePhonicsWordAsync(text, rate);
}
