export type EntranceExamBand =
  | 'ECE'
  | 'LOWER_PRIMARY'
  | 'UPPER_PRIMARY'
  | 'JUNIOR_SECONDARY'
  | 'SENIOR_SECONDARY'
  | 'COLLEGE';

export type EntranceExamSectionKey = 'reading' | 'calculation';

export interface EntranceExamQuestion {
  question_id: string;
  section: EntranceExamSectionKey;
  prompt: string;
  options: string[];
  correct_answer: string;
  marks: number;
  explanation?: string;
}

export interface EntranceExamSection {
  section: EntranceExamSectionKey;
  title: string;
  compulsory: true;
  instructions: string;
  reading_passage_title?: string;
  reading_passage?: string;
  questions: EntranceExamQuestion[];
}

export interface EntranceExamPaper {
  exam_code: string;
  band: EntranceExamBand;
  band_label: string;
  target_class_label: string;
  duration_minutes: number;
  pass_mark_percent: number;
  compulsory_sections: EntranceExamSectionKey[];
  sections: EntranceExamSection[];
}

export type PublicEntranceExamQuestion = Omit<EntranceExamQuestion, 'correct_answer' | 'explanation'>;

export interface PublicEntranceExamSection extends Omit<EntranceExamSection, 'questions'> {
  questions: PublicEntranceExamQuestion[];
}

export interface PublicEntranceExamPaper extends Omit<EntranceExamPaper, 'sections'> {
  sections: PublicEntranceExamSection[];
}

export interface EntranceExamAnswerInput {
  question_id: string;
  answer: string;
}

export interface EntranceExamValidationResult {
  valid: boolean;
  missingReadingIds: string[];
  missingCalculationIds: string[];
  readingAnswered: number;
  readingTotal: number;
  calculationAnswered: number;
  calculationTotal: number;
  message?: string;
}

export interface EntranceExamGradedAnswer {
  question_id: string;
  section: EntranceExamSectionKey;
  answer: string;
  is_correct: boolean;
  points_earned: number;
  points_possible: number;
}

export interface EntranceExamGradeResult {
  band: EntranceExamBand;
  band_label: string;
  reading_score: number;
  reading_total: number;
  reading_percentage: number;
  calculation_score: number;
  calculation_total: number;
  calculation_percentage: number;
  total_score: number;
  total_possible: number;
  overall_percentage: number;
  passed: boolean;
  recommended_placement: string;
  graded_answers: EntranceExamGradedAnswer[];
}

export const ENTRANCE_BAND_LABELS: Record<EntranceExamBand, string> = {
  ECE: 'Early Childhood Education (Baby Class – Reception)',
  LOWER_PRIMARY: 'Lower Primary (Grades 1 – 4)',
  UPPER_PRIMARY: 'Upper Primary (Grades 5 – 7)',
  JUNIOR_SECONDARY: 'Junior Secondary (Grades 8 – 9)',
  SENIOR_SECONDARY: 'Senior Secondary (Grades 10 – 12)',
  COLLEGE: 'College & Tertiary Intake',
};

/**
 * Resolves the grade-appropriate entrance exam band from an applying class name
 * and optional school division/section.
 */
