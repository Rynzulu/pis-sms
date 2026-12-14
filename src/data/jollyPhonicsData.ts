import { JollyPhonicsBlendWord, JollyPhonicsSoundItem, JollyPhonicsStep, MasteryReadingStage } from '../types';
import { PHONICS_SOUND_PROGRESSION } from './jollyPhonicsSoundBanks';

const RAW_JOLLY_PHONICS_STEPS: JollyPhonicsStep[] = [
  {
    step_number: 1,
    mastery_stage: 1,
    group_label: 'Group 1 Sounds',
    title: 'First Sounds & Blending: s, a, t, i, p, n',
    objective: 'Hear the pure letter sounds (not letter names), blend CVC words, and read your first short sentences.',
    sounds: [
      {
        grapheme: 's',
        phoneme_cue: '/s/ as in snake',
        speech_text: 'snake',
        anchor_word: 'snake',
        story_cue: 'A spotted snake slithers through the tall grass making a soft hissing sound.',
        action_guide: 'Weave your hand in an S shape like a snake and hiss continuously.',
        formation_tip: 'Start at the top, curve back, swoop across, and curve round to the bottom.',
        example_words: ['sat', 'sit', 'sip', 'pin'],
      },
      {
        grapheme: 'a',
        phoneme_cue: '/a/ as in ant',
        speech_text: 'ant',
        anchor_word: 'ant',
        story_cue: 'Little ants tickle up your arm during a picnic on the grass.',
        action_guide: 'Wiggle your fingers up your arm and say the short crisp /a/ sound.',
        formation_tip: 'Make a round c shape, go straight up, and come straight down with a tail.',
        example_words: ['ant', 'at', 'sat', 'tap'],
      },
      {
        grapheme: 't',
        phoneme_cue: '/t/ as in tap',
        speech_text: 'tap',
        anchor_word: 'tap',
        story_cue: 'Watch a tennis ball bounce back and forth across the net.',
        action_guide: 'Turn your head side to side and make a crisp unvoiced tongue tap (no "uh").',
        formation_tip: 'Start tall, go straight down with a little hook, then cross near the top.',
        example_words: ['tap', 'tin', 'sit', 'pat'],
      },
      {
        grapheme: 'i',
        phoneme_cue: '/i/ as in ink',
        speech_text: 'ink',
        anchor_word: 'ink',
        story_cue: 'Inky the mouse spills black ink and twitches his whiskers.',
        action_guide: 'Pretend to be a mouse cleaning whiskers and say the short /i/ sound.',
        formation_tip: 'Go straight down with a small flick, then add a neat dot on top.',
        example_words: ['in', 'it', 'pin', 'tin'],
      },
      {
        grapheme: 'p',
        phoneme_cue: '/p/ as in puff',
        speech_text: 'puff',
        anchor_word: 'puff',
        story_cue: 'Blow out the bright candles on a birthday cake with a gentle puff.',
        action_guide: 'Hold up one finger like a candle and release a soft unvoiced lip puff.',
        formation_tip: 'Go straight down under the line, bounce back up, and draw a round tummy.',
        example_words: ['pat', 'pan', 'pin', 'tap'],
      },
      {
        grapheme: 'n',
        phoneme_cue: '/n/ as in net',
        speech_text: 'net',
        anchor_word: 'net',
        story_cue: 'A noisy toy airplane zooms overhead across the sky.',
        action_guide: 'Stretch your arms like airplane wings and hum steadily through your nose.',
        formation_tip: 'Go down, bounce straight back up, and arch over to the bottom.',
        example_words: ['nap', 'nip', 'pin', 'tin'],
      },
    ],
    blending_words: [
      { word: 'sat', segments: ['s', 'a', 't'], meaning_cue: 'Sit down on a mat.' },
      { word: 'pin', segments: ['p', 'i', 'n'], meaning_cue: 'A small sharp sewing pin.' },
      { word: 'tap', segments: ['t', 'a', 'p'], meaning_cue: 'Water comes out of a tap.' },
      { word: 'pan', segments: ['p', 'a', 'n'], meaning_cue: 'A pot or frying pan.' },
      { word: 'tin', segments: ['t', 'i', 'n'], meaning_cue: 'A metal cup or tin can.' },
      { word: 'nap', segments: ['n', 'a', 'p'], meaning_cue: 'A short daytime sleep.' },
    ],
    tricky_words: ['I', 'the'],
    decodable_sentences: [
      'I sat in a pan.',
      'Pat the tin tap.',
      'Pip can nap at the pit.',
    ],
    quick_checks: [
      {
        question_id: 's1-q1',
        prompt: 'Listen to the sound. Which word begins with the /s/ hiss?',
        speak_word: 'sat',
        speak_phoneme: 's',
        options: ['sat', 'pin', 'nap'],
        correct_option: 'sat',
      },
      {
        question_id: 's1-q2',
        prompt: 'Blend the three pure sounds /p/ - /i/ - /n/. Which word do you read?',
        speak_word: 'pin',
        options: ['pan', 'pin', 'tap'],
        correct_option: 'pin',
      },
      {
        question_id: 's1-q3',
        prompt: 'Which short vowel sound is in the middle of "tap"?',
        speak_word: 'tap',
        speak_phoneme: 'a',
        options: ['a', 'i', 'n'],
        correct_option: 'a',
      },
    ],
  },
  {
    step_number: 2,
    mastery_stage: 1,
    group_label: 'Group 2 Sounds',
    title: 'Action Consonants & Short e: ck, e, h, r, m, d',
    objective: 'Master the double-letter /k/ spelling (ck) and blend 6 new everyday sounds with Group 1.',
    sounds: [
      {
        grapheme: 'ck',
        phoneme_cue: '/k/ as in kick',
        speech_text: 'kick',
        anchor_word: 'kick',
        story_cue: 'Dancers click wooden castanets together in time with music.',
        action_guide: 'Snap fingers like clicking castanets while making a crisp /k/ sound.',
        formation_tip: 'Write curly c followed closely by tall kicking k.',
        example_words: ['cat', 'kick', 'sack', 'pick'],
      },
      {
        grapheme: 'e',
        phoneme_cue: '/e/ as in egg',
        speech_text: 'egg',
        anchor_word: 'egg',
        story_cue: 'Crack an egg carefully on the edge of the breakfast pan.',
        action_guide: 'Tap an imaginary egg on the edge of a pan and say short /e/.',
        formation_tip: 'Go across the middle, loop up and round like c.',
        example_words: ['pen', 'hen', 'ten', 'net'],
      },
      {
        grapheme: 'h',
        phoneme_cue: '/h/ as in hop',
        speech_text: 'hop',
        anchor_word: 'hop',
        story_cue: 'After a fast hopping race, catch your breath panting softly.',
        action_guide: 'Hold a hand in front of your mouth and puff warm unvoiced air.',
        formation_tip: 'Start tall, go straight down, bounce halfway up, and arch over.',
        example_words: ['hat', 'hen', 'hip', 'hit'],
      },
      {
        grapheme: 'r',
        phoneme_cue: '/r/ as in rip',
        speech_text: 'rip',
        anchor_word: 'rip',
        story_cue: 'A playful puppy tugs on an old rag and growls gently.',
        action_guide: 'Pretend to tug a rag gently and hold a smooth /r/ sound.',
        formation_tip: 'Go straight down, bounce back up, and curve a little roof at the top.',
        example_words: ['rat', 'red', 'rip', 'ran'],
      },
      {
        grapheme: 'm',
        phoneme_cue: '/m/ as in meal',
        speech_text: 'meal',
        anchor_word: 'meal',
        story_cue: 'Warm nshima and stew smells delicious on the dinner table.',
        action_guide: 'Rub your tummy in circles and hum /m/ with lips closed.',
        formation_tip: 'Go down, bounce up and arch twice cleanly to the baseline.',
        example_words: ['mat', 'man', 'men', 'mad'],
      },
      {
        grapheme: 'd',
        phoneme_cue: '/d/ as in drum',
        speech_text: 'drum',
        anchor_word: 'drum',
        story_cue: 'Beat a steady rhythm on a school drum during morning assembly.',
        action_guide: 'Move hands up and down like beating a drum with a crisp /d/ tap.',
        formation_tip: 'Make a round c first, climb tall to the top, and trace down with a flick.',
        example_words: ['dad', 'did', 'dip', 'red'],
      },
    ],
    blending_words: [
      { word: 'hen', segments: ['h', 'e', 'n'], meaning_cue: 'A farm bird that lays eggs.' },
      { word: 'red', segments: ['r', 'e', 'd'], meaning_cue: 'A bright warm color.' },
      { word: 'man', segments: ['m', 'a', 'n'], meaning_cue: 'A grown man.' },
      { word: 'sack', segments: ['s', 'a', 'ck'], meaning_cue: 'A large bag for grain.' },
      { word: 'kick', segments: ['k', 'i', 'ck'], meaning_cue: 'Strike a football with your foot.' },
      { word: 'mend', segments: ['m', 'e', 'n', 'd'], meaning_cue: 'Fix something that broke.' },
    ],
    tricky_words: ['he', 'she', 'me'],
    decodable_sentences: [
      'He had a red hen.',
      'She can pick up the sack.',
      'Dan met me at the mat.',
    ],
    quick_checks: [
      {
        question_id: 's2-q1',
        prompt: 'Blend /h/ - /e/ - /n/. Which word matches?',
        speak_word: 'hen',
        options: ['hat', 'hen', 'hid'],
        correct_option: 'hen',
      },
      {
        question_id: 's2-q2',
        prompt: 'Which ending letters make one /k/ sound in "sack"?',
        speak_word: 'sack',
        speak_phoneme: 'ck',
        options: ['ck', 'sh', 'at'],
        correct_option: 'ck',
      },
      {
        question_id: 's2-q3',
        prompt: 'Tap the word that begins with the /m/ hum.',
        speak_word: 'mend',
        speak_phoneme: 'm',
        options: ['red', 'mend', 'dad'],
        correct_option: 'mend',
      },
    ],
  },
  {
    step_number: 3,
    mastery_stage: 1,
    group_label: 'Group 3 Sounds',
    title: 'Vowels & Liquids: g, o, u, l, f, b',
    objective: 'Add short vowels o and u alongside clear voiced consonants to read longer everyday sentences.',
    sounds: [
      {
        grapheme: 'g',
        phoneme_cue: '/g/ as in go',
        speech_text: 'go',
        anchor_word: 'go',
        story_cue: 'Water gurgles down a drainpipe after a fresh rain shower.',
        action_guide: 'Spiral your hand downward like gurgling water with a soft /g/.',
        formation_tip: 'Start with c, go up, come down below the line, and curl a tail.',
        example_words: ['get', 'gap', 'bag', 'dig'],
      },
      {
        grapheme: 'o',
        phoneme_cue: '/o/ as in on',
        speech_text: 'on',
        anchor_word: 'on',
        story_cue: 'Click the bedroom light switch on and off before reading.',
        action_guide: 'Flip a wall switch up and down with short rounded /o/.',
        formation_tip: 'Start at the top, curve around in a clean circle, and close it.',
        example_words: ['hot', 'pot', 'dog', 'log'],
      },
      {
        grapheme: 'u',
        phoneme_cue: '/u/ as in up',
        speech_text: 'up',
        anchor_word: 'up',
        story_cue: 'Push open a wide umbrella when raindrops begin to fall.',
        action_guide: 'Push one hand upward like opening an umbrella: short /u/.',
        formation_tip: 'Go down, curve round the bottom like a cup, go up and back down.',
        example_words: ['sun', 'cup', 'bus', 'mug'],
      },
      {
        grapheme: 'l',
        phoneme_cue: '/l/ as in leg',
        speech_text: 'leg',
        anchor_word: 'leg',
        story_cue: 'Taste a sweet fruit lollipop slowly after lunch.',
        action_guide: 'Hold tongue tip behind top teeth for a steady liquid /l/.',
        formation_tip: 'Start tall at the top and draw a straight line down with a tiny curve.',
        example_words: ['leg', 'lip', 'log', 'bell'],
      },
      {
        grapheme: 'f',
        phoneme_cue: '/f/ as in fan',
        speech_text: 'fan',
        anchor_word: 'fan',
        story_cue: 'Air gently rushes out from a floating inflatable fish toy.',
        action_guide: 'Press hands slowly together letting smooth air flow for /f/.',
        formation_tip: 'Hook over at the top, go straight down, and cross neatly.',
        example_words: ['fan', 'fig', 'fit', 'off'],
      },
      {
        grapheme: 'b',
        phoneme_cue: '/b/ as in bat',
        speech_text: 'bat',
        anchor_word: 'bat',
        story_cue: 'Swing a wooden bat to hit a bouncing ball across the pitch.',
        action_guide: 'Swing an imaginary bat with both hands for a crisp /b/.',
        formation_tip: 'Start tall, go straight down, bounce halfway up, and loop round right.',
        example_words: ['bat', 'bed', 'bus', 'tub'],
      },
    ],
    blending_words: [
      { word: 'dog', segments: ['d', 'o', 'g'], meaning_cue: 'A friendly guard dog.' },
      { word: 'sun', segments: ['s', 'u', 'n'], meaning_cue: 'The bright daytime star.' },
      { word: 'bag', segments: ['b', 'a', 'g'], meaning_cue: 'A school book bag.' },
      { word: 'bus', segments: ['b', 'u', 's'], meaning_cue: 'A vehicle taking learners to school.' },
      { word: 'frog', segments: ['f', 'r', 'o', 'g'], meaning_cue: 'A green pond hopper.' },
      { word: 'plum', segments: ['p', 'l', 'u', 'm'], meaning_cue: 'A juicy round fruit.' },
    ],
    tricky_words: ['we', 'be', 'was'],
    decodable_sentences: [
      'The big dog sat on a log.',
      'We got on the red bus in the sun.',
      'A little frog was in the mud.',
    ],
    quick_checks: [
      {
        question_id: 's3-q1',
        prompt: 'Blend /s/ - /u/ - /n/. What word did you make?',
        speak_word: 'sun',
        options: ['sit', 'sun', 'bat'],
        correct_option: 'sun',
      },
      {
        question_id: 's3-q2',
        prompt: 'Listen to the opening air sound. Which letter starts "frog"?',
        speak_word: 'frog',
        speak_phoneme: 'f',
        options: ['f', 'b', 'g'],
        correct_option: 'f',
      },
      {
        question_id: 's3-q3',
        prompt: 'Read: "The dog sat on a log." Where did the dog sit?',
        speak_word: 'log',
        options: ['bus', 'log', 'cup'],
        correct_option: 'log',
      },
    ],
  },
  {
    step_number: 4,
    mastery_stage: 2,
    group_label: 'Group 4 Sounds',
    title: 'Long Vowel Digraphs: ai, j, oa, ie, ee, or',
    objective: 'Understand that two letters can work together to spell one long vowel sound.',
    sounds: [
      {
        grapheme: 'ai',
        phoneme_cue: '/ai/ as in rain',
        speech_text: 'rain',
        anchor_word: 'rain',
        story_cue: 'Cup your hand behind your ear when rain makes it hard to hear.',
        action_guide: 'Cup one hand over your ear and hold the long /ai/ sound.',
        formation_tip: 'Write round a then dot i right beside it without a big gap.',
        example_words: ['rain', 'pain', 'sail', 'train'],
      },
      {
        grapheme: 'j',
        phoneme_cue: '/j/ as in jam',
        speech_text: 'jam',
        anchor_word: 'jam',
        story_cue: 'A colorful plate of fruit jelly wobbles back and forth.',
        action_guide: 'Wobble gently like jelly on a plate and release /j/.',
        formation_tip: 'Go down below the line, hook left, and add a small dot on top.',
        example_words: ['jam', 'jet', 'jug', 'job'],
      },
      {
        grapheme: 'oa',
        phoneme_cue: '/oa/ as in boat',
        speech_text: 'boat',
        anchor_word: 'boat',
        story_cue: 'See a wooden goat climbing into a small river boat!',
        action_guide: 'Bring your hand over your mouth in surprise for /oa/.',
        formation_tip: 'Keep o and a the same height sitting neatly on the line.',
        example_words: ['boat', 'goat', 'coat', 'road'],
      },
      {
        grapheme: 'ie',
        phoneme_cue: '/ie/ as in tie',
        speech_text: 'tie',
        anchor_word: 'tie',
        story_cue: 'Stand smartly in your school uniform and straighten your tie.',
        action_guide: 'Salute politely at your brow for long /ie/.',
        formation_tip: 'Write i followed closely by e.',
        example_words: ['tie', 'pie', 'lie', 'cried'],
      },
      {
        grapheme: 'ee',
        phoneme_cue: '/ee/ as in bee',
        speech_text: 'bee',
        anchor_word: 'bee',
        story_cue: 'Hear a donkey braying "ee-or!" near the acacia trees.',
        action_guide: 'Put hands by your head like donkey ears flapping for /ee/.',
        formation_tip: 'Write two neat e letters side by side.',
        example_words: ['bee', 'see', 'tree', 'seed'],
      },
      {
        grapheme: 'or',
        phoneme_cue: '/or/ as in fork',
        speech_text: 'fork',
        anchor_word: 'fork',
        story_cue: 'Listen for the second half of the donkey sound "ee-OR".',
        action_guide: 'Dip your hand ears down like a donkey head for /or/.',
        formation_tip: 'Write round o and neat r together.',
        example_words: ['for', 'fork', 'corn', 'horn'],
      },
    ],
    blending_words: [
      { word: 'rain', segments: ['r', 'ai', 'n'], meaning_cue: 'Water drops falling from clouds.' },
      { word: 'boat', segments: ['b', 'oa', 't'], meaning_cue: 'A vessel that floats on water.' },
      { word: 'tree', segments: ['t', 'r', 'ee'], meaning_cue: 'A tall plant with branches.' },
      { word: 'fork', segments: ['f', 'or', 'k'], meaning_cue: 'A tool used for eating.' },
      { word: 'tie', segments: ['t', 'ie'], meaning_cue: 'Worn around a shirt collar.' },
      { word: 'jam', segments: ['j', 'a', 'm'], meaning_cue: 'Sweet fruit spread for bread.' },
    ],
    tricky_words: ['to', 'do', 'are'],
    decodable_sentences: [
      'See the goat sail in the boat.',
      'We put sweet jam on the pie in the rain.',
      'Look at the tall green tree by the road.',
    ],
    quick_checks: [
      {
        question_id: 's4-q1',
        prompt: 'Which two letters make the long sound in "rain"?',
        speak_word: 'rain',
        speak_phoneme: 'ai',
        options: ['ai', 'oa', 'ee'],
        correct_option: 'ai',
      },
      {
        question_id: 's4-q2',
        prompt: 'Blend /b/ - /oa/ - /t/ together.',
        speak_word: 'boat',
        options: ['beat', 'boat', 'boot'],
        correct_option: 'boat',
      },
      {
        question_id: 's4-q3',
        prompt: 'Which word has the /ee/ digraph?',
        speak_word: 'tree',
        speak_phoneme: 'ee',
        options: ['horn', 'tree', 'jam'],
        correct_option: 'tree',
      },
    ],
  },
  {
    step_number: 5,
    mastery_stage: 2,
    group_label: 'Group 5 Sounds',
    title: 'Digraphs & Double oo: z, w, ng, v, oo (short), oo (long)',
    objective: 'Distinguish short /oo/ (book) from long /oo/ (moon) and blend ng endings smoothly.',
    sounds: [
      {
        grapheme: 'z',
        phoneme_cue: '/z/ as in zoo',
        speech_text: 'zoo',
        anchor_word: 'zoo',
        story_cue: 'Busy bees buzz happily over bright garden flowers.',
        action_guide: 'Flap elbows like bee wings and buzz continuously.',
        formation_tip: 'Go across the top, slant down left, and slide across the bottom.',
        example_words: ['zip', 'zoo', 'buzz', 'zebra'],
      },
      {
        grapheme: 'w',
        phoneme_cue: '/w/ as in wind',
        speech_text: 'wind',
        anchor_word: 'wind',
        story_cue: 'Cool evening wind blows gently across your open hands.',
        action_guide: 'Round your lips and glide smoothly into /w/.',
        formation_tip: 'Slant down, up, down, and up in sharp neat points.',
        example_words: ['win', 'web', 'wet', 'wind'],
      },
      {
        grapheme: 'ng',
        phoneme_cue: '/ng/ as in ring',
        speech_text: 'ring',
        anchor_word: 'ring',
        story_cue: 'Lift a heavy barbell weight up high like a strong champion!',
        action_guide: 'Lift an imaginary weight and hold the ringing nasal /ng/.',
        formation_tip: 'Write n followed smoothly by g with its tail below the line.',
        example_words: ['ring', 'sing', 'king', 'long'],
      },
      {
        grapheme: 'v',
        phoneme_cue: '/v/ as in van',
        speech_text: 'van',
        anchor_word: 'van',
        story_cue: 'Uncle drives the delivery van smoothly along the village lane.',
        action_guide: 'Hold a steering wheel and vibrate top teeth on bottom lip for /v/.',
        formation_tip: 'Slant down to a point and straight back up.',
        example_words: ['van', 'vet', 'vest', 'visit'],
      },
      {
        grapheme: 'oo (short)',
        phoneme_cue: '/oo/ as in book',
        speech_text: 'book',
        anchor_word: 'book',
        story_cue: 'A cuckoo clock pops open for the quick short /oo/ chime.',
        action_guide: 'Pop your head forward slightly for the quick short sound.',
        formation_tip: 'Write two round o letters closely together.',
        example_words: ['book', 'look', 'foot', 'wood'],
      },
      {
        grapheme: 'oo (long)',
        phoneme_cue: '/oo/ as in moon',
        speech_text: 'moon',
        anchor_word: 'moon',
        story_cue: 'Lean back slowly for the long cuckoo call under the silver moon.',
        action_guide: 'Move your head back slowly and stretch out long /oo/.',
        formation_tip: 'Same double oo spelling—listen to the word meaning to check short or long!',
        example_words: ['moon', 'spoon', 'zoo', 'food'],
      },
    ],
    blending_words: [
      { word: 'ring', segments: ['r', 'i', 'ng'], meaning_cue: 'A bell makes a ring sound.' },
      { word: 'book', segments: ['b', 'oo', 'k'], meaning_cue: 'Read stories inside a book.' },
      { word: 'moon', segments: ['m', 'oo', 'n'], meaning_cue: 'Shines brightly in the night sky.' },
      { word: 'van', segments: ['v', 'a', 'n'], meaning_cue: 'A transport vehicle.' },
      { word: 'swim', segments: ['s', 'w', 'i', 'm'], meaning_cue: 'Move through water.' },
      { word: 'zip', segments: ['z', 'i', 'p'], meaning_cue: 'Fastens a jacket or school bag.' },
    ],
    tricky_words: ['all', 'you', 'your'],
    decodable_sentences: [
      'Look at the bright moon at the zoo.',
      'The king can sing a long song.',
      'You can read a good book in the van.',
    ],
    quick_checks: [
      {
        question_id: 's5-q1',
        prompt: 'Which word ends with the ringing /ng/ sound?',
        speak_word: 'ring',
        speak_phoneme: 'ng',
        options: ['van', 'ring', 'zip'],
        correct_option: 'ring',
      },
      {
        question_id: 's5-q2',
        prompt: 'Which word has the long /oo/ sound like "zoo"?',
        speak_word: 'moon',
        speak_phoneme: 'oo (long)',
        options: ['book', 'moon', 'foot'],
        correct_option: 'moon',
      },
      {
        question_id: 's5-q3',
        prompt: 'Blend /s/ - /w/ - /i/ - /m/.',
        speak_word: 'swim',
        options: ['swim', 'sing', 'spin'],
        correct_option: 'swim',
      },
    ],
  },
  {
    step_number: 6,
    mastery_stage: 2,
    group_label: 'Group 6 Sounds',
    title: 'Consonant Digraphs: y, x, ch, sh, th (soft), th (voiced)',
    objective: 'Read crisp ch, sh, and both voiced/unvoiced th sounds fluently inside words and stories.',
    sounds: [
      {
        grapheme: 'y',
        phoneme_cue: '/y/ as in yes',
        speech_text: 'yes',
        anchor_word: 'yes',
        story_cue: 'Spoon cool yellow mango yogurt on a sunny afternoon.',
        action_guide: 'Pretend to eat yogurt off a spoon and glide /y/.',
        formation_tip: 'Make a u cup first, then drop straight down into a curved tail.',
        example_words: ['yes', 'yell', 'yam', 'yak'],
      },
      {
        grapheme: 'x',
        phoneme_cue: '/ks/ as in box',
        speech_text: 'box',
        anchor_word: 'box',
        story_cue: 'A doctor takes an X-ray picture of an injured arm bone.',
        action_guide: 'Click an X-ray camera button and blend /k/ straight into /s/.',
        formation_tip: 'Slant down right, then cross slant down left cleanly.',
        example_words: ['box', 'fox', 'six', 'mix'],
      },
      {
        grapheme: 'ch',
        phoneme_cue: '/ch/ as in chin',
        speech_text: 'chin',
        anchor_word: 'chin',
        story_cue: 'A steam locomotive chugs down the rail tracks.',
        action_guide: 'Pump bent arms like train wheels with crisp unvoiced /ch/.',
        formation_tip: 'Write c then tall h smoothly together.',
        example_words: ['chat', 'chin', 'chip', 'rich'],
      },
      {
        grapheme: 'sh',
        phoneme_cue: '/sh/ as in shop',
        speech_text: 'shop',
        anchor_word: 'shop',
        story_cue: 'Baby sister is sleeping quietly—whisper softly so she rests.',
        action_guide: 'Place one finger lightly against your lips and whisper /sh/.',
        formation_tip: 'Write snake s followed by tall h.',
        example_words: ['shop', 'ship', 'fish', 'wish'],
      },
      {
        grapheme: 'th (unvoiced)',
        phoneme_cue: '/th/ as in thin',
        speech_text: 'thin',
        anchor_word: 'thin',
        story_cue: 'Poke just the tip of your tongue gently and blow soft air.',
        action_guide: 'Keep voice OFF and blow soft air past your tongue tip.',
        formation_tip: 'Write tall t and tall h side by side.',
        example_words: ['thin', 'thick', 'path', 'bath'],
      },
      {
        grapheme: 'th (voiced)',
        phoneme_cue: '/th/ as in this',
        speech_text: 'this',
        anchor_word: 'this',
        story_cue: 'Add gentle voice buzz for helper words like this, that, and them.',
        action_guide: 'Keep tongue tip between teeth and buzz your throat gently.',
        formation_tip: 'Same th letters—feel your throat buzz gently for "this" and "them".',
        example_words: ['this', 'that', 'them', 'with'],
      },
    ],
    blending_words: [
      { word: 'fish', segments: ['f', 'i', 'sh'], meaning_cue: 'Swims in rivers and lakes.' },
      { word: 'chin', segments: ['ch', 'i', 'n'], meaning_cue: 'Below your bottom lip.' },
      { word: 'fox', segments: ['f', 'o', 'x'], meaning_cue: 'A clever bush animal.' },
      { word: 'path', segments: ['p', 'a', 'th'], meaning_cue: 'A narrow walking track.' },
      { word: 'yam', segments: ['y', 'a', 'm'], meaning_cue: 'A starchy root vegetable.' },
      { word: 'ship', segments: ['sh', 'i', 'p'], meaning_cue: 'A huge ocean vessel.' },
    ],
    tricky_words: ['come', 'some', 'said'],
    decodable_sentences: [
      'This shop has six fresh fish in a box.',
      'We walk down the path with a thick stick.',
      'She said, "Come chat with me by the ship!"',
    ],
    quick_checks: [
      {
        question_id: 's6-q1',
        prompt: 'Which digraph makes the quiet hush sound in "shop"?',
        speak_word: 'shop',
        speak_phoneme: 'sh',
        options: ['ch', 'sh', 'th'],
        correct_option: 'sh',
      },
      {
        question_id: 's6-q2',
        prompt: 'Blend /ch/ - /i/ - /n/.',
        speak_word: 'chin',
        options: ['shin', 'thin', 'chin'],
        correct_option: 'chin',
      },
      {
        question_id: 's6-q3',
        prompt: 'Which word ends with the /ks/ sound made by letter x?',
        speak_word: 'box',
        speak_phoneme: 'x',
        options: ['box', 'bat', 'fish'],
        correct_option: 'box',
      },
    ],
  },
  {
    step_number: 7,
    mastery_stage: 2,
    group_label: 'Group 7 Sounds',
    title: 'Final 6 Core Sounds: qu, ou, oi, ue, er, ar',
    objective: 'Complete all 42 Jolly Phonics letter sounds with r-controlled vowels and diphthongs.',
    sounds: [
      {
        grapheme: 'qu',
        phoneme_cue: '/kw/ as in queen',
        speech_text: 'queen',
        anchor_word: 'queen',
        story_cue: 'Yellow ducklings splash in a pond saying "quack!".',
        action_guide: 'Open and close fingers like a duck beak while blending /k/ + /w/.',
        formation_tip: 'Remember q and u are best friends—always write u after q.',
        example_words: ['queen', 'quick', 'quiz', 'quack'],
      },
      {
        grapheme: 'ou',
        phoneme_cue: '/ou/ as in cloud',
        speech_text: 'cloud',
        anchor_word: 'cloud',
        story_cue: 'Oops! Prick a finger gently while stitching a patch.',
        action_guide: 'Tap your thumb lightly and glide smoothly /ou/.',
        formation_tip: 'Write round o and neat u side by side.',
        example_words: ['out', 'loud', 'cloud', 'house'],
      },
      {
        grapheme: 'oi',
        phoneme_cue: '/oi/ as in coin',
        speech_text: 'coin',
        anchor_word: 'coin',
        story_cue: 'Sailors spot a rescue ship ahead and call out across the sea.',
        action_guide: 'Cup hands around your mouth and glide /oi/.',
        formation_tip: 'Write o followed closely by dotted i.',
        example_words: ['oil', 'coin', 'boil', 'soil'],
      },
      {
        grapheme: 'ue',
        phoneme_cue: '/yoo/ as in blue',
        speech_text: 'blue',
        anchor_word: 'blue',
        story_cue: 'Point to a friend wearing a bright blue ribbon.',
        action_guide: 'Point politely ahead and glide smoothly into /ue/.',
        formation_tip: 'Write u then e cleanly beside it.',
        example_words: ['blue', 'glue', 'true', 'cue'],
      },
      {
        grapheme: 'er',
        phoneme_cue: '/er/ as in mixer',
        speech_text: 'mixer',
        anchor_word: 'mixer',
        story_cue: 'A kitchen mixer spins round and round whipping cake batter.',
        action_guide: 'Roll hands over each other like a mixer and hold steady /er/.',
        formation_tip: 'Write e and r smoothly side by side.',
        example_words: ['her', 'fern', 'sister', 'mixer'],
      },
      {
        grapheme: 'ar',
        phoneme_cue: '/ar/ as in star',
        speech_text: 'star',
        anchor_word: 'star',
        story_cue: 'Open wide for a friendly doctor checkup and hold /ar/.',
        action_guide: 'Open your mouth wide gently and hold steady /ar/.',
        formation_tip: 'Write a then r beside it.',
        example_words: ['car', 'star', 'farm', 'park'],
      },
    ],
    blending_words: [
      { word: 'star', segments: ['s', 't', 'ar'], meaning_cue: 'Twinkles high in the night sky.' },
      { word: 'coin', segments: ['c', 'oi', 'n'], meaning_cue: 'Round metal money.' },
      { word: 'cloud', segments: ['c', 'l', 'ou', 'd'], meaning_cue: 'Soft white shape in the sky.' },
      { word: 'queen', segments: ['qu', 'ee', 'n'], meaning_cue: 'A royal ruler.' },
      { word: 'blue', segments: ['b', 'l', 'ue'], meaning_cue: 'Color of a clear daytime sky.' },
      { word: 'sister', segments: ['s', 'i', 's', 't', 'er'], meaning_cue: 'A female sibling.' },
    ],
    tricky_words: ['here', 'there', 'they'],
    decodable_sentences: [
      'The queen sat in a blue car near the park.',
      'My sister found a shiny coin in the dark soil.',
      'Look up! They saw a bright star above the cloud.',
    ],
    quick_checks: [
      {
        question_id: 's7-q1',
        prompt: 'Which two letters stay together to make /kw/ in "queen"?',
        speak_word: 'queen',
        speak_phoneme: 'qu',
        options: ['qu', 'ou', 'oi'],
        correct_option: 'qu',
      },
      {
        question_id: 's7-q2',
        prompt: 'Blend /s/ - /t/ - /ar/ together.',
        speak_word: 'star',
        options: ['stir', 'star', 'store'],
        correct_option: 'star',
      },
      {
        question_id: 's7-q3',
        prompt: 'Which word contains the /oi/ sound like "coin"?',
        speak_word: 'soil',
        speak_phoneme: 'oi',
        options: ['soil', 'blue', 'fern'],
        correct_option: 'soil',
      },
    ],
  },
  {
    step_number: 8,
    mastery_stage: 3,
    group_label: 'Advanced Phonics 1',
    title: 'Split Digraphs (Magic-e) & Long Vowel Teams: a_e, i_e, ay, ea, igh',
    objective: 'Unlock silent Magic-e patterns and alternative long vowel teams so learners decode hundreds of new words.',
    sounds: [
      {
        grapheme: 'a_e',
        phoneme_cue: 'Magic-e long /ai/ as in cake',
        speech_text: 'cake',
        anchor_word: 'cake',
        story_cue: 'Silent e at the end makes short /a/ stretch into long /ai/ (cap -> cape)!',
        action_guide: 'Tap vowel a and silently wave over final e to hear long /ai/.',
        formation_tip: 'Spot one consonant between a and silent final e.',
        example_words: ['cake', 'make', 'name', 'gate'],
      },
      {
        grapheme: 'i_e',
        phoneme_cue: 'Magic-e long /ie/ as in kite',
        speech_text: 'kite',
        anchor_word: 'kite',
        story_cue: 'Silent e turns kit into kite and bit into bite!',
        action_guide: 'Trace an arc from e back to i and say long /ie/.',
        formation_tip: 'Notice final e stays silent—only pronounce the consonants and long vowel.',
        example_words: ['kite', 'time', 'bike', 'smile'],
      },
      {
        grapheme: 'o_e',
        phoneme_cue: 'Magic-e long /oa/ as in home',
        speech_text: 'home',
        anchor_word: 'home',
        story_cue: 'Silent e turns hop into hope and not into note!',
        action_guide: 'Round lips for /oa/ while keeping the final e silent.',
        formation_tip: 'Common in everyday words like home, hope, bone, and stone.',
        example_words: ['home', 'hope', 'bone', 'stone'],
      },
      {
        grapheme: 'ay',
        phoneme_cue: 'End-of-word /ai/ as in play',
        speech_text: 'play',
        anchor_word: 'play',
        story_cue: 'Use ai in the middle (rain) and ay at the very end of words (play)!',
        action_guide: 'Hold the clear /ai/ glide smoothly at the end of the word.',
        formation_tip: 'Always check the end of short words like day, way, stay, clay.',
        example_words: ['play', 'day', 'stay', 'clay'],
      },
      {
        grapheme: 'ea',
        phoneme_cue: 'Alternative /ee/ as in read',
        speech_text: 'read',
        anchor_word: 'read',
        story_cue: 'Two vowels ea join together to make long /ee/ in read, leaf, and clean.',
        action_guide: 'Smile wide cleanly for /ee/ as in eat and tea.',
        formation_tip: 'Watch for ea in food and nature words: bean, tea, sea, leaf.',
        example_words: ['read', 'clean', 'leaf', 'beach'],
      },
      {
        grapheme: 'igh',
        phoneme_cue: '3-letter /ie/ trigraph as in light',
        speech_text: 'light',
        anchor_word: 'light',
        story_cue: 'Three letters (i-g-h) unite as a single /ie/ team—g and h stay completely silent!',
        action_guide: 'Point three fingers upward together when reading igh as one sound.',
        formation_tip: 'Never sound g or h separately inside high, night, right, or bright.',
        example_words: ['light', 'night', 'high', 'bright'],
      },
    ],
    blending_words: [
      { word: 'cake', segments: ['c', 'a_e', 'k'], meaning_cue: 'A sweet baked celebration treat.' },
      { word: 'kite', segments: ['k', 'i_e', 't'], meaning_cue: 'Flies high on a windy day.' },
      { word: 'home', segments: ['h', 'o_e', 'm'], meaning_cue: 'Where your family lives.' },
      { word: 'play', segments: ['p', 'l', 'ay'], meaning_cue: 'Enjoy games with friends.' },
      { word: 'read', segments: ['r', 'ea', 'd'], meaning_cue: 'Understand printed stories.' },
      { word: 'bright', segments: ['b', 'r', 'igh', 't'], meaning_cue: 'Shining strongly with light.' },
    ],
    tricky_words: ['one', 'two', 'once', 'because', 'want', 'could'],
    decodable_sentences: [
      'We play with a bright kite near our home.',
      'Once we clean our books, we sit down to read.',
      'She baked a sweet cake because her friend came.',
    ],
    quick_checks: [
      {
        question_id: 's8-q1',
        prompt: 'What does silent magic-e do to "cap" when it becomes "cape"?',
        speak_word: 'cape',
        speak_phoneme: 'a_e',
        options: ['Makes /a/ long like cake', 'Makes a disappear', 'Adds /eh/ at the end'],
        correct_option: 'Makes /a/ long like cake',
      },
      {
        question_id: 's8-q2',
        prompt: 'In "bright", which three letters work together for the /ie/ sound?',
        speak_word: 'bright',
        speak_phoneme: 'igh',
        options: ['igh', 'ght', 'bri'],
        correct_option: 'igh',
      },
      {
        question_id: 's8-q3',
        prompt: 'Which spelling usually goes at the END of a word like "stay"?',
        speak_word: 'stay',
        speak_phoneme: 'ay',
        options: ['ai', 'ay', 'igh'],
        correct_option: 'ay',
      },
    ],
  },
  {
    step_number: 9,
    mastery_stage: 3,
    group_label: 'Advanced Phonics 2',
    title: 'Consonant Blends & Clusters: bl, cr, st, nd, mp, nk',
    objective: 'Hear and blend adjacent consonants cleanly at the start (CCVC) and end (CVCC) of words without dropping sounds.',
    sounds: [
      {
        grapheme: 'bl',
        phoneme_cue: 'Initial blend /b/+/l/ as in black',
        speech_text: 'black',
        anchor_word: 'black',
        story_cue: 'Unlike digraphs, a blend lets you hear BOTH /b/ and /l/ sliding quickly together!',
        action_guide: 'Pop /b/ straight into smooth /l/ with zero pause between them.',
        formation_tip: 'Keep both sounds crisp: b-l-a-ck, c-l-a-p, f-l-a-g.',
        example_words: ['black', 'blue', 'clap', 'flag'],
      },
      {
        grapheme: 'tr',
        phoneme_cue: 'R-blend /t/+/r/ as in train',
        speech_text: 'train',
        anchor_word: 'train',
        story_cue: 'Hear /t/ glide right into /r/ in train, tree, and track.',
        action_guide: 'Click /t/ and roll smoothly into /r/ without adding "uh".',
        formation_tip: 'Be careful not to write "chrain"—listen closely for crisp /t/ + /r/.',
        example_words: ['train', 'tree', 'crab', 'drum'],
      },
      {
        grapheme: 'st',
        phoneme_cue: 'S-blend /s/+/t/ as in stop',
        speech_text: 'stop',
        anchor_word: 'stop',
        story_cue: 'Hiss /s/ smoothly and finish sharply on /t/ like a traffic stop sign.',
        action_guide: 'Slide finger smoothly for /s/ then tap palm for /t/.',
        formation_tip: 'Check both letters in st, sp, sm, and sn clusters.',
        example_words: ['stop', 'star', 'spoon', 'snap'],
      },
      {
        grapheme: 'nd',
        phoneme_cue: 'Ending cluster /n/+/d/ as in hand',
        speech_text: 'hand',
        anchor_word: 'hand',
        story_cue: 'Listen carefully to the end of words like hand and sand—do not drop the /d/!',
        action_guide: 'Hum /n/ in your nose then tap final /d/ cleanly.',
        formation_tip: 'Spell every ending sound: s-a-n-d, w-i-n-d, p-o-n-d.',
        example_words: ['hand', 'sand', 'wind', 'pond'],
      },
      {
        grapheme: 'mp',
        phoneme_cue: 'Ending cluster /m/+/p/ as in lamp',
        speech_text: 'lamp',
        anchor_word: 'lamp',
        story_cue: 'Close lips for /m/ and pop open gently for /p/ at the end of lamp and jump.',
        action_guide: 'Press lips for /m/ then release light puff /p/.',
        formation_tip: 'Common action words: jump, stamp, camp, lamp.',
        example_words: ['lamp', 'jump', 'camp', 'stamp'],
      },
      {
        grapheme: 'nk',
        phoneme_cue: 'Nasal blend /ng/+/k/ as in pink',
        speech_text: 'pink',
        anchor_word: 'pink',
        story_cue: 'When n sits right before k, your tongue rings /ng/ before clicking /k/!',
        action_guide: 'Ring /ng/ softly then click final /k/ as in sink and pink.',
        formation_tip: 'Remember nk sounds like /ngk/: drink, think, bank, tank.',
        example_words: ['pink', 'sink', 'drink', 'thank'],
      },
    ],
    blending_words: [
      { word: 'flag', segments: ['fl', 'a', 'g'], meaning_cue: 'Waves proudly at school assembly.' },
      { word: 'stop', segments: ['st', 'o', 'p'], meaning_cue: 'Stand still and wait.' },
      { word: 'sand', segments: ['s', 'a', 'nd'], meaning_cue: 'Fine grains by a river or beach.' },
      { word: 'jump', segments: ['j', 'u', 'mp'], meaning_cue: 'Spring upward off both feet.' },
      { word: 'drink', segments: ['dr', 'i', 'nk'], meaning_cue: 'Sip cool clean water.' },
      { word: 'plant', segments: ['pl', 'a', 'nt'], meaning_cue: 'A growing green leaf or seedling.' },
    ],
    tricky_words: ['where', 'who', 'were', 'what'],
    decodable_sentences: [
      'Stop by the green plant and raise the school flag.',
      'We jump on the soft sand near the pond.',
      'Drink fresh water at the camp and thank your helper.',
    ],
    quick_checks: [
      {
        question_id: 's9-q1',
        prompt: 'Which word starts with the /st/ consonant blend?',
        speak_word: 'stop',
        speak_phoneme: 'st',
        options: ['stop', 'shop', 'chop'],
        correct_option: 'stop',
      },
      {
        question_id: 's9-q2',
        prompt: 'Listen to the ending of "lamp". Which two consonants blend at the end?',
        speak_word: 'lamp',
        speak_phoneme: 'mp',
        options: ['nd', 'mp', 'nk'],
        correct_option: 'mp',
      },
      {
        question_id: 's9-q3',
        prompt: 'Blend /dr/ - /i/ - /nk/ together.',
        speak_word: 'drink',
        options: ['drip', 'drink', 'pink'],
        correct_option: 'drink',
      },
    ],
  },
  {
    step_number: 10,
    mastery_stage: 3,
    group_label: 'Advanced Phonics 3',
    title: 'Advanced Vowel Teams, Soft C/G & Silent Letters: ir, aw, ow, air, ce, kn',
    objective: 'Read alternative r-controlled vowels, diphthongs, soft c/g rules, and silent-letter spellings confidently.',
    sounds: [
      {
        grapheme: 'ir',
        phoneme_cue: 'R-controlled /er/ as in bird',
        speech_text: 'bird',
        anchor_word: 'bird',
        story_cue: 'ir and ur share the exact same /er/ sound as er in bird, girl, and turn!',
        action_guide: 'Roll hands lightly and hold steady central /er/.',
        formation_tip: 'Practice common groups: bird, girl, shirt, third; turn, burn, nurse.',
        example_words: ['bird', 'girl', 'shirt', 'turn'],
      },
      {
        grapheme: 'aw',
        phoneme_cue: '/or/ vowel team as in saw',
        speech_text: 'saw',
        anchor_word: 'saw',
        story_cue: 'aw and au team up to make the warm /or/ sound in saw, draw, and pause.',
        action_guide: 'Yawn gently as you hold the /or/ vowel sound.',
        formation_tip: 'Use aw often at the end (draw, straw) and au inside words (August, pause).',
        example_words: ['saw', 'draw', 'straw', 'dawn'],
      },
      {
        grapheme: 'ow',
        phoneme_cue: '/ou/ as in cow (or long /oa/ snow)',
        speech_text: 'cow',
        anchor_word: 'cow',
        story_cue: 'ow can make the /ou/ sound in cow and town, or long /oa/ in snow and grow!',
        action_guide: 'Check the sentence sense—does /ou/ or /oa/ make a real word?',
        formation_tip: 'Try /ou/ first in brown/flower, and long /oa/ in yellow/window.',
        example_words: ['cow', 'town', 'brown', 'snow'],
      },
      {
        grapheme: 'air',
        phoneme_cue: 'R-controlled trigraph /air/ as in chair',
        speech_text: 'chair',
        anchor_word: 'chair',
        story_cue: 'Three letters (a-i-r) blend into /air/ as in chair, hair, and stairs.',
        action_guide: 'Trace three dots together as one smooth vowel glide.',
        formation_tip: 'Look for air in pair, fair, hair, chair, stairs.',
        example_words: ['air', 'chair', 'fair', 'stairs'],
      },
      {
        grapheme: 'c (soft)',
        phoneme_cue: 'Soft /s/ before e, i, y as in city',
        speech_text: 'city',
        anchor_word: 'city',
        story_cue: 'Whenever c is followed by e, i, or y, it softens to /s/ as in city and rice!',
        action_guide: 'Hiss softly like snake /s/ when e, i, or y follows c.',
        formation_tip: 'ce, ci, cy always whisper /s/: face, rice, circle, pencil.',
        example_words: ['city', 'rice', 'face', 'pencil'],
      },
      {
        grapheme: 'kn',
        phoneme_cue: 'Silent k -> /n/ as in knee',
        speech_text: 'knee',
        anchor_word: 'knee',
        story_cue: 'Before n, the k goes quietly to sleep so kn says pure /n/ in knee and knock!',
        action_guide: 'Tap your knee gently and pronounce ONLY clean /n/.',
        formation_tip: 'Other silent partners: wr says /r/ (write) and mb says /m/ (comb, lamb).',
        example_words: ['knee', 'knock', 'know', 'knife'],
      },
    ],
    blending_words: [
      { word: 'bird', segments: ['b', 'ir', 'd'], meaning_cue: 'Has feathers and wings.' },
      { word: 'draw', segments: ['dr', 'aw'], meaning_cue: 'Sketch a picture with a pencil.' },
      { word: 'chair', segments: ['ch', 'air'], meaning_cue: 'A seat with four legs.' },
      { word: 'rice', segments: ['r', 'i', 'ce'], meaning_cue: 'White grains cooked for meals.' },
      { word: 'knock', segments: ['kn', 'o', 'ck'], meaning_cue: 'Tap politely on a closed door.' },
      { word: 'town', segments: ['t', 'ow', 'n'], meaning_cue: 'A busy community with shops.' },
    ],
    tricky_words: ['their', 'thought', 'through', 'laugh'],
    decodable_sentences: [
      'The girl sat on a wooden chair to draw a brown bird.',
      'Please knock softly before you enter the city classroom.',
      'They bought fresh rice and clean water in town.',
    ],
    quick_checks: [
      {
        question_id: 's10-q1',
        prompt: 'What sound does letter c make before i in "city"?',
        speak_word: 'city',
        speak_phoneme: 'c (soft)',
        options: ['/s/ as in snake', '/k/ as in cat', '/ch/ as in chin'],
        correct_option: '/s/ as in snake',
      },
      {
        question_id: 's10-q2',
        prompt: 'In "knock", which beginning letter stays silent?',
        speak_word: 'knock',
        speak_phoneme: 'kn',
        options: ['k', 'n', 'o'],
        correct_option: 'k',
      },
      {
        question_id: 's10-q3',
        prompt: 'Which three-letter team makes /air/ in "chair"?',
        speak_word: 'chair',
        speak_phoneme: 'air',
        options: ['air', 'cha', 'ir'],
        correct_option: 'air',
      },
    ],
  },
  {
    step_number: 11,
    mastery_stage: 4,
    group_label: 'Mastery Reading 1',
    title: 'Multi-Syllable Word Chunking & Affixes: un-, re-, -ing, -ed, -ful, -tion',
    objective: 'Break long words into clean syllable chunks and recognize prefixes and suffixes immediately.',
    sounds: [
      {
        grapheme: 'un',
        phoneme_cue: 'Prefix /u/+/n/ meaning "not"',
        speech_text: 'unhappy',
        anchor_word: 'unhappy',
        story_cue: 'Add un- before a root word to flip its meaning (happy -> unhappy, lock -> unlock)!',
        action_guide: 'Chunk un- first, then read the familiar base word smoothly.',
        formation_tip: 'Spot un- at the start: unlock, unfair, unkind, untidy.',
        example_words: ['unlock', 'unfair', 'unkind', 'untidy'],
      },
      {
        grapheme: 're',
        phoneme_cue: 'Prefix /r/+/ee/ meaning "again"',
        speech_text: 'reread',
        anchor_word: 'reread',
        story_cue: 'Add re- in front when you do something again: reread, rewrite, return!',
        action_guide: 'Chunk re- then blend the rest of the base word.',
        formation_tip: 'Spot re- at the start: reread, rewrite, reuse, return.',
        example_words: ['reread', 'rewrite', 'return', 'reuse'],
      },
      {
        grapheme: 'ing',
        phoneme_cue: 'Suffix /i/+/ng/ for ongoing action',
        speech_text: 'reading',
        anchor_word: 'reading',
        story_cue: 'Add -ing to action verbs to show it is happening right now: reading, jumping.',
        action_guide: 'Read the base word cleanly, then ring on -ing smoothly.',
        formation_tip: 'Never separate i-n-g; read -ing as a single ending chunk.',
        example_words: ['reading', 'singing', 'helping', 'playing'],
      },
      {
        grapheme: 'ful',
        phoneme_cue: 'Suffix /f/+/oo/+/l/ meaning "full of"',
        speech_text: 'helpful',
        anchor_word: 'helpful',
        story_cue: 'Helpful means full of help; careful means full of care! Notice ful uses only one l.',
        action_guide: 'Chunk the root word first, then finish smoothly on -ful.',
        formation_tip: 'The suffix -ful always has ONE l (helpful, joyful, thankful).',
        example_words: ['helpful', 'careful', 'joyful', 'thankful'],
      },
      {
        grapheme: 'tion',
        phoneme_cue: 'Ending chunk /sh/+/u/+/n/ as in station',
        speech_text: 'station',
        anchor_word: 'station',
        story_cue: 'Four letters t-i-o-n work as one super team saying /shun/ in station and nation!',
        action_guide: 'Recognize -tion on sight and pronounce the single chunk /shun/.',
        formation_tip: 'Common school words: station, nation, action, question.',
        example_words: ['station', 'nation', 'action', 'addition'],
      },
      {
        grapheme: 'y (as /ee/)',
        phoneme_cue: 'Happy /ee/ ending in 2-syllable words',
        speech_text: 'sunny',
        anchor_word: 'sunny',
        story_cue: 'At the end of two-syllable describing words like happy and sunny, y says /ee/!',
        action_guide: 'Clap both syllables evenly: sun-ny, hap-py, sto-ry.',
        formation_tip: 'Count vowel teams to split long words into neat beats.',
        example_words: ['sunny', 'happy', 'story', 'family'],
      },
    ],
    blending_words: [
      { word: 'rabbit', segments: ['rab', 'bit'], meaning_cue: 'A long-eared hopping animal.' },
      { word: 'market', segments: ['mar', 'ket'], meaning_cue: 'Where families buy fresh food.' },
      { word: 'sunshine', segments: ['sun', 'shine'], meaning_cue: 'Warm golden light from the sun.' },
      { word: 'helpful', segments: ['help', 'ful'], meaning_cue: 'Ready and happy to assist others.' },
      { word: 'reading', segments: ['r', 'ea', 'd', 'ing'], meaning_cue: 'Looking at words and understanding them.' },
      { word: 'station', segments: ['st', 'a', 'tion'], meaning_cue: 'A busy bus or train stop.' },
    ],
    tricky_words: ['people', 'friend', 'school', 'always'],
    decodable_sentences: [
      'Helpful learners always reread their story carefully at school.',
      'We walked past the busy market toward the train station in warm sunshine.',
      'My friend was thankful because we unlocked the classroom reading shelf.',
    ],
    quick_checks: [
      {
        question_id: 's11-q1',
        prompt: 'What does the prefix un- do in "unlock"?',
        speak_word: 'unlock',
        speak_phoneme: 'un',
        options: ['Means opposite / open', 'Means before yesterday', 'Makes a noun plural'],
        correct_option: 'Means opposite / open',
      },
      {
        question_id: 's11-q2',
        prompt: 'How do you pronounce the ending team -tion in "nation"?',
        speak_word: 'nation',
        speak_phoneme: 'tion',
        options: ['/shun/', '/tee-on/', '/tin/'],
        correct_option: '/shun/',
      },
      {
        question_id: 's11-q3',
        prompt: 'Chunk "sunshine" into its two base words.',
        speak_word: 'sunshine',
        options: ['sun + shine', 'su + nshine', 'suns + hine'],
        correct_option: 'sun + shine',
      },
    ],
  },
  {
    step_number: 12,
    mastery_stage: 4,
    group_label: 'Mastery Reading 2',
    title: 'Fluent Expression, Compound Words & Story Comprehension',
    objective: 'Read full multi-sentence paragraphs smoothly with punctuation phrasing, expression, and accurate understanding.',
    sounds: [
      {
        grapheme: 'ea (short /e/)',
        phoneme_cue: 'Watch out: ea can say /e/ in bread & head',
        speech_text: 'bread',
        anchor_word: 'bread',
        story_cue: 'Fluent readers check context! Mostly ea says /ee/ (read), sometimes short /e/ (bread).',
        action_guide: 'Test /ee/ first, then swap to short /e/ if needed for meaning.',
        formation_tip: 'Key words: bread, head, breakfast, weather, heavy.',
        example_words: ['bread', 'head', 'breakfast', 'weather'],
      },
      {
        grapheme: 'ear',
        phoneme_cue: 'Trigraph /ear/ as in clear',
        speech_text: 'clear',
        anchor_word: 'clear',
        story_cue: 'Three letters e-a-r form one smooth /ear/ sound in clear, near, and hear.',
        action_guide: 'Cup your ear politely and glide /ear/.',
        formation_tip: 'Spot ear in hear, near, clear, year, fear.',
        example_words: ['hear', 'near', 'clear', 'year'],
      },
      {
        grapheme: 'ew',
        phoneme_cue: '/oo/ or /yoo/ as in grew & new',
        speech_text: 'new',
        anchor_word: 'new',
        story_cue: 'ew works like ue at the end of words: grew, flew, drew, new.',
        action_guide: 'Round lips cleanly at the end of grew and flew.',
        formation_tip: 'Common past-tense verbs: grew, blew, knew, drew.',
        example_words: ['new', 'grew', 'flew', 'knew'],
      },
      {
        grapheme: 'wr',
        phoneme_cue: 'Silent w -> /r/ as in write',
        speech_text: 'write',
        anchor_word: 'write',
        story_cue: 'Before r, letter w stays completely silent so wr sounds just like /r/!',
        action_guide: 'Mime writing neatly in a notebook with smooth /r/.',
        formation_tip: 'Remember write, wrong, wrap, wrist all start with silent w.',
        example_words: ['write', 'wrong', 'wrap', 'wrist'],
      },
    ],
    blending_words: [
      { word: 'weather', segments: ['w', 'ea', 'th', 'er'], meaning_cue: 'Sun, wind, or rain outside.' },
      { word: 'garden', segments: ['gar', 'den'], meaning_cue: 'Place where flowers and crops grow.' },
      { word: 'morning', segments: ['m', 'or', 'n', 'ing'], meaning_cue: 'Early hours of the day.' },
      { word: 'classroom', segments: ['c', 'l', 'a', 'ss', 'r', 'oo', 'm'], meaning_cue: 'Room where pupils learn together.' },
      { word: 'notebook', segments: ['n', 'o_e', 't', 'b', 'oo', 'k'], meaning_cue: 'Book used for class notes.' },
      { word: 'wonderful', segments: ['w', 'o', 'nd', 'er', 'ful'], meaning_cue: 'Full of wonder and joy.' },
    ],
    tricky_words: ['enough', 'through', 'answer', 'library'],
    decodable_sentences: [
      'In the clear morning weather, our class walked into the school garden.',
      'After breakfast, she opened her new notebook to write a wonderful story.',
      'We read through four short chapters together inside the quiet library.',
    ],
    quick_checks: [
      {
        question_id: 's12-q1',
        prompt: 'In "bread" and "breakfast", what sound does the ea team make?',
        speak_word: 'bread',
        speak_phoneme: 'e',
        options: ['Short /e/ like egg', 'Long /ai/ like rain', 'Short /i/ like ink'],
        correct_option: 'Short /e/ like egg',
      },
      {
        question_id: 's12-q2',
        prompt: 'Which letter is silent at the start of "write"?',
        speak_word: 'write',
        speak_phoneme: 'wr',
        options: ['w', 'r', 't'],
        correct_option: 'w',
      },
      {
        question_id: 's12-q3',
        prompt: 'Which two smaller words make the compound word "classroom"?',
        speak_word: 'classroom',
        options: ['class + room', 'cla + ssroom', 'classr + oom'],
        correct_option: 'class + room',
      },
    ],
  },
];

