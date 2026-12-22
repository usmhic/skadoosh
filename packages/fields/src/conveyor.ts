import type { Field, Source } from './types';

const TREES: Source = {
  title: 'Google Decision Forests course: decision trees',
  url: 'https://developers.google.com/machine-learning/decision-forests/decision-trees',
};
const SKLEARN: Source = {
  title: 'scikit-learn user guide: decision trees',
  url: 'https://scikit-learn.org/stable/modules/tree.html',
};
const IMPORTANCE: Source = {
  title: 'Google Decision Forests course: variable importances',
  url: 'https://developers.google.com/machine-learning/decision-forests/variable-importances',
};

/**
 * What Conveyor Panic teaches. The {placeholders} in `did` come from the shift that ends the
 * chapter: tree (the questions as set, like "big? (no: red?) (yes: red?)"), questions (points in
 * the tree), depth, ignored (traits no bay cared about) and right (crates sorted right).
 */
export const CONVEYOR_FIELD: Field = {
  // Its own key, so notes revealed when this game taught binary don't count here.
  gameId: 'conveyor-trees',
  name: 'Decision trees',
  summary:
    'Across four chapters you built decision trees: one question, then branches, then deeper trees, while ignoring traits that did not matter. Trees, and forests of them, still drive much of the prediction done on tables of data, from fraud checks to loan decisions.',
  chapters: [
    {
      n: 1,
      title: 'One question',
      line: "You've been building a decision tree.",
      terms: [
        {
          did: 'Each point asked a yes-or-no question and sent the crate right or left',
          called: 'A decision node',
          means: 'A test on one feature of an example. Its answer chooses the branch to follow.',
        },
        {
          did: 'Each bay at the bottom took one kind of crate',
          called: 'A leaf',
          means:
            'The end of a path, holding the prediction: here, which bay; in practice, a class or a number.',
        },
        {
          did: 'Your last shift ran on: {tree}',
          called: 'Inference',
          means:
            'Routing an example from the top of the tree, the root, down to a leaf. The questions it passed are the reason for the answer.',
        },
      ],
      uses: [
        'Triage rules that ask a few questions to sort cases quickly.',
        'Explaining a prediction: a tree’s path is a reason anyone can read.',
      ],
      simplified:
        'You chose the questions by reading the bays. A learning algorithm picks them from labelled examples instead.',
      questions: [
        {
          ask: 'In a decision tree, what does a leaf hold?',
          choices: ['A question', 'The prediction', 'The training data'],
          answer: 1,
          why: 'Questions sit at the nodes; the leaf at the end of the path is the answer.',
        },
        {
          ask: 'A tree predicts by…',
          choices: [
            'Following one path of questions from the root to a leaf',
            'Averaging every leaf',
            'Asking every question in the tree',
          ],
          answer: 0,
          why: 'Each answer picks a branch, so an example only meets the questions on its own path.',
        },
      ],
      sources: [TREES],
    },
    {
      n: 2,
      title: 'Branches',
      line: "You've been shaping a tree branch by branch.",
      terms: [
        {
          did: 'The left and right sides asked different questions',
          called: 'Conditional splits',
          means:
            'A question only needs asking where it matters. Each branch of a tree can split on its own feature.',
        },
        {
          did: 'Some bays sat after fewer questions than others',
          called: 'An unbalanced tree',
          means:
            'Paths can be short where one answer already settles it, and longer where more questions are needed.',
        },
      ],
      uses: [
        'Loan or insurance rules where one answer settles some cases at once.',
        'Diagnostic checklists that only ask follow-up questions when they are needed.',
      ],
      simplified:
        'Every question here split crates cleanly in two. Real features are often numbers, so a node asks something like “is it over 30 kg?”, and the algorithm picks the cut-off.',
      questions: [
        {
          ask: 'Must every node at the same level of a tree ask the same question?',
          choices: ['Yes, always', 'No, each branch can ask its own', 'Only in big trees'],
          answer: 1,
          why: 'Each node splits only the examples that reached it, so it asks whatever helps those most.',
        },
        {
          ask: 'Why might one path in a tree be shorter than another?',
          choices: [
            'One answer already settles the prediction there',
            'The tree ran out of questions',
            'Short paths are always wrong',
          ],
          answer: 0,
          why: 'Once every example on a branch belongs to one leaf, there is nothing left to ask.',
        },
      ],
      sources: [TREES, SKLEARN],
    },
    {
      n: 3,
      title: 'Deeper trees',
      line: "You've been growing deeper trees.",
      terms: [
        {
          did: 'Your tree had {questions} questions, {depth} deep',
          called: 'Depth',
          means:
            'How many questions the longest path asks. Each level can double the number of leaves.',
        },
        {
          did: 'More bays needed more questions on the way',
          called: 'Model complexity',
          means:
            'Deeper trees can sort finer distinctions, but a tree grown too deep on real data learns its noise: overfitting.',
        },
      ],
      uses: [
        'Setting a maximum depth is one of the first controls when training a tree.',
        'Random forests and gradient boosting combine many trees, and are often the strongest methods for tables of data.',
      ],
      simplified:
        'Every crate here followed the rules exactly. Real data has exceptions, so a learned tree is stopped early or pruned rather than grown until every example fits.',
      questions: [
        {
          ask: 'A tree grown until it fits every training example perfectly is likely to…',
          choices: ['Overfit', 'Underfit', 'Always generalise best'],
          answer: 0,
          why: 'It learns the quirks of its examples, so it does worse on new ones.',
        },
        {
          ask: 'A tree three questions deep can have at most how many leaves?',
          choices: ['3', '6', '8'],
          answer: 2,
          why: 'Each level can double them: 2, 4, 8.',
        },
      ],
      sources: [SKLEARN, TREES],
    },
    {
      n: 4,
      title: 'Noise',
      line: "You've been finding the features that matter.",
      terms: [
        {
          did: 'You never asked about: {ignored}',
          called: 'Feature importance',
          means:
            'A score for how much a model relies on each feature. A feature a tree never uses does not shape its answers.',
        },
        {
          did: 'You sorted {right} crates right on a fast belt',
          called: 'Choosing splits',
          means:
            'Learning a tree means trying the questions and picking the one that leaves each side purest, measured by Gini impurity or entropy.',
        },
      ],
      uses: [
        'Finding which few signals actually predict fraud among hundreds recorded.',
        'Dropping features that add nothing, so models are simpler and cheaper.',
      ],
      simplified:
        'You could see which traits the bays named. Real importances are estimated from the trained model and can mislead, so they are best read together.',
      questions: [
        {
          ask: 'How does a tree-learning algorithm choose the question at a node?',
          choices: [
            'The split that makes the groups on each side purest',
            'Alphabetically',
            'At random, always',
          ],
          answer: 0,
          why: 'It measures impurity, such as Gini, on each side and keeps the split that lowers it most.',
        },
        {
          ask: 'A feature appears in no node of a tree. What does it change in the tree’s predictions?',
          choices: ['Nothing', 'Everything', 'Only the leaves'],
          answer: 0,
          why: 'A tree only looks at the features its questions ask about.',
        },
      ],
      sources: [IMPORTANCE, SKLEARN],
    },
  ],
};
