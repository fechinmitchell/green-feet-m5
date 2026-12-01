import type { Picture } from '../ui/LessonArt';
// The Learn course: the Fall Line Read in six modules plus practice rounds.
// All text is written for Green Feet from plain slope physics.

export type Card = { title: string; body: string; picture?: Picture };
export type Quiz = { q: string; options: string[]; answer: number; why: string };
export type Lesson = { id: string; title: string; minutes: number; cards: Card[]; quiz: Quiz[] };

// Drill kinds:
//   read  guess, then stand at a spot and press a stick; score the guess
//   tap   do something with the ball, then tap whether it worked
export type Drill = {
  title: string;
  setup: string[];
  kind: 'read' | 'tap';
  reps: number;
  scoreOn?: 'direction' | 'band';
  prompt: string; // said before each rep
  passAt: number; // reps that must score
  pass: string;
};

export type Module = { id: string; step: string; title: string; summary: string; lessons: Lesson[]; drill: Drill; unlocks: string };

export const MODULES: Module[] = [
  {
    id: 'curve',
    step: 'Find',
    title: 'Why putts curve',
    summary: 'Gravity against speed, what percent means, and finding the fall line.',
    unlocks: 'Fall line arrow when reading with sticks',
    lessons: [
      {
        id: 'curve-1',
        title: 'Gravity against speed',
        minutes: 3,
        cards: [
          { title: 'Two forces, one ball', body: 'A rolling ball has two things acting on it: the speed you gave it, and gravity pulling it down the slope. The faster it rolls, the less time gravity has to bend it.', picture: 'forces' },
          { title: 'Curve grows as the ball slows', body: 'Near the hole the ball is slowest, so most of the curve happens in the last third of the putt. That is why the slope near the hole matters most.', picture: 'curve-late' },
          { title: 'Steeper means more curve', body: 'Double the slope and you roughly double the sideways pull. A putt on a 2% slope curves about twice as much as the same putt on 1%.', picture: 'steeper' },
        ],
        quiz: [
          { q: 'Where does a putt curve the most?', options: ['Just after you hit it', 'In the middle', 'Near the hole'], answer: 2, why: 'The ball is slowest near the hole, so gravity has longest to act.' },
          { q: 'The same putt on twice the slope curves…', options: ['About the same', 'About twice as much', 'Half as much'], answer: 1, why: 'Sideways pull grows in step with the slope.' },
          { q: 'A firmer putt curves…', options: ['Less', 'More', 'The same'], answer: 0, why: 'Faster balls give gravity less time to act.' },
        ],
      },
      {
        id: 'curve-2',
        title: 'What percent means',
        minutes: 3,
        cards: [
          { title: 'Percent grade', body: 'A 1% slope rises 1 cm for every metre you walk across it. Most putting surfaces sit between 0.5% and 3%. Anything over 4% is very steep for a green.', picture: 'percent' },
          { title: 'Why it is hard to see', body: 'A 2% slope is barely visible to the eye, but a ball feels it on every roll. That is why we train the feet, which are much better at sensing small tilts than the eyes.', picture: 'eye-feet' },
          { title: 'Tilt and hill', body: 'We split slope into two parts. Tilt runs across your putt and makes it curve. Hill runs along your putt and makes it uphill or downhill.', picture: 'tilt-hill' },
        ],
        quiz: [
          { q: 'A 1% slope rises…', options: ['1 cm per metre', '1 cm per 10 metres', '10 cm per metre'], answer: 0, why: 'Percent grade is rise over distance: 1 cm over 100 cm.' },
          { q: 'Which part makes a putt curve?', options: ['Hill', 'Tilt', 'Both equally'], answer: 1, why: 'Tilt runs across the line, so it pushes the ball sideways.' },
          { q: 'Most green slopes are between…', options: ['0.5% and 3%', '5% and 10%', '10% and 20%'], answer: 0, why: 'Steeper than about 4% is rare near a hole.' },
        ],
      },
      {
        id: 'curve-3',
        title: 'Finding the fall line',
        minutes: 4,
        cards: [
          { title: 'Where would water go?', body: 'The fall line is the direction water would run off the green near the hole. A putt that runs straight up or down it does not curve at all.', picture: 'fall-line' },
          { title: 'Look early', body: 'Look at the whole green as you walk up to it. You see the overall tilt best from 20 to 30 metres away, before you are standing on it.', picture: 'look-early' },
          { title: 'Low side clues', body: 'Drains, the lowest edge of the green, and where the fringe is wettest all point downhill. The high side is where you start the ball.', picture: 'low-clues' },
        ],
        quiz: [
          { q: 'A putt straight down the fall line…', options: ['Curves the most', 'Does not curve', 'Curves both ways'], answer: 1, why: 'There is no tilt across the line, only hill.' },
          { q: 'When is the best time to see the overall slope?', options: ['Crouched behind the ball', 'Walking up to the green', 'Standing over the putt'], answer: 1, why: 'From further away you see the whole shape of the green.' },
          { q: 'You start the ball on the…', options: ['Low side', 'High side', 'Hole centre'], answer: 1, why: 'Gravity brings it back down to the hole.' },
        ],
      },
    ],
    drill: {
      title: 'Compass walk',
      setup: ['Pick a hole on the practice green with an obvious slope.', 'You will stand at four or five spots around it, about 1 m from the cup, facing the hole.'],
      kind: 'read',
      scoreOn: 'direction',
      reps: 5,
      prompt: 'Stand at the next spot facing the hole. Which way would a ball break here? Pick, then press A on a stick.',
      passAt: 4,
      pass: 'Break direction right on 4 of 5 spots',
    },
  },
  {
    id: 'feel',
    step: 'Feel',
    title: 'Feel the tilt',
    summary: 'Which foot is heavier, and the five tilt bands.',
    unlocks: 'Guess first scoring',
    lessons: [
      {
        id: 'feel-1',
        title: 'The heavy foot',
        minutes: 3,
        cards: [
          { title: 'Straddle the line', body: 'Stand at the read spot, halfway along the putt, one foot either side of the line, facing the hole. Feet shoulder-width apart, knees soft, eyes closed if you like.', picture: 'straddle' },
          { title: 'Low side carries more', body: 'On a tilt, more of your weight sinks into the lower foot. That foot is on the low side, and the ball will break toward it.', picture: 'heavy-foot' },
          { title: 'Keep it short', body: 'Your first three seconds are the most honest. Stand longer and your body starts to balance itself out.', picture: 'three-seconds' },
        ],
        quiz: [
          { q: 'Your left foot feels heavier. The putt breaks…', options: ['Left', 'Right', 'Straight'], answer: 0, why: 'The heavy foot is the low side, and the ball breaks toward it.' },
          { q: 'Where do you stand to feel the tilt?', options: ['Behind the ball', 'Halfway, straddling the line', 'Behind the hole'], answer: 1, why: 'Halfway gives the best single read of the putt.' },
          { q: 'How long should you stand?', options: ['About 3 seconds', 'About 30 seconds', 'As long as it takes'], answer: 0, why: 'After a few seconds your body balances itself out.' },
        ],
      },
      {
        id: 'feel-2',
        title: 'Tilt bands',
        minutes: 3,
        cards: [
          { title: 'Words before numbers', body: 'Name what you feel with one of five bands: Flat (under ½%), Gentle (½ to 1½%), Moderate (1½ to 2½%), Strong (2½ to 3½%) or Severe (over 3½%).', picture: 'bands' },
          { title: 'Gentle feels bigger than it is', body: 'Most people over-read gentle slopes and under-read strong ones. The sticks will show you which way you lean.', picture: 'gentle-bias' },
          { title: 'Then check', body: 'Guess the band first, then press the stick. Over time your guesses and the sticks will agree more often. That is the skill.', picture: 'guess-check' },
        ],
        quiz: [
          { q: 'A 2% tilt is…', options: ['Gentle', 'Moderate', 'Strong'], answer: 1, why: 'Moderate covers 1½ to 2½%.' },
          { q: 'A 0.3% tilt is…', options: ['Flat', 'Gentle', 'Moderate'], answer: 0, why: 'Under ½% counts as flat.' },
          { q: 'Most people tend to…', options: ['Over-read gentle slopes', 'Under-read gentle slopes', 'Read them perfectly'], answer: 0, why: 'Small tilts feel bigger than they are.' },
        ],
      },
    ],
    drill: {
      title: 'Tilt ladder',
      setup: ['Find 10 spots on the practice green with different slopes.', 'At each one, straddle an imaginary line and face the same way.'],
      kind: 'read',
      scoreOn: 'band',
      reps: 10,
      prompt: 'Stand still at the next spot. Name the tilt band and direction, then press A.',
      passAt: 7,
      pass: 'Right band on 7 of 10',
    },
  },
  {
    id: 'pace',
    step: 'Factor',
    title: 'Pace',
    summary: 'Green speed, dying pace, and why fast greens break more.',
    unlocks: 'Pace effect when reading with sticks',
    lessons: [
      {
        id: 'pace-1',
        title: 'Dying pace',
        minutes: 3,
        cards: [
          { title: 'Finish just past', body: 'Every read in Green Feet assumes dying pace: a ball that would stop 30 to 45 cm past the hole. Hit it firmer and it breaks less; softer and it breaks more.', picture: 'dying-pace' },
          { title: 'Why it matters', body: 'A start line is only right for one speed. Get the pace right first and the line follows.', picture: 'one-speed' },
        ],
        quiz: [
          { q: 'Dying pace finishes about…', options: ['At the hole edge', '30 to 45 cm past', '1 m past'], answer: 1, why: 'Enough to hold its line, not so much that it ignores the slope.' },
          { q: 'Hit it firmer and it breaks…', options: ['More', 'Less'], answer: 1, why: 'Faster ball, less time for gravity.' },
        ],
      },
      {
        id: 'pace-2',
        title: 'Fast greens break more',
        minutes: 3,
        cards: [
          { title: 'Less friction, more time', body: 'On a fast green you hit the ball softer, so it spends longer rolling slowly. Gravity gets more time, and the putt curves more.', picture: 'fast-greens' },
          { title: 'Set the pace each session', body: 'Pick Slow, Medium, Fast or Very fast when you start, or enter the Stimp number if the club posts it. If your misses keep going low, the greens are probably faster than you set.', picture: 'set-pace' },
        ],
        quiz: [
          { q: 'On faster greens putts curve…', options: ['Less', 'More', 'The same'], answer: 1, why: 'The ball rolls slowly for longer.' },
          { q: 'Misses keep finishing on the low side. The greens are probably…', options: ['Faster than set', 'Slower than set'], answer: 0, why: 'Low misses mean more break than the read.' },
        ],
      },
    ],
    drill: {
      title: 'Past-the-hole lag',
      setup: ['Put a tee 40 cm behind a hole.', 'Roll three balls each from about 3 m, 6 m and 9 m.'],
      kind: 'tap',
      reps: 9,
      prompt: 'Roll the next ball. Did it finish between the hole and the tee?',
      passAt: 6,
      pass: '6 of 9 in the zone',
    },
  },
  {
    id: 'start',
    step: 'Fix',
    title: 'Start line',
    summary: 'Cups at the hole and the putter-length spot.',
    unlocks: 'Putter-length spot tips',
    lessons: [
      {
        id: 'start-1',
        title: 'Cups and the putter-length spot',
        minutes: 4,
        cards: [
          { title: 'Cups at the hole', body: 'The start line is given in cups: how far to the high side of the hole centre to start the ball. One cup is 10.8 cm.', picture: 'cups' },
          { title: 'A spot near the ball', body: 'It is easier to hit a spot close to you. Lay your putter on the green from the ball toward the hole centre. The app tells you how many ball widths to the high side of its far end to pick your spot.', picture: 'putter-spot' },
          { title: 'Practise with a tee', body: 'On the practice green, push a tee in at the spot and roll the ball over it. You will see straight away whether the start line was right.', picture: 'tee-gate' },
        ],
        quiz: [
          { q: 'One cup is about…', options: ['4 cm', '11 cm', '30 cm'], answer: 1, why: 'A hole is 10.8 cm across.' },
          { q: 'The putter-length spot is measured from…', options: ['The hole', 'The far end of your putter laid toward the hole', 'Your feet'], answer: 1, why: 'Lay the putter from the ball toward the hole centre.' },
        ],
      },
    ],
    drill: {
      title: 'Start-line gate',
      setup: ['Pick a 3 m putt with some break and read it with the sticks.', 'Push two tees in a ball and a half apart, either side of the putter-length spot.'],
      kind: 'tap',
      reps: 10,
      prompt: 'Roll the next ball. Did it go through the gate?',
      passAt: 6,
      pass: '6 of 10 through the gate',
    },
  },
  {
    id: 'hill',
    step: 'Factor',
    title: 'Uphill and downhill',
    summary: 'How the hill along the putt changes the curve.',
    unlocks: 'Hill effect when reading with sticks',
    lessons: [
      {
        id: 'hill-1',
        title: 'Hill changes the curve',
        minutes: 3,
        cards: [
          { title: 'Uphill curves less', body: 'Uphill putts are hit harder and slow down quickly near the end, so they spend less time drifting. They curve less than the same tilt on the flat.', picture: 'uphill' },
          { title: 'Downhill curves more', body: 'Downhill putts are hit softly and keep rolling slowly. Gravity has longer to act, so they curve more. Give them extra.', picture: 'downhill' },
        ],
        quiz: [
          { q: 'Downhill putts curve…', options: ['Less', 'More'], answer: 1, why: 'They roll slowly for longer.' },
          { q: 'Uphill putts curve…', options: ['Less', 'More'], answer: 0, why: 'They are hit harder and stop sooner.' },
        ],
      },
    ],
    drill: {
      title: 'Four sides of a hole',
      setup: ['Pick a hole on a slope.', 'You will putt to it from above, below and from both sides, about 3 m away.'],
      kind: 'read',
      scoreOn: 'direction',
      reps: 4,
      prompt: 'Move to the next side. Name the tilt and direction, then press A to check.',
      passAt: 3,
      pass: 'Direction right from 3 of 4 sides',
    },
  },
  {
    id: 'long',
    step: 'Feel',
    title: 'Long and two-way putts',
    summary: 'When to take two reads and why the hole half matters most.',
    unlocks: 'Two-spot prompt',
    lessons: [
      {
        id: 'long-1',
        title: 'The two-spot read',
        minutes: 3,
        cards: [
          { title: 'When one read is not enough', body: 'For putts over about 6 m, or when the green changes slope along the way, take two reads: one in the ball half, one in the hole half.', picture: 'two-spot' },
          { title: 'The hole half counts more', body: 'The ball is slowest near the hole, so the app gives the hole-half read about two thirds of the weight.', picture: 'hole-weight' },
          { title: 'Two-way breaks', body: 'If the two reads point opposite ways, it is a double breaker. Trust the hole half for the start line, and keep the pace firm enough to hold.', picture: 'two-way' },
        ],
        quiz: [
          { q: 'Which half of a long putt counts more?', options: ['Ball half', 'Hole half', 'Both the same'], answer: 1, why: 'The ball is slowest there.' },
          { q: 'Take two reads when the putt is longer than about…', options: ['2 m', '6 m', '15 m'], answer: 1, why: 'Past about 6 m slopes often change along the way.' },
        ],
      },
    ],
    drill: {
      title: 'Two-spot read',
      setup: ['Pick an 8 m putt.', 'Read it from the ball half and the hole half with the sticks, then putt.'],
      kind: 'tap',
      reps: 5,
      prompt: 'Do a two-spot read with the sticks and putt. Did you finish within a putter length of the hole?',
      passAt: 3,
      pass: '3 of 5 within a putter length',
    },
  },
];

export const PRACTICE_ROUND = {
  title: 'Practice rounds',
  text: 'Turn on Guess first and read every putt of a practice round with feel before the sticks. Your feel score shows how close you are to reading greens on your own. Practice rounds only, never in a match or competition.',
};

export function moduleById(id: string) {
  return MODULES.find((m) => m.id === id);
}
export function lessonById(id: string) {
  for (const m of MODULES) {
    const l = m.lessons.find((x) => x.id === id);
    if (l) return { module: m, lesson: l };
  }
  return null;
}
