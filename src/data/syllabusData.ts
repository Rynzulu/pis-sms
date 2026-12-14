import {
  SyllabusCatalogItem,
  SyllabusFocusTopic,
  StudentTopicProgress,
  OnlineExam,
} from '../types';

export const DEFAULT_SYLLABUS_CATALOG: SyllabusCatalogItem[] = [
  // --- MATHEMATICS ---
  {
    catalog_id: 'cat-math-01',
    subject: 'MATHEMATICS',
    division: 'SECONDARY',
    grade_levels: ['Grade 8', 'Grade 9', 'Grade 10'],
    syllabus_code: 'ECZ-MTH-4024-02',
    unit_name: 'Unit 2: Algebra & Functions',
    topic_title: 'Quadratic Equations, Factorization & Parabolic Graphs',
    learning_objectives: [
      'Factorize quadratic trinomials of the form ax² + bx + c = 0.',
      'Solve quadratic equations using the Quadratic Formula: x = (-b ± √(b² - 4ac)) / (2a).',
      'Identify line of symmetry, turning point (vertex), and x-intercepts of y = ax² + bx + c.',
      'Apply quadratic equations to real-life projectile and geometric area problems.',
    ],
    key_competencies: [
      'Algebraic factorization and roots computation',
      'Graphical analysis and curve plotting',
      'Analytical problem solving in geometry',
    ],
    sample_notes: {
      overview:
        'A quadratic equation is a second-order polynomial equation in a single variable x with a non-zero coefficient for x² (ax² + bx + c = 0). This topic covers algebraic solution methods (factorization, completing the square, quadratic formula) and plotting parabolas.',
      sections: [
        {
          section_id: 'sec-1',
          title: '1. Standard Form and Solution by Factorization',
          content:
            'A quadratic equation must first be rearranged into standard form ax² + bx + c = 0. When factorizing ax² + bx + c, we look for two numbers that multiply to give (a × c) and add up to give b. Once factored into (px + q)(rx + s) = 0, apply the Zero Product Rule: either px + q = 0 or rx + s = 0.',
          key_points: [
            'Always set the equation to zero: ax² + bx + c = 0.',
            'Product = a × c, Sum = b.',
            'Zero Product Property: If A × B = 0, then A = 0 or B = 0.',
          ],
          examples: [
            {
              problem: 'Solve by factorization: x² - 7x + 12 = 0',
              solution:
                'Find two numbers whose product is 12 and sum is -7: (-3) and (-4).\n(x - 3)(x - 4) = 0\nTherefore, x - 3 = 0 => x = 3, or x - 4 = 0 => x = 4.\nRoots: x = 3 or x = 4.',
            },
            {
              problem: 'Solve: 2x² + 5x - 3 = 0',
              solution:
                'Product = 2 × (-3) = -6, Sum = 5. Factors are 6 and -1.\nRewrite: 2x² + 6x - x - 3 = 0\nGroup terms: 2x(x + 3) - 1(x + 3) = 0 => (2x - 1)(x + 3) = 0.\nRoots: x = 1/2 or x = -3.',
            },
          ],
        },
        {
          section_id: 'sec-2',
          title: '2. The Quadratic Formula and the Discriminant',
          content:
            'When a quadratic cannot be easily factorized with rational numbers, the universal Quadratic Formula is used: x = [-b ± √(b² - 4ac)] / (2a).\nThe quantity under the square root, Δ = b² - 4ac, is called the Discriminant:\n- If b² - 4ac > 0: Two distinct real roots.\n- If b² - 4ac = 0: One repeated real root (parabola touches x-axis).\n- If b² - 4ac < 0: No real roots (parabola does not cross x-axis).',
          key_points: [
            'Quadratic Formula: x = (-b ± √(b² - 4ac)) / (2a)',
            'Discriminant Δ = b² - 4ac determines nature of roots',
            'Watch out for negative signs when calculating -b and (-b)²',
          ],
          examples: [
            {
              problem: 'Solve using the formula to 2 decimal places: 3x² - 4x - 2 = 0',
              solution:
                'a = 3, b = -4, c = -2\nΔ = (-4)² - 4(3)(-2) = 16 + 24 = 40\nx = [-(-4) ± √40] / (2 × 3) = (4 ± 6.3246) / 6\nx₁ = 10.3246 / 6 ≈ 1.72\nx₂ = -2.3246 / 6 ≈ -0.39\nRoots: x = 1.72 or x = -0.39.',
            },
          ],
        },
        {
          section_id: 'sec-3',
          title: '3. Parabolic Graphs, Line of Symmetry and Vertex',
          content:
            'The graph of y = ax² + bx + c is a U-shaped smooth curve known as a Parabola.\n- If a > 0, the parabola opens upwards and has a minimum turning point.\n- If a < 0, the parabola opens downwards and has a maximum turning point.\n- Axis of symmetry equation: x = -b / (2a).\n- The y-intercept occurs where x = 0 (point (0, c)).\n- The x-intercepts occur where y = 0 (the roots of the equation).',
          key_points: [
            'Symmetry axis: x = -b / (2a)',
            'Vertex y-coordinate: substitute x = -b/(2a) into function',
            'y-intercept is always (0, c)',
          ],
          examples: [
            {
              problem: 'Find the vertex and axis of symmetry of y = x² - 6x + 8.',
              solution:
                'a = 1, b = -6, c = 8\nLine of symmetry: x = -(-6) / (2 × 1) = 6 / 2 = 3.\nVertex y-value: y = (3)² - 6(3) + 8 = 9 - 18 + 8 = -1.\nVertex coordinates: (3, -1) [Minimum point].',
            },
          ],
        },
      ],
      key_formulas: [
        'Standard Form: ax² + bx + c = 0',
        'Quadratic Formula: x = (-b ± √(b² - 4ac)) / (2a)',
        'Discriminant: Δ = b² - 4ac',
        'Axis of Symmetry: x = -b / (2a)',
        'Sum of Roots: x₁ + x₂ = -b / a',
        'Product of Roots: x₁ · x₂ = c / a',
      ],
      important_definitions: [
        { term: 'Quadratic Equation', definition: 'A polynomial equation of degree 2 in standard form ax² + bx + c = 0.' },
        { term: 'Root / Zero', definition: 'A numerical value of the variable x that satisfies and makes the quadratic expression equal to zero.' },
        { term: 'Parabola', definition: 'The symmetrical curved graph representing a quadratic function.' },
        { term: 'Discriminant', definition: 'The value b² - 4ac that specifies the number and nature of roots.' },
      ],
      summary_takeaways: [
        'Always check if you can factorize first before using the quadratic formula.',
        'Ensure the equation equals zero before reading off coefficients a, b, and c.',
        'The turning point of the parabola always lies on the vertical line of symmetry x = -b/(2a).',
      ],
      study_tips:
        'Practice identifying the sign of "b" carefully. If b = -5, then -b = +5 and (-5)² = +25 (never write -25).',
      last_updated: '2026-10-26',
    },
    sample_questions: [
      {
        question_id: 'q-math-1',
        question_text: 'What are the roots of the quadratic equation x² - 5x + 6 = 0?',
        question_type: 'multiple_choice',
        points: 5,
        options: ['x = 2 and x = 3', 'x = -2 and x = -3', 'x = 1 and x = 6', 'x = -1 and x = -6'],
        correct_answer: 'x = 2 and x = 3',
        explanation: '(x - 2)(x - 3) = 0 gives roots x = 2 and x = 3.',
      },
      {
        question_id: 'q-math-2',
        question_text: 'If the discriminant b² - 4ac is equal to 0, what does this indicate about the roots?',
        question_type: 'multiple_choice',
        points: 5,
        options: [
          'Two equal real roots (one repeated root)',
          'Two distinct irrational roots',
          'No real roots exist',
          'Infinitely many roots',
        ],
        correct_answer: 'Two equal real roots (one repeated root)',
        explanation: 'When Δ = 0, the square root part is 0, yielding a single repeated real root x = -b / (2a).',
      },
      {
        question_id: 'q-math-3',
        question_text: 'The graph of y = -2x² + 4x + 1 has a maximum turning point because a < 0.',
        question_type: 'true_false',
        points: 5,
        options: ['True', 'False'],
        correct_answer: 'True',
        explanation: 'When coefficient a is negative, the parabola opens downward, creating a maximum peak.',
      },
      {
        question_id: 'q-math-4',
        question_text: 'Solve for x using the quadratic formula: x² + 2x - 8 = 0. State your steps and final roots.',
        question_type: 'short_answer',
        points: 15,
        correct_answer: 'x = 2 or x = -4',
        explanation: 'a=1, b=2, c=-8. Δ = 4 - 4(1)(-8) = 36. x = (-2 ± 6)/2 => x = 2 or x = -4.',
      },
    ],
  },

  // --- BIOLOGY / INTEGRATED SCIENCE ---
  {
    catalog_id: 'cat-bio-01',
    subject: 'BIOLOGY',
    division: 'SECONDARY',
    grade_levels: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
    syllabus_code: 'ECZ-BIO-5090-01',
    unit_name: 'Unit 3: Cell Biology & Physiology',
    topic_title: 'Cellular Respiration, Mitochondria & Plant Photosynthesis',
    learning_objectives: [
      'Compare aerobic and anaerobic respiration in terms of reactants, products, and ATP yield.',
      'Explain the ultrastructure of mitochondria and how the cristae increase ATP synthesis efficiency.',
      'State the balanced chemical equation for photosynthesis and differentiate light-dependent and Calvin cycles.',
      'Investigate limiting factors of photosynthesis: light intensity, carbon dioxide concentration, and temperature.',
    ],
    key_competencies: [
      'Microscopic and biochemical analysis',
      'Interpretation of physiological rate graphs',
      'Comparative biological synthesis',
    ],
    sample_notes: {
      overview:
        'Living organisms require continuous energy to maintain cellular homeostasis, synthesize macromolecules, and perform active transport. This syllabus topic investigates how autotrophs capture light energy to synthesize glucose (photosynthesis) and how all cells convert glucose into ATP energy (cellular respiration).',
      sections: [
        {
          section_id: 'bio-sec-1',
          title: '1. Cellular Respiration: Aerobic vs. Anaerobic Pathways',
          content:
            'Cellular respiration is the biochemical breakdown of organic nutrient molecules (principally glucose) inside living cells to release energy in the form of Adenosine Triphosphate (ATP).\n\nAerobic Respiration occurs in the presence of oxygen:\nC₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + 36 to 38 ATP\nStages: 1. Glycolysis (cytoplasm), 2. Krebs Cycle (mitochondrial matrix), 3. Electron Transport Chain (inner cristae membrane).\n\nAnaerobic Respiration occurs in the absence of oxygen:\n- In yeast (Alcoholic Fermentation): Glucose → Ethanol + Carbon Dioxide + 2 ATP\n- In human muscle tissue (Lactic Acid Fermentation): Glucose → Lactic Acid + 2 ATP.',
          key_points: [
            'Aerobic produces ~36-38 ATP per glucose; Anaerobic produces only 2 ATP.',
            'Mitochondria is the organelle of aerobic respiration.',
            'Lactic acid causes muscle fatigue and creates an oxygen debt.',
          ],
          examples: [
            {
              problem: 'Why do athletes breathe heavily after an intense 100m sprint?',
              solution:
                'During intense anaerobic exertion, muscle cells produce lactic acid. Heavy post-exercise breathing supplies extra oxygen to break down lactic acid in the liver back into glucose or carbon dioxide and water, repaying the "oxygen debt".',
            },
          ],
        },
        {
          section_id: 'bio-sec-2',
          title: '2. Photosynthesis & Leaf Adaptation',
          content:
            'Photosynthesis is the endothermic synthesis of glucose from carbon dioxide and water using light energy captured by chlorophyll:\n6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂\n\nLeaf adaptations:\n- Pal Palisade mesophyll cells: densely packed with chloroplasts near top surface to maximize light absorption.\n- Spongy mesophyll: loose arrangement with air spaces facilitating gaseous diffusion of CO₂ and O₂.\n- Stomata & guard cells: pores on underside regulating gas exchange and transpiration.\n- Xylem: transports water and mineral ions from roots to leaves.\n- Phloem: translocates manufactured sucrose to growing and storage organs.',
          key_points: [
            'Balanced equation: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂',
            'Light reaction splits water (photolysis) releasing O₂.',
            'Dark reaction (Calvin cycle) fixes CO₂ into glucose.',
          ],
          examples: [
            {
              problem: 'What happens to the rate of photosynthesis if temperature rises above 45°C?',
              solution:
                'The rate drops sharply to zero because key photosynthetic enzymes (such as RuBisCO) become denatured at high temperatures, altering their active sites.',
            },
          ],
        },
      ],
      key_formulas: [
        'Aerobic Respiration: C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ~38 ATP',
        'Photosynthesis: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂',
        'Anaerobic (Yeast): C₆H₁₂O₆ → 2C₂H₅OH + 2CO₂ + 2 ATP',
        'Anaerobic (Human Muscle): C₆H₁₂O₆ → 2C₃H₆O₃ (lactic acid) + 2 ATP',
      ],
      important_definitions: [
        { term: 'ATP', definition: 'Adenosine Triphosphate: the universal biochemical energy currency of cells.' },
        { term: 'Photolysis', definition: 'The splitting of water molecules into hydrogen ions, electrons, and oxygen gas using light energy.' },
        { term: 'Limiting Factor', definition: 'An environmental variable that is in the shortest supply and directly restricts the maximum rate of a physiological reaction.' },
      ],
      summary_takeaways: [
        'Mitochondria cristae foldings increase surface area for the electron transport chain.',
        'Photosynthesis converts solar energy to chemical energy; respiration releases chemical energy for cellular work.',
      ],
      study_tips:
        'Do not confuse the gas exchange of respiration with breathing ventilation. Respiration is cellular and produces ATP.',
      last_updated: '2026-10-26',
    },
    sample_questions: [
      {
        question_id: 'q-bio-1',
        question_text: 'Where does the Krebs cycle of aerobic respiration take place inside the eukaryotic cell?',
        question_type: 'multiple_choice',
        points: 5,
        options: ['Mitochondrial Matrix', 'Cell Nucleus', 'Cytoplasm', 'Endoplasmic Reticulum'],
        correct_answer: 'Mitochondrial Matrix',
        explanation: 'The Krebs citric acid cycle occurs within the fluid mitochondrial matrix.',
      },
      {
        question_id: 'q-bio-2',
        question_text: 'What is the primary gas released as a byproduct during the light-dependent reactions of photosynthesis?',
        question_type: 'multiple_choice',
        points: 5,
        options: ['Oxygen (O₂)', 'Carbon Dioxide (CO₂)', 'Nitrogen (N₂)', 'Methane (CH₄)'],
        correct_answer: 'Oxygen (O₂)',
        explanation: 'Photolysis of water molecules produces electrons, protons, and oxygen gas byproduct.',
      },
      {
        question_id: 'q-bio-3',
        question_text: 'Anaerobic respiration in human muscle generates more ATP molecules per glucose than aerobic respiration.',
        question_type: 'true_false',
        points: 5,
        options: ['True', 'False'],
        correct_answer: 'False',
        explanation: 'Anaerobic respiration yields only 2 ATP, whereas aerobic respiration yields approximately 36 to 38 ATP.',
      },
    ],
  },

  // --- PHYSICS ---
  {
    catalog_id: 'cat-phy-01',
    subject: 'PHYSICS',
    division: 'SECONDARY',
    grade_levels: ['Grade 10', 'Grade 11', 'Grade 12'],
    syllabus_code: 'ECZ-PHY-5054-01',
    unit_name: 'Unit 2: Mechanics & Dynamics',
    topic_title: "Newton's Laws of Motion, Momentum & Mechanical Energy",
    learning_objectives: [
      "State and apply Newton's Three Laws of Motion to static and dynamic physical systems.",
      'Calculate resultant forces, acceleration, and terminal velocity using F_net = m · a.',
      'Define linear momentum (p = m · v) and demonstrate the Principle of Conservation of Linear Momentum in collisions.',
      'Differentiate kinetic energy (Ek = 1/2 mv²) and gravitational potential energy (Ep = mgh).',
    ],
    key_competencies: [
      'Free body force diagram construction',
      'SI unit dimensional verification',
      'Collision and momentum algebra computation',
    ],
    sample_notes: {
      overview:
        "Classical Newtonian mechanics explains how forces govern the translational motion of bodies. This topic focuses on Newton's laws, impulse, conservation of momentum, and mechanical energy transitions.",
      sections: [
        {
          section_id: 'phy-sec-1',
          title: "1. Newton's Three Laws of Motion",
          content:
            "First Law (Inertia): A body continues in its state of rest or uniform motion in a straight line unless acted upon by an external resultant force.\n\nSecond Law: The rate of change of momentum of a body is directly proportional to the applied resultant force and occurs in the direction of the force.\nFormula: F_net = m · a (Force in Newtons, mass in kg, acceleration in m/s²).\n\nThird Law (Action-Reaction): For every action force, there is an equal in magnitude and opposite in direction reaction force acting on different bodies.",
          key_points: [
            'F_net = m · a',
            'Weight W = m · g (where g ≈ 9.8 or 10 m/s² on Earth)',
            'Action and reaction never cancel because they act on two different objects.',
          ],
          examples: [
            {
              problem: 'A car of mass 1200 kg accelerates uniformly from rest to 20 m/s in 5 seconds. Calculate the net force.',
              solution:
                'Acceleration a = (v - u) / t = (20 - 0) / 5 = 4 m/s².\nNet Force F = m · a = 1200 kg × 4 m/s² = 4800 N.',
            },
          ],
        },
        {
          section_id: 'phy-sec-2',
          title: '2. Linear Momentum & Conservation in Collisions',
          content:
            'Momentum is the product of mass and velocity: p = m · v (Units: kg·m/s or N·s).\n\nPrinciple of Conservation of Momentum: In an isolated system with no external resultant forces, the total momentum before collision equals the total momentum after collision:\nm₁u₁ + m₂u₂ = m₁v₁ + m₂v₂\n\nImpulse = Force × time = Change in momentum (Δp = F · Δt).',
          key_points: [
            'p = m · v',
            'm₁u₁ + m₂u₂ = m₁v₁ + m₂v₂',
            'Impulse = Δp = F · Δt (explains airbags and crumple zones)',
          ],
          examples: [
            {
              problem: 'A 2 kg cart moving at 3 m/s collides and sticks to a stationary 1 kg cart. What is their combined velocity?',
              solution:
                'Total initial momentum = (2 kg × 3 m/s) + (1 kg × 0) = 6 kg·m/s.\nCombined mass = 2 + 1 = 3 kg.\n6 = 3 × v => v = 2 m/s.',
            },
          ],
        },
      ],
      key_formulas: [
        'Net Force: F_net = m · a',
        'Weight: W = m · g',
        'Momentum: p = m · v',
        'Impulse: J = F · Δt = m·v - m·u',
        'Kinetic Energy: Ek = ½ m v²',
        'Potential Energy: Ep = m · g · h',
        'Conservation of Momentum: m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂',
      ],
      important_definitions: [
        { term: 'Inertia', definition: 'The resistance of an object to any change in its velocity or state of motion.' },
        { term: 'Newton (N)', definition: 'The force required to accelerate a 1 kilogram mass at a rate of 1 meter per second squared.' },
        { term: 'Terminal Velocity', definition: 'The constant maximum speed reached by a falling object when upward drag equals downward weight.' },
      ],
      summary_takeaways: [
        'Force is a vector quantity; direction must be accounted for with positive and negative signs.',
        'Crumple zones in cars increase impact collision time Δt, thereby minimizing impact force F on passengers.',
      ],
      study_tips: 'Always convert masses to kilograms and speeds to m/s before substituting into F = ma or p = mv.',
      last_updated: '2026-10-26',
    },
    sample_questions: [
      {
        question_id: 'q-phy-1',
        question_text: 'A 5 kg block experiences a net unbalanced force of 20 N. What is its acceleration?',
        question_type: 'multiple_choice',
        points: 5,
        options: ['4 m/s²', '100 m/s²', '15 m/s²', '0.25 m/s²'],
        correct_answer: '4 m/s²',
        explanation: 'a = F / m = 20 N / 5 kg = 4 m/s².',
      },
      {
        question_id: 'q-phy-2',
        question_text: 'Which law of motion explains why passengers lurch forward when a bus suddenly brakes?',
        question_type: 'multiple_choice',
        points: 5,
        options: ["Newton's First Law (Inertia)", "Newton's Second Law", "Newton's Third Law", 'Law of Gravitation'],
        correct_answer: "Newton's First Law (Inertia)",
        explanation: 'Due to inertia, the passenger bodies tend to maintain their forward velocity.',
      },
      {
        question_id: 'q-phy-3',
        question_text: 'Linear momentum is a scalar quantity because velocity is a scalar.',
        question_type: 'true_false',
        points: 5,
        options: ['True', 'False'],
        correct_answer: 'False',
        explanation: 'Velocity is a vector quantity, so momentum (p = mv) is also a vector with both magnitude and direction.',
      },
    ],
  },

  // --- ENGLISH LANGUAGE ---
  {
    catalog_id: 'cat-eng-01',
    subject: 'ENGLISH LANGUAGE',
    division: 'SECONDARY',
    grade_levels: ['Form 1', 'Form 2', 'Grade 8', 'Grade 9'],
    syllabus_code: 'ECZ-ENG-G8-01',
    unit_name: 'Unit 1: Grammar & Applied Syntax',
    topic_title: 'Tenses, Subject-Verb Concord & Narrative Composition',
    learning_objectives: [
      'Master rules of subject-verb agreement (concord) including singular/plural collective nouns.',
      'Distinguish and accurately apply simple past, past continuous, and past perfect tenses.',
      'Construct coherent narrative paragraphs using figurative devices, sensory imagery, and dialogue.',
      'Eliminate dangling modifiers, run-on sentences, and comma splices in student prose.',
    ],
    key_competencies: [
      'Grammatical accuracy and syntax editing',
      'Descriptive and narrative creative composition',
      'Proofreading and punctuation mastery',
    ],
    sample_notes: {
      overview:
        'Clarity in written communication requires strict adherence to grammatical concord and accurate tense sequencing. This topic provides rules for subject-verb agreement, proper tense transitions, and descriptive storytelling elements.',
      sections: [
        {
          section_id: 'eng-sec-1',
          title: '1. Subject-Verb Agreement (The Rules of Concord)',
          content:
            'The core rule of grammar: A singular subject takes a singular verb; a plural subject takes a plural verb.\n\nKey Rules:\n1. Words between Subject and Verb do not change the number: "The box of heavy books IS on the table." (Subject is box, not books).\n2. Either...or / Neither...nor: The verb agrees with the subject closest to it: "Neither the teacher nor the students WERE present."\n3. Indefinite pronouns like everyone, somebody, each, neither are singular: "Everyone HAS submitted their assignment."\n4. Collective nouns: Take singular when acting as one unit: "The committee HAS reached its verdict."',
          key_points: [
            'Singular subject takes verb with -s (He runs).',
            'Plural subject takes base verb (They run).',
            'Look at the actual subject, ignoring prepositional phrases.',
          ],
          examples: [
            {
              problem: 'Correct the error: "A bouquet of yellow sunflowers were placed on the desk."',
              solution: 'Correction: "A bouquet of yellow sunflowers WAS placed on the desk." (The subject is "bouquet", which is singular).',
            },
          ],
        },
        {
          section_id: 'eng-sec-2',
          title: '2. Tense Sequencing & Narrative Structure',
          content:
            'When narrating past experiences, maintain consistency in the past tense.\n- Simple Past: Used for completed past events ("She opened the gate").\n- Past Continuous: Actions in progress when another event occurred ("While she was walking, it started to rain").\n- Past Perfect (had + past participle): Used for the earlier of two past actions ("When the police arrived, the thieves HAD already fled").',
          key_points: [
            'Avoid switching between present and past tense in the same story.',
            'Use past perfect to show antecedent action.',
            'Incorporate sensory details (sight, sound, touch, smell).',
          ],
          examples: [
            {
              problem: 'Fill in with correct past form: By the time the bell rang, we (finish) our test.',
              solution: 'By the time the bell rang, we HAD FINISHED our test.',
            },
          ],
        },
      ],
      key_formulas: [
        'Past Perfect: Subject + had + past participle (V3)',
        'Past Continuous: Subject + was/were + present participle (-ing)',
        'Either/Or Concord: Verb matches the subject closest to the verb',
      ],
      important_definitions: [
        { term: 'Concord', definition: 'The grammatical agreement between words in gender, number, case, or person.' },
        { term: 'Past Participle', definition: 'The third principal part of a verb (e.g. eaten, written, sung).' },
      ],
      summary_takeaways: [
        'Identify the head noun of the subject before selecting singular or plural verb forms.',
        'Use the past perfect tense to avoid confusing chronological order in stories.',
      ],
      study_tips: 'When revising essays, read sentences aloud to catch concord mismatches that your eyes might miss.',
      last_updated: '2026-10-26',
    },
    sample_questions: [
      {
        question_id: 'q-eng-1',
        question_text: 'Choose the correct verb: "Neither the principal nor the teachers _____ in the staffroom."',
        question_type: 'multiple_choice',
        points: 5,
        options: ['were', 'was', 'is', 'has been'],
        correct_answer: 'were',
        explanation: 'In neither...nor constructions, the verb agrees with the closer subject ("teachers", plural).',
      },
      {
        question_id: 'q-eng-2',
        question_text: 'Which sentence correctly uses the past perfect tense?',
        question_type: 'multiple_choice',
        points: 5,
        options: [
          'Before the doctor arrived, the patient had recovered.',
          'Before the doctor arrived, the patient has recovered.',
          'Before the doctor had arrived, the patient was recovering.',
          'Before the doctor arrives, the patient had recovered.',
        ],
        correct_answer: 'Before the doctor arrived, the patient had recovered.',
        explanation: 'The earlier past event (patient recovery) requires "had recovered".',
      },
      {
        question_id: 'q-eng-3',
        question_text: '"The team of football players are practicing on the pitch." Is this sentence grammatically correct?',
        question_type: 'true_false',
        points: 5,
        options: ['True', 'False'],
        correct_answer: 'False',
        explanation: 'The subject is "team" (singular collective noun), so the correct verb is "is practicing".',
      },
    ],
  },

  // --- COMPUTER STUDIES ---
  {
    catalog_id: 'cat-cs-01',
    subject: 'COMPUTER STUDIES',
    division: 'SECONDARY',
    grade_levels: ['Grade 8', 'Grade 9', 'Grade 10', 'Grade 11'],
    syllabus_code: 'ECZ-CS-7010-01',
    unit_name: 'Unit 2: Computer Systems & Architecture',
    topic_title: 'Central Processing Unit (CPU) Architecture, Memory & Logic',
    learning_objectives: [
      'Explain the components of the Von Neumann CPU architecture: ALU, Control Unit, and Registers.',
      'Trace the Fetch-Decode-Execute cycle of machine instruction processing.',
      'Differentiate RAM (volatile primary storage), ROM (non-volatile firmware), and Cache memory.',
      'Construct truth tables for fundamental logic gates (AND, OR, NOT, NAND, NOR).',
    ],
    key_competencies: [
      'Digital logic circuit evaluation',
      'Hardware specification analysis',
      'Computational fetch-execute tracking',
    ],
    sample_notes: {
      overview:
        'Computers process information via digital binary logic and microprocessor circuitry. This topic covers the internal structure of the processor, internal registers, and the memory hierarchy.',
      sections: [
        {
          section_id: 'cs-sec-1',
          title: '1. The Von Neumann Architecture & CPU Components',
          content:
            'In modern computing systems, the Central Processing Unit (CPU) is known as the computer brain. Components:\n1. Arithmetic Logic Unit (ALU): Performs arithmetic operations (+, -, *, /) and logical comparisons (AND, OR, NOT, >, <).\n2. Control Unit (CU): Directs and coordinates data flow between CPU components, decodes instructions, and controls system buses.\n3. Registers: High-speed temporary internal storage cells (e.g. Program Counter [PC], Memory Address Register [MAR], Memory Data Register [MDR], Accumulator [ACC]).\n4. System Clock: Generates electrical pulses measuring clock speed in Gigahertz (GHz).',
          key_points: [
            'ALU = calculations and logic decisions.',
            'CU = instruction decoding and timing coordination.',
            'Registers = fastest memory located directly on CPU chip.',
          ],
          examples: [
            {
              problem: 'What is the function of the Program Counter (PC) during the Fetch stage?',
              solution: 'The Program Counter holds the memory address of the next instruction waiting to be fetched from RAM.',
            },
          ],
        },
        {
          section_id: 'cs-sec-2',
          title: '2. The Memory Hierarchy: Cache, RAM, and ROM',
          content:
            'Memory is organized hierarchically by speed, capacity, and proximity to the CPU:\n- Registers: Fastest, smallest capacity (bytes).\n- Cache (L1, L2, L3): Extremely fast static RAM (SRAM) caching frequently used instructions.\n- RAM (Random Access Memory): Main volatile working memory. Lost when power is turned off.\n- ROM (Read Only Memory): Non-volatile memory holding the BIOS/firmware and bootstrap loader.\n- Secondary Storage (SSD, HDD): High capacity non-volatile persistent file storage.',
          key_points: [
            'Volatile: data lost without power (RAM).',
            'Non-volatile: data preserved without power (ROM, SSD).',
            'Cache sits between CPU and RAM to prevent processor bottlenecking.',
          ],
          examples: [
            {
              problem: 'Why does adding more RAM speed up computer multitasking performance?',
              solution:
                'More RAM allows more applications to reside directly in fast primary memory simultaneously, preventing slow virtual memory paging to hard drives.',
            },
          ],
        },
      ],
      key_formulas: [
        'Clock Speed: 1 GHz = 1 billion clock cycles per second',
        'Data Bus Width: Determines bits transferred simultaneously (32-bit / 64-bit)',
        'Storage Hierarchy: Registers > Cache > RAM > SSD > HDD',
      ],
      important_definitions: [
        { term: 'Fetch-Decode-Execute Cycle', definition: 'The cyclic process by which a CPU retrieves an instruction from memory, decodes it, and executes it.' },
        { term: 'Volatile Memory', definition: 'Memory that requires electrical power to retain stored data.' },
        { term: 'Logic Gate', definition: 'An idealized elementary building block of a digital circuit implementing a Boolean function.' },
      ],
      summary_takeaways: [
        'The ALU carries out arithmetic and logic; the CU manages signals.',
        'ROM contains the initial boot instructions that initialize hardware when powered on.',
      ],
      study_tips: 'Remember the sequence: MAR gets address from PC, MDR receives data from that address.',
      last_updated: '2026-10-26',
    },
    sample_questions: [
      {
        question_id: 'q-cs-1',
        question_text: 'Which internal CPU register holds the address of the next instruction to be processed?',
        question_type: 'multiple_choice',
        points: 5,
        options: ['Program Counter (PC)', 'Accumulator (ACC)', 'Instruction Register (IR)', 'Status Register (SR)'],
        correct_answer: 'Program Counter (PC)',
        explanation: 'The Program Counter always points to the next memory address to be fetched.',
      },
      {
        question_id: 'q-cs-2',
        question_text: 'RAM is volatile memory because it loses its stored content when the computer is shut down.',
        question_type: 'true_false',
        points: 5,
        options: ['True', 'False'],
        correct_answer: 'True',
        explanation: 'RAM requires continuous electrical power to maintain state; ROM and SSDs are non-volatile.',
      },
    ],
  },

  // --- CHEMISTRY (ECZ 5070): COPPER EXTRACTION & COPPERBELT METALLURGY ---
  {
    catalog_id: 'cat-chm-01',
    subject: 'CHEMISTRY',
    division: 'SECONDARY',
    grade_levels: ['Grade 10', 'Grade 11', 'Grade 12', 'Form 3', 'Form 4'],
    syllabus_code: 'ECZ-CHM-5070-G11',
    unit_name: 'Unit 7: Metals & Metallurgy of Copper',
    topic_title: 'Extraction of Copper from Chalcopyrite in the Zambian Copperbelt',
    learning_objectives: [
      'Identify copper ores in Zambia (Chalcopyrite CuFeS₂, Malachite Cu₂CO₃(OH)₂).',
      'Explain froth flotation, roasting, smelting in a reverberatory furnace, and converter blowing.',
      'Describe electrolytic refining of blister copper using acidified copper(II) sulfate electrolyte.',
      'Analyze the economic importance of copper mining in Zambia and environmental impacts of sulfur dioxide emission.',
    ],
    key_competencies: [
      'Industrial chemical equations balancing',
      'Electrochemical cell redox half-reactions',
      'Environmental and economic impact analysis in Zambia',
    ],
    sample_notes: {
      overview:
        'Copper extraction forms the historical backbone of the Zambian economy, centered in Copperbelt towns including Kitwe, Ndola, Chingola, Mufulira, and Kalulushi, and the North-Western province (Solwezi). This topic studies the industrial concentration of chalcopyrite ore (CuFeS₂), smelting, converter oxidation, and electrolytic purification.',
      sections: [
        {
          section_id: 'chm-sec-1',
          title: '1. Ore Concentration by Froth Flotation',
          content:
            'Zambian chalcopyrite ore contains only 1% to 3% pure copper. The ore is crushed and ground in ball mills into fine powder, then mixed with water, pine oil (collector), and frothing agents. Air is blown into the mixture; hydrophobic copper sulfide particles adhere to ascending air bubbles, floating to the surface as copper concentrate (~25-30% Cu). Gangue (silica sand and rock) sinks to the bottom.',
          key_points: [
            'Chalcopyrite formula: CuFeS₂',
            'Froth flotation concentrates sulfide ore from ~2% to 30% Cu.',
            'Pine oil coats sulfide mineral grains making them water-repellent.',
          ],
          examples: [
            {
              problem: 'Why cannot carbonate copper ores like Malachite be concentrated by froth flotation without surface activation?',
              solution:
                'Froth flotation depends on the natural hydrophobicity of sulfide minerals. Carbonate ores are hydrophilic (water-attracting) and tend to sink with gangue unless pre-treated with sulfidizing reagents.',
            },
          ],
        },
        {
          section_id: 'chm-sec-2',
          title: '2. Smelting, Converting & Blister Copper',
          content:
            '1. Smelting: Concentrate is heated with silica (sand) and coke in a reverberatory furnace. Iron reacts with silica to form iron silicate slag: FeO + SiO₂ → FeSiO₃ (floats and is tapped off), leaving molten copper matte (Cu₂S and FeS).\n2. Converter: Air is blown through molten matte to burn off sulfur: Cu₂S + O₂ → 2Cu + SO₂.\n3. Solidification: Escaping SO₂ gas creates bubbles, leaving solidified "Blister Copper" (~98.5% pure).',
          key_points: [
            'Slag removal: FeO + SiO₂ → FeSiO₃',
            'Blister copper is 98-99% pure, needing electrolytic refining.',
            'Sulfur dioxide (SO₂) is captured in modern Zambian smelters to produce sulfuric acid for leach plants.',
          ],
          examples: [
            {
              problem: 'Write the balanced redox equation for the formation of copper in the converter from copper(I) sulfide.',
              solution:
                'Cu₂S(l) + O₂(g) → 2Cu(l) + SO₂(g)',
            },
          ],
        },
        {
          section_id: 'chm-sec-3',
          title: '3. Electrolytic Refining of Copper',
          content:
            'To achieve 99.99% purity required for electrical transmission cables, blister copper is refined electrolytically:\n- Anode (+): Thick slab of impure blister copper.\n- Cathode (-): Thin sheet of pure copper.\n- Electrolyte: Aqueous Copper(II) Sulfate (CuSO₄) acidified with sulfuric acid.\n\nAnode reaction (oxidation): Cu(s) → Cu²⁺(aq) + 2e⁻ (Anode dissolves).\nCathode reaction (reduction): Cu²⁺(aq) + 2e⁻ → Cu(s) (Pure copper deposits).\nPrecious impurities (gold, silver, platinum) settle at the bottom as valuable anode sludge.',
          key_points: [
            'Anode (+): Impure copper dissolves: Cu → Cu²⁺ + 2e⁻',
            'Cathode (-): Pure copper deposits: Cu²⁺ + 2e⁻ → Cu',
            'Concentration of CuSO₄ in electrolyte remains constant.',
          ],
          examples: [
            {
              problem: 'What happens to the color and concentration of the CuSO₄ solution during electrolysis?',
              solution:
                'The blue color and copper ion concentration remain constant because the rate of copper dissolving at the anode equals the rate of copper ions depositing at the cathode.',
            },
          ],
        },
      ],
      key_formulas: [
        'Ore: Chalcopyrite = CuFeS₂',
        'Slag Formation: FeO + SiO₂ → FeSiO₃',
        'Converter Reduction: Cu₂S + O₂ → 2Cu + SO₂',
        'Anode Half-Reaction: Cu(s) → Cu²⁺(aq) + 2e⁻',
        'Cathode Half-Reaction: Cu²⁺(aq) + 2e⁻ → Cu(s)',
      ],
      important_definitions: [
        { term: 'Chalcopyrite', definition: 'The principal copper iron sulfide ore (CuFeS₂) mined in Zambia.' },
        { term: 'Blister Copper', definition: 'Impure copper (~98.5% pure) with a blistered surface caused by escaping sulfur dioxide gas bubbles.' },
        { term: 'Slag', definition: 'Waste molten iron silicate (FeSiO₃) formed by the reaction of iron oxides with silica flux.' },
        { term: 'Anode Sludge', definition: 'Insoluble residue settling beneath the anode containing precious metals like gold and silver.' },
      ],
      summary_takeaways: [
        'Zambia is one of Africa’s largest producers of copper.',
        'Froth flotation concentrates sulfide ores before thermal smelting.',
        'Electrolytic refining uses impure copper anodes and pure copper cathodes in acidified CuSO₄.',
      ],
      study_tips: 'In ECZ Paper 2, always specify the electrode names and state half-equations with state symbols (s, aq).',
      last_updated: '2026-10-26',
    },
    sample_questions: [
      {
        question_id: 'q-chm-1',
        question_text: 'What is the chemical formula of the primary copper ore mined in the Zambian Copperbelt?',
        question_type: 'multiple_choice',
        points: 5,
        options: ['CuFeS₂ (Chalcopyrite)', 'CuCO₃ (Malachite)', 'Fe₂O₃ (Haematite)', 'Al₂O₃ (Bauxite)'],
        correct_answer: 'CuFeS₂ (Chalcopyrite)',
        explanation: 'Chalcopyrite (CuFeS₂) is the predominant sulfide ore mined across the Zambian Copperbelt.',
      },
      {
        question_id: 'q-chm-2',
        question_text: 'During the electrolytic refining of copper, the cathode is made of impure blister copper.',
        question_type: 'true_false',
        points: 5,
        options: ['True', 'False'],
        correct_answer: 'False',
        explanation: 'The cathode is made of pure copper where copper ions deposit; the anode is made of impure blister copper.',
      },
      {
        question_id: 'q-chm-3',
        question_text: 'State the half-equation for the reaction taking place at the cathode during electrolytic copper refining.',
        question_type: 'short_answer',
        points: 10,
        correct_answer: 'Cu²⁺(aq) + 2e⁻ → Cu(s)',
        explanation: 'Copper(II) ions gain two electrons to deposit as solid metallic copper on the cathode.',
      },
    ],
  },

  // --- CIVIC EDUCATION (ECZ 2030): THE CONSTITUTION OF ZAMBIA ---
  {
    catalog_id: 'cat-civ-01',
    subject: 'CIVIC EDUCATION',
    division: 'SECONDARY',
    grade_levels: ['Grade 10', 'Grade 11', 'Grade 12'],
    syllabus_code: 'ECZ-CIV-2030-G10',
    unit_name: 'Unit 1: The Constitution & Governance in Zambia',
    topic_title: 'The Constitution of Zambia, Separation of Powers & Fundamental Rights',
    learning_objectives: [
      'Define a constitution and explain the distinction between written and unwritten constitutions.',
      'Trace the constitutional development history of Zambia from independence (1964) to the amended 2016 Constitution.',
      'Analyze the doctrine of Separation of Powers among the Executive, Legislature, and Judiciary.',
      'Examine Part III of the Zambian Constitution (The Bill of Rights) and limitations on fundamental freedoms.',
    ],
    key_competencies: [
      'Constitutional interpretation and legal literacy',
      'Civic responsibility and governance evaluation',
      'Human rights advocacy in Zambian society',
    ],
    sample_notes: {
      overview:
        'The Constitution is the supreme law of the Republic of Zambia. Any law that is inconsistent with the Constitution is void to the extent of the inconsistency. This topic examines the structure of the Zambian Constitution, constitutional review commissions (Chona, Mvunga, Mwanakatwe, Mung’omba), the separation of powers, and the Bill of Rights.',
      sections: [
        {
          section_id: 'civ-sec-1',
          title: '1. Definition & Supremacy of the Zambian Constitution',
          content:
            'A constitution is a body of fundamental rules, laws, and principles according to which a state is governed. Features of the Constitution of Zambia:\n- Written and codified into a single document.\n- Supreme Law: Binds all persons, organs of state, and institutions in Zambia.\n- Establishes Zambia as a sovereign, democratic, and unitary republic.\n- Provides the system of checks and balances between state branches.',
          key_points: [
            'Supremacy clause: Article 1 declares the Constitution as the supreme law of Zambia.',
            'Zambia has a written constitution.',
            'Amended substantially in 1991 (return to multi-party democracy) and 2016.',
          ],
          examples: [
            {
              problem: 'What happens if Parliament passes a statutory law that violates fundamental rights protected under Part III of the Constitution?',
              solution:
                'Under the constitutional supremacy clause, the Constitutional Court can declare the statutory provision null and void because no ordinary act of Parliament can override the Constitution.',
            },
          ],
        },
        {
          section_id: 'civ-sec-2',
          title: '2. Separation of Powers in Zambia',
          content:
            'To prevent tyranny, Baron de Montesquieu formulated the doctrine of Separation of Powers into three independent arms:\n1. The Executive: Led by the President, Vice President, and Cabinet Ministers. Implements and enforces state policy and laws.\n2. The Legislature (Parliament): Composed of the Speaker and elected/nominated Members of Parliament (MPs). Enacts national legislation and approves the national budget.\n3. The Judiciary: Composed of the Supreme Court, Constitutional Court, Court of Appeal, High Court, and Subordinate Courts. Interprets laws and adjudicates civil and criminal disputes.',
          key_points: [
            'Executive = Enforces laws (President & Cabinet)',
            'Legislature = Makes laws (National Assembly / Parliament)',
            'Judiciary = Interprets laws (Chief Justice & Courts of Law)',
          ],
          examples: [
            {
              problem: 'Give an example of checks and balances between the Executive and the Legislature in Zambia.',
              solution:
                'The President can introduce bills and national budgets, but they must be debated, amended, and approved by Members of Parliament before becoming law.',
            },
          ],
        },
      ],
      key_formulas: [
        'Three Arms of State = Executive + Legislature + Judiciary',
        'Bill of Rights = Part III of the Constitution of Zambia',
      ],
      important_definitions: [
        { term: 'Constitution', definition: 'The supreme legal document that outlines the structure of government and rights of citizens.' },
        { term: 'Separation of Powers', definition: 'The constitutional division of state powers into executive, legislative, and judicial branches.' },
        { term: 'Bill of Rights', definition: 'Part III of the Constitution safeguarding fundamental human rights and civil liberties.' },
      ],
      summary_takeaways: [
        'The Constitution guarantees equality before the law for all Zambian citizens.',
        'Separation of powers ensures no single branch of government holds absolute unchecked power.',
      ],
      study_tips: 'Familiarize yourself with the constitutional review commissions: Chona (1972), Mvunga (1991), Mwanakatwe (1995), Mung’omba (2005).',
      last_updated: '2026-10-26',
    },
    sample_questions: [
      {
        question_id: 'q-civ-1',
        question_text: 'Which arm of the Zambian government is responsible for interpreting laws and adjudicating legal disputes?',
        question_type: 'multiple_choice',
        points: 5,
        options: ['The Judiciary', 'The Executive', 'The Legislature', 'The Electoral Commission'],
        correct_answer: 'The Judiciary',
        explanation: 'The Judiciary, headed by the Chief Justice, holds constitutional authority to interpret statutory laws.',
      },
      {
        question_id: 'q-civ-2',
        question_text: 'Under the doctrine of constitutional supremacy, an ordinary Act of Parliament can override constitutional provisions.',
        question_type: 'true_false',
        points: 5,
        options: ['True', 'False'],
        correct_answer: 'False',
        explanation: 'False. The Constitution is the supreme law of Zambia; any inconsistent law is automatically void.',
      },
      {
        question_id: 'q-civ-3',
        question_text: 'Which part of the Zambian Constitution contains the Bill of Rights?',
        question_type: 'short_answer',
        points: 10,
        correct_answer: 'Part III',
        explanation: 'Part III enshrines the fundamental rights and freedoms of individuals in Zambia.',
      },
    ],
  },
];

