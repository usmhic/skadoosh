import type { Field, Source } from './types';

const BINARY: Source = {
  title: 'Beauty and Joy of Computing (UC Berkeley): binary representation',
  url: 'https://bjc.berkeley.edu/bjc-r/cur/programming/4-internet/4-representation-compression/5-binary.html',
};
const UNPLUGGED: Source = {
  title: 'CS Unplugged: binary numbers',
  url: 'https://classic.csunplugged.org/activities/binary-numbers/',
};
const BINARY_SEARCH: Source = {
  title: 'Problem Solving with Algorithms and Data Structures: the binary search',
  url: 'https://runestone.academy/ns/books/published/cppds/SearchHash/TheBinarySearch.html',
};
const T_FLIP_FLOP: Source = {
  title: 'HyperPhysics: the T flip-flop',
  url: 'https://hyperphysics.gsu.edu/hbase/Electronic/Tflipflop.html',
};
const COUNT_SEQUENCE: Source = {
  title: 'All About Circuits: binary count sequence',
  url: 'https://www.allaboutcircuits.com/textbook/digital/chpt-11/binary-count-sequence/',
};

/**
 * What Conveyor Panic teaches. The {placeholders} in `did` come from the shift that ends the
 * chapter: right (crates sorted right), exLamps (an example crate's lamps, like ●○●), exValue
 * (its bay), exRoute (its swings, like "right, left, right"), exSum (like "4 + 0 + 1"), depth and
 * flips (times a red point swung by itself).
 */
