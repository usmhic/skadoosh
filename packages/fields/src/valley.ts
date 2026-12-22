import type { Field, Source } from './types';

const DESCENT: Source = {
  title: 'Google Machine Learning Crash Course: gradient descent',
  url: 'https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent',
};
const HYPERPARAMETERS: Source = {
  title:
    'Google Machine Learning Crash Course: hyperparameters (learning rate, batch size, epochs)',
  url: 'https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters',
};
const MOMENTUM: Source = {
  title: 'Gabriel Goh, Distill (2017): why momentum really works',
  url: 'https://distill.pub/2017/momentum/',
};

/**
 * What Foggy Valley teaches. The {placeholders} in `did` come from the lesson that ends the
 * chapter: stride, steps, run (the run-up), batch and points (points felt in all).
 */
export const VALLEY_FIELD: Field = {
  gameId: 'valley',
  name: 'How models learn',
  summary:
    'Across four chapters you ran gradient descent, set a learning rate, used momentum, and trained a model on data a batch at a time. Every neural network, chatbots included, learns by this downhill walk, with billions of directions at once.',
  chapters: [
    {
      n: 1,
      title: 'Feel the slope',
      line: "You've been running gradient descent.",
      terms: [
        {
          did: 'The hiker felt the slope and stepped downhill, {steps} times',
          called: 'Gradient descent',
          means:
            'Learning by small steps: work out which way is downhill for the error, move a little that way, and repeat until it stops getting lower.',
        },
        {
          did: 'The height of the land',
          called: 'Loss',
          means:
            'A number for how wrong the model is. Training means finding the settings where the loss is lowest.',
        },
        {
          did: 'You picked a stride of {stride}',
          called: 'Learning rate',
          means:
            'How big each step is. Too small and training takes forever; too big and it overshoots and bounces around, or flies off.',
        },
      ],
      uses: [
        'Training every neural network, from photo filters to chatbots.',
        'Fitting a trend line to sales figures in a spreadsheet tool.',
      ],
      simplified:
        'The hiker had one direction to walk. A real model has millions or billions of settings, and the slope says which way to nudge every one of them.',
      questions: [
        {
          ask: 'Training goes nowhere: the loss barely moves after hours. What is the likeliest fix?',
          choices: ['A bigger learning rate', 'A smaller learning rate', 'Less data'],
          answer: 0,
          why: 'Tiny steps make slow progress. A bigger learning rate covers more ground each step.',
        },
        {
          ask: 'The loss jumps up and down and gets bigger. What is the likeliest cause?',
          choices: [
            'The learning rate is too big',
            'The learning rate is too small',
            'The data is too clean',
          ],
          answer: 0,
          why: 'Steps that are too long overshoot the lowest point, as the hiker did across the valley.',
        },
      ],
      sources: [DESCENT, HYPERPARAMETERS],
    },
    {
      n: 2,
      title: 'Hollows',
      line: "You've been using momentum.",
      terms: [
        {
          did: 'Without a run-up, the hiker stopped in a hollow above the village',
          called: 'A local minimum',
          means:
            'A spot lower than everything around it but not the lowest of all. Pure downhill steps can get stuck there.',
        },
        {
          did: 'A run-up of {run} carried the hiker through',
          called: 'Momentum',
          means:
            'Keeping part of the last step in the next one, like a heavy ball rolling. It speeds through small bumps and hollows.',
        },
        {
          did: 'Too much run-up and the hiker swung back and forth past the village',
          called: 'Overshooting',
          means:
            'Momentum brings its own swinging. Too much and training settles slowly or not at all.',
        },
      ],
      uses: [
        'Almost every modern optimiser that trains neural networks uses momentum in some form.',
        'Getting training unstuck when the loss stops falling too early.',
      ],
      simplified:
        'Real loss landscapes have so many directions that true dead-end hollows are rarer than in the game; flat stretches and long narrow valleys cause more trouble.',
      questions: [
        {
          ask: 'What does momentum add to each training step?',
          choices: [
            'Part of the previous step',
            'A random jump',
            'A bigger learning rate on the first step only',
          ],
          answer: 0,
          why: 'Each step keeps some of the one before, so speed builds up in a steady direction.',
        },
        {
          ask: 'Why can plain gradient descent stop before the lowest point?',
          choices: [
            'It reaches a hollow where every direction is uphill',
            'It runs out of data',
            'The learning rate grows by itself',
          ],
          answer: 0,
          why: 'In a local minimum the slope is flat, so plain steps have nowhere downhill to go.',
        },
      ],
      sources: [MOMENTUM, DESCENT],
    },
    {
      n: 3,
      title: 'The long valley',
      line: "You've been training two settings at once.",
      terms: [
        {
          did: 'The hiker zigzagged across the steep sides and crept along the gentle floor',
          called: 'Poorly scaled loss',
          means:
            'When some directions are much steeper than others, one learning rate is too big for one and too small for the other.',
        },
        {
          did: 'A run-up smoothed out the zigzag and sped up the long way',
          called: 'Momentum, again',
          means:
            'Zigzags cancel out across steps while the steady direction adds up. Optimisers such as Adam go further and give each direction its own step size.',
        },
      ],
      uses: [
        'Choosing an optimiser and learning rate is one of the first decisions in training any model.',
        'Scaling the inputs, like prices in thousands, so that no direction is far steeper than the rest.',
      ],
      simplified:
        'Two directions fit on a map. Real models have so many that nobody can draw the valley; the maths is the same in every one.',
      questions: [
        {
          ask: 'In a long narrow valley, why does gradient descent zigzag?',
          choices: [
            'The slope points mostly across the steep sides, not along the floor',
            'It is lost',
            'The valley moves',
          ],
          answer: 0,
          why: 'The steepest way down is across the narrow sides, so steps bounce between them and creep along the floor.',
        },
        {
          ask: 'What does an optimiser like Adam change compared with plain gradient descent?',
          choices: [
            'It adjusts the step size for each direction',
            'It uses no slope at all',
            'It skips the data',
          ],
          answer: 0,
          why: 'Giving steep and gentle directions their own step sizes helps with exactly this kind of valley.',
        },
      ],
      sources: [MOMENTUM, HYPERPARAMETERS],
    },
    {
      n: 4,
      title: 'The slope comes from data',
      line: "You've been training a model on data.",
      terms: [
        {
          did: 'Each step, the hiker felt the slope from {batch} of the points',
          called: 'Batch size',
          means:
            'How many examples are used for each step. A whole dataset gives a steady slope but costs a lot per step.',
        },
        {
          did: 'With one point at a time the path wobbled, but went further for the same work',
          called: 'Stochastic gradient descent',
          means:
            'Steps from small random batches: noisy, cheap, and the way nearly all big models are trained.',
        },
        {
          did: 'You had {points} points to feel in all',
          called: 'Training budget',
          means:
            'Compute is limited. Going through every example once is an epoch; bigger batches mean fewer steps per epoch.',
        },
      ],
      uses: [
        'Training chatbots, which read text a batch at a time over weeks on thousands of chips.',
        'Choosing a batch size that fits in a graphics card’s memory.',
      ],
      simplified:
        'The model here is one number, the line’s slope. Real models have billions, and the slope for all of them comes from each batch at once.',
      questions: [
        {
          ask: 'Why do people train big models on small batches instead of the whole dataset each step?',
          choices: [
            'Each step is far cheaper, and the noise is usually fine',
            'Small batches are always more accurate',
            'Whole datasets have no slope',
          ],
          answer: 0,
          why: 'A small batch gives a rough slope for little work, so you can take many more steps.',
        },
        {
          ask: 'You have 1,000 examples and a batch size of 100. How many steps is one epoch?',
          choices: ['10', '100', '1,000'],
          answer: 0,
          why: 'One pass over 1,000 examples, 100 at a time, takes 10 steps.',
        },
      ],
      sources: [HYPERPARAMETERS, DESCENT],
    },
  ],
};