export function resolveApplicantGradeBand(
  applyingClassName?: string,
  sectionDivision?: string
): EntranceExamBand {
  const cls = String(applyingClassName || '').trim().toLowerCase();
  const div = String(sectionDivision || '').trim().toUpperCase();

  if (div === 'COLLEGE' || /\b(college|diploma|certificate|degree|tertiary)\b/.test(cls)) {
    return 'COLLEGE';
  }
  if (
    div === 'ECE' ||
    /\b(baby|middle|reception|nursery|kg|kindergarten|pre-?school|ece)\b/.test(cls)
  ) {
    return 'ECE';
  }

  // Match explicit Grade/Year/Form numbers cleanly (check multi-digit 10-12 first)
  const gradeMatch = cls.match(/\b(?:grade|gr|year|std|standard|primary)\s*(\d{1,2})\b/);
  if (gradeMatch) {
    const num = parseInt(gradeMatch[1], 10);
    if (num >= 10) return 'SENIOR_SECONDARY';
    if (num >= 8) return 'JUNIOR_SECONDARY';
    if (num >= 5) return 'UPPER_PRIMARY';
    if (num >= 1) return 'LOWER_PRIMARY';
  }

  const formMatch = cls.match(/\bform\s*(\d{1,2})\b/);
  if (formMatch) {
    const formNum = parseInt(formMatch[1], 10);
    if (formNum >= 3) return 'SENIOR_SECONDARY';
    if (formNum >= 1) return 'JUNIOR_SECONDARY';
  }

  // Leading numeral e.g. "9A" or "7 Eagles"
  const leadingNumMatch = cls.match(/^\s*(\d{1,2})\b/);
  if (leadingNumMatch) {
    const num = parseInt(leadingNumMatch[1], 10);
    if (num >= 10) return 'SENIOR_SECONDARY';
    if (num >= 8) return 'JUNIOR_SECONDARY';
    if (num >= 5) return 'UPPER_PRIMARY';
    if (num >= 1) return 'LOWER_PRIMARY';
  }

  if (/\b(senior|sss|a-?level)\b/.test(cls)) return 'SENIOR_SECONDARY';
  if (/\b(junior|jss)\b/.test(cls)) return 'JUNIOR_SECONDARY';
  if (/\b(upper\s*primary)\b/.test(cls)) return 'UPPER_PRIMARY';
  if (/\b(lower\s*primary|primary)\b/.test(cls) || div === 'PRIMARY') return 'LOWER_PRIMARY';
  if (div === 'SECONDARY') return 'JUNIOR_SECONDARY';

  return 'LOWER_PRIMARY';
}