export const JOLLY_PHONICS_STEPS: JollyPhonicsStep[] = RAW_JOLLY_PHONICS_STEPS.map((step) => ({
  ...step,
  sounds: step.sounds.map((sound) => {
    const bank = PHONICS_SOUND_PROGRESSION[sound.grapheme];
    if (!bank) return sound;
    return {
      ...sound,
      practice_words: bank.practice_words,
      short_sentences: bank.short_sentences,
    };
  }),
}));

/**
 * Returns segmented practice words specifically built around the sound being practiced,
 * falling back to matching step words if custom sounds omit practice_words.
 */
export function getSoundPracticeWords(
  step: JollyPhonicsStep,
  sound: JollyPhonicsSoundItem
): JollyPhonicsBlendWord[] {
  if (sound.practice_words && sound.practice_words.length > 0) {
    return sound.practice_words;
  }
  const cleanKey = sound.grapheme.replace(/\s*\([^)]*\)$/, '').trim().toLowerCase();
  const matching = step.blending_words.filter(
    (bw) =>
      bw.segments.some((seg) => seg.toLowerCase() === cleanKey) ||
      bw.word.toLowerCase().includes(cleanKey)
  );
  return matching.length > 0 ? matching : step.blending_words;
}

/**
 * Returns short decodable sentences filled with words featuring the sound being practiced.
 */
