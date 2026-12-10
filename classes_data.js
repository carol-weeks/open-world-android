// Primary owners: Carol Weeks and Joshua Hildebrand
// Open World 2.9.0 class data, made from open_world.py (the Linux game) so every version teaches the same lessons.
const ARCHERY_ARROWS = 6;
const ARCHERY_PRACTICE_FEE = 15;
const COLLEGE_TUITION = 1500;
const COLLEGE_CREDITS = 4;
const DEGREE_PAY_BONUS = 0.2;
const COLLEGE_PASS = 2;
const ARCHERY_CLASSES = [
 {
  "id": "safety",
  "name": "Archery 1: Safety and Stance",
  "coach": "Coach Rosa",
  "price": 45,
  "distance": 10,
  "pass": 30,
  "tip": "Stand sideways to the target with your feet shoulder width apart. Only draw the bow when it points down the range, and walk to the target only when the whistle says so."
 },
 {
  "id": "draw",
  "name": "Archery 2: Nock, Draw and Anchor",
  "coach": "Coach Rosa",
  "price": 60,
  "distance": 18,
  "pass": 33,
  "tip": "Clip the arrow's nock onto the string, pull back with three fingers, and anchor your hand at the same spot under your chin every time."
 },
 {
  "id": "wind",
  "name": "Archery 3: Aiming and Reading the Wind",
  "coach": "Coach Malik",
  "price": 80,
  "distance": 30,
  "pass": 36,
  "tip": "Listen for the wind. When it pushes arrows to the right, aim a little left, and the wind carries the arrow back to the gold."
 },
 {
  "id": "recurve",
  "name": "Archery 4: Olympic Recurve",
  "coach": "Coach Malik",
  "price": 120,
  "distance": 50,
  "pass": 39,
  "tip": "Keep your bow arm still, wait for the clicker at full draw, and follow through after the release."
 },
 {
  "id": "master",
  "name": "Archery 5: Master Archer",
  "coach": "Coach Ingrid",
  "price": 200,
  "distance": 70,
  "pass": 42,
  "tip": "Breathe in, breathe half out, hold, and release. Olympic archers shoot from 70 meters at a gold ring only 12 centimeters wide."
 }
];
const COLLEGE_MAJORS = [
 {
  "id": "business",
  "name": "Business",
  "degree": "Bachelor of Business Administration",
  "professor": "Professor Chen",
  "courses": [
   {
    "name": "Business 101: Introduction to Business",
    "lessons": [
     [
      "A business makes a profit when its revenue, the money it takes in, is more than its expenses.",
      "When does a business make a profit?",
      "When revenue is more than expenses",
      "When expenses are more than revenue",
      "When it hires more workers"
     ],
     [
      "Supply and demand: when many people want something and there is little of it, the price usually goes up.",
      "When demand is high and supply is low, prices usually...",
      "Go up",
      "Go down",
      "Never change"
     ],
     [
      "A budget is a plan for how money will be earned and spent over a period of time.",
      "What is a budget?",
      "A plan for earning and spending money",
      "A kind of bank loan",
      "A tax form"
     ]
    ]
   },
   {
    "name": "Accounting 110: Principles of Accounting",
    "lessons": [
     [
      "The basic accounting equation is: assets equal liabilities plus owner's equity.",
      "Assets equal liabilities plus...",
      "Owner's equity",
      "Revenue",
      "Payroll"
     ],
     [
      "A balance sheet shows what a business owns and owes on one day. An income statement shows profit or loss over a period.",
      "Which report shows what a business owns and owes on one day?",
      "The balance sheet",
      "The income statement",
      "The job application"
     ],
     [
      "Interest is the cost of borrowing money. Simple interest is the amount borrowed times the rate times the years.",
      "What is the simple interest on $1,000 at 5 percent for one year?",
      "$50",
      "$5",
      "$500"
     ]
    ]
   },
   {
    "name": "Marketing 220: Principles of Marketing",
    "lessons": [
     [
      "The four Ps of marketing are product, price, place, and promotion.",
      "Which one is one of the four Ps of marketing?",
      "Promotion",
      "Paperwork",
      "Parking"
     ],
     [
      "A target market is the group of customers a business most wants to reach.",
      "What is a target market?",
      "The customers a business most wants to reach",
      "A store that sells targets",
      "The yearly sales goal"
     ],
     [
      "A brand is the name, logo, and feeling that set a company's products apart from others.",
      "What do we call the name, logo, and feeling that set a company apart?",
      "Its brand",
      "Its invoice",
      "Its warehouse"
     ]
    ]
   }
  ]
 },
 {
  "id": "nursing",
  "name": "Nursing",
  "degree": "Bachelor of Science in Nursing",
  "professor": "Professor Okafor",
  "courses": [
   {
    "name": "Anatomy 101: Human Anatomy",
    "lessons": [
     [
      "The heart has four chambers: two atria on top and two ventricles below.",
      "How many chambers does the human heart have?",
      "Four",
      "Two",
      "Six"
     ],
     [
      "An adult human skeleton has 206 bones.",
      "How many bones are in an adult human skeleton?",
      "206",
      "106",
      "306"
     ],
     [
      "The lungs bring oxygen into the blood and take carbon dioxide out.",
      "Which gas do the lungs bring into the blood?",
      "Oxygen",
      "Carbon dioxide",
      "Helium"
     ]
    ]
   },
   {
    "name": "Nursing 120: Vital Signs",
    "lessons": [
     [
      "A normal resting heart rate for an adult is 60 to 100 beats per minute.",
      "What is a normal resting heart rate for an adult?",
      "60 to 100 beats per minute",
      "20 to 40 beats per minute",
      "150 to 200 beats per minute"
     ],
     [
      "Normal body temperature is about 98.6 degrees Fahrenheit, which is 37 degrees Celsius.",
      "Normal body temperature in Celsius is about...",
      "37 degrees",
      "27 degrees",
      "47 degrees"
     ],
     [
      "Blood pressure is written as two numbers, systolic over diastolic, such as 120 over 80.",
      "In a blood pressure of 120 over 80, what is the top number called?",
      "Systolic pressure",
      "Diastolic pressure",
      "The pulse"
     ]
    ]
   },
   {
    "name": "Nursing 210: Patient Safety and Care",
    "lessons": [
     [
      "Washing your hands is the most important way to stop infections from spreading.",
      "What is the most important way to stop infections from spreading?",
      "Washing your hands",
      "Wearing a hat",
      "Drinking coffee"
     ],
     [
      "Before giving medicine, nurses check the rights: the right patient, drug, dose, route, and time.",
      "Before giving medicine, a nurse checks the right patient, drug, dose, route, and...",
      "Time",
      "Color",
      "Price"
     ],
     [
      "Adult CPR uses hard, fast chest compressions at 100 to 120 a minute.",
      "How fast should adult CPR chest compressions be?",
      "100 to 120 a minute",
      "10 to 20 a minute",
      "200 to 250 a minute"
     ]
    ]
   }
  ]
 },
 {
  "id": "computers",
  "name": "Computer Science",
  "degree": "Bachelor of Science in Computer Science",
  "professor": "Professor Alvarez",
  "courses": [
   {
    "name": "CS 101: Introduction to Programming",
    "lessons": [
     [
      "A variable is a named place in a program that stores a value.",
      "In programming, what is a variable?",
      "A named place that stores a value",
      "A broken program",
      "A computer screen"
     ],
     [
      "A loop repeats a set of instructions until a condition is met.",
      "What does a loop do?",
      "Repeats instructions",
      "Deletes files",
      "Turns off the computer"
     ],
     [
      "A bug is a mistake in a program. Finding and fixing bugs is called debugging.",
      "What is finding and fixing mistakes in a program called?",
      "Debugging",
      "Compiling",
      "Downloading"
     ]
    ]
   },
   {
    "name": "CS 150: Computer Systems",
    "lessons": [
     [
      "Computers store everything in binary, using only ones and zeros.",
      "Which digits does binary use?",
      "Ones and zeros",
      "One through nine",
      "Only the letters A to F"
     ],
     [
      "Eight bits make one byte.",
      "How many bits are in one byte?",
      "8",
      "4",
      "16"
     ],
     [
      "The CPU, the central processing unit, runs the instructions of a program.",
      "Which part of a computer runs a program's instructions?",
      "The CPU",
      "The monitor",
      "The keyboard"
     ]
    ]
   },
   {
    "name": "CS 230: Accessibility and the Web",
    "lessons": [
     [
      "A screen reader speaks or shows in braille what is on the screen, for people who are blind or have low vision.",
      "What does a screen reader do?",
      "Speaks or brailles what is on the screen",
      "Cleans the screen",
      "Only makes the screen brighter"
     ],
     [
      "Pictures on a web page need alt text, a short description that a screen reader reads aloud.",
      "What lets a screen reader describe a picture?",
      "Alt text",
      "A bigger picture",
      "A faster internet connection"
     ],
     [
      "Every button and control should work with the keyboard alone, not only with a mouse.",
      "Accessible controls should work with...",
      "The keyboard alone",
      "Only a mouse",
      "Only a touch screen"
     ]
    ]
   }
  ]
 },
 {
  "id": "education",
  "name": "Education",
  "degree": "Bachelor of Arts in Education",
  "professor": "Professor Whitfield",
  "courses": [
   {
    "name": "EDU 101: Foundations of Teaching",
    "lessons": [
     [
      "A lesson plan sets out the goals, activities, and checks for understanding in one class.",
      "What sets out the goals and activities for one class?",
      "A lesson plan",
      "A report card",
      "A hall pass"
     ],
     [
      "Formative assessment checks learning during a unit. Summative assessment, like a final exam, checks it at the end.",
      "A final exam at the end of a unit is which kind of assessment?",
      "Summative",
      "Formative",
      "Optional"
     ],
     [
      "Braille is a reading and writing system of raised dots, invented by Louis Braille in the 1820s.",
      "Who invented the braille reading system?",
      "Louis Braille",
      "Thomas Edison",
      "Noah Webster"
     ]
    ]
   },
   {
    "name": "EDU 140: Child Development",
    "lessons": [
     [
      "Jean Piaget described four stages of how children's thinking grows.",
      "Who described four stages of children's thinking?",
      "Jean Piaget",
      "Isaac Newton",
      "Charles Dickens"
     ],
     [
      "Most children say their first words at about 12 months old.",
      "Most children say their first words at about...",
      "12 months",
      "3 months",
      "5 years"
     ],
     [
      "Play helps children learn language, solve problems, and get along with others.",
      "What does play help children learn?",
      "Language and problem solving",
      "Nothing useful",
      "Only how to sleep"
     ]
    ]
   },
   {
    "name": "EDU 250: Inclusive Classrooms",
    "lessons": [
     [
      "In the United States, the IDEA law gives students with disabilities the right to a free, appropriate public education.",
      "Which United States law protects the education of students with disabilities?",
      "IDEA",
      "The Highway Act",
      "The Farm Bill"
     ],
     [
      "An IEP, or Individualized Education Program, is a written plan for a student who gets special education.",
      "What does IEP stand for?",
      "Individualized Education Program",
      "International Exam Paper",
      "Indoor Exercise Period"
     ],
     [
      "Universal Design for Learning means giving students more than one way to learn, take part, and show what they know.",
      "Universal Design for Learning gives students...",
      "More than one way to learn and show what they know",
      "One test for everyone",
      "No homework at all"
     ]
    ]
   }
  ]
 },
 {
  "id": "justice",
  "name": "Criminal Justice",
  "degree": "Bachelor of Science in Criminal Justice",
  "professor": "Professor Reyes",
  "courses": [
   {
    "name": "CJ 101: Introduction to Criminal Justice",
    "lessons": [
     [
      "The criminal justice system has three main parts: police, courts, and corrections.",
      "Which one is a main part of the criminal justice system?",
      "The courts",
      "The banks",
      "The hospitals"
     ],
     [
      "In the United States, a person accused of a crime is presumed innocent until proven guilty.",
      "In the United States, an accused person is presumed...",
      "Innocent until proven guilty",
      "Guilty until proven innocent",
      "Neither innocent nor guilty"
     ],
     [
      "A felony is a serious crime. A misdemeanor is a less serious one.",
      "What is a less serious crime called?",
      "A misdemeanor",
      "A felony",
      "A verdict"
     ]
    ]
   },
   {
    "name": "CJ 150: Constitutional Law",
    "lessons": [
     [
      "The Fourth Amendment protects people from unreasonable searches and seizures.",
      "Which amendment protects against unreasonable searches?",
      "The Fourth Amendment",
      "The First Amendment",
      "The Tenth Amendment"
     ],
     [
      "The Fifth Amendment gives you the right not to be a witness against yourself, often called taking the Fifth.",
      "What does taking the Fifth mean?",
      "Not being a witness against yourself",
      "Asking for five lawyers",
      "Paying a five dollar fine"
     ],
     [
      "Miranda rights, from a 1966 Supreme Court case, tell a suspect they have the right to remain silent and to a lawyer.",
      "Miranda rights include the right to...",
      "Remain silent",
      "Choose the judge",
      "Skip the trial"
     ]
    ]
   },
   {
    "name": "CJ 230: Courts and Trials",
    "lessons": [
     [
      "In a criminal trial, guilt must be proven beyond a reasonable doubt.",
      "In a criminal trial, guilt must be proven...",
      "Beyond a reasonable doubt",
      "By a coin toss",
      "By the police alone"
     ],
     [
      "A jury in a criminal trial usually has 12 members.",
      "How many members does a criminal trial jury usually have?",
      "12",
      "3",
      "50"
     ],
     [
      "A verdict is the jury's decision. A sentence is the punishment the judge gives.",
      "What is the jury's decision called?",
      "The verdict",
      "The sentence",
      "The warrant"
     ]
    ]
   }
  ]
 }
];
