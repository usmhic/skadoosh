import type { Field, Source } from './types';

const BAYES: Source = {
  title: '3Blue1Brown (Grant Sanderson): Bayes’ theorem, the geometry of changing beliefs',
  url: 'https://3blue1brown.com/lessons/bayes-theorem',
};
const FREQUENCIES: Source = {
  title: 'Gigerenzer and Edwards, BMJ (2003): simple tools for understanding risks',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC200816',
};
const DETECTOR: Source = {
  title: 'OpenAI: new AI classifier for indicating AI-written text (withdrawn in 2023)',
  url: 'https://openai.com/index/new-ai-classifier-for-indicating-ai-written-text',
};

/**
 * What Hunch teaches. The {placeholders} in `did` come from the lesson that ends the chapter:
 * guess and truth (percentages), before (the chance before any bead), beads (how many were seen).
 */
export const HUNCH_FIELD: Field = {
  gameId: 'hunch',
  name: 'Thinking in odds',
  summary:
    'Across four chapters you weighed evidence, respected base rates, stacked up clues and read real alarms. This is Bayesian reasoning, the habit behind good forecasts, medical tests, spam filters, and knowing how far to trust an AI’s answer.',
  chapters: [
    {
      n: 1,
      title: 'Which jar?',
      line: "You've been using Bayes’ rule.",
      terms: [
        {
          did: 'A red bead made the red-heavy jar likelier, but not certain',
          called: 'Evidence and likelihood',
          means:
            'The likelihood is how often you would see this evidence if a guess were true. Evidence that fits one guess better shifts belief towards it.',
        },
        {
          did: 'You put a number on it: {guess}%, against a true {truth}%',
          called: 'A posterior probability',
          means:
            'Your belief after the evidence. Bayes’ rule says how to get it from your belief before and the likelihoods.',
        },
      ],
      uses: [
        'Spam filters weighing each word of an email.',
        'Deciding how much one review or one test result should change your mind.',
      ],
      simplified:
        'The jars had known mixtures of beads. In real life the likelihoods are estimates too, which is why good forecasters keep updating.',
      questions: [
        {
          ask: 'Jar A is 3 red to 1 blue, jar B is 1 red to 3 blue, and a coin picked one. You draw a red bead. How likely is jar A?',
          choices: ['50%', '75%', '100%'],
          answer: 1,
          why: 'Red comes from A three times as often as from B, so A is three times as likely: 3 in 4.',
        },
        {
          ask: 'You draw one red and one blue from that same jar. Now how likely is A?',
          choices: ['50%', '75%', '25%'],
          answer: 0,
          why: 'The red favours A as much as the blue favours B, so they cancel out.',
        },
      ],
      sources: [BAYES],
    },
    {
      n: 2,
      title: 'Common and rare',
      line: "You've been weighing base rates.",
      terms: [
        {
          did: 'Before any bead, the special jar had only a {before}% chance',
          called: 'The prior, or base rate',
          means:
            'How common something is before the evidence. A rare thing stays fairly rare even after some evidence for it.',
        },
        {
          did: 'The plain jars outnumbered the special one, so their red beads added up',
          called: 'Base-rate neglect',
          means:
            'The common mistake of judging only by how well the evidence fits, and forgetting how rare the thing was to begin with.',
        },
      ],
      uses: [
        'Not panicking at an alarming search result for a rare illness.',
        'Judging a fraud alert when nearly every payment is genuine.',
      ],
      simplified:
        'You could count the jars on the shelf. Real base rates come from data and are rarely as tidy, but ignoring them is still the bigger error.',
      questions: [
        {
          ask: 'One jar in 20 is special. A bead is 9 times likelier from it than from a plain jar. After that bead, is the jar more likely special or plain?',
          choices: ['Special', 'Plain', 'Exactly even'],
          answer: 1,
          why: '19 plain jars against 1 special: even with 9 to 1 evidence, plain is still ahead, 19 to 9.',
        },
        {
          ask: 'What is a base rate?',
          choices: [
            'How common something is before any evidence',
            'How fast a test works',
            'The cheapest price',
          ],
          answer: 0,
          why: 'It is your starting point, before the evidence moves it.',
        },
      ],
      sources: [BAYES, FREQUENCIES],
    },
    {
      n: 3,
      title: 'One more bead',
      line: "You've been updating step by step.",
      terms: [
        {
          did: 'Each of {beads} beads moved your belief a little more',
          called: 'Updating',
          means:
            'Yesterday’s posterior is today’s prior. Independent clues multiply, so several weak ones can make a strong case.',
        },
        {
          did: 'A blue bead undid a red one, in any order',
          called: 'The likelihood ratio',
          means:
            'How many times likelier the evidence is under one guess than another. Only the ratios matter, not the order they came in.',
        },
      ],
      uses: [
        'Forecasters revising odds as each new poll or report comes in.',
        'Diagnosis: each new symptom or test result shifts the likely causes.',
      ],
      simplified:
        'Beads were put back each time, so each draw was independent. Real clues often overlap, and counting the same evidence twice overstates the case.',
      questions: [
        {
          ask: 'Does it matter in which order the same beads were drawn?',
          choices: [
            'No, only which beads',
            'Yes, the first counts most',
            'Yes, the last counts most',
          ],
          answer: 0,
          why: 'Each bead multiplies the odds by its own ratio, and multiplying works in any order.',
        },
        {
          ask: 'Why can two weak clues together be convincing?',
          choices: [
            'Independent clues multiply the odds',
            'Clues never matter alone',
            'The second clue is always stronger',
          ],
          answer: 0,
          why: 'Two clues that each make something three times likelier make it nine times likelier together.',
        },
      ],
      sources: [BAYES],
    },
    {
      n: 4,
      title: 'Real alarms',
      line: "You've been reading tests and detectors like a statistician.",
      terms: [
        {
          did: 'Even after a positive test, the illness was far from certain',
          called: 'False positives and predictive value',
          means:
            'When a condition is rare, most positives can come from the many people without it. What matters is how often a positive is right.',
        },
        {
          did: 'Thinking of 100 or 1,000 people made the sum easy',
          called: 'Natural frequencies',
          means:
            'Counts like “8 of the 107 who test positive” are easier to reason with than percentages of percentages; in studies, doctors got these sums right far more often that way.',
        },
        {
          did: 'An AI detector’s flag was usually wrong',
          called: 'Precision of a classifier',
          means:
            'Any yes-or-no AI system, from fraud checks to AI-text detectors, is only as trustworthy as its precision where it is used.',
        },
      ],
      uses: [
        'Reading a screening result, or a news story about one.',
        'Deciding whether to trust an AI detector’s accusation, or any classifier’s alert.',
      ],
      simplified:
        'Real tests vary between people and labs, and a second test is often not fully independent of the first.',
      questions: [
        {
          ask: '1 person in 100 has an illness. A test catches 80% of them but is also positive for 10% of people without it. Roughly how often is a positive right?',
          choices: ['About 8%', 'About 80%', 'About 90%'],
          answer: 0,
          why: 'Of 1,000 people, 8 of the 10 ill test positive, but so do about 99 of the 990 well: 8 of about 107.',
        },
        {
          ask: 'A detector flags 26% of AI essays and 9% of human ones, and 1 essay in 10 is AI-written. A flagged essay is most likely…',
          choices: ['Written by a person', 'Written by AI', 'Impossible to say'],
          answer: 0,
          why: 'Of 100 essays, about 2.6 AI essays are flagged against about 8.1 human ones.',
        },
      ],
      sources: [FREQUENCIES, DETECTOR],
    },
  ],
};