export function getSoundShortSentences(
  step: JollyPhonicsStep,
  sound: JollyPhonicsSoundItem
): string[] {
  if (sound.short_sentences && sound.short_sentences.length > 0) {
    return sound.short_sentences;
  }
  const words = getSoundPracticeWords(step, sound);
  const matching = step.decodable_sentences.filter((sent) =>
    sent
      .split(/\s+/)
      .some((tok) => doesWordFeaturePracticedSound(tok, sound, words))
  );
  return matching.length > 0 ? matching : step.decodable_sentences;
}

/**
 * Returns true when a word inside a sentence practices the active grapheme/phoneme,
 * respecting digraphs (e.g., s vs sh, c soft, magic-e, oo short/long, voiced/unvoiced th).
 */
export function doesWordFeaturePracticedSound(
  token: string,
  sound: JollyPhonicsSoundItem,
  soundWords?: JollyPhonicsBlendWord[]
): boolean {
  const clean = token.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return false;

  const explicitSet = new Set<string>([
    ...(sound.example_words || []).map((w) => w.toLowerCase()),
    ...(soundWords || []).map((bw) => bw.word.toLowerCase()),
    ...(sound.practice_words || []).map((bw) => bw.word.toLowerCase()),
  ]);
  if (explicitSet.has(clean)) return true;

  const g = sound.grapheme.trim().toLowerCase();
  if (g === 's') return /(^|[^s])s(?!h)/.test(clean) && !/(is|his|was|has|as)$/.test(clean);
  if (g === 'c (soft)') return /c[eiy]/.test(clean);
  if (g === 'y (as /ee/)') return clean.length >= 4 && clean.endsWith('y');
  if (g === 'y') return clean.startsWith('y');
  if (g === 'a_e') return /a[bcdfghjklmnpqrstvwxyz]e$/.test(clean);
  if (g === 'i_e') return /i[bcdfghjklmnpqrstvwxyz]e$/.test(clean);
  if (g === 'o_e') return /o[bcdfghjklmnpqrstvwxyz]e$/.test(clean);
  if (g === 'ea (short /e/)') return explicitSet.has(clean);
  if (g === 'oo (short)') {
    return /^(book|books|look|foot|wood|wooden|good|cook|took|stood|hook)$/.test(clean);
  }
  if (g === 'oo (long)') {
    return /oo/.test(clean) && !/^(book|books|look|foot|wood|wooden|good|cook|took|stood|hook)$/.test(clean);
  }
  if (g === 'th (voiced)') {
    return /^(this|that|them|then|than|with|they|their|there|the|together|without)$/.test(clean);
  }
  if (g === 'th (unvoiced)') {
    return /th/.test(clean) && !/^(this|that|them|then|than|with|they|their|there|the|together|without)$/.test(clean);
  }
  if (g === 'un') return clean.startsWith('un');
  if (g === 're') return clean.startsWith('re') && clean.length >= 4;
  if (g === 'ing') return clean.endsWith('ing') && clean.length >= 5;
  if (g === 'ful') return clean.endsWith('ful');
  if (g === 'tion') return clean.endsWith('tion');
  if (g === 'a') return /(^|[^aeio])a(?![iywr]|_e|[bcdfghjklmnpqrstvwxyz]e$)/.test(clean) && clean.length >= 2;
  if (g === 'e') return /e(?![earw]|d$)/.test(clean) && !clean.endsWith('e') && !/^(the|he|she|me|we|be)$/.test(clean);
  if (g === 'i') return /i(?![eghr])/.test(clean) && !/i[bcdfghjklmnpqrstvwxyz]e$/.test(clean);
  if (g === 'o') return /o(?![aiowru])/.test(clean) && !/o[bcdfghjklmnpqrstvwxyz]e$/.test(clean) && !/^(to|do|no|go|so)$/.test(clean);
  if (g === 'u') return /u(?![er])/.test(clean) && !/^(you|your|put)$/.test(clean);

  const base = g.replace(/\s*\([^)]*\)$/, '').trim();
  if (!base) return false;
  return clean.includes(base);
}