const BAND_BLUEPRINTS: Record<EntranceExamBand, Omit<EntranceExamPaper, 'target_class_label'>> = {
  ECE: {
    exam_code: 'ENT-ECE-01',
    band: 'ECE',
    band_label: ENTRANCE_BAND_LABELS.ECE,
    duration_minutes: 20,
    pass_mark_percent: 50,
    compulsory_sections: ['reading', 'calculation'],
    sections: [
      {
        section: 'reading',
        title: 'Compulsory Section A: Early Reading & Phonics',
        compulsory: true,
        instructions: 'Read the short story aloud with your guardian if needed, then answer all 4 reading questions.',
        reading_passage_title: 'Sam and the Red Cat',
        reading_passage:
          'Sam has a small red cat. The cat likes to sit on a mat in the sun. Sam gives the cat a cup of warm milk every morning before school.',
        questions: [
          {
            question_id: 'ece_read_1',
            section: 'reading',
            prompt: 'What animal does Sam have?',
            options: ['A red cat', 'A blue dog', 'A green frog', 'A brown bird'],
            correct_answer: 'A red cat',
            marks: 5,
          },
          {
            question_id: 'ece_read_2',
            section: 'reading',
            prompt: 'Where does the cat like to sit?',
            options: ['In a tree', 'On a mat', 'Under a bed', 'Inside a bag'],
            correct_answer: 'On a mat',
            marks: 5,
          },
          {
            question_id: 'ece_read_3',
            section: 'reading',
            prompt: 'Which word starts with the same beginning sound as "cat"?',
            options: ['Sun', 'Cup', 'Mat', 'Red'],
            correct_answer: 'Cup',
            marks: 5,
          },
          {
            question_id: 'ece_read_4',
            section: 'reading',
            prompt: 'What does Sam give the cat every morning?',
            options: ['Cold water', 'Warm milk', 'Fresh grass', 'Sweet cake'],
            correct_answer: 'Warm milk',
            marks: 5,
          },
        ],
      },
      {
        section: 'calculation',
        title: 'Compulsory Section B: Early Counting & Calculation',
        compulsory: true,
        instructions: 'Complete every counting and simple calculation item below.',
        questions: [
          {
            question_id: 'ece_calc_1',
            section: 'calculation',
            prompt: 'Chipo has 2 apples and gets 1 more apple. How many apples does she have altogether?',
            options: ['2', '3', '4', '5'],
            correct_answer: '3',
            marks: 5,
          },
          {
            question_id: 'ece_calc_2',
            section: 'calculation',
            prompt: 'What is 4 + 2?',
            options: ['5', '6', '7', '8'],
            correct_answer: '6',
            marks: 5,
          },
          {
            question_id: 'ece_calc_3',
            section: 'calculation',
            prompt: 'You have 5 pencils and give 2 away. How many pencils are left?',
            options: ['2', '3', '4', '7'],
            correct_answer: '3',
            marks: 5,
          },
          {
            question_id: 'ece_calc_4',
            section: 'calculation',
            prompt: 'Which number is the largest?',
            options: ['3', '9', '5', '7'],
            correct_answer: '9',
            marks: 5,
          },
        ],
      },
    ],
  },

  LOWER_PRIMARY: {
    exam_code: 'ENT-LP-01',
    band: 'LOWER_PRIMARY',
    band_label: ENTRANCE_BAND_LABELS.LOWER_PRIMARY,
    duration_minutes: 25,
    pass_mark_percent: 50,
    compulsory_sections: ['reading', 'calculation'],
    sections: [
      {
        section: 'reading',
        title: 'Compulsory Section A: Reading & Comprehension',
        compulsory: true,
        instructions: 'Read the passage carefully and answer all 4 compulsory reading questions.',
        reading_passage_title: "Lombe's Saturday Garden",
        reading_passage:
          'Every Saturday morning, Lombe helps her grandmother water the tomato plants behind their house. Last week, the weather was very hot, so they filled three blue buckets from the tap before sunrise. By noon, they picked twelve ripe red tomatoes and packed them neatly into a woven basket for the market.',
        questions: [
          {
            question_id: 'lp_read_1',
            section: 'reading',
            prompt: 'When does Lombe help her grandmother in the garden?',
            options: ['Every Friday afternoon', 'Every Saturday morning', 'Every Sunday evening', 'Every Monday noon'],
            correct_answer: 'Every Saturday morning',
            marks: 5,
          },
          {
            question_id: 'lp_read_2',
            section: 'reading',
            prompt: 'Why did they fill the buckets before sunrise?',
            options: ['The market closed early', 'The weather was very hot', 'It was raining heavily', 'They lost the basket'],
            correct_answer: 'The weather was very hot',
            marks: 5,
          },
          {
            question_id: 'lp_read_3',
            section: 'reading',
            prompt: 'In the passage, what does the word "ripe" mean?',
            options: ['Ready to be eaten or picked', 'Broken and dry', 'Hidden underground', 'Very small and green'],
            correct_answer: 'Ready to be eaten or picked',
            marks: 5,
          },
          {
            question_id: 'lp_read_4',
            section: 'reading',
            prompt: 'Where did they put the twelve tomatoes they picked?',
            options: ['Into blue buckets', 'On the kitchen table', 'Into a woven basket', 'Under the tap'],
            correct_answer: 'Into a woven basket',
            marks: 5,
          },
        ],
      },
      {
        section: 'calculation',
        title: 'Compulsory Section B: Calculation & Numeracy',
        compulsory: true,
        instructions: 'Solve every arithmetic and word problem below.',
        questions: [
          {
            question_id: 'lp_calc_1',
            section: 'calculation',
            prompt: 'Calculate: 38 + 27 =',
            options: ['55', '64', '65', '75'],
            correct_answer: '65',
            marks: 5,
          },
          {
            question_id: 'lp_calc_2',
            section: 'calculation',
            prompt: 'Calculate: 84 - 29 =',
            options: ['53', '55', '57', '65'],
            correct_answer: '55',
            marks: 5,
          },
          {
            question_id: 'lp_calc_3',
            section: 'calculation',
            prompt: 'A box holds 6 exercise books. How many books are in 4 full boxes?',
            options: ['10', '18', '24', '28'],
            correct_answer: '24',
            marks: 5,
          },
          {
            question_id: 'lp_calc_4',
            section: 'calculation',
            prompt: 'Mutale buys a pen for K15 and a ruler for K12. How much change does he get from a K50 note?',
            options: ['K23', 'K27', 'K33', 'K35'],
            correct_answer: 'K23',
            marks: 5,
          },
        ],
      },
    ],
  },

  UPPER_PRIMARY: {
    exam_code: 'ENT-UP-01',
    band: 'UPPER_PRIMARY',
    band_label: ENTRANCE_BAND_LABELS.UPPER_PRIMARY,
    duration_minutes: 30,
    pass_mark_percent: 50,
    compulsory_sections: ['reading', 'calculation'],
    sections: [
      {
        section: 'reading',
        title: 'Compulsory Section A: Reading & Comprehension',
        compulsory: true,
        instructions: 'Read the article carefully and complete all 4 compulsory reading questions.',
        reading_passage_title: 'Rainwater Harvesting at Kafue Primary',
        reading_passage:
          'Two years ago, Kafue Primary School installed wide gutters along its classroom roofs to collect rainwater during the rainy season. The water flows through a sand-and-gravel filter before entering two large covered storage tanks. Because the school now stores clean water for handwashing and its vegetable garden, pupils miss fewer lessons due to water shortages during dry months.',
        questions: [
          {
            question_id: 'up_read_1',
            section: 'reading',
            prompt: 'What carries the rainwater from the classroom roofs toward the filter?',
            options: ['Underground pipes', 'Wide gutters', 'Open buckets', 'Wooden troughs'],
            correct_answer: 'Wide gutters',
            marks: 5,
          },
          {
            question_id: 'up_read_2',
            section: 'reading',
            prompt: 'Why does the water pass through sand and gravel before entering the tanks?',
            options: ['To warm the water', 'To filter out dirt and keep it clean', 'To increase rainfall', 'To water the roof'],
            correct_answer: 'To filter out dirt and keep it clean',
            marks: 5,
          },
          {
            question_id: 'up_read_3',
            section: 'reading',
            prompt: 'Which best states the main result of the project?',
            options: [
              'Classrooms were rebuilt',
              'Pupils miss fewer lessons during dry months',
              'The rainy season became longer',
              'Textbooks were replaced',
            ],
            correct_answer: 'Pupils miss fewer lessons during dry months',
            marks: 5,
          },
          {
            question_id: 'up_read_4',
            section: 'reading',
            prompt: 'In this passage, "shortages" is closest in meaning to:',
            options: ['Floods', 'Insufficiencies or lack of supply', 'Improvements', 'Celebrations'],
            correct_answer: 'Insufficiencies or lack of supply',
            marks: 5,
          },
        ],
      },
      {
        section: 'calculation',
        title: 'Compulsory Section B: Calculation & Numeracy',
        compulsory: true,
        instructions: 'Show your working on rough paper and select the correct answer for all 4 calculation questions.',
        questions: [
          {
            question_id: 'up_calc_1',
            section: 'calculation',
            prompt: 'Calculate: 245 × 6 =',
            options: ['1,270', '1,440', '1,470', '1,570'],
            correct_answer: '1,470',
            marks: 5,
          },
          {
            question_id: 'up_calc_2',
            section: 'calculation',
            prompt: 'Evaluate: 3/4 + 1/8 =',
            options: ['4/12', '5/8', '7/8', '9/8'],
            correct_answer: '7/8',
            marks: 5,
          },
          {
            question_id: 'up_calc_3',
            section: 'calculation',
            prompt: 'A rectangular vegetable bed is 12 m long and 5 m wide. What is its perimeter?',
            options: ['17 m', '34 m', '60 m', '24 m'],
            correct_answer: '34 m',
            marks: 5,
          },
          {
            question_id: 'up_calc_4',
            section: 'calculation',
            prompt: 'In a class of 40 pupils, 25% walked to school. How many pupils walked to school?',
            options: ['8', '10', '12', '15'],
            correct_answer: '10',
            marks: 5,
          },
        ],
      },
    ],
  },

  JUNIOR_SECONDARY: {
    exam_code: 'ENT-JS-01',
    band: 'JUNIOR_SECONDARY',
    band_label: ENTRANCE_BAND_LABELS.JUNIOR_SECONDARY,
    duration_minutes: 35,
    pass_mark_percent: 50,
    compulsory_sections: ['reading', 'calculation'],
    sections: [
      {
        section: 'reading',
        title: 'Compulsory Section A: Reading & Critical Comprehension',
        compulsory: true,
        instructions: 'Read the passage carefully and answer all 4 compulsory reading comprehension questions.',
        reading_passage_title: 'Solar Micro-Grids in Rural Study Centres',
        reading_passage:
          'When dusk arrives early in the cold season, learners without reliable electricity often struggle to revise after sunset. Recently, several district study centres adopted compact solar micro-grids linked to lithium storage batteries. Although the upfront installation requires careful budgeting, daily running expenses drop sharply compared to fuel generators, and evening study hours have expanded without noise or exhaust fumes.',
        questions: [
          {
            question_id: 'js_read_1',
            section: 'reading',
            prompt: 'According to the passage, what challenge did learners face before solar micro-grids?',
            options: [
              'Shortage of printed textbooks',
              'Difficulty revising after sunset without reliable power',
              'Lack of afternoon sports',
              'Overcrowded classrooms during midday',
            ],
            correct_answer: 'Difficulty revising after sunset without reliable power',
            marks: 5,
          },
          {
            question_id: 'js_read_2',
            section: 'reading',
            prompt: 'What trade-off does the author identify regarding solar micro-grids?',
            options: [
              'They require no batteries',
              'Upfront installation needs careful budgeting despite lower daily costs',
              'They only operate during midday',
              'They produce louder noise than generators',
            ],
            correct_answer: 'Upfront installation needs careful budgeting despite lower daily costs',
            marks: 5,
          },
          {
            question_id: 'js_read_3',
            section: 'reading',
            prompt: 'In context, the word "adopted" most nearly means:',
            options: ['Abandoned', 'Put into use', 'Postponed', 'Copied illegally'],
            correct_answer: 'Put into use',
            marks: 5,
          },
          {
            question_id: 'js_read_4',
            section: 'reading',
            prompt: 'What is the overall tone of the passage toward solar micro-grids?',
            options: ['Hostile and dismissive', 'Measured and favorable', 'Comedic', 'Indifferent'],
            correct_answer: 'Measured and favorable',
            marks: 5,
          },
        ],
      },
      {
        section: 'calculation',
        title: 'Compulsory Section B: Calculation & Algebraic Reasoning',
        compulsory: true,
        instructions: 'Answer all 4 compulsory mathematics calculation questions.',
        questions: [
          {
            question_id: 'js_calc_1',
            section: 'calculation',
            prompt: 'Solve for x: 3x + 7 = 22',
            options: ['x = 3', 'x = 5', 'x = 7', 'x = 15'],
            correct_answer: 'x = 5',
            marks: 5,
          },
          {
            question_id: 'js_calc_2',
            section: 'calculation',
            prompt: 'A jacket priced at K400 is sold at a 15% discount. What is the sale price?',
            options: ['K320', 'K340', 'K355', 'K385'],
            correct_answer: 'K340',
            marks: 5,
          },
          {
            question_id: 'js_calc_3',
            section: 'calculation',
            prompt: 'Evaluate: (-4) × 5 + 2³',
            options: ['-28', '-14', '-12', '12'],
            correct_answer: '-12',
            marks: 5,
          },
          {
            question_id: 'js_calc_4',
            section: 'calculation',
            prompt: 'Two angles of a triangle are 48° and 67°. Find the size of the third angle.',
            options: ['55°', '65°', '75°', '115°'],
            correct_answer: '65°',
            marks: 5,
          },
        ],
      },
    ],
  },

  SENIOR_SECONDARY: {
    exam_code: 'ENT-SS-01',
    band: 'SENIOR_SECONDARY',
    band_label: ENTRANCE_BAND_LABELS.SENIOR_SECONDARY,
    duration_minutes: 40,
    pass_mark_percent: 50,
    compulsory_sections: ['reading', 'calculation'],
    sections: [
      {
        section: 'reading',
        title: 'Compulsory Section A: Analytical Reading & Rhetoric',
        compulsory: true,
        instructions: 'Read the excerpt carefully and answer all 4 compulsory comprehension questions.',
        reading_passage_title: 'Urban Transit Efficiency and Economic Mobility',
        reading_passage:
          'When commuter corridors rely exclusively on fragmented low-capacity vehicles, congestion acts as an invisible tax on productivity. Cities that introduce dedicated bus lanes paired with predictable timetables consistently record shorter travel times for workers and lower per-passenger emissions. Crucially, planners emphasize that infrastructure alone rarely succeeds unless fare integration allows commuters to transfer between feeder routes without paying punitive double fares.',
        questions: [
          {
            question_id: 'ss_read_1',
            section: 'reading',
            prompt: 'Why does the author describe congestion as an "invisible tax on productivity"?',
            options: [
              'Governments charge extra highway tolls at night',
              'Wasted commuting time reduces economic output without appearing on a receipt',
              'Bus companies refuse to pay corporate taxes',
              'Workers earn higher wages during traffic jams',
            ],
            correct_answer: 'Wasted commuting time reduces economic output without appearing on a receipt',
            marks: 5,
          },
          {
            question_id: 'ss_read_2',
            section: 'reading',
            prompt: 'What condition do planners consider essential for dedicated bus infrastructure to succeed?',
            options: [
              'Eliminating all feeder routes',
              'Fare integration preventing double charges on transfers',
              'Doubling low-capacity vehicle permits',
              'Suspending published timetables',
            ],
            correct_answer: 'Fare integration preventing double charges on transfers',
            marks: 5,
          },
          {
            question_id: 'ss_read_3',
            section: 'reading',
            prompt: 'In the third sentence, "punitive" most nearly conveys:',
            options: ['Subsidized', 'Unfairly burdensome', 'Automated', 'Seasonal'],
            correct_answer: 'Unfairly burdensome',
            marks: 5,
          },
          {
            question_id: 'ss_read_4',
            section: 'reading',
            prompt: 'Which statement best summarizes the passage?',
            options: [
              'Dedicated bus lanes only lower emissions when vehicles run empty',
              'Effective urban transit pairs dedicated corridors with integrated fare systems',
              'Fragmented transport systems outperform scheduled transit',
              'Commuters prefer paying separate fares on each feeder route',
            ],
            correct_answer: 'Effective urban transit pairs dedicated corridors with integrated fare systems',
            marks: 5,
          },
        ],
      },
      {
        section: 'calculation',
        title: 'Compulsory Section B: Senior Mathematics & Calculation',
        compulsory: true,
        instructions: 'Complete all 4 compulsory mathematical calculation items.',
        questions: [
          {
            question_id: 'ss_calc_1',
            section: 'calculation',
            prompt: 'Solve the quadratic equation: x² - 7x + 12 = 0',
            options: ['x = 2 or 6', 'x = 3 or 4', 'x = -3 or -4', 'x = 1 or 12'],
            correct_answer: 'x = 3 or 4',
            marks: 5,
          },
          {
            question_id: 'ss_calc_2',
            section: 'calculation',
            prompt: 'A right-angled triangle has legs of length 6 cm and 8 cm. What is the length of the hypotenuse?',
            options: ['10 cm', '12 cm', '14 cm', '48 cm'],
            correct_answer: '10 cm',
            marks: 5,
          },
          {
            question_id: 'ss_calc_3',
            section: 'calculation',
            prompt: 'Find the gradient of the straight line passing through points A(2, 3) and B(6, 15).',
            options: ['2', '3', '4', '1/3'],
            correct_answer: '3',
            marks: 5,
          },
          {
            question_id: 'ss_calc_4',
            section: 'calculation',
            prompt: 'K2,000 is invested at 10% compound interest per annum. What is its value after 2 years?',
            options: ['K2,200', 'K2,400', 'K2,420', 'K2,500'],
            correct_answer: 'K2,420',
            marks: 5,
          },
        ],
      },
    ],
  },

  COLLEGE: {
    exam_code: 'ENT-COL-01',
    band: 'COLLEGE',
    band_label: ENTRANCE_BAND_LABELS.COLLEGE,
    duration_minutes: 45,
    pass_mark_percent: 50,
    compulsory_sections: ['reading', 'calculation'],
    sections: [
      {
        section: 'reading',
        title: 'Compulsory Section A: Academic Reading & Evidence Synthesis',
        compulsory: true,
        instructions: 'Analyze the academic passage and answer all 4 compulsory comprehension questions.',
        reading_passage_title: 'Empirical Literacy in Applied Decision-Making',
        reading_passage:
          'Correlation studies frequently attract headlines because large datasets make subtle patterns appear statistically striking. Yet rigorous researchers distinguish carefully between predictive association and causal mechanism. Without controlling for confounding variables or testing out-of-sample generalization, a model that fits historical records closely may mislead practitioners when applied to new cohorts.',
        questions: [
          {
            question_id: 'col_read_1',
            section: 'reading',
            prompt: 'Why does the passage caution against relying solely on headline correlation studies?',
            options: [
              'Large datasets contain no statistical patterns',
              'Statistical association does not establish a causal mechanism',
              'Historical records never require analysis',
              'Practitioners prefer qualitative guesses',
            ],
            correct_answer: 'Statistical association does not establish a causal mechanism',
            marks: 5,
          },
          {
            question_id: 'col_read_2',
            section: 'reading',
            prompt: 'What risk arises when a model is NOT tested for out-of-sample generalization?',
            options: [
              'It cannot store historical records',
              'It may fit past data well yet fail when applied to new cohorts',
              'It eliminates all confounding variables',
              'It automatically discovers causation',
            ],
            correct_answer: 'It may fit past data well yet fail when applied to new cohorts',
            marks: 5,
          },
          {
            question_id: 'col_read_3',
            section: 'reading',
            prompt: 'In this context, "confounding variables" refers to:',
            options: [
              'Unaccounted factors that distort the observed relationship',
              'Verified causal laws',
              'Formatting errors in charts',
              'Random sample sizes',
            ],
            correct_answer: 'Unaccounted factors that distort the observed relationship',
            marks: 5,
          },
          {
            question_id: 'col_read_4',
            section: 'reading',
            prompt: 'Which practice does the author imply is essential for sound applied modeling?',
            options: [
              'Maximizing headline appeal',
              'Controlling for confounders and validating on unseen cohorts',
              'Ignoring historical data completely',
              'Treating every correlation as causation',
            ],
            correct_answer: 'Controlling for confounders and validating on unseen cohorts',
            marks: 5,
          },
        ],
      },
      {
        section: 'calculation',
        title: 'Compulsory Section B: Quantitative Reasoning & Calculation',
        compulsory: true,
        instructions: 'Solve all 4 compulsory quantitative calculation items.',
        questions: [
          {
            question_id: 'col_calc_1',
            section: 'calculation',
            prompt: 'If 2^(x + 1) = 32, what is the value of x?',
            options: ['3', '4', '5', '6'],
            correct_answer: '4',
            marks: 5,
          },
          {
            question_id: 'col_calc_2',
            section: 'calculation',
            prompt: 'The arithmetic mean of five scores {14, 18, 20, 22, k} is 19. Find k.',
            options: ['19', '21', '23', '25'],
            correct_answer: '21',
            marks: 5,
          },
          {
            question_id: 'col_calc_3',
            section: 'calculation',
            prompt: 'A lab solution is mixed in the ratio 3 parts acid to 5 parts water. How many milliliters of acid are in 400 mL of solution?',
            options: ['120 mL', '150 mL', '240 mL', '250 mL'],
            correct_answer: '150 mL',
            marks: 5,
          },
          {
            question_id: 'col_calc_4',
            section: 'calculation',
            prompt: 'Solve the system: 2x + y = 11 and x - y = 1. What is the value of x + y?',
            options: ['5', '6', '7', '8'],
            correct_answer: '7',
            marks: 5,
          },
        ],
      },
    ],
  },
};