// --- SEED FOCUS TOPICS WITH FULL STUDY NOTES & LINKED TESTS ---
export const DEFAULT_SYLLABUS_FOCUS_TOPICS: SyllabusFocusTopic[] = [
  {
    topic_id: 'top-math-f2-quad',
    subject: 'MATHEMATICS',
    class_id: 1,
    class_name: 'Grade 9 (9A)',
    title: 'Quadratic Equations, Factorization & Parabolic Graphs',
    syllabus_code: 'ECZ-MTH-4024-02',
    term: 'TERM 2 2026',
    academic_year: '2025-2026',
    teacher_id: 1,
    teacher_name: 'Chanda Mulenga',
    focus_status: 'current_focus',
    focus_start_date: '2026-10-20',
    focus_end_date: '2026-11-10',
    target_test_date: '2026-11-05',
    learning_objectives: [
      'Factorize quadratic expressions into binomial factors.',
      'Solve quadratic equations using the universal Quadratic Formula.',
      'Sketch parabolic curves and identify the vertex and line of symmetry.',
      'Score at least 60% in the end-of-topic online CBT examination.',
    ],
    key_competencies: [
      'Algebraic factorization',
      'Formula root extraction',
      'Curve plotting & axis symmetry',
    ],
    summary:
      'Core focus topic for Term 2. Learners must study the provided comprehensive notes on quadratic factorization and formula methods before writing the scheduled CBT test.',
    notes: DEFAULT_SYLLABUS_CATALOG[0].sample_notes,
    linked_exam_id: 'cbt-exam-quad-01',
    created_at: '2026-10-20 09:00',
    updated_at: '2026-10-22 14:30',
  },
  {
    topic_id: 'top-bio-f2-resp',
    subject: 'BIOLOGY',
    class_id: 1,
    class_name: 'Grade 9 (9A)',
    title: 'Cellular Respiration, Mitochondria & Plant Photosynthesis',
    syllabus_code: 'ECZ-BIO-5090-01',
    term: 'TERM 2 2026',
    academic_year: '2025-2026',
    teacher_id: 1,
    teacher_name: 'Chanda Mulenga',
    focus_status: 'current_focus',
    focus_start_date: '2026-10-22',
    focus_end_date: '2026-11-12',
    target_test_date: '2026-11-08',
    learning_objectives: [
      'Compare aerobic and anaerobic respiration in terms of reactants and ATP energy yield.',
      'State the balanced equation for photosynthesis and describe chloroplast adaptations.',
      'Analyze the effect of temperature and carbon dioxide concentration as limiting factors.',
    ],
    key_competencies: ['Biochemical respiration pathways', 'Photosynthesis equations', 'Experimental graph analysis'],
    summary:
      'High-yield physiology topic. Review all chemical equations, mitochondrion cristae diagrams, and photosynthesis limiting factors.',
    notes: DEFAULT_SYLLABUS_CATALOG[1].sample_notes,
    linked_exam_id: 'cbt-exam-bio-01',
    created_at: '2026-10-22 10:15',
    updated_at: '2026-10-23 11:00',
  },
  {
    topic_id: 'top-phy-g10-newton',
    subject: 'PHYSICS',
    class_id: 2,
    class_name: 'Grade 10 Section B',
    title: "Newton's Laws of Motion, Momentum & Mechanical Energy",
    syllabus_code: 'ECZ-PHY-G10-01',
    term: 'TERM 2 2026',
    academic_year: '2025-2026',
    teacher_id: 2,
    teacher_name: 'Dr. Sarah Chen',
    focus_status: 'current_focus',
    focus_start_date: '2026-10-18',
    focus_end_date: '2026-11-06',
    target_test_date: '2026-11-04',
    learning_objectives: [
      "Demonstrate Newton's three laws with real dynamic calculations.",
      'Solve collision problems using conservation of linear momentum.',
      'Calculate kinetic and potential energy transitions.',
    ],
    key_competencies: ['Force vectors', 'Momentum conservation', 'Energy transitions'],
    summary:
      "Core Newtonian dynamics unit. Study the free-body force rules and collision examples, then write the topic assessment.",
    notes: DEFAULT_SYLLABUS_CATALOG[2].sample_notes,
    linked_exam_id: 'cbt-exam-phy-01',
    created_at: '2026-10-18 08:30',
    updated_at: '2026-10-20 16:00',
  },
];