export const MASTERY_READING_STAGES: MasteryReadingStage[] = [
  {
    stage_number: 1,
    title: 'Stage 1 · Emergent Sound Decoder',
    badge_title: 'First Words & CVC Decoder',
    step_range: [1, 3],
    summary: 'Produce the first 18 pure letter sounds accurately, tap sound buttons to blend CVC words, and read short caption sentences.',
    focus_skills: ['Pure phoneme sounds (no letter names)', 'CVC blending (sat, pin, hen, dog)', 'First sight words (I, the, he, she, was)'],
    target_wpm: 25,
    passage_title: 'Pip and the Red Bus',
    passage_paragraphs: [
      'Pip had a big red bag and a tin cup. He sat on a log in the warm sun.',
      'Soon the red school bus came up the hill. Dan and Pip got on the bus with a friendly dog!',
      'At school, Pip set his cap on the peg and did his best on the mat.',
    ],
    key_vocabulary: ['sat', 'bag', 'tin', 'sun', 'bus', 'red', 'frog'],
    comprehension_questions: [
      {
        question_id: 'ms1-q1',
        prompt: 'What color was the bag that Pip carried?',
        options: ['Red', 'Blue', 'Green'],
        correct_option: 'Red',
      },
      {
        question_id: 'ms1-q2',
        prompt: 'Where did Pip sit in the sun before the bus came?',
        options: ['On a log', 'Inside a van', 'On a bed'],
        correct_option: 'On a log',
      },
      {
        question_id: 'ms1-q3',
        prompt: 'Who climbed onto the bus with Pip?',
        options: ['Dan and a dog', 'A goat and a hen', 'A queen'],
        correct_option: 'Dan and a dog',
      },
    ],
  },
  {
    stage_number: 2,
    title: 'Stage 2 · Digraph & 42-Sound Builder',
    badge_title: '42-Sound Phonics Explorer',
    step_range: [4, 7],
    summary: 'Master all 42 Jolly Phonics core sounds including long vowel digraphs (ai, oa, ee, or), consonant digraphs (ch, sh, th, ng, qu), and diphthongs (ou, oi, ue, ar, er).',
    focus_skills: ['Two-letter vowel teams', 'Ch/Sh/Th/Ng/Qu digraphs', 'Short vs long oo contrast'],
    target_wpm: 45,
    passage_title: 'The Boat Ride by the Acacia Tree',
    passage_paragraphs: [
      'On a cool morning after the rain, Chipo and her sister took a wooden boat across the clear river.',
      'They saw six bright fish swim beside a tall green tree and heard a bee buzz near the reeds.',
      'Near the park bank, Chipo found a shiny round coin in the dark soil and showed the boatman with a proud smile.',
    ],
    key_vocabulary: ['rain', 'boat', 'tree', 'fish', 'coin', 'soil', 'sister'],
    comprehension_questions: [
      {
        question_id: 'ms2-q1',
        prompt: 'What did Chipo and her sister see swimming in the river?',
        options: ['Six bright fish', 'A green frog', 'A brown fox'],
        correct_option: 'Six bright fish',
      },
      {
        question_id: 'ms2-q2',
        prompt: 'What shiny object did Chipo find in the dark soil?',
        options: ['A shiny coin', 'A tin fork', 'A blue cap'],
        correct_option: 'A shiny coin',
      },
      {
        question_id: 'ms2-q3',
        prompt: 'Which two letters spell the middle vowel sound in "boat"?',
        options: ['oa', 'ee', 'ai'],
        correct_option: 'oa',
      },
    ],
  },
  {
    stage_number: 3,
    title: 'Stage 3 · Advanced Phonics & Patterns',
    badge_title: 'Advanced Decoder',
    step_range: [8, 10],
    summary: 'Apply Magic-e split digraphs, CCVC/CVCC consonant clusters, soft c/g rules, silent letters (kn, wr), and multi-spelling vowel patterns.',
    focus_skills: ['Split digraphs (a_e, i_e, o_e)', 'Consonant blends (st, fl, nd, mp, nk)', 'Soft c/g & silent letters'],
    target_wpm: 65,
    passage_title: 'A Windy Kite Day in Town',
    passage_paragraphs: [
      'On Saturday afternoon, Mulenga carried his bright red kite past the busy town market to an open field.',
      'The wind was strong, so he held the string tightly and stopped near a green plant beside a wooden chair.',
      'Later, his friend knocked gently on the classroom door to show a brown bird drawing inside her notebook.',
    ],
    key_vocabulary: ['kite', 'bright', 'wind', 'plant', 'chair', 'knocked', 'town'],
    comprehension_questions: [
      {
        question_id: 'ms3-q1',
        prompt: 'Where did Mulenga walk past on his way to fly the kite?',
        options: ['The busy town market', 'The train station', 'The zoo'],
        correct_option: 'The busy town market',
      },
      {
        question_id: 'ms3-q2',
        prompt: 'Which word in the story uses the silent k spelling?',
        options: ['knocked', 'kite', 'market'],
        correct_option: 'knocked',
      },
      {
        question_id: 'ms3-q3',
        prompt: 'Which vowel pattern makes the long sound in "kite"?',
        options: ['Magic-e (i_e)', 'Short vowel i', 'Digraph ai'],
        correct_option: 'Magic-e (i_e)',
      },
    ],
  },
  {
    stage_number: 4,
    title: 'Stage 4 · Fluent Independent Reader',
    badge_title: 'Mastery Fluency Scholar',
    step_range: [11, 12],
    summary: 'Decode multi-syllable words with prefixes/suffixes (un-, re-, -ing, -ful, -tion), read expressive paragraphs fluently, and answer inference questions.',
    focus_skills: ['Syllable chunking & compound words', 'Prefixes & suffixes (-ful, -tion, un-, re-)', 'Fluent expression & comprehension'],
    target_wpm: 85,
    passage_title: 'The Sunshine School Library Project',
    passage_paragraphs: [
      'Every morning after breakfast, the Grade 3 reading club unlocked the school library in the warm sunshine.',
      'Helpful pupils sorted colorful storybooks onto neat wooden shelves and wrote clear labels in their notebooks.',
      'Because the whole class worked together without rushing, every learner could reread favorite chapters and answer thoughtful questions proudly.',
    ],
    key_vocabulary: ['morning', 'breakfast', 'unlocked', 'sunshine', 'helpful', 'notebooks', 'reread'],
    comprehension_questions: [
      {
        question_id: 'ms4-q1',
        prompt: 'What does the prefix "re-" mean in the word "reread"?',
        options: ['Read again', 'Stop reading', 'Read backwards'],
        correct_option: 'Read again',
      },
      {
        question_id: 'ms4-q2',
        prompt: 'Why were the pupils able to enjoy reading favorite chapters smoothly?',
        options: [
          'Because the whole class worked together thoughtfully',
          'Because they skipped hard words',
          'Because the library stayed locked',
        ],
        correct_option: 'Because the whole class worked together thoughtfully',
      },
      {
        question_id: 'ms4-q3',
        prompt: 'Which compound word in the story means light from the sun?',
        options: ['sunshine', 'breakfast', 'notebook'],
        correct_option: 'sunshine',
      },
    ],
  },
];