export function getFullEntranceExamPaper(params: {
  applyingClassName?: string;
  sectionDivision?: string;
  bandOverride?: EntranceExamBand;
}): EntranceExamPaper {
  const band = params.bandOverride || resolveApplicantGradeBand(params.applyingClassName, params.sectionDivision);
  const template = BAND_BLUEPRINTS[band];
  return {
    ...template,
    target_class_label: String(params.applyingClassName || template.band_label),
    sections: template.sections.map((sec) => ({
      ...sec,
      questions: sec.questions.map((q) => ({ ...q, options: [...q.options] })),
    })),
  };
}

export function stripEntranceExamPaper(paper: EntranceExamPaper): PublicEntranceExamPaper {
  return {
    exam_code: paper.exam_code,
    band: paper.band,
    band_label: paper.band_label,
    target_class_label: paper.target_class_label,
    duration_minutes: paper.duration_minutes,
    pass_mark_percent: paper.pass_mark_percent,
    compulsory_sections: [...paper.compulsory_sections],
    sections: paper.sections.map((sec) => ({
      section: sec.section,
      title: sec.title,
      compulsory: true,
      instructions: sec.instructions,
      ...(sec.reading_passage_title ? { reading_passage_title: sec.reading_passage_title } : {}),
      ...(sec.reading_passage ? { reading_passage: sec.reading_passage } : {}),
      questions: sec.questions.map((q) => ({
        question_id: q.question_id,
        section: q.section,
        prompt: q.prompt,
        options: [...q.options],
        marks: q.marks,
      })),
    })),
  };
}