// Seed dedicated Online CBT Exams for these focus topics
export const DEFAULT_TOPIC_ONLINE_EXAMS: OnlineExam[] = [
  {
    exam_id: 'cbt-exam-quad-01',
    title: 'Topic Mastery CBT Test: Quadratic Equations & Parabolas',
    subject: 'MATHEMATICS',
    class_id: 1,
    class_name: 'Grade 9 (9A)',
    duration_minutes: 20,
    total_marks: 30,
    passing_percentage: 50,
    instructions:
      '1. This test assesses your mastery of the Quadratic Equations syllabus focus topic.\n2. Answer all multiple choice and short answer questions.\n3. Keep scrap paper handy for working.\n4. When timer expires, your test will auto-submit.',
    status: 'published',
    start_date: '2026-10-20',
    end_date: '2026-12-31',
    created_by: 'Chanda Mulenga',
    created_at: '2026-10-20 09:30',
    term: 'TERM 2 2026',
    topic_id: 'top-math-f2-quad',
    topic_title: 'Quadratic Equations, Factorization & Parabolic Graphs',
    questions: DEFAULT_SYLLABUS_CATALOG[0].sample_questions,
  },
  {
    exam_id: 'cbt-exam-bio-01',
    title: 'Topic Mastery CBT Test: Cellular Respiration & Photosynthesis',
    subject: 'BIOLOGY',
    class_id: 1,
    class_name: 'Grade 9 (9A)',
    duration_minutes: 15,
    total_marks: 15,
    passing_percentage: 50,
    instructions:
      'Answer all questions based on the cellular respiration and plant photosynthesis study notes.',
    status: 'published',
    start_date: '2026-10-22',
    end_date: '2026-12-31',
    created_by: 'Chanda Mulenga',
    created_at: '2026-10-22 10:30',
    term: 'TERM 2 2026',
    topic_id: 'top-bio-f2-resp',
    topic_title: 'Cellular Respiration, Mitochondria & Plant Photosynthesis',
    questions: DEFAULT_SYLLABUS_CATALOG[1].sample_questions,
  },
  {
    exam_id: 'cbt-exam-phy-01',
    title: "Topic Mastery CBT Test: Newton's Laws & Momentum",
    subject: 'PHYSICS',
    class_id: 2,
    class_name: 'Grade 10 Section B',
    duration_minutes: 15,
    total_marks: 15,
    passing_percentage: 50,
    instructions: 'Test your understanding of Newton mechanics, momentum, and impulse.',
    status: 'published',
    start_date: '2026-10-18',
    end_date: '2026-12-31',
    created_by: 'Dr. Sarah Chen',
    created_at: '2026-10-18 09:00',
    term: 'TERM 2 2026',
    topic_id: 'top-phy-g10-newton',
    topic_title: "Newton's Laws of Motion, Momentum & Mechanical Energy",
    questions: DEFAULT_SYLLABUS_CATALOG[2].sample_questions,
  },
];

// Seed student progress
export const DEFAULT_STUDENT_TOPIC_PROGRESS: StudentTopicProgress[] = [
  {
    progress_id: 'prog-1-math',
    student_id: 1,
    topic_id: 'top-math-f2-quad',
    status: 'studied',
    notes_read_at: '2026-10-23 15:40',
    last_studied_at: '2026-10-24 10:20',
  },
  {
    progress_id: 'prog-1-bio',
    student_id: 1,
    topic_id: 'top-bio-f2-resp',
    status: 'studying',
    notes_read_at: '2026-10-24 14:10',
    last_studied_at: '2026-10-25 09:15',
  },
];