export const TOTAL_JOLLY_PHONICS_STEPS = JOLLY_PHONICS_STEPS.length;

export const TOTAL_JOLLY_PHONICS_SOUNDS = JOLLY_PHONICS_STEPS.reduce(
  (sum, step) => sum + step.sounds.length,
  0
);

export interface AlphabetPhonicsEntry {
  letter: string;
  grapheme: string;
  ipa: string;
  kind: 'consonant' | 'short_vowel';
  exampleWord: string;
  teacherNote: string;
}

export const PHONICS_ALPHABET_AZ: AlphabetPhonicsEntry[] = [
  { letter: 'A a', grapheme: 'a', ipa: '/æ/', kind: 'short_vowel', exampleWord: 'ant', teacherNote: 'Short /a/ as in ant and cat (not "ay").' },
  { letter: 'B b', grapheme: 'b', ipa: '/b/', kind: 'consonant', exampleWord: 'bat', teacherNote: 'Crisp /b/ lip pop (never "bee" or "buh").' },
  { letter: 'C c', grapheme: 'c', ipa: '/k/', kind: 'consonant', exampleWord: 'cat', teacherNote: 'Crisp /k/ sound as in cat (not "see").' },
  { letter: 'D d', grapheme: 'd', ipa: '/d/', kind: 'consonant', exampleWord: 'dog', teacherNote: 'Crisp /d/ tongue tap (never "dee" or "duh").' },
  { letter: 'E e', grapheme: 'e', ipa: '/e/', kind: 'short_vowel', exampleWord: 'egg', teacherNote: 'Short /e/ as in egg and pen (not "ee").' },
  { letter: 'F f', grapheme: 'f', ipa: '/f/', kind: 'consonant', exampleWord: 'fan', teacherNote: 'Soft unvoiced airflow /f/ (never "eff").' },
  { letter: 'G g', grapheme: 'g', ipa: '/ɡ/', kind: 'consonant', exampleWord: 'go', teacherNote: 'Crisp hard /g/ as in go (not "jee").' },
  { letter: 'H h', grapheme: 'h', ipa: '/h/', kind: 'consonant', exampleWord: 'hop', teacherNote: 'Gentle warm breath /h/ (never "aitch").' },
  { letter: 'I i', grapheme: 'i', ipa: '/ɪ/', kind: 'short_vowel', exampleWord: 'ink', teacherNote: 'Short /i/ as in ink and pin (not "eye").' },
  { letter: 'J j', grapheme: 'j', ipa: '/dʒ/', kind: 'consonant', exampleWord: 'jam', teacherNote: 'Crisp /j/ as in jam (never "jay").' },
  { letter: 'K k', grapheme: 'k', ipa: '/k/', kind: 'consonant', exampleWord: 'kick', teacherNote: 'Crisp unvoiced /k/ as in kick (never "kay").' },
  { letter: 'L l', grapheme: 'l', ipa: '/l/', kind: 'consonant', exampleWord: 'leg', teacherNote: 'Smooth continuous /l/ (never "el").' },
  { letter: 'M m', grapheme: 'm', ipa: '/m/', kind: 'consonant', exampleWord: 'mat', teacherNote: 'Closed-lip nasal hum /m/ (never "em").' },
  { letter: 'N n', grapheme: 'n', ipa: '/n/', kind: 'consonant', exampleWord: 'net', teacherNote: 'Steady nasal hum /n/ (never "en").' },
  { letter: 'O o', grapheme: 'o', ipa: '/ɒ/', kind: 'short_vowel', exampleWord: 'dog', teacherNote: 'Short rounded British /o/ as in dog and on (not "oh").' },
  { letter: 'P p', grapheme: 'p', ipa: '/p/', kind: 'consonant', exampleWord: 'pen', teacherNote: 'Light unvoiced lip puff /p/ (never "pee").' },
  { letter: 'Q q', grapheme: 'qu', ipa: '/kw/', kind: 'consonant', exampleWord: 'queen', teacherNote: 'Quick /kw/ blend as in queen (never "cue").' },
  { letter: 'R r', grapheme: 'r', ipa: '/r/', kind: 'consonant', exampleWord: 'red', teacherNote: 'Smooth voiced /r/ as in red (never "are").' },
  { letter: 'S s', grapheme: 's', ipa: '/s/', kind: 'consonant', exampleWord: 'sun', teacherNote: 'Quiet continuous hiss /s/ (never "ess").' },
  { letter: 'T t', grapheme: 't', ipa: '/t/', kind: 'consonant', exampleWord: 'tap', teacherNote: 'Crisp unvoiced tongue tap /t/ (never "tee").' },
  { letter: 'U u', grapheme: 'u', ipa: '/ʌ/', kind: 'short_vowel', exampleWord: 'sun', teacherNote: 'Short central /u/ as in sun and up (not "you").' },
  { letter: 'V v', grapheme: 'v', ipa: '/v/', kind: 'consonant', exampleWord: 'van', teacherNote: 'Voiced lip buzz /v/ as in van (never "vee").' },
  { letter: 'W w', grapheme: 'w', ipa: '/w/', kind: 'consonant', exampleWord: 'wind', teacherNote: 'Rounded glide /w/ as in wind (never "double-you").' },
  { letter: 'X x', grapheme: 'x', ipa: '/ks/', kind: 'consonant', exampleWord: 'box', teacherNote: 'Crisp /ks/ ending sound as in box (never "ex").' },
  { letter: 'Y y', grapheme: 'y', ipa: '/j/', kind: 'consonant', exampleWord: 'yes', teacherNote: 'Soft palatal glide /y/ as in yes (never "why").' },
  { letter: 'Z z', grapheme: 'z', ipa: '/z/', kind: 'consonant', exampleWord: 'zoo', teacherNote: 'Voiced bee buzz /z/ as in zoo (never "zed").' },
];

