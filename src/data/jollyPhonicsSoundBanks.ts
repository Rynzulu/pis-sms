import { JollyPhonicsBlendWord } from '../types';

export interface SoundProgressionBankEntry {
  practice_words: JollyPhonicsBlendWord[];
  short_sentences: string[];
}

export const PHONICS_SOUND_PROGRESSION: Record<string, SoundProgressionBankEntry> = {
  // --- STEP 1: s, a, t, i, p, n ---
  s: {
    practice_words: [
      { word: 'sat', segments: ['s', 'a', 't'], meaning_cue: 'Rested on a mat or seat.' },
      { word: 'sit', segments: ['s', 'i', 't'], meaning_cue: 'Take a seat quietly.' },
      { word: 'sip', segments: ['s', 'i', 'p'], meaning_cue: 'Drink water slowly.' },
      { word: 'sun', segments: ['s', 'u', 'n'], meaning_cue: 'The bright warm daytime star.' },
      { word: 'sand', segments: ['s', 'a', 'nd'], meaning_cue: 'Fine soft grains by a river.' },
      { word: 'sack', segments: ['s', 'a', 'ck'], meaning_cue: 'A big woven bag for grain.' },
    ],
    short_sentences: [
      'Sam sat in the warm sun.',
      'Sip cool water from the tin cup.',
      'Six small ants sat on the soft sand.',
    ],
  },
  a: {
    practice_words: [
      { word: 'ant', segments: ['a', 'n', 't'], meaning_cue: 'A tiny six-legged insect.' },
      { word: 'tap', segments: ['t', 'a', 'p'], meaning_cue: 'Gives clean drinking water.' },
      { word: 'pan', segments: ['p', 'a', 'n'], meaning_cue: 'Used to cook breakfast.' },
      { word: 'nap', segments: ['n', 'a', 'p'], meaning_cue: 'A short restful sleep.' },
      { word: 'cat', segments: ['c', 'a', 't'], meaning_cue: 'A soft furry pet animal.' },
      { word: 'bag', segments: ['b', 'a', 'g'], meaning_cue: 'Carries school exercise books.' },
    ],
    short_sentences: [
      'An ant ran on the flat pan.',
      'Pat had a short nap on the mat.',
      'A fat cat sat beside my school bag.',
    ],
  },
  t: {
    practice_words: [
      { word: 'tap', segments: ['t', 'a', 'p'], meaning_cue: 'Turn on the water tap.' },
      { word: 'tin', segments: ['t', 'i', 'n'], meaning_cue: 'A small silver metal cup.' },
      { word: 'ten', segments: ['t', 'e', 'n'], meaning_cue: 'Count all ten fingers.' },
      { word: 'sit', segments: ['s', 'i', 't'], meaning_cue: 'Sit neatly at your desk.' },
      { word: 'pat', segments: ['p', 'a', 't'], meaning_cue: 'Tap gently with an open hand.' },
      { word: 'pit', segments: ['p', 'i', 't'], meaning_cue: 'A round hole in the ground.' },
    ],
    short_sentences: [
      'Pat turned on the tin water tap.',
      'Ten neat pots sit on the top mat.',
      'Tim can pat the little pup by the pit.',
    ],
  },
  i: {
    practice_words: [
      { word: 'pin', segments: ['p', 'i', 'n'], meaning_cue: 'A sharp silver sewing pin.' },
      { word: 'tin', segments: ['t', 'i', 'n'], meaning_cue: 'A metal storage tin.' },
      { word: 'sit', segments: ['s', 'i', 't'], meaning_cue: 'Sit down together.' },
      { word: 'sip', segments: ['s', 'i', 'p'], meaning_cue: 'Take a tiny sip of milk.' },
      { word: 'nip', segments: ['n', 'i', 'p'], meaning_cue: 'A quick gentle pinch.' },
      { word: 'dip', segments: ['d', 'i', 'p'], meaning_cue: 'Lower a spoon into soup.' },
    ],
    short_sentences: [
      'Pip dropped a pin in the tin.',
      'Sit still and take a small sip.',
      'I can dip a crisp chip in it.',
    ],
  },
  p: {
    practice_words: [
      { word: 'pan', segments: ['p', 'a', 'n'], meaning_cue: 'A wide cooking pan.' },
      { word: 'pin', segments: ['p', 'i', 'n'], meaning_cue: 'Fastens neat cloth together.' },
      { word: 'pat', segments: ['p', 'a', 't'], meaning_cue: 'A friendly soft pat.' },
      { word: 'pen', segments: ['p', 'e', 'n'], meaning_cue: 'Writes neatly on paper.' },
      { word: 'peg', segments: ['p', 'e', 'g'], meaning_cue: 'Hangs up a wet shirt.' },
      { word: 'pot', segments: ['p', 'o', 't'], meaning_cue: 'A clay cooking pot.' },
    ],
    short_sentences: [
      'Pip put a red pen beside the pan.',
      'Pat can hang his cap on the peg.',
      'Put the hot pot on the flat pad.',
    ],
  },
  n: {
    practice_words: [
      { word: 'nap', segments: ['n', 'a', 'p'], meaning_cue: 'A quick midday rest.' },
      { word: 'net', segments: ['n', 'e', 't'], meaning_cue: 'Catches a fast football or fish.' },
      { word: 'nip', segments: ['n', 'i', 'p'], meaning_cue: 'A quick playful snap.' },
      { word: 'pan', segments: ['p', 'a', 'n'], meaning_cue: 'Heats food cleanly.' },
      { word: 'tin', segments: ['t', 'i', 'n'], meaning_cue: 'Holds dry biscuits.' },
      { word: 'sun', segments: ['s', 'u', 'n'], meaning_cue: 'Shines brightly in the sky.' },
    ],
    short_sentences: [
      'Nan can nap near the clean net.',
      'Ten men put the pan in a tin.',
      'Ben ran in the warm morning sun.',
    ],
  },

  // --- STEP 2: ck, e, h, r, m, d ---
  ck: {
    practice_words: [
      { word: 'kick', segments: ['k', 'i', 'ck'], meaning_cue: 'Strike a ball with your foot.' },
      { word: 'sack', segments: ['s', 'a', 'ck'], meaning_cue: 'A heavy maize sack.' },
      { word: 'pick', segments: ['p', 'i', 'ck'], meaning_cue: 'Choose or lift something up.' },
      { word: 'neck', segments: ['n', 'e', 'ck'], meaning_cue: 'Joins head and shoulders.' },
      { word: 'pack', segments: ['p', 'a', 'ck'], meaning_cue: 'Place books inside a bag.' },
      { word: 'tick', segments: ['t', 'i', 'ck'], meaning_cue: 'Mark a correct answer.' },
    ],
    short_sentences: [
      'Rick can kick the ball past the sack.',
      'Pick up your pack and check the tick.',
      'A quick duck ran back to the rock.',
    ],
  },
  e: {
    practice_words: [
      { word: 'hen', segments: ['h', 'e', 'n'], meaning_cue: 'Lays fresh brown eggs.' },
      { word: 'pen', segments: ['p', 'e', 'n'], meaning_cue: 'Used for neat classwork.' },
      { word: 'ten', segments: ['t', 'e', 'n'], meaning_cue: 'Number after nine.' },
      { word: 'men', segments: ['m', 'e', 'n'], meaning_cue: 'Grown male helpers.' },
      { word: 'red', segments: ['r', 'e', 'd'], meaning_cue: 'Color of a ripe tomato.' },
      { word: 'bed', segments: ['b', 'e', 'd'], meaning_cue: 'Where you sleep at night.' },
    ],
    short_sentences: [
      'Ten red hens pecked near the shed.',
      'Ben set his best pen on the bed.',
      'The men met Meg at the desk.',
    ],
  },
  h: {
    practice_words: [
      { word: 'hat', segments: ['h', 'a', 't'], meaning_cue: 'Keeps hot sun off your head.' },
      { word: 'hen', segments: ['h', 'e', 'n'], meaning_cue: 'Clucks in the farmyard.' },
      { word: 'hop', segments: ['h', 'o', 'p'], meaning_cue: 'Jump lightly on one foot.' },
      { word: 'hip', segments: ['h', 'i', 'p'], meaning_cue: 'Side of your waist.' },
      { word: 'hit', segments: ['h', 'i', 't'], meaning_cue: 'Tap a drum or ball cleanly.' },
      { word: 'hot', segments: ['h', 'o', 't'], meaning_cue: 'Warm like freshly cooked porridge.' },
    ],
    short_sentences: [
      'He put his hat on the red hen.',
      'Hop up the hill with a happy hum!',
      'Hold the hot pot with both hands.',
    ],
  },
  r: {
    practice_words: [
      { word: 'red', segments: ['r', 'e', 'd'], meaning_cue: 'Bright crimson color.' },
      { word: 'rat', segments: ['r', 'a', 't'], meaning_cue: 'A small grey rodent.' },
      { word: 'ran', segments: ['r', 'a', 'n'], meaning_cue: 'Moved fast on foot.' },
      { word: 'rip', segments: ['r', 'i', 'p'], meaning_cue: 'Tear old scrap paper.' },
      { word: 'rug', segments: ['r', 'u', 'g'], meaning_cue: 'Soft floor mat.' },
      { word: 'run', segments: ['r', 'u', 'n'], meaning_cue: 'Sprint across the pitch.' },
    ],
    short_sentences: [
      'The red rat ran under the rug.',
      'Rob can run fast in the race.',
      'Do not rip the neat red ribbon.',
    ],
  },
  m: {
    practice_words: [
      { word: 'mat', segments: ['m', 'a', 't'], meaning_cue: 'A woven floor mat.' },
      { word: 'man', segments: ['m', 'a', 'n'], meaning_cue: 'A helpful grown man.' },
      { word: 'men', segments: ['m', 'e', 'n'], meaning_cue: 'Builders working together.' },
      { word: 'mend', segments: ['m', 'e', 'n', 'd'], meaning_cue: 'Repair a torn shirt.' },
      { word: 'mug', segments: ['m', 'u', 'g'], meaning_cue: 'Holds warm tea or cocoa.' },
      { word: 'mud', segments: ['m', 'u', 'd'], meaning_cue: 'Wet earth after rain.' },
    ],
    short_sentences: [
      'Mum met the man by the clean mat.',
      'Ten men can mend the broken mop.',
      'My warm mug sat beside the mud.',
    ],
  },
  d: {
    practice_words: [
      { word: 'dad', segments: ['d', 'a', 'd'], meaning_cue: 'A caring father.' },
      { word: 'did', segments: ['d', 'i', 'd'], meaning_cue: 'Finished a task well.' },
      { word: 'dip', segments: ['d', 'i', 'p'], meaning_cue: 'Dip bread in warm stew.' },
      { word: 'dig', segments: ['d', 'i', 'g'], meaning_cue: 'Turn soil with a spade.' },
      { word: 'dog', segments: ['d', 'o', 'g'], meaning_cue: 'A playful pet dog.' },
      { word: 'drum', segments: ['d', 'r', 'u', 'm'], meaning_cue: 'Plays steady beats.' },
    ],
    short_sentences: [
      'Dad did a good job on the red drum.',
      'The dog ran to dig in the damp sand.',
      'Dan had a dip in the deep pond.',
    ],
  },

  // --- STEP 3: g, o, u, l, f, b ---
  g: {
    practice_words: [
      { word: 'get', segments: ['g', 'e', 't'], meaning_cue: 'Fetch or receive something.' },
      { word: 'gap', segments: ['g', 'a', 'p'], meaning_cue: 'An open space between posts.' },
      { word: 'bag', segments: ['b', 'a', 'g'], meaning_cue: 'Carries school books.' },
      { word: 'dig', segments: ['d', 'i', 'g'], meaning_cue: 'Plant seeds in soil.' },
      { word: 'dog', segments: ['d', 'o', 'g'], meaning_cue: 'Wags its happy tail.' },
      { word: 'frog', segments: ['f', 'r', 'o', 'g'], meaning_cue: 'Leaps on green lily pads.' },
    ],
    short_sentences: [
      'Get the big bag from the green rug.',
      'A fat frog jumped over the gap.',
      'The good dog can dig by the log.',
    ],
  },
  o: {
    practice_words: [
      { word: 'dog', segments: ['d', 'o', 'g'], meaning_cue: 'Barks softly at the gate.' },
      { word: 'log', segments: ['l', 'o', 'g'], meaning_cue: 'A thick wooden trunk.' },
      { word: 'pot', segments: ['p', 'o', 't'], meaning_cue: 'Cooks warm stew.' },
      { word: 'hot', segments: ['h', 'o', 't'], meaning_cue: 'Steaming from the stove.' },
      { word: 'box', segments: ['b', 'o', 'x'], meaning_cue: 'Keeps crayons tidy.' },
      { word: 'hop', segments: ['h', 'o', 'p'], meaning_cue: 'Bound like a rabbit.' },
    ],
    short_sentences: [
      'The brown dog sat on a dry log.',
      'Tom put the hot pot on top of the box.',
      'Bob can hop across the soft moss.',
    ],
  },
  u: {
    practice_words: [
      { word: 'sun', segments: ['s', 'u', 'n'], meaning_cue: 'Shines warmly all morning.' },
      { word: 'cup', segments: ['c', 'u', 'p'], meaning_cue: 'Holds clean water.' },
      { word: 'bus', segments: ['b', 'u', 's'], meaning_cue: 'Takes pupils to school.' },
      { word: 'mug', segments: ['m', 'u', 'g'], meaning_cue: 'A stout drinking mug.' },
      { word: 'plum', segments: ['p', 'l', 'u', 'm'], meaning_cue: 'Sweet purple fruit.' },
      { word: 'mud', segments: ['m', 'u', 'd'], meaning_cue: 'Soft wet garden soil.' },
    ],
    short_sentences: [
      'We got on the bright bus in the sun.',
      'Put the sweet plum beside my cup.',
      'A little pup jumped up from the mud.',
    ],
  },
  l: {
    practice_words: [
      { word: 'leg', segments: ['l', 'e', 'g'], meaning_cue: 'Helps you walk and run.' },
      { word: 'lip', segments: ['l', 'i', 'p'], meaning_cue: 'Edge of your mouth.' },
      { word: 'log', segments: ['l', 'o', 'g'], meaning_cue: 'Cut timber on the ground.' },
      { word: 'bell', segments: ['b', 'e', 'll'], meaning_cue: 'Rings for class break.' },
      { word: 'hill', segments: ['h', 'i', 'll'], meaning_cue: 'A grassy slope to climb.' },
      { word: 'plum', segments: ['p', 'l', 'u', 'm'], meaning_cue: 'Juicy snack fruit.' },
    ],
    short_sentences: [
      'A little bell rang up on the hill.',
      'Lily sat on a long log in the lane.',
      'Leo lifted a ripe plum to his lip.',
    ],
  },
  f: {
    practice_words: [
      { word: 'fan', segments: ['f', 'a', 'n'], meaning_cue: 'Blows cool air in class.' },
      { word: 'fig', segments: ['f', 'i', 'g'], meaning_cue: 'Sweet soft orchard fruit.' },
      { word: 'fit', segments: ['f', 'i', 't'], meaning_cue: 'Healthy and full of energy.' },
      { word: 'frog', segments: ['f', 'r', 'o', 'g'], meaning_cue: 'Swims in calm ponds.' },
      { word: 'off', segments: ['o', 'ff'], meaning_cue: 'Turn the switch off.' },
      { word: 'puff', segments: ['p', 'u', 'ff'], meaning_cue: 'A light puff of wind.' },
    ],
    short_sentences: [
      'Five frogs hopped off the flat rock.',
      'Feel the cool puff from the fast fan.',
      'Faith found a fresh fig for lunch.',
    ],
  },
  b: {
    practice_words: [
      { word: 'bat', segments: ['b', 'a', 't'], meaning_cue: 'Hits the ball softly.' },
      { word: 'bed', segments: ['b', 'e', 'd'], meaning_cue: 'Neat bed with a blanket.' },
      { word: 'bus', segments: ['b', 'u', 's'], meaning_cue: 'Yellow school bus.' },
      { word: 'bag', segments: ['b', 'a', 'g'], meaning_cue: 'Holds homework folders.' },
      { word: 'tub', segments: ['t', 'u', 'b'], meaning_cue: 'Holds soap and water.' },
      { word: 'bib', segments: ['b', 'i', 'b'], meaning_cue: 'Keeps baby neat at meals.' },
    ],
    short_sentences: [
      'Bob put his big bat beside the bed.',
      'The blue bus brought bags of books.',
      'A tiny bug sat on the back of the tub.',
    ],
  },

  // --- STEP 4: ai, j, oa, ie, ee, or ---
  ai: {
    practice_words: [
      { word: 'rain', segments: ['r', 'ai', 'n'], meaning_cue: 'Fresh drops from dark clouds.' },
      { word: 'sail', segments: ['s', 'ai', 'l'], meaning_cue: 'Catches wind on a boat.' },
      { word: 'pain', segments: ['p', 'ai', 'n'], meaning_cue: 'A sore bump on a toe.' },
      { word: 'train', segments: ['t', 'r', 'ai', 'n'], meaning_cue: 'Rides swiftly on steel rails.' },
      { word: 'wait', segments: ['w', 'ai', 't'], meaning_cue: 'Stay patiently in line.' },
      { word: 'tail', segments: ['t', 'ai', 'l'], meaning_cue: 'A dog wags its tail.' },
    ],
    short_sentences: [
      'Wait in the rain for the red train.',
      'See the white sail glide on the lake.',
      'A snail left a trail along the drain.',
    ],
  },
  j: {
    practice_words: [
      { word: 'jam', segments: ['j', 'a', 'm'], meaning_cue: 'Sweet mango or berry jam.' },
      { word: 'jet', segments: ['j', 'e', 't'], meaning_cue: 'Flies high above clouds.' },
      { word: 'jug', segments: ['j', 'u', 'g'], meaning_cue: 'Pours fresh cold juice.' },
      { word: 'job', segments: ['j', 'o', 'b'], meaning_cue: 'Daily classroom helper job.' },
      { word: 'jog', segments: ['j', 'o', 'g'], meaning_cue: 'Run steadily around the track.' },
      { word: 'jump', segments: ['j', 'u', 'mp'], meaning_cue: 'Spring high off the ground.' },
    ],
    short_sentences: [
      'Jill put sweet jam beside the glass jug.',
      'We jog and jump during gym class.',
      'Jack did a great job packing the jar.',
    ],
  },
  oa: {
    practice_words: [
      { word: 'boat', segments: ['b', 'oa', 't'], meaning_cue: 'Floats across calm water.' },
      { word: 'goat', segments: ['g', 'oa', 't'], meaning_cue: 'Nibbles green grass.' },
      { word: 'coat', segments: ['c', 'oa', 't'], meaning_cue: 'Keeps you warm and dry.' },
      { word: 'road', segments: ['r', 'oa', 'd'], meaning_cue: 'Smooth path into town.' },
      { word: 'soap', segments: ['s', 'oa', 'p'], meaning_cue: 'Washes hands clean.' },
      { word: 'toad', segments: ['t', 'oa', 'd'], meaning_cue: 'Hops quietly near puddles.' },
    ],
    short_sentences: [
      'The brown goat sat in a small boat.',
      'Wear your warm coat on the wet road.',
      'Wash the mud off with clean soap.',
    ],
  },
  ie: {
    practice_words: [
      { word: 'tie', segments: ['t', 'ie'], meaning_cue: 'Part of a neat uniform.' },
      { word: 'pie', segments: ['p', 'ie'], meaning_cue: 'Warm baked fruit pie.' },
      { word: 'lie', segments: ['l', 'ie'], meaning_cue: 'Rest quietly on a mat.' },
      { word: 'cried', segments: ['c', 'r', 'ie', 'd'], meaning_cue: 'Called out loudly.' },
      { word: 'tried', segments: ['t', 'r', 'ie', 'd'], meaning_cue: 'Made an honest effort.' },
      { word: 'dried', segments: ['d', 'r', 'ie', 'd'], meaning_cue: 'Wiped clean with a towel.' },
    ],
    short_sentences: [
      'Tie your school tie before the bell rings.',
      'We tried warm apple pie after lunch.',
      'She dried the wet plates with a cloth.',
    ],
  },
  ee: {
    practice_words: [
      { word: 'bee', segments: ['b', 'ee'], meaning_cue: 'Gathers nectar from blooms.' },
      { word: 'see', segments: ['s', 'ee'], meaning_cue: 'Look clearly with your eyes.' },
      { word: 'tree', segments: ['t', 'r', 'ee'], meaning_cue: 'Shades the school yard.' },
      { word: 'seed', segments: ['s', 'ee', 'd'], meaning_cue: 'Grows into a green plant.' },
      { word: 'feet', segments: ['f', 'ee', 't'], meaning_cue: 'Wear neat shoes on feet.' },
      { word: 'green', segments: ['g', 'r', 'ee', 'n'], meaning_cue: 'Color of fresh leaves.' },
    ],
    short_sentences: [
      'See the busy bee near the green tree.',
      'Plant three small seeds deep in soil.',
      'Keep both feet neat under the desk.',
    ],
  },
  or: {
    practice_words: [
      { word: 'for', segments: ['f', 'or'], meaning_cue: 'Meant for someone special.' },
      { word: 'fork', segments: ['f', 'or', 'k'], meaning_cue: 'Silver eating fork.' },
      { word: 'corn', segments: ['c', 'or', 'n'], meaning_cue: 'Golden maize cob.' },
      { word: 'horn', segments: ['h', 'or', 'n'], meaning_cue: 'Sounds a clear warning beep.' },
      { word: 'short', segments: ['sh', 'or', 't'], meaning_cue: 'Not very long or tall.' },
      { word: 'storm', segments: ['s', 't', 'or', 'm'], meaning_cue: 'Heavy wind and rain clouds.' },
    ],
    short_sentences: [
      'Set the clean fork beside the sweet corn.',
      'A short storm blew past the north hill.',
      'Honk the horn before turning the corner.',
    ],
  },

  // --- STEP 5: z, w, ng, v, oo (short), oo (long) ---
  z: {
    practice_words: [
      { word: 'zip', segments: ['z', 'i', 'p'], meaning_cue: 'Closes a pencil case fast.' },
      { word: 'zoo', segments: ['z', 'oo'], meaning_cue: 'Park where wild animals live.' },
      { word: 'buzz', segments: ['b', 'u', 'zz'], meaning_cue: 'Sound of flying bees.' },
      { word: 'zebra', segments: ['z', 'e', 'b', 'r', 'a'], meaning_cue: 'Black-and-white striped runner.' },
      { word: 'fizz', segments: ['f', 'i', 'zz'], meaning_cue: 'Bubbles rising in soda.' },
      { word: 'jazz', segments: ['j', 'a', 'zz'], meaning_cue: 'Lively rhythmic music.' },
    ],
    short_sentences: [
      'Zane saw a striped zebra at the zoo.',
      'Zip up your bag and hear the bees buzz.',
      'Cold lemon juice can fizz in a cup.',
    ],
  },
  w: {
    practice_words: [
      { word: 'win', segments: ['w', 'i', 'n'], meaning_cue: 'Finish first with effort.' },
      { word: 'web', segments: ['w', 'e', 'b'], meaning_cue: 'Spun by a clever spider.' },
      { word: 'wet', segments: ['w', 'e', 't'], meaning_cue: 'Damp after morning rain.' },
      { word: 'wind', segments: ['w', 'i', 'nd'], meaning_cue: 'Cool breeze swaying leaves.' },
      { word: 'swim', segments: ['s', 'w', 'i', 'm'], meaning_cue: 'Glide smoothly in a pool.' },
      { word: 'wish', segments: ['w', 'i', 'sh'], meaning_cue: 'A hopeful happy thought.' },
    ],
    short_sentences: [
      'We watch the wind sway a spider web.',
      'Willa can swim well and win the race.',
      'Wipe the wet window with a warm cloth.',
    ],
  },
  ng: {
    practice_words: [
      { word: 'ring', segments: ['r', 'i', 'ng'], meaning_cue: 'A bright chime of a bell.' },
      { word: 'sing', segments: ['s', 'i', 'ng'], meaning_cue: 'Make music with your voice.' },
      { word: 'king', segments: ['k', 'i', 'ng'], meaning_cue: 'Wears a golden crown.' },
      { word: 'long', segments: ['l', 'o', 'ng'], meaning_cue: 'Stretching far across.' },
      { word: 'song', segments: ['s', 'o', 'ng'], meaning_cue: 'A cheerful tune to sing.' },
      { word: 'wing', segments: ['w', 'i', 'ng'], meaning_cue: 'Helps a bird soar high.' },
    ],
    short_sentences: [
      'The king can sing a long morning song.',
      'Hear the school bell ring across the wing!',
      'Bring a strong string to hang the swing.',
    ],
  },
  v: {
    practice_words: [
      { word: 'van', segments: ['v', 'a', 'n'], meaning_cue: 'Delivers school supplies.' },
      { word: 'vet', segments: ['v', 'e', 't'], meaning_cue: 'Cares for sick animals.' },
      { word: 'vest', segments: ['v', 'e', 's', 't'], meaning_cue: 'Worn neatly under a shirt.' },
      { word: 'visit', segments: ['v', 'i', 's', 'i', 't'], meaning_cue: 'Go see family or friends.' },
      { word: 'velvet', segments: ['v', 'e', 'l', 'v', 'e', 't'], meaning_cue: 'Soft smooth woven cloth.' },
      { word: 'seven', segments: ['s', 'e', 'v', 'e', 'n'], meaning_cue: 'Days in one full week.' },
    ],
    short_sentences: [
      'Viv drove the green van to visit the vet.',
      'Seven bright vans stopped near the gate.',
      'Wear a clean vest when we visit Grandma.',
    ],
  },
  'oo (short)': {
    practice_words: [
      { word: 'book', segments: ['b', 'oo', 'k'], meaning_cue: 'Full of pictures and stories.' },
      { word: 'look', segments: ['l', 'oo', 'k'], meaning_cue: 'Look closely at each word.' },
      { word: 'foot', segments: ['f', 'oo', 't'], meaning_cue: 'Steps cleanly inside a shoe.' },
      { word: 'wood', segments: ['w', 'oo', 'd'], meaning_cue: 'Strong timber for desks.' },
      { word: 'good', segments: ['g', 'oo', 'd'], meaning_cue: 'Helpful and well done.' },
      { word: 'cook', segments: ['c', 'oo', 'k'], meaning_cue: 'Prepares tasty warm meals.' },
    ],
    short_sentences: [
      'Look inside a good book on the wood desk.',
      'The cook stood on one foot by the stove.',
      'She took a neat wooden hook off the wall.',
    ],
  },
  'oo (long)': {
    practice_words: [
      { word: 'moon', segments: ['m', 'oo', 'n'], meaning_cue: 'Glows silver in the night sky.' },
      { word: 'spoon', segments: ['s', 'p', 'oo', 'n'], meaning_cue: 'Stirs warm soup or tea.' },
      { word: 'zoo', segments: ['z', 'oo'], meaning_cue: 'Home to lions and giraffes.' },
      { word: 'food', segments: ['f', 'oo', 'd'], meaning_cue: 'Healthy meals give energy.' },
      { word: 'boot', segments: ['b', 'oo', 't'], meaning_cue: 'Sturdy shoe for muddy paths.' },
      { word: 'cool', segments: ['c', 'oo', 'l'], meaning_cue: 'Refreshing breeze on hot days.' },
    ],
    short_sentences: [
      'Look up at the silver moon above the zoo.',
      'Eat cool fresh food with a clean spoon.',
      'Soon my boots will dry inside the room.',
    ],
  },

  // --- STEP 6: y, x, ch, sh, th (unvoiced), th (voiced) ---
  y: {
    practice_words: [
      { word: 'yes', segments: ['y', 'e', 's'], meaning_cue: 'A cheerful polite agreement.' },
      { word: 'yell', segments: ['y', 'e', 'll'], meaning_cue: 'Call out across the field.' },
      { word: 'yam', segments: ['y', 'a', 'm'], meaning_cue: 'Cooked sweet root crop.' },
      { word: 'yak', segments: ['y', 'a', 'k'], meaning_cue: 'Shaggy mountain ox.' },
      { word: 'yap', segments: ['y', 'a', 'p'], meaning_cue: 'Little puppy bark.' },
      { word: 'yet', segments: ['y', 'e', 't'], meaning_cue: 'Up until right now.' },
    ],
    short_sentences: [
      'Yes, we had warm yam for lunch today.',
      'Do not yell when the puppy starts to yap.',
      'The yellow yak has not left the yard yet.',
    ],
  },
  x: {
    practice_words: [
      { word: 'box', segments: ['b', 'o', 'x'], meaning_cue: 'Square cardboard storage box.' },
      { word: 'fox', segments: ['f', 'o', 'x'], meaning_cue: 'Swift red bush fox.' },
      { word: 'six', segments: ['s', 'i', 'x'], meaning_cue: 'Half a dozen eggs.' },
      { word: 'mix', segments: ['m', 'i', 'x'], meaning_cue: 'Stir flour and milk together.' },
      { word: 'fix', segments: ['f', 'i', 'x'], meaning_cue: 'Mend a loose toy wheel.' },
      { word: 'wax', segments: ['w', 'a', 'x'], meaning_cue: 'Makes smooth crayons.' },
    ],
    short_sentences: [
      'Six little pens fit inside the red box.',
      'Max can fix the bike next to the fox.',
      'Mix wax crayons on a clean desk pad.',
    ],
  },
  ch: {
    practice_words: [
      { word: 'chat', segments: ['ch', 'a', 't'], meaning_cue: 'Friendly talk with classmates.' },
      { word: 'chin', segments: ['ch', 'i', 'n'], meaning_cue: 'Just below your smile.' },
      { word: 'chip', segments: ['ch', 'i', 'p'], meaning_cue: 'Crisp potato snack.' },
      { word: 'rich', segments: ['r', 'i', 'ch'], meaning_cue: 'Dark soil rich with nutrients.' },
      { word: 'chop', segments: ['ch', 'o', 'p'], meaning_cue: 'Slice vegetables neatly.' },
      { word: 'bench', segments: ['b', 'e', 'n', 'ch'], meaning_cue: 'Long wooden garden seat.' },
    ],
    short_sentences: [
      'Chipo and Chad chat on the wooden bench.',
      'Chop fresh greens before we eat lunch.',
      'Check the little chip right on your chin!',
    ],
  },
  sh: {
    practice_words: [
      { word: 'shop', segments: ['sh', 'o', 'p'], meaning_cue: 'Sells fresh bread and milk.' },
      { word: 'ship', segments: ['sh', 'i', 'p'], meaning_cue: 'Big boat crossing deep seas.' },
      { word: 'fish', segments: ['f', 'i', 'sh'], meaning_cue: 'Swims smoothly with fins.' },
      { word: 'wish', segments: ['w', 'i', 'sh'], meaning_cue: 'Hope for something lovely.' },
      { word: 'dish', segments: ['d', 'i', 'sh'], meaning_cue: 'Holds warm rice and stew.' },
      { word: 'shell', segments: ['sh', 'e', 'll'], meaning_cue: 'Smooth sea shell.' },
    ],
    short_sentences: [
      'This shop sells fresh fish on a dish.',
      'She found a shiny shell near the ship.',
      'Wash your hands and hush by the shelf.',
    ],
  },
  'th (unvoiced)': {
    practice_words: [
      { word: 'thin', segments: ['th', 'i', 'n'], meaning_cue: 'Slim like a sheet of paper.' },
      { word: 'thick', segments: ['th', 'i', 'ck'], meaning_cue: 'Heavy winter blanket.' },
      { word: 'path', segments: ['p', 'a', 'th'], meaning_cue: 'Walkway across the yard.' },
      { word: 'bath', segments: ['b', 'a', 'th'], meaning_cue: 'Warm wash before bed.' },
      { word: 'moth', segments: ['m', 'o', 'th'], meaning_cue: 'Flutters softly by a lamp.' },
      { word: 'cloth', segments: ['c', 'l', 'o', 'th'], meaning_cue: 'Wipes the table clean.' },
    ],
    short_sentences: [
      'Walk down the thin path to the warm bath.',
      'Three moths flew past the thick cloth.',
      'Theo thanked Seth for the math book.',
    ],
  },
  'th (voiced)': {
    practice_words: [
      { word: 'this', segments: ['th', 'i', 's'], meaning_cue: 'Pointing right here.' },
      { word: 'that', segments: ['th', 'a', 't'], meaning_cue: 'Pointing just over there.' },
      { word: 'them', segments: ['th', 'e', 'm'], meaning_cue: 'A group of friends.' },
      { word: 'with', segments: ['w', 'i', 'th'], meaning_cue: 'Together side by side.' },
      { word: 'then', segments: ['th', 'e', 'n'], meaning_cue: 'What happens right next.' },
      { word: 'than', segments: ['th', 'a', 'n'], meaning_cue: 'Compares two sizes.' },
    ],
    short_sentences: [
      'This bag is bigger than that blue box.',
      'Come sit with them on the bench then.',
      'They kept this tidy desk for all of us.',
    ],
  },

  // --- STEP 7: qu, ou, oi, ue, er, ar ---
  qu: {
    practice_words: [
      { word: 'queen', segments: ['qu', 'ee', 'n'], meaning_cue: 'Rules kindly in stories.' },
      { word: 'quick', segments: ['qu', 'i', 'ck'], meaning_cue: 'Moving fast and neatly.' },
      { word: 'quiz', segments: ['qu', 'i', 'z'], meaning_cue: 'Fun classroom checkup.' },
      { word: 'quack', segments: ['qu', 'a', 'ck'], meaning_cue: 'Duck call by the pond.' },
      { word: 'quilt', segments: ['qu', 'i', 'l', 't'], meaning_cue: 'Warm patched bed cover.' },
      { word: 'quiet', segments: ['qu', 'ie', 't'], meaning_cue: 'Calm soft library voice.' },
    ],
    short_sentences: [
      'The queen was quick to finish the quiz.',
      'Hear the yellow duck quack in the pond!',
      'Keep quiet beneath the soft warm quilt.',
    ],
  },
  ou: {
    practice_words: [
      { word: 'out', segments: ['ou', 't'], meaning_cue: 'Step outdoors into fresh air.' },
      { word: 'loud', segments: ['l', 'ou', 'd'], meaning_cue: 'Strong booming drum sound.' },
      { word: 'cloud', segments: ['c', 'l', 'ou', 'd'], meaning_cue: 'Fluffy white rain cloud.' },
      { word: 'house', segments: ['h', 'ou', 's'], meaning_cue: 'Warm family home.' },
      { word: 'found', segments: ['f', 'ou', 'nd'], meaning_cue: 'Discovered a lost coin.' },
      { word: 'round', segments: ['r', 'ou', 'nd'], meaning_cue: 'Shaped like a smooth circle.' },
    ],
    short_sentences: [
      'Step out and look at the round white cloud.',
      'We found a loud cricket beside the house.',
      'Count aloud before you shout out the answer.',
    ],
  },
  oi: {
    practice_words: [
      { word: 'oil', segments: ['oi', 'l'], meaning_cue: 'Cooking oil in the kitchen.' },
      { word: 'coin', segments: ['c', 'oi', 'n'], meaning_cue: 'Shiny silver coin.' },
      { word: 'boil', segments: ['b', 'oi', 'l'], meaning_cue: 'Heat water in a kettle.' },
      { word: 'soil', segments: ['s', 'oi', 'l'], meaning_cue: 'Dark rich garden earth.' },
      { word: 'join', segments: ['j', 'oi', 'n'], meaning_cue: 'Link puzzle pieces cleanly.' },
      { word: 'point', segments: ['p', 'oi', 'nt'], meaning_cue: 'Sharp tip of a pencil.' },
    ],
    short_sentences: [
      'She found a shiny coin in the damp soil.',
      'Boil clean water before adding the oil.',
      'Join our reading circle and point to each word.',
    ],
  },
  ue: {
    practice_words: [
      { word: 'blue', segments: ['b', 'l', 'ue'], meaning_cue: 'Clear morning sky color.' },
      { word: 'glue', segments: ['g', 'l', 'ue'], meaning_cue: 'Sticks art paper neatly.' },
      { word: 'true', segments: ['t', 'r', 'ue'], meaning_cue: 'Honest and real.' },
      { word: 'cue', segments: ['c', 'ue'], meaning_cue: 'Signal to start speaking.' },
      { word: 'clue', segments: ['c', 'l', 'ue'], meaning_cue: 'Helpful hint in a puzzle.' },
      { word: 'due', segments: ['d', 'ue'], meaning_cue: 'Expected on time.' },
    ],
    short_sentences: [
      'Use blue paper and neat craft glue.',
      'Every clue in this puzzle is true!',
      'Wait for your cue before the blue light.',
    ],
  },
  er: {
    practice_words: [
      { word: 'her', segments: ['h', 'er'], meaning_cue: 'Belonging to a girl.' },
      { word: 'fern', segments: ['f', 'er', 'n'], meaning_cue: 'Soft leafy garden plant.' },
      { word: 'sister', segments: ['s', 'i', 's', 't', 'er'], meaning_cue: 'A helpful sister.' },
      { word: 'mixer', segments: ['m', 'i', 'x', 'er'], meaning_cue: 'Stirs cake batter fast.' },
      { word: 'winter', segments: ['win', 'ter'], meaning_cue: 'Cool breezy season.' },
      { word: 'helper', segments: ['help', 'er'], meaning_cue: 'Always ready to lend a hand.' },
    ],
    short_sentences: [
      'Her sister watered the green fern.',
      'Our kitchen helper wiped the cake mixer.',
      'Wear a warmer jumper in cool winter.',
    ],
  },
  ar: {
    practice_words: [
      { word: 'car', segments: ['c', 'ar'], meaning_cue: 'Drives safely along the road.' },
      { word: 'star', segments: ['s', 't', 'ar'], meaning_cue: 'Sparkles high at night.' },
      { word: 'farm', segments: ['f', 'ar', 'm'], meaning_cue: 'Grows maize and vegetables.' },
      { word: 'park', segments: ['p', 'ar', 'k'], meaning_cue: 'Green playground with swings.' },
      { word: 'dark', segments: ['d', 'ar', 'k'], meaning_cue: 'Night sky after sunset.' },
      { word: 'jar', segments: ['j', 'ar'], meaning_cue: 'Glass jar of sweet honey.' },
    ],
    short_sentences: [
      'We parked the blue car near the farm.',
      'A bright star shines in the dark sky.',
      'Mark carried a jar across the quiet park.',
    ],
  },

  // --- STEP 8: a_e, i_e, o_e, ay, ea, igh ---
  a_e: {
    practice_words: [
      { word: 'cake', segments: ['c', 'a_e', 'k'], meaning_cue: 'Sweet birthday cake.' },
      { word: 'make', segments: ['m', 'a_e', 'k'], meaning_cue: 'Build or bake with care.' },
      { word: 'name', segments: ['n', 'a_e', 'm'], meaning_cue: 'Write your full name.' },
      { word: 'gate', segments: ['g', 'a_e', 't'], meaning_cue: 'Entrance to the yard.' },
      { word: 'bake', segments: ['b', 'a_e', 'k'], meaning_cue: 'Bake warm bread inside an oven.' },
      { word: 'game', segments: ['g', 'a_e', 'm'], meaning_cue: 'Play a fair team game.' },
    ],
    short_sentences: [
      'Kate can bake a sweet cake at home.',
      'Write your neat name beside the school gate.',
      'We make up a fun spelling game.',
    ],
  },
  i_e: {
    practice_words: [
      { word: 'kite', segments: ['k', 'i_e', 't'], meaning_cue: 'Glides high on a string.' },
      { word: 'time', segments: ['t', 'i_e', 'm'], meaning_cue: 'Checked on the wall clock.' },
      { word: 'bike', segments: ['b', 'i_e', 'k'], meaning_cue: 'Pedal safely along a path.' },
      { word: 'smile', segments: ['s', 'm', 'i_e', 'l'], meaning_cue: 'A warm happy expression.' },
      { word: 'line', segments: ['l', 'i_e', 'n'], meaning_cue: 'Stand in a straight line.' },
      { word: 'five', segments: ['f', 'i_e', 'v'], meaning_cue: 'Five fingers on each hand.' },
    ],
    short_sentences: [
      'Mike rode his bike on time with a smile.',
      'Fly five bright kites in a neat line!',
      'It is nine by the clock—time to shine.',
    ],
  },
  o_e: {
    practice_words: [
      { word: 'home', segments: ['h', 'o_e', 'm'], meaning_cue: 'Warm place with family.' },
      { word: 'hope', segments: ['h', 'o_e', 'p'], meaning_cue: 'Wish cheerfully for success.' },
      { word: 'bone', segments: ['b', 'o_e', 'n'], meaning_cue: 'Treat for a happy dog.' },
      { word: 'stone', segments: ['s', 't', 'o_e', 'n'], meaning_cue: 'Smooth river pebble.' },
      { word: 'note', segments: ['n', 'o_e', 't'], meaning_cue: 'Short written reminder.' },
      { word: 'rope', segments: ['r', 'o_e', 'p'], meaning_cue: 'Skipping rope at break.' },
    ],
    short_sentences: [
      'Walk home and leave a kind note on the desk.',
      'The puppy hid a bone beside the smooth stone.',
      'We hope to jump over the long skipping rope.',
    ],
  },
  ay: {
    practice_words: [
      { word: 'play', segments: ['p', 'l', 'ay'], meaning_cue: 'Enjoy games with friends.' },
      { word: 'day', segments: ['d', 'ay'], meaning_cue: 'Bright hours of sunshine.' },
      { word: 'stay', segments: ['s', 't', 'ay'], meaning_cue: 'Remain safely in place.' },
      { word: 'clay', segments: ['c', 'l', 'ay'], meaning_cue: 'Soft earth for modeling pots.' },
      { word: 'tray', segments: ['t', 'r', 'ay'], meaning_cue: 'Carries cups cleanly.' },
      { word: 'way', segments: ['w', 'ay'], meaning_cue: 'The right path forward.' },
    ],
    short_sentences: [
      'Today we stay outside to play with soft clay.',
      'May laid six cups neatly on the tray.',
      'Show the new pupil the way to class.',
    ],
  },
  ea: {
    practice_words: [
      { word: 'read', segments: ['r', 'ea', 'd'], meaning_cue: 'Read stories fluently.' },
      { word: 'clean', segments: ['c', 'l', 'ea', 'n'], meaning_cue: 'Spotless and tidy.' },
      { word: 'leaf', segments: ['l', 'ea', 'f'], meaning_cue: 'Green leaf on a branch.' },
      { word: 'beach', segments: ['b', 'ea', 'ch'], meaning_cue: 'Sandy shore by clear water.' },
      { word: 'beat', segments: ['b', 'ea', 't'], meaning_cue: 'Steady drum rhythm.' },
      { word: 'bean', segments: ['b', 'ea', 'n'], meaning_cue: 'Sprouts in the garden.' },
    ],
    short_sentences: [
      'Clean your desk before we sit down to read.',
      'A green leaf fell beside the sandy beach.',
      'Eat sweet peach slices after your bean meal.',
    ],
  },
  igh: {
    practice_words: [
      { word: 'light', segments: ['l', 'igh', 't'], meaning_cue: 'Bright lamp illumination.' },
      { word: 'night', segments: ['n', 'igh', 't'], meaning_cue: 'Quiet starry evening.' },
      { word: 'high', segments: ['h', 'igh'], meaning_cue: 'Tall up above the treetops.' },
      { word: 'bright', segments: ['b', 'r', 'igh', 't'], meaning_cue: 'Shining clearly.' },
      { word: 'right', segments: ['r', 'igh', 't'], meaning_cue: 'Correct or opposite of left.' },
      { word: 'sight', segments: ['s', 'igh', 't'], meaning_cue: 'Read words on sight.' },
    ],
    short_sentences: [
      'The bright night light shines high above.',
      'Turn right at the gate before twilight.',
      'What a bright sight at first daylight!',
    ],
  },

  // --- STEP 9: bl, tr, st, nd, mp, nk ---
  bl: {
    practice_words: [
      { word: 'black', segments: ['bl', 'a', 'ck'], meaning_cue: 'Dark ebony ink color.' },
      { word: 'blue', segments: ['bl', 'ue'], meaning_cue: 'Bright ocean blue.' },
      { word: 'block', segments: ['bl', 'o', 'ck'], meaning_cue: 'Wooden building block.' },
      { word: 'blink', segments: ['bl', 'i', 'nk'], meaning_cue: 'Close and open eyes fast.' },
      { word: 'blend', segments: ['bl', 'e', 'nd'], meaning_cue: 'Join sounds smoothly together.' },
      { word: 'blank', segments: ['bl', 'a', 'nk'], meaning_cue: 'Clean empty notebook page.' },
    ],
    short_sentences: [
      'Stack the black and blue wooden blocks.',
      'Blend each sound clearly on a blank page.',
      'Do not blink when the blue light flashes!',
    ],
  },
  tr: {
    practice_words: [
      { word: 'train', segments: ['tr', 'ai', 'n'], meaning_cue: 'Travels fast on steel tracks.' },
      { word: 'tree', segments: ['tr', 'ee'], meaning_cue: 'Tall leafy shade tree.' },
      { word: 'track', segments: ['tr', 'a', 'ck'], meaning_cue: 'Path for running races.' },
      { word: 'trip', segments: ['tr', 'i', 'p'], meaning_cue: 'A fun class field trip.' },
      { word: 'tray', segments: ['tr', 'ay'], meaning_cue: 'Holds water cups steadily.' },
      { word: 'truck', segments: ['tr', 'u', 'ck'], meaning_cue: 'Carries heavy maize sacks.' },
    ],
    short_sentences: [
      'Our class took a train trip past tall trees.',
      'Carry the full tray beside the toy truck.',
      'Run smoothly along the grassy race track.',
    ],
  },
  st: {
    practice_words: [
      { word: 'stop', segments: ['st', 'o', 'p'], meaning_cue: 'Pause safely at the crossing.' },
      { word: 'star', segments: ['s', 't', 'ar'], meaning_cue: 'Golden merit star.' },
      { word: 'stamp', segments: ['st', 'a', 'mp'], meaning_cue: 'Press a neat ink stamp.' },
      { word: 'stick', segments: ['st', 'i', 'ck'], meaning_cue: 'Short wooden drumstick.' },
      { word: 'step', segments: ['st', 'e', 'p'], meaning_cue: 'Climb one neat stair step.' },
      { word: 'stone', segments: ['st', 'o_e', 'n'], meaning_cue: 'Smooth river stone.' },
    ],
    short_sentences: [
      'Stop by the steps and pick up a star stamp.',
      'Stand straight on the stone beside the stick.',
      'Step carefully so nobody drops the stack.',
    ],
  },
  nd: {
    practice_words: [
      { word: 'hand', segments: ['h', 'a', 'nd'], meaning_cue: 'Raise your hand politely.' },
      { word: 'sand', segments: ['s', 'a', 'nd'], meaning_cue: 'Golden sand in a pit.' },
      { word: 'wind', segments: ['w', 'i', 'nd'], meaning_cue: 'Breezy air blowing leaves.' },
      { word: 'pond', segments: ['p', 'o', 'nd'], meaning_cue: 'Calm home for frogs.' },
      { word: 'band', segments: ['b', 'a', 'nd'], meaning_cue: 'School brass and drum band.' },
      { word: 'land', segments: ['l', 'a', 'nd'], meaning_cue: 'Touch down safely on land.' },
    ],
    short_sentences: [
      'Hold my hand on the soft sand by the pond.',
      'The school band played in the cool wind.',
      'Find a kind friend to lend a hand.',
    ],
  },
  mp: {
    practice_words: [
      { word: 'lamp', segments: ['l', 'a', 'mp'], meaning_cue: 'Bright reading desk lamp.' },
      { word: 'jump', segments: ['j', 'u', 'mp'], meaning_cue: 'Leap smoothly over a line.' },
      { word: 'camp', segments: ['c', 'a', 'mp'], meaning_cue: 'Pitch tents at scout camp.' },
      { word: 'stamp', segments: ['s', 't', 'a', 'mp'], meaning_cue: 'Postage stamp on a letter.' },
      { word: 'bump', segments: ['b', 'u', 'mp'], meaning_cue: 'Small bump on the path.' },
      { word: 'damp', segments: ['d', 'a', 'mp'], meaning_cue: 'Slightly wet grass.' },
    ],
    short_sentences: [
      'Switch on the desk lamp at our forest camp.',
      'Jump over the bump on the damp grass!',
      'Put a bright stamp on the envelope.',
    ],
  },
  nk: {
    practice_words: [
      { word: 'pink', segments: ['p', 'i', 'nk'], meaning_cue: 'Soft pink flower petals.' },
      { word: 'sink', segments: ['s', 'i', 'nk'], meaning_cue: 'Wash hands at the sink.' },
      { word: 'drink', segments: ['dr', 'i', 'nk'], meaning_cue: 'Sip cool clean water.' },
      { word: 'thank', segments: ['th', 'a', 'nk'], meaning_cue: 'Say thank you warmly.' },
      { word: 'bank', segments: ['b', 'a', 'nk'], meaning_cue: 'Grassy river bank.' },
      { word: 'ink', segments: ['i', 'nk'], meaning_cue: 'Blue fountain pen ink.' },
    ],
    short_sentences: [
      'Rinse the pink cup in the clean sink.',
      'Drink fresh water and thank your helper.',
      'Think carefully by the quiet river bank.',
    ],
  },

  // --- STEP 10: ir, aw, ow, air, c (soft), kn ---
  ir: {
    practice_words: [
      { word: 'bird', segments: ['b', 'ir', 'd'], meaning_cue: 'Sings sweetly on a branch.' },
      { word: 'girl', segments: ['g', 'ir', 'l'], meaning_cue: 'A cheerful young scholar.' },
      { word: 'shirt', segments: ['sh', 'ir', 't'], meaning_cue: 'Clean pressed uniform shirt.' },
      { word: 'turn', segments: ['t', 'ur', 'n'], meaning_cue: 'Wait patiently for your turn.' },
      { word: 'stir', segments: ['s', 't', 'ir'], meaning_cue: 'Mix batter smoothly.' },
      { word: 'first', segments: ['f', 'ir', 's', 't'], meaning_cue: 'First place in line.' },
    ],
    short_sentences: [
      'The girl in a blue shirt watched a small bird.',
      'Stir the tea slowly and wait your turn.',
      'She finished the third page first today.',
    ],
  },
  aw: {
    practice_words: [
      { word: 'saw', segments: ['s', 'aw'], meaning_cue: 'Noticed clearly with your eyes.' },
      { word: 'draw', segments: ['dr', 'aw'], meaning_cue: 'Sketch neat shapes.' },
      { word: 'straw', segments: ['s', 't', 'r', 'aw'], meaning_cue: 'Dry golden grass stalks.' },
      { word: 'dawn', segments: ['d', 'aw', 'n'], meaning_cue: 'First light of morning.' },
      { word: 'lawn', segments: ['l', 'aw', 'n'], meaning_cue: 'Trimmed green school grass.' },
      { word: 'paw', segments: ['p', 'aw'], meaning_cue: 'Soft cushion of a cat foot.' },
    ],
    short_sentences: [
      'At dawn, we saw a bird on the green lawn.',
      'Draw a straw hat with your sharp crayon.',
      'The sleepy kitten licked its soft paw.',
    ],
  },
  ow: {
    practice_words: [
      { word: 'cow', segments: ['c', 'ow'], meaning_cue: 'Grazes calmly in pastures.' },
      { word: 'town', segments: ['t', 'ow', 'n'], meaning_cue: 'Busy shops and streets.' },
      { word: 'brown', segments: ['b', 'r', 'ow', 'n'], meaning_cue: 'Rich earthy brown color.' },
      { word: 'down', segments: ['d', 'ow', 'n'], meaning_cue: 'Step down carefully.' },
      { word: 'crowd', segments: ['c', 'r', 'ow', 'd'], meaning_cue: 'Cheering school assembly.' },
      { word: 'owl', segments: ['ow', 'l'], meaning_cue: 'Wise night-flying bird.' },
    ],
    short_sentences: [
      'A brown cow walked down the quiet town lane.',
      'Look up at the wise owl above the crowd!',
      'How loudly the cool wind blew down the hill.',
    ],
  },
  air: {
    practice_words: [
      { word: 'air', segments: ['air'], meaning_cue: 'Fresh clean morning breeze.' },
      { word: 'chair', segments: ['ch', 'air'], meaning_cue: 'Wooden classroom seat.' },
      { word: 'fair', segments: ['f', 'air'], meaning_cue: 'Playing honestly by rules.' },
      { word: 'stairs', segments: ['s', 't', 'air', 's'], meaning_cue: 'Walk safely up stairs.' },
      { word: 'pair', segments: ['p', 'air'], meaning_cue: 'Two matching clean shoes.' },
      { word: 'hair', segments: ['h', 'air'], meaning_cue: 'Neatly brushed hair.' },
    ],
    short_sentences: [
      'Pull your chair near the window for fresh air.',
      'Keep a spare pair of socks by the stairs.',
      'Sharing class books is kindly and fair.',
    ],
  },
  'c (soft)': {
    practice_words: [
      { word: 'city', segments: ['ce', 'i', 't', 'y'], meaning_cue: 'Large bustling city.' },
      { word: 'rice', segments: ['r', 'i', 'ce'], meaning_cue: 'Steamed white rice.' },
      { word: 'face', segments: ['f', 'a_e', 'ce'], meaning_cue: 'Wash your face each morning.' },
      { word: 'pencil', segments: ['p', 'e', 'n', 'ce', 'i', 'l'], meaning_cue: 'Writes sharp notes.' },
      { word: 'ice', segments: ['i', 'ce'], meaning_cue: 'Chilled crystal cubes.' },
      { word: 'mice', segments: ['m', 'i', 'ce'], meaning_cue: 'Tiny scurrying mice.' },
    ],
    short_sentences: [
      'Keep a sharp pencil at the city desk.',
      'Wash your face and eat nice warm rice.',
      'Two quiet mice hid beside a block of ice.',
    ],
  },
  kn: {
    practice_words: [
      { word: 'knee', segments: ['kn', 'ee'], meaning_cue: 'Middle joint of your leg.' },
      { word: 'knock', segments: ['kn', 'o', 'ck'], meaning_cue: 'Tap politely on a door.' },
      { word: 'know', segments: ['kn', 'ow'], meaning_cue: 'Understand and remember.' },
      { word: 'knife', segments: ['kn', 'i_e', 'f'], meaning_cue: 'Spreads butter safely.' },
      { word: 'knot', segments: ['kn', 'o', 't'], meaning_cue: 'Tie shoelaces in a neat knot.' },
      { word: 'knew', segments: ['kn', 'ew'], meaning_cue: 'Already knew the answer.' },
    ],
    short_sentences: [
      'Knock politely before you enter the room.',
      'I know how to tie a neat shoelace knot.',
      'She knew she bumped her knee on the step.',
    ],
  },

  // --- STEP 11: un, re, ing, ful, tion, y (as /ee/) ---
  un: {
    practice_words: [
      { word: 'unlock', segments: ['un', 'l', 'o', 'ck'], meaning_cue: 'Open a lock with a key.' },
      { word: 'unfair', segments: ['un', 'f', 'air'], meaning_cue: 'Not following fair rules.' },
      { word: 'unkind', segments: ['un', 'kind'], meaning_cue: 'Not gentle or polite.' },
      { word: 'untidy', segments: ['un', 't', 'ie', 'd', 'y'], meaning_cue: 'Messy and unorganized.' },
      { word: 'unhappy', segments: ['un', 'h', 'a', 'pp', 'y'], meaning_cue: 'Feeling sad instead of glad.' },
      { word: 'unpack', segments: ['un', 'p', 'a', 'ck'], meaning_cue: 'Take books out of a bag.' },
    ],
    short_sentences: [
      'Unlock the shelf and unpack the books.',
      'Never leave an untidy desk or be unkind.',
      'Unfair play made our small team unhappy.',
    ],
  },
  re: {
    practice_words: [
      { word: 'reread', segments: ['re', 'r', 'ea', 'd'], meaning_cue: 'Read a favorite line again.' },
      { word: 'rewrite', segments: ['re', 'wr', 'i_e', 't'], meaning_cue: 'Write cleanly a second time.' },
      { word: 'return', segments: ['re', 't', 'ur', 'n'], meaning_cue: 'Bring borrowed books back.' },
      { word: 'reuse', segments: ['re', 'u_e', 'z'], meaning_cue: 'Use clean jars again.' },
      { word: 'repack', segments: ['re', 'p', 'a', 'ck'], meaning_cue: 'Pack your school bag neatly again.' },
      { word: 'refill', segments: ['re', 'f', 'i', 'll'], meaning_cue: 'Fill your water bottle again.' },
    ],
    short_sentences: [
      'Please reread the note and rewrite it neatly.',
      'Return library books and refill your cup.',
      'We reuse clean paper and repack our bags.',
    ],
  },
  ing: {
    practice_words: [
      { word: 'reading', segments: ['r', 'ea', 'd', 'ing'], meaning_cue: 'Reading stories right now.' },
      { word: 'singing', segments: ['s', 'i', 'ng', 'ing'], meaning_cue: 'Singing songs in choir.' },
      { word: 'helping', segments: ['help', 'ing'], meaning_cue: 'Helping a classmate.' },
      { word: 'playing', segments: ['play', 'ing'], meaning_cue: 'Playing happily outside.' },
      { word: 'drawing', segments: ['dr', 'aw', 'ing'], meaning_cue: 'Sketching bright pictures.' },
      { word: 'running', segments: ['r', 'u', 'nn', 'ing'], meaning_cue: 'Running smoothly on track.' },
    ],
    short_sentences: [
      'Pupils are reading and helping in class.',
      'Chipo is singing while Leo is drawing.',
      'We love playing and running outside.',
    ],
  },
  ful: {
    practice_words: [
      { word: 'helpful', segments: ['help', 'ful'], meaning_cue: 'Full of willing help.' },
      { word: 'careful', segments: ['c', 'air', 'ful'], meaning_cue: 'Gentle and attentive.' },
      { word: 'joyful', segments: ['j', 'oy', 'ful'], meaning_cue: 'Filled with bright joy.' },
      { word: 'thankful', segments: ['th', 'a', 'nk', 'ful'], meaning_cue: 'Grateful and polite.' },
      { word: 'colorful', segments: ['c', 'o', 'l', 'or', 'ful'], meaning_cue: 'Bright with many colors.' },
      { word: 'playful', segments: ['play', 'ful'], meaning_cue: 'Cheerful and lively.' },
    ],
    short_sentences: [
      'Our helpful class was careful with paint.',
      'We feel thankful for this joyful morning.',
      'A playful puppy chased the colorful ball.',
    ],
  },
  tion: {
    practice_words: [
      { word: 'station', segments: ['st', 'a', 'tion'], meaning_cue: 'Busy train or bus station.' },
      { word: 'nation', segments: ['n', 'a', 'tion'], meaning_cue: 'People living in one country.' },
      { word: 'action', segments: ['a', 'k', 'tion'], meaning_cue: 'An energetic movement.' },
      { word: 'addition', segments: ['a', 'd', 'i', 'tion'], meaning_cue: 'Putting numbers together.' },
      { word: 'motion', segments: ['m', 'oa', 'tion'], meaning_cue: 'Smooth gentle movement.' },
      { word: 'lotion', segments: ['l', 'oa', 'tion'], meaning_cue: 'Soft soothing skin cream.' },
    ],
    short_sentences: [
      'We walked together toward the train station.',
      'Slow gentle motion helps addition practice.',
      'Every helpful action makes our nation proud.',
    ],
  },
  'y (as /ee/)': {
    practice_words: [
      { word: 'sunny', segments: ['sun', 'n', 'y'], meaning_cue: 'Warm bright sunny sky.' },
      { word: 'happy', segments: ['h', 'a', 'pp', 'y'], meaning_cue: 'Smiling and glad inside.' },
      { word: 'story', segments: ['st', 'or', 'y'], meaning_cue: 'An exciting storybook tale.' },
      { word: 'family', segments: ['f', 'a', 'm', 'i', 'l', 'y'], meaning_cue: 'People who love and care.' },
      { word: 'funny', segments: ['f', 'u', 'nn', 'y'], meaning_cue: 'Makes everyone laugh.' },
      { word: 'tidy', segments: ['t', 'ie', 'd', 'y'], meaning_cue: 'Clean and neatly arranged.' },
    ],
    short_sentences: [
      'Our happy family shared a funny story.',
      'It is a bright sunny day in the tidy yard.',
      'Every puppy looks sleepy after a busy game.',
    ],
  },

  // --- STEP 12: ea (short /e/), ear, ew, wr ---
  'ea (short /e/)': {
    practice_words: [
      { word: 'bread', segments: ['br', 'ea', 'd'], meaning_cue: 'Fresh warm baked bread.' },
      { word: 'head', segments: ['h', 'ea', 'd'], meaning_cue: 'Wear a sun hat on your head.' },
      { word: 'weather', segments: ['w', 'ea', 'th', 'er'], meaning_cue: 'Sunny, windy, or rainy skies.' },
      { word: 'breakfast', segments: ['br', 'ea', 'k', 'f', 'a', 's', 't'], meaning_cue: 'First healthy morning meal.' },
      { word: 'heavy', segments: ['h', 'ea', 'v', 'y'], meaning_cue: 'Takes two hands to lift.' },
      { word: 'feather', segments: ['f', 'ea', 'th', 'er'], meaning_cue: 'Light soft bird feather.' },
    ],
    short_sentences: [
      'We ate warm bread for breakfast today.',
      'Check the morning weather before walking out.',
      'A light feather fell beside the heavy bag.',
    ],
  },
  ear: {
    practice_words: [
      { word: 'hear', segments: ['h', 'ear'], meaning_cue: 'Listen carefully with ears.' },
      { word: 'near', segments: ['n', 'ear'], meaning_cue: 'Close by beside you.' },
      { word: 'clear', segments: ['cl', 'ear'], meaning_cue: 'Bright and easy to see.' },
      { word: 'year', segments: ['y', 'ear'], meaning_cue: 'Twelve full calendar months.' },
      { word: 'dear', segments: ['d', 'ear'], meaning_cue: 'Warm greeting in letters.' },
      { word: 'fear', segments: ['f', 'ear'], meaning_cue: 'Courage chases fear away.' },
    ],
    short_sentences: [
      'In the clear morning, we hear birds near us.',
      'Write "Dear Friend" neatly at the top.',
      'This year our class learns with zero fear.',
    ],
  },
  ew: {
    practice_words: [
      { word: 'new', segments: ['n', 'ew'], meaning_cue: 'Fresh clean notebook.' },
      { word: 'grew', segments: ['gr', 'ew'], meaning_cue: 'Seedlings grew tall fast.' },
      { word: 'flew', segments: ['fl', 'ew'], meaning_cue: 'Soared across the sky.' },
      { word: 'knew', segments: ['kn', 'ew'], meaning_cue: 'Remembered right away.' },
      { word: 'drew', segments: ['dr', 'ew'], meaning_cue: 'Sketched a neat picture.' },
      { word: 'stew', segments: ['st', 'ew'], meaning_cue: 'Warm savory kitchen stew.' },
    ],
    short_sentences: [
      'She opened her new notebook and drew a tree.',
      'Our garden seeds grew after the cool rain.',
      'Two bright birds flew past—we knew their song!',
    ],
  },
  wr: {
    practice_words: [
      { word: 'write', segments: ['wr', 'i_e', 't'], meaning_cue: 'Write neat words on lines.' },
      { word: 'wrong', segments: ['wr', 'o', 'ng'], meaning_cue: 'Not correct—check again.' },
      { word: 'wrap', segments: ['wr', 'a', 'p'], meaning_cue: 'Fold paper round a gift.' },
      { word: 'wrist', segments: ['wr', 'i', 's', 't'], meaning_cue: 'Joins your hand and arm.' },
      { word: 'wrote', segments: ['wr', 'o_e', 't'], meaning_cue: 'Wrote a lovely story.' },
      { word: 'wrench', segments: ['wr', 'e', 'n', 'ch'], meaning_cue: 'Tightens metal bolts.' },
    ],
    short_sentences: [
      'Write each word neatly without the wrong spelling.',
      'Wrap the gift tightly around your wrist ribbon.',
      'She wrote a wonderful note inside the card.',
    ],
  },
};