export function validateCompulsoryExamAnswers(
  paper: Pick<EntranceExamPaper | PublicEntranceExamPaper, 'sections'>,
  answers: EntranceExamAnswerInput[] | Record<string, string>
): EntranceExamValidationResult {
  const answerMap = new Map<string, string>();
  if (Array.isArray(answers)) {
    for (const item of answers) {
      if (item?.question_id) {
        answerMap.set(String(item.question_id), String(item.answer ?? '').trim());
      }
    }
  } else if (answers && typeof answers === 'object') {
    for (const [qid, val] of Object.entries(answers)) {
      answerMap.set(String(qid), String(val ?? '').trim());
    }
  }

  const readingSec = paper.sections.find((s) => s.section === 'reading');
  const calcSec = paper.sections.find((s) => s.section === 'calculation');

  const readingQuestions = readingSec?.questions || [];
  const calcQuestions = calcSec?.questions || [];

  const missingReadingIds = readingQuestions
    .filter((q) => !(answerMap.get(q.question_id) || '').trim())
    .map((q) => q.question_id);
  const missingCalculationIds = calcQuestions
    .filter((q) => !(answerMap.get(q.question_id) || '').trim())
    .map((q) => q.question_id);

  const readingTotal = readingQuestions.length;
  const calculationTotal = calcQuestions.length;
  const readingAnswered = readingTotal - missingReadingIds.length;
  const calculationAnswered = calculationTotal - missingCalculationIds.length;

  const valid = missingReadingIds.length === 0 && missingCalculationIds.length === 0;
  let message: string | undefined;
  if (!valid) {
    const parts: string[] = [];
    if (missingReadingIds.length > 0) {
      parts.push(`Reading (${missingReadingIds.length} unanswered)`);
    }
    if (missingCalculationIds.length > 0) {
      parts.push(`Calculation (${missingCalculationIds.length} unanswered)`);
    }
    message = `Both Reading and Calculation sections are compulsory. Please complete: ${parts.join(' and ')}.`;
  }

  return {
    valid,
    missingReadingIds,
    missingCalculationIds,
    readingAnswered,
    readingTotal,
    calculationAnswered,
    calculationTotal,
    message,
  };
}