export interface PhonicsCategoryItem {
  grapheme: string;
  label: string;
  ipa: string;
  exampleWords: string[];
  hint: string;
}

export interface PhonicsCategoryBank {
  id:
    | 'short_vowels'
    | 'long_vowels'
    | 'consonants'
    | 'consonant_blends'
    | 'consonant_digraphs'
    | 'vowel_digraphs'
    | 'diphthongs'
    | 'syllables_formation';
  title: string;
  subtitle: string;
  items: PhonicsCategoryItem[];
}

export const PHONICS_CATEGORY_BANKS: PhonicsCategoryBank[] = [
  {
    id: 'short_vowels',
    title: 'Short Vowel Sounds',
    subtitle: 'Crisp, relaxed British English short vowels inside everyday CVC words',
    items: [
      { grapheme: 'a', label: 'short a', ipa: '/æ/', exampleWords: ['cat', 'bat', 'mat'], hint: 'Open front vowel as in cat.' },
      { grapheme: 'e', label: 'short e', ipa: '/e/', exampleWords: ['pen', 'hen', 'red'], hint: 'Short crisp /e/ as in pen.' },
      { grapheme: 'i', label: 'short i', ipa: '/ɪ/', exampleWords: ['pin', 'tin', 'sit'], hint: 'Quick relaxed /i/ as in pin.' },
      { grapheme: 'o', label: 'short o', ipa: '/ɒ/', exampleWords: ['dog', 'log', 'hot'], hint: 'Rounded British short /o/ as in dog.' },
      { grapheme: 'u', label: 'short u', ipa: '/ʌ/', exampleWords: ['sun', 'cup', 'bus'], hint: 'Short central /u/ as in sun.' },
      { grapheme: 'oo (short)', label: 'short oo', ipa: '/ʊ/', exampleWords: ['book', 'foot', 'look'], hint: 'Quick relaxed /oo/ as in book.' },
    ],
  },
  {
    id: 'long_vowels',
    title: 'Long Vowel Sounds',
    subtitle: 'Smooth long vowel teams and Magic-e patterns',
    items: [
      { grapheme: 'ai', label: 'long A (ai / ay / a_e)', ipa: '/eɪ/', exampleWords: ['rain', 'play', 'cake'], hint: 'Smooth long /ai/ glide.' },
      { grapheme: 'ee', label: 'long E (ee / ea / e_e)', ipa: '/iː/', exampleWords: ['bee', 'tree', 'read'], hint: 'Smiling long /ee/ vowel.' },
      { grapheme: 'ie', label: 'long I (ie / igh / i_e)', ipa: '/aɪ/', exampleWords: ['tie', 'light', 'kite'], hint: 'Clear rising /igh/ sound.' },
      { grapheme: 'oa', label: 'long O (oa / o_e)', ipa: '/əʊ/', exampleWords: ['boat', 'coat', 'home'], hint: 'British RP rounded /oa/.' },
      { grapheme: 'ue', label: 'long U (ue / u_e / ew)', ipa: '/juː/', exampleWords: ['blue', 'cue', 'new'], hint: 'Smooth long /yoo/ or /oo/.' },
      { grapheme: 'oo (long)', label: 'long oo', ipa: '/uː/', exampleWords: ['moon', 'spoon', 'zoo'], hint: 'Long rounded /oo/ as in moon.' },
    ],
  },
  {
    id: 'consonants',
    title: 'Pure Consonant Sounds',
    subtitle: 'Dry stops and smooth continuants with zero letter names or extra "uh"',
    items: [
      { grapheme: 'b', label: 'b', ipa: '/b/', exampleWords: ['bat', 'bag', 'bus'], hint: 'Crisp voiced lip pop.' },
      { grapheme: 'c', label: 'c / k', ipa: '/k/', exampleWords: ['cat', 'cup', 'kick'], hint: 'Crisp dry unvoiced click.' },
      { grapheme: 'd', label: 'd', ipa: '/d/', exampleWords: ['dog', 'dad', 'red'], hint: 'Light voiced tongue tap.' },
      { grapheme: 'f', label: 'f', ipa: '/f/', exampleWords: ['fan', 'fish', 'fog'], hint: 'Soft continuous airflow.' },
      { grapheme: 'm', label: 'm', ipa: '/m/', exampleWords: ['mat', 'man', 'moon'], hint: 'Closed-lip nasal hum.' },
      { grapheme: 's', label: 's', ipa: '/s/', exampleWords: ['sun', 'sat', 'sip'], hint: 'Continuous unvoiced hiss.' },
      { grapheme: 't', label: 't', ipa: '/t/', exampleWords: ['tap', 'tin', 'cat'], hint: 'Crisp unvoiced tongue tap.' },
      { grapheme: 'r', label: 'r', ipa: '/r/', exampleWords: ['red', 'rat', 'rain'], hint: 'Smooth British /r/ onset.' },
    ],
  },
  {
    id: 'consonant_blends',
    title: 'Consonant Blends',
    subtitle: 'Both adjacent consonants slide cleanly together without dropping a sound',
    items: [
      { grapheme: 'bl', label: 'bl', ipa: '/bl/', exampleWords: ['black', 'blue'], hint: 'Blend /b/ smoothly into /l/.' },
      { grapheme: 'cl', label: 'cl', ipa: '/kl/', exampleWords: ['clap', 'clean'], hint: 'Blend /k/ smoothly into /l/.' },
      { grapheme: 'fl', label: 'fl', ipa: '/fl/', exampleWords: ['flag', 'flew'], hint: 'Slide /f/ straight into /l/.' },
      { grapheme: 'br', label: 'br', ipa: '/br/', exampleWords: ['bright', 'brown'], hint: 'Blend /b/ directly into /r/.' },
      { grapheme: 'cr', label: 'cr', ipa: '/kr/', exampleWords: ['crab', 'cried'], hint: 'Blend /k/ directly into /r/.' },
      { grapheme: 'dr', label: 'dr', ipa: '/dr/', exampleWords: ['drum', 'drink'], hint: 'Blend /d/ cleanly into /r/.' },
      { grapheme: 'fr', label: 'fr', ipa: '/fr/', exampleWords: ['frog', 'fresh'], hint: 'Blend /f/ cleanly into /r/.' },
      { grapheme: 'tr', label: 'tr', ipa: '/tr/', exampleWords: ['train', 'tree'], hint: 'Crisp /t/ gliding into /r/.' },
      { grapheme: 'st', label: 'st', ipa: '/st/', exampleWords: ['stop', 'star'], hint: 'Smooth /s/ into crisp /t/.' },
      { grapheme: 'sp', label: 'sp', ipa: '/sp/', exampleWords: ['spin', 'spoon'], hint: 'Smooth /s/ into light /p/.' },
      { grapheme: 'nd', label: 'nd', ipa: '/nd/', exampleWords: ['hand', 'sand'], hint: 'Ending /n/ + /d/ cluster.' },
      { grapheme: 'mp', label: 'mp', ipa: '/mp/', exampleWords: ['lamp', 'jump'], hint: 'Ending /m/ + /p/ cluster.' },
    ],
  },
  {
    id: 'consonant_digraphs',
    title: 'Consonant Digraphs',
    subtitle: 'Two letters joining together to create one brand-new sound',
    items: [
      { grapheme: 'sh', label: 'sh', ipa: '/ʃ/', exampleWords: ['ship', 'shop', 'fish'], hint: 'Quiet hush airflow.' },
      { grapheme: 'ch', label: 'ch', ipa: '/tʃ/', exampleWords: ['chin', 'chat', 'rich'], hint: 'Crisp unvoiced train sound.' },
      { grapheme: 'th (unvoiced)', label: 'th (soft)', ipa: '/θ/', exampleWords: ['thin', 'bath', 'path'], hint: 'Soft unvoiced dental air.' },
      { grapheme: 'th (voiced)', label: 'th (voiced)', ipa: '/ð/', exampleWords: ['this', 'that', 'with'], hint: 'Voiced dental buzz.' },
      { grapheme: 'ph', label: 'ph', ipa: '/f/', exampleWords: ['phone', 'photo'], hint: 'Two letters p-h sound like /f/.' },
      { grapheme: 'wh', label: 'wh', ipa: '/w/', exampleWords: ['wheel', 'whale', 'where'], hint: 'Clean rounded /w/ sound.' },
      { grapheme: 'ng', label: 'ng', ipa: '/ŋ/', exampleWords: ['ring', 'sing', 'king'], hint: 'Ringing back-nasal sound.' },
      { grapheme: 'ck', label: 'ck', ipa: '/k/', exampleWords: ['kick', 'sack', 'duck'], hint: 'One crisp ending /k/.' },
    ],
  },
  {
    id: 'vowel_digraphs',
    title: 'Vowel Digraphs & R-Controlled',
    subtitle: 'Standard British RP non-rhotic vowel teams (no hard American R)',
    items: [
      { grapheme: 'ai', label: 'ai', ipa: '/eɪ/', exampleWords: ['rain', 'sail', 'train'], hint: 'Smooth long /ai/ vowel team.' },
      { grapheme: 'ee', label: 'ee', ipa: '/iː/', exampleWords: ['bee', 'tree', 'seed'], hint: 'Smooth long /ee/ vowel team.' },
      { grapheme: 'oa', label: 'oa', ipa: '/əʊ/', exampleWords: ['boat', 'goat', 'coat'], hint: 'British RP /oa/ vowel team.' },
      { grapheme: 'ar', label: 'ar', ipa: '/ɑː/', exampleWords: ['car', 'star', 'park'], hint: 'Smooth open British /ah/.' },
      { grapheme: 'or', label: 'or', ipa: '/ɔː/', exampleWords: ['fork', 'corn', 'horn'], hint: 'Smooth British /aw/ vowel.' },
      { grapheme: 'er', label: 'er / ir / ur', ipa: '/ɜː/', exampleWords: ['her', 'bird', 'turn'], hint: 'Pure central British /ɜː/.' },
    ],
  },
  {
    id: 'diphthongs',
    title: 'Diphthongs & Gliding Vowels',
    subtitle: 'Gliding vowel sounds that smoothly shift mouth shape in one beat',
    items: [
      { grapheme: 'ou', label: 'ou', ipa: '/aʊ/', exampleWords: ['cloud', 'out', 'house'], hint: 'Open /a/ gliding into /oo/.' },
      { grapheme: 'ow', label: 'ow', ipa: '/aʊ/', exampleWords: ['cow', 'owl', 'crown'], hint: 'Open /a/ gliding into /oo/.' },
      { grapheme: 'oi', label: 'oi', ipa: '/ɔɪ/', exampleWords: ['coin', 'boil', 'soil'], hint: 'Rounded /o/ gliding to /ee/.' },
      { grapheme: 'oy', label: 'oy', ipa: '/ɔɪ/', exampleWords: ['boy', 'toy', 'joyful'], hint: 'End-of-word /oi/ glide.' },
      { grapheme: 'air', label: 'air', ipa: '/eə/', exampleWords: ['air', 'chair', 'fair'], hint: 'British RP /eə/ trigraph.' },
      { grapheme: 'ear', label: 'ear', ipa: '/ɪə/', exampleWords: ['hear', 'near', 'clear'], hint: 'British RP /ɪə/ trigraph.' },
    ],
  },
  {
    id: 'syllables_formation',
    title: 'Word Formation & Syllables',
    subtitle: 'Build and split longer words into clean spoken syllables and affixes',
    items: [
      { grapheme: 'un', label: 'un- (prefix)', ipa: '/ʌn/', exampleWords: ['unhappy', 'unkind', 'unfair'], hint: 'Prefix meaning "not" or opposite.' },
      { grapheme: 're', label: 're- (prefix)', ipa: '/riː/', exampleWords: ['reread', 'rewrite', 'return'], hint: 'Prefix meaning "again".' },
      { grapheme: 'ing', label: '-ing (suffix)', ipa: '/ɪŋ/', exampleWords: ['reading', 'singing', 'helping'], hint: 'Ongoing action ending syllable.' },
      { grapheme: 'ful', label: '-ful (suffix)', ipa: '/fʊl/', exampleWords: ['helpful', 'careful', 'joyful'], hint: 'Ending meaning "full of".' },
      { grapheme: 'tion', label: '-tion (ending)', ipa: '/ʃən/', exampleWords: ['station', 'action', 'addition'], hint: 'Smooth /shun/ ending syllable.' },
      { grapheme: 'rab', label: 'rab·bit', ipa: '/ræb·ɪt/', exampleWords: ['rabbit', 'market', 'garden'], hint: 'Clap and chunk 2-syllable words.' },
    ],
  },
];

