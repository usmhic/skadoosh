import type { Field, Source } from "./types";

const LINEAR: Source = {
  title: "Stanford CS221: linear classification",
  url: "https://stanford-cs221.github.io/autumn2023-extra/modules/machine-learning/linear-classification.pdf",
};
const OVERFITTING: Source = {
  title: "Google Machine Learning Crash Course: overfitting",
  url: "https://developers.google.com/machine-learning/crash-course/overfitting/overfitting",
};
const BIAS_VARIANCE: Source = {
  title: "MLU-Explain: the bias-variance tradeoff",
  url: "https://mlu-explain.github.io/bias-variance",
};
const SAMPLING: Source = {
  title: "Introduction to Statistics, chapter 6: sampling distributions",
  url: "https://pressbooks.palomar.edu/introtostats/?p=185",
};

/**
 * What Night Flock teaches. The {placeholders} in `did` come from the run that ends the chapter:
 * dayRight, dayOf, held, night, lost, posts, seenFirst, lanterns.
 */
export const FLOCK_FIELD: Field = {
  gameId: "flock",
  name: "Statistical machine learning",
  summary:
    "Across four chapters you trained a classifier, watched it overfit, traded bias against variance and saw why more data helps. These are the foundations of statistical machine learning.",
  chapters: [
    {
      n: 1,
      title: "Straight fences",
      line: "You've been training a classifier.",
      terms: [
        {
          did: "You split {dayOf} sheep with one straight fence",
          called: "A linear classifier",
          means:
            "A rule that sorts things into two groups by which side of a straight line they fall on. The line is its decision boundary.",
        },
        {
          did: "Where each sheep stood, across and down",
          called: "Features",
          means:
            "The numbers a model sorts by. Here there were two; real models often use hundreds.",
        },
        {
          did: "The day flock placed the fence and the night flock judged it",
          called: "Training data and test data",
          means:
            "A model learns from one set of examples and is scored on new ones it has never seen.",
        },
      ],
      uses: [
        "A spam filter sorting mail into spam and not spam.",
        "A bank flagging a card payment as usual or unusual.",
      ],
      simplified:
        "With two features the boundary is a line you can draw. With more features the same idea works in more dimensions, where it can't be drawn.",
      questions: [
        {
          ask: "A model learns to sort e-mails into spam and not spam. Which e-mails should it be scored on?",
          choices: [
            "The ones it learned from",
            "New ones it has never seen",
            "Only the spam ones",
          ],
          answer: 1,
          why: "Scoring on the examples it learned from only shows it can remember them. New examples show whether it learned the pattern, as the night flock did.",
        },
        {
          ask: "In Night Flock, what was the fence?",
          choices: ["The training data", "The decision boundary", "A feature"],
          answer: 1,
          why: "The fence is where the classifier's answer changes from one group to the other: its decision boundary.",
        },
      ],
      sources: [LINEAR, OVERFITTING],
    },
    {
      n: 2,
      title: "Wanderers",
      line: "You've been fighting overfitting.",
      terms: [
        {
          did: "By day your fence put {dayRight} of {dayOf} sheep on the right side",
          called: "Training accuracy",
          means:
            "How well a model fits the examples it learned from. It flatters, because the model has already seen them.",
        },
        {
          did: "At night it held {held} of {night}",
          called: "Test accuracy",
          means:
            "How well it does on new examples. This is the number that matters.",
        },
        {
          did: "Even the true edge would have lost {lost} sheep that night",
          called: "Irreducible error",
          means:
            "Mistakes that come from noise in the data, here the sheep that wandered. No model can remove them, so chasing them only hurts.",
        },
      ],
      uses: [
        "Memorising past exam papers word for word, then meeting new questions.",
        "A sales forecast fitted to every odd day of last year predicting next year badly.",
      ],
      simplified:
        "Here the wanderers were purely random. In real data, odd points are sometimes a real pattern, and telling the two apart is part of the work.",
      questions: [
        {
          ask: "A model scores 99% on its training data and 70% on new data. What has most likely happened?",
          choices: [
            "It overfitted the training data",
            "It needs a more complex model",
            "It is working well",
          ],
          answer: 0,
          why: "A big gap between training and test scores is the classic sign of overfitting: the model learned the noise along with the pattern.",
        },
        {
          ask: "Why can't any fence hold every night sheep when some sheep wander?",
          choices: [
            "The fence has too few posts",
            "Some sheep are on the wrong side by chance",
            "The night is too dark",
          ],
          answer: 1,
          why: "Wanderers are noise. The mistakes they cause are irreducible error, which no model can remove.",
        },
      ],
      sources: [OVERFITTING, BIAS_VARIANCE],
    },
    {
      n: 3,
      title: "Curved meadows",
      line: "You've been trading bias against variance.",
      terms: [
        {
          did: "A straight fence couldn't follow a curved edge",
          called: "Underfitting, or high bias",
          means:
            "A model too simple for the pattern makes the same kind of mistake whatever data it sees.",
        },
        {
          did: "Too many posts bend round stray sheep",
          called: "Overfitting, or high variance",
          means:
            "A model so flexible it bends to the noise, so its answer changes a lot from one sample to the next.",
        },
        {
          did: "Your last fence used {posts} posts",
          called: "Model complexity",
          means:
            "How flexible a model is. The best amount is just enough to follow the real pattern.",
        },
      ],
      uses: [
        "Choosing how many branches a decision tree may grow.",
        "Choosing how wiggly a curve to fit through measurements.",
      ],
      simplified:
        "Posts stand in for a model's parameters. Real models can have millions, and they keep complexity in check in other ways too.",
      questions: [
        {
          ask: "A model misses an obvious curve, on its training data and new data alike. Which change fits best?",
          choices: [
            "A more flexible model",
            "Less training data",
            "A simpler model",
          ],
          answer: 0,
          why: "Doing badly on both is underfitting, or high bias. The model needs more flexibility to follow the pattern.",
        },
        {
          ask: "More posts always mean more night sheep held. True or false?",
          choices: ["True", "False"],
          answer: 1,
          why: "Once the fence follows the real edge, extra posts only chase noise. The day count can keep rising while the night count falls.",
        },
      ],
      sources: [BIAS_VARIANCE, OVERFITTING],
    },
    {
      n: 4,
      title: "Fog",
      line: "You've been learning why more data helps.",
      terms: [
        {
          did: "In the fog you started with only {seenFirst} sheep",
          called: "A small sample",
          means:
            "A few examples can be shaped by chance, so a model trained on them can learn the wrong edge.",
        },
        {
          did: "Your fence moved as each lantern showed more",
          called: "Sampling variability",
          means:
            "Small samples differ a lot from one to the next. Bigger ones settle down, so what they suggest varies less.",
        },
        {
          did: "You lit {lanterns} lanterns",
          called: "Collecting more data",
          means:
            "Often the surest way to a better model, though it costs something, as each lantern did here.",
        },
      ],
      uses: [
        "Polls ask about a thousand people, not ten, so the result doesn't swing with who happened to answer.",
        "An app's star rating after 5 reviews swings far more than after 500.",
      ],
      simplified:
        "Every lantern sheep came from the same meadow. Real new data can come from a world that has changed, which is called distribution shift.",
      questions: [
        {
          ask: "Two polls ask 20 and 2,000 people the same question. If each were repeated, which result would swing more?",
          choices: [
            "The poll of 20",
            "The poll of 2,000",
            "They would swing the same",
          ],
          answer: 0,
          why: "Larger samples have smaller standard errors, so the big poll's result changes less from one repeat to the next.",
        },
        {
          ask: "A model trained on 15 examples does badly on new ones. Which is most likely to help?",
          choices: [
            "More training examples",
            "Scoring it on the same 15 again",
            "Fewer features",
          ],
          answer: 0,
          why: "With so few examples, chance shapes what the model learns. More examples are the most direct fix.",
        },
      ],
      sources: [SAMPLING, BIAS_VARIANCE],
    },
  ],
};