export function gradeEntranceExamSubmission(
  paper: EntranceExamPaper,
  answers: EntranceExamAnswerInput[] | Record<string, string>
): EntranceExamGradeResult {
  const answerMap = new Map<string, string>();
  if (Array.isArray(answers)) {
    for (const item of answers) {
      if (item?.question_id) {
        answerMap.set(String(item.question_id), String(item.answer ?? '').trim());
      }
    }
  } else if (answers && typeof answers === 'object') {
    for (const [qid, val] of Object.entries(answers)) {
      answerMap.set(String(qid), String(val ?? '').trim());
    }
  }

  let readingScore = 0;
  let readingTotal = 0;
  let calculationScore = 0;
  let calculationTotal = 0;
  const gradedAnswers: EntranceExamGradedAnswer[] = [];

  for (const sec of paper.sections) {
    for (const q of sec.questions) {
      const given = (answerMap.get(q.question_id) || '').trim();
      const normalizedGiven = given.toLowerCase();
      const normalizedKey = String(q.correct_answer || '').trim().toLowerCase();
      const isCorrect = normalizedGiven.length > 0 && normalizedGiven === normalizedKey;
      const pointsEarned = isCorrect ? q.marks : 0;

      if (sec.section === 'reading') {
        readingTotal += q.marks;
        readingScore += pointsEarned;
      } else {
        calculationTotal += q.marks;
        calculationScore += pointsEarned;
      }

      gradedAnswers.push({
        question_id: q.question_id,
        section: sec.section,
        answer: given,
        is_correct: isCorrect,
        points_earned: pointsEarned,
        points_possible: q.marks,
      });
    }
  }

  const totalScore = readingScore + calculationScore;
  const totalPossible = readingTotal + calculationTotal;
  const readingPct = readingTotal > 0 ? Math.round((readingScore / readingTotal) * 100) : 0;
  const calcPct = calculationTotal > 0 ? Math.round((calculationScore / calculationTotal) * 100) : 0;
  const overallPct = totalPossible > 0 ? Math.round((totalScore / totalPossible) * 100) : 0;

  const passed = overallPct >= paper.pass_mark_percent && readingPct >= 40 && calcPct >= 40;

  let recommendedPlacement = 'Qualified for Direct Placement';
  if (!passed) {
    if (readingPct < 40 && calcPct >= 40) {
      recommendedPlacement = 'Bridging Support Recommended (Reading Literacy)';
    } else if (calcPct < 40 && readingPct >= 40) {
      recommendedPlacement = 'Bridging Support Recommended (Calculation & Numeracy)';
    } else {
      recommendedPlacement = 'Admissions Officer Placement Assessment Recommended';
    }
  } else if (readingPct < 60) {
    recommendedPlacement = 'Qualified — Guided Reading Boost Recommended';
  } else if (calcPct < 60) {
    recommendedPlacement = 'Qualified — Numeracy Clinic Boost Recommended';
  }

  return {
    band: paper.band,
    band_label: paper.band_label,
    reading_score: readingScore,
    reading_total: readingTotal,
    reading_percentage: readingPct,
    calculation_score: calculationScore,
    calculation_total: calculationTotal,
    calculation_percentage: calcPct,
    total_score: totalScore,
    total_possible: totalPossible,
    overall_percentage: overallPct,
    passed,
    recommended_placement: recommendedPlacement,
    graded_answers: gradedAnswers,
  };
}