export interface PositionalCvcDrill {
  word: string;
  segments: string[];
  beginning: string;
  middle: string;
  ending: string;
  syllables: string[];
  meaning: string;
}

export const POSITIONAL_CVC_DRILLS: PositionalCvcDrill[] = [
  { word: 'cat', segments: ['c', 'a', 't'], beginning: 'c', middle: 'a', ending: 't', syllables: ['cat'], meaning: 'A small furry pet animal.' },
  { word: 'bat', segments: ['b', 'a', 't'], beginning: 'b', middle: 'a', ending: 't', syllables: ['bat'], meaning: 'A cricket bat or flying night mammal.' },
  { word: 'mat', segments: ['m', 'a', 't'], beginning: 'm', middle: 'a', ending: 't', syllables: ['mat'], meaning: 'A small rug to sit or wipe feet on.' },
  { word: 'sun', segments: ['s', 'u', 'n'], beginning: 's', middle: 'u', ending: 'n', syllables: ['sun'], meaning: 'The bright warm star in our daytime sky.' },
  { word: 'dog', segments: ['d', 'o', 'g'], beginning: 'd', middle: 'o', ending: 'g', syllables: ['dog'], meaning: 'A friendly animal that barks and plays.' },
  { word: 'pen', segments: ['p', 'e', 'n'], beginning: 'p', middle: 'e', ending: 'n', syllables: ['pen'], meaning: 'Used for writing neatly in books.' },
  { word: 'cup', segments: ['c', 'u', 'p'], beginning: 'c', middle: 'u', ending: 'p', syllables: ['cup'], meaning: 'Holds water, tea, or juice.' },
  { word: 'hen', segments: ['h', 'e', 'n'], beginning: 'h', middle: 'e', ending: 'n', syllables: ['hen'], meaning: 'A farm bird that lays eggs.' },
  { word: 'pin', segments: ['p', 'i', 'n'], beginning: 'p', middle: 'i', ending: 'n', syllables: ['pin'], meaning: 'A small silver pin.' },
  { word: 'box', segments: ['b', 'o', 'x'], beginning: 'b', middle: 'o', ending: 'x', syllables: ['box'], meaning: 'A square container for storing things.' },
];