export const CONVEYOR_FIELD: Field = {
  gameId: 'conveyor',
  name: 'Binary numbers',
  summary:
    'Across four chapters you read bits, counted in powers of two, turned numbers into binary by halving and met the toggle that lets a circuit count. This is how computers store and count everything.',
  chapters: [
    {
      n: 1,
      title: 'Lamps',
      line: "You've been reading binary.",
      terms: [
        {
          did: 'A dark lamp sent a crate left and a lit one sent it right',
          called: 'Bits: 0 and 1',
          means:
            'A bit is one binary digit. It can only be 0 or 1, like a switch that is off or on.',
        },
        {
          did: 'The lamps ○○, ○●, ●○ and ●● led to bays 0, 1, 2 and 3',
          called: 'Binary numbers',
          means:
            'Writing a number with only 0s and 1s. Each place is worth twice the place to its right.',
        },
        {
          did: 'You sorted {right} crates in your last shift with no colours to go by',
          called: 'A code',
          means:
            'The colours only helped at first. The lamps alone carried the whole address, as bits carry everything a computer stores.',
        },
      ],
      uses: [
        'Every file, photo and message on a computer is stored as bits.',
        'Addresses on a network, like the IP address of a website, are binary numbers.',
      ],
      simplified:
        'A computer keeps its bits as tiny electric charges, not lamps, and groups them eight at a time into bytes.',
      questions: [
        {
          ask: 'On a belt two switches deep, a crate shows ●○: lit, then dark. Which bay is it for?',
          choices: ['Bay 1', 'Bay 2', 'Bay 3'],
          answer: 1,
          why: 'Lit first sends it right, to bays 2 and 3. Dark next sends it to the left of those: bay 2. In binary, 10 is 2.',
        },
        {
          ask: 'How many different values can one bit hold?',
          choices: ['One', 'Two', 'Ten'],
          answer: 1,
          why: 'A bit is 0 or 1 and nothing else, which is why one dark-or-lit lamp was enough for each switch.',
        },
      ],
      sources: [BINARY, UNPLUGGED],
    },
    {
      n: 2,
      title: 'Eight bays',
      line: "You've been counting in powers of two.",
      terms: [
        {
          did: 'One more row of switches doubled the bays from 4 to 8',
          called: 'n bits make 2ⁿ numbers',
          means:
            'Each extra bit doubles how many numbers you can write: 2 bits give 4, 3 give 8 and 8 give 256.',
        },
        {
          did: 'The first lamp chose a half: bays 0 to 3, or 4 to 7',
          called: 'The most significant bit',
          means:
            'The leftmost bit is worth the most, here 4. The last lamp only chose between two neighbours, so it is worth 1.',
        },
        {
          did: '{exLamps} sent a crate to bay {exValue}: {exSum}',
          called: 'Place value',
          means: 'To read a binary number, add up what each lit place is worth: here 4, 2 and 1.',
        },
      ],
      uses: [
        'Most screens mix each colour from 8 bits of red, 8 of green and 8 of blue: 256 shades of each.',
        'Memory sizes come in powers of two, like 8, 16 or 32 gigabytes.',
      ],
      simplified:
        'The game stopped at three bits. Most computers today work with 64 bits at a time, enough to count past 18 billion billion.',
      questions: [
        {
          ask: 'How many bays would a belt four switches deep have?',
          choices: ['8', '12', '16'],
          answer: 2,
          why: 'Each row of switches doubles the bays: 2, 4, 8, 16. Four bits make 16 numbers, 0 to 15.',
        },
        {
          ask: 'What number is 110 in binary?',
          choices: ['3', '6', '110'],
          answer: 1,
          why: 'Its places are worth 4, 2 and 1. The lit 4 and 2 make 6.',
        },
      ],
      sources: [BINARY, UNPLUGGED],
    },
    {
      n: 3,
      title: 'Numbers',
      line: "You've been turning numbers into binary, by halving.",
      terms: [
        {
          did: 'To send crate {exValue} you swung {exRoute}',
          called: 'Converting to binary',
          means:
            'Each swing is one bit: right for 1 and left for 0. Read top to bottom, the swings write the number in binary.',
        },
        {
          did: 'At the top you asked: is it 4 or more? Then the same about the half that was left',
          called: 'Binary search',
          means:
            'Halving the choices with each question. Three questions find one of 8; ten find one of 1,024.',
        },
        {
          did: 'No crate ever needed more than {depth} swings',
          called: 'Logarithm, base 2',
          means:
            'log₂ 8 = 3: how many halvings it takes to get down to one. It grows slowly, which is why binary search is fast.',
        },
      ],
      uses: [
        'Finding a word in a sorted list, as a dictionary app does.',
        'git bisect, which finds the change that broke a program by halving the list of changes.',
      ],
      simplified:
        'Binary search only works because the bays were in order. In a list with no order you have to check one item after another.',
      questions: [
        {
          ask: 'Halving each time, how many yes-or-no questions find one number out of 1,024?',
          choices: ['10', '32', '512'],
          answer: 0,
          why: '1,024 is 2 multiplied by itself ten times, so ten halvings get it down to one.',
        },
        {
          ask: 'Crate 6 on a belt with eight bays: which way does the top switch go?',
          choices: ['Left', 'Right'],
          answer: 1,
          why: "6 is 4 or more, so it's in the right half. In binary 6 is 110, and its first bit is 1.",
        },
      ],
      sources: [BINARY_SEARCH, BINARY],
    },
    {
      n: 4,
      title: 'Flippers',
      line: "You've been working with the part that lets a computer count.",
      terms: [
        {
          did: 'A red point swung by itself after every crate, {flips} times in your last shift',
          called: 'A toggle flip-flop',
          means:
            'A circuit that changes state on each pulse it gets and holds that state in between, so it stores one bit.',
        },
        {
          did: 'Left alone, it sent every second crate the same way',
          called: 'Dividing by two',
          means:
            'A toggle changes at half the rate of the pulses reaching it, so it can halve a signal.',
        },
      ],
      uses: [
        'Counters in clocks and timers, built from toggles chained one after another.',
        'Slowing a fast clock signal down to the speed another part of a circuit needs.',
      ],
      simplified:
        'Real flip-flops change on a pulse of electricity, not a crate. Chained, they count in binary: the last bit flips on every pulse, the one before it on every second pulse, and so on.',
      questions: [
        {
          ask: 'A point flips after every crate and starts pointing left. Which way does the 5th crate go?',
          choices: ['Left', 'Right'],
          answer: 0,
          why: 'Crates 1, 3 and 5 find it pointing left; 2 and 4 find it pointing right.',
        },
        {
          ask: 'Counting in binary, how often does the last bit, the one worth 1, change?',
          choices: ['On every count', 'On every second count', 'Only at the end'],
          answer: 0,
          why: 'The last bit goes 0, 1, 0, 1 as you count. Each bit before it changes half as often.',
        },
      ],
      sources: [T_FLIP_FLOP, COUNT_SEQUENCE],
    },
  ],
};