export interface RhymingWordFamily {
  rime: string;
  title: string;
  vowelFocus: string;
  words: Array<{ word: string; onset: string; rimeChunk: string }>;
}

export const RHYMING_WORD_FAMILIES: RhymingWordFamily[] = [
  {
    rime: '-at',
    title: 'Short /a/ · -at Family',
    vowelFocus: 'a',
    words: [
      { word: 'cat', onset: 'c', rimeChunk: 'at' },
      { word: 'bat', onset: 'b', rimeChunk: 'at' },
      { word: 'mat', onset: 'm', rimeChunk: 'at' },
      { word: 'sat', onset: 's', rimeChunk: 'at' },
      { word: 'hat', onset: 'h', rimeChunk: 'at' },
      { word: 'rat', onset: 'r', rimeChunk: 'at' },
    ],
  },
  {
    rime: '-en',
    title: 'Short /e/ · -en Family',
    vowelFocus: 'e',
    words: [
      { word: 'pen', onset: 'p', rimeChunk: 'en' },
      { word: 'hen', onset: 'h', rimeChunk: 'en' },
      { word: 'ten', onset: 't', rimeChunk: 'en' },
      { word: 'men', onset: 'm', rimeChunk: 'en' },
    ],
  },
  {
    rime: '-un',
    title: 'Short /u/ · -un Family',
    vowelFocus: 'u',
    words: [
      { word: 'sun', onset: 's', rimeChunk: 'un' },
      { word: 'bun', onset: 'b', rimeChunk: 'un' },
      { word: 'fun', onset: 'f', rimeChunk: 'un' },
      { word: 'run', onset: 'r', rimeChunk: 'un' },
    ],
  },
  {
    rime: '-og',
    title: 'Short /o/ · -og Family',
    vowelFocus: 'o',
    words: [
      { word: 'dog', onset: 'd', rimeChunk: 'og' },
      { word: 'log', onset: 'l', rimeChunk: 'og' },
      { word: 'fog', onset: 'f', rimeChunk: 'og' },
      { word: 'jog', onset: 'j', rimeChunk: 'og' },
    ],
  },
  {
    rime: '-ip',
    title: 'Short /i/ · -ip Family',
    vowelFocus: 'i',
    words: [
      { word: 'lip', onset: 'l', rimeChunk: 'ip' },
      { word: 'dip', onset: 'd', rimeChunk: 'ip' },
      { word: 'nip', onset: 'n', rimeChunk: 'ip' },
      { word: 'sip', onset: 's', rimeChunk: 'ip' },
      { word: 'zip', onset: 'z', rimeChunk: 'ip' },
    ],
  },
  {
    rime: '-ake',
    title: 'Long /a_e/ · -ake Family',
    vowelFocus: 'a_e',
    words: [
      { word: 'cake', onset: 'c', rimeChunk: 'ake' },
      { word: 'bake', onset: 'b', rimeChunk: 'ake' },
      { word: 'make', onset: 'm', rimeChunk: 'ake' },
      { word: 'lake', onset: 'l', rimeChunk: 'ake' },
    ],
  },
];

