import type { Field, Source } from './types';

const LLM_INTRO: Source = {
  title: 'Google Machine Learning Crash Course: introduction to large language models',
  url: 'https://developers.google.com/machine-learning/crash-course/llm/index',
};
const CONTEXT_WINDOWS: Source = {
  title: 'Claude documentation: context windows',
  url: 'https://platform.claude.com/docs/en/build-with-claude/context-windows',
};
const GENERATE: Source = {
  title: 'Hugging Face: how to generate text, with greedy search, sampling and temperature',
  url: 'https://huggingface.co/blog/how-to-generate',
};
const TOKENIZERS: Source = {
  title: 'Hugging Face Transformers: summary of the tokenizers',
  url: 'https://huggingface.co/docs/transformers/tokenizer_summary',
};

/**
 * What Parrot School teaches. The {placeholders} in `did` come from the level that ends the
 * chapter: reads (cards read), lines (lines Pip had heard by the end), factTemp and songTemp (the
 * temperatures set in the tune level) and newWord (the word Pip built from pieces).
 */
export const PARROT_FIELD: Field = {
  gameId: 'parrot',
  name: 'How language models write',
  summary:
    'Across four chapters you trained a language model, widened its context window, set its temperature and fed it tokens. Every chatbot writes this way, one likely piece of a word at a time, at a vastly larger scale.',
  chapters: [
    {
      n: 1,
      title: 'Heard it before',
      line: "You've been training a language model.",
      terms: [
        {
          did: 'Pip said, word by word, what most often came next',
          called: 'Next-word prediction',
          means:
            'A language model writes one piece at a time. Each time it works out how likely every possible next piece is, then picks one.',
        },
        {
          did: 'You read Pip {reads} cards to change what it would say',
          called: 'Training data',
          means:
            'A model only knows the patterns in the text it learned from. Change the text and you change what it writes.',
        },
        {
          did: 'Pip only ever looked back one word',
          called: 'An n-gram model',
          means:
            'The oldest kind of language model: counts of which words follow which. It makes many mistakes because it sees so little context.',
        },
      ],
      uses: [
        'Your phone keyboard suggesting the next word.',
        'Chatbots such as Claude, which predict the next piece of text in the same spirit, with neural networks trained on vast amounts of writing.',
      ],
      simplified:
        'Pip counted pairs of words. A chatbot learns patterns across whole pages with a neural network instead of counting, but it still writes by predicting what comes next.',
      questions: [
        {
          ask: 'A chatbot is writing an answer. What is it doing at each step?',
          choices: [
            'Looking the answer up in a database',
            'Picking a likely next piece of text, given everything before it',
            'Copying a sentence it learned by heart',
          ],
          answer: 1,
          why: 'It predicts how likely each next piece is and picks one, then does it again, as Pip did word by word.',
        },
        {
          ask: "Pip has heard 'pip wants a cracker' twice and 'pip wants a nap' once. Taking the favourite, what does it say after 'a'?",
          choices: ['cracker', 'nap', 'It can’t decide'],
          answer: 0,
          why: 'Cracker came next twice and nap once, so cracker is the favourite.',
        },
      ],
      sources: [LLM_INTRO],
    },
    {
      n: 2,
      title: 'Two words back',
      line: "You've been widening a model's context window.",
      terms: [
        {
          did: "With one word to go on, Pip couldn't tell which 'the' or 'is' it was on",
          called: 'Context',
          means:
            'The text around a word that tells you what it means and what should follow. Too little context and a model guesses wrong.',
        },
        {
          did: 'Remembering two words back told them apart',
          called: 'The context window',
          means:
            'All the text a model can draw on while it writes, like a working memory. Many models today can take in far more than a whole book.',
        },
      ],
      uses: [
        'Pasting a long report into a chatbot and asking about it: the report has to fit in its context window.',
        'Keeping prompts tidy: models get less accurate as the window fills up, so what you put in matters as much as how much.',
      ],
      simplified:
        'Pip looked back exactly two words. Modern models look back over the whole window at once and learn which earlier words matter most.',
      questions: [
        {
          ask: "With one word of memory, why can't Pip say 'the cat saw the bird'?",
          choices: [
            "After 'the' it would have to pick both cat and bird",
            "It never heard the word 'bird'",
            'The line is too long for it',
          ],
          answer: 0,
          why: "Looking back one word, both 'the's look the same, so Pip gives the same answer after each.",
        },
        {
          ask: 'You give a chatbot a document far longer than its context window. What happens?',
          choices: [
            'It reads all of it, just more slowly',
            'Not all of it fits, so some is cut or left out',
            'It learns the document for good',
          ],
          answer: 1,
          why: 'The window is a fixed size. Whatever doesn’t fit isn’t there for the model to draw on.',
        },
      ],
      sources: [CONTEXT_WINDOWS, LLM_INTRO],
    },
    {
      n: 3,
      title: 'Rolling the dice',
      line: "You've been setting a model's temperature.",
      terms: [
        {
          did: 'Pip rolled the dice by the odds instead of always taking the favourite',
          called: 'Sampling',
          means:
            'Picking the next word at random, weighted by how likely each one is. It’s why the same question can get different answers.',
        },
        {
          did: 'You kept Pip at {factTemp} for the sum and {songTemp} for the song',
          called: 'Temperature',
          means:
            'A setting that sharpens the odds when low, so the favourite nearly always wins, and evens them out when high.',
        },
        {
          did: 'Cool, Pip got facts right; warm, it made up new lines',
          called: 'Accuracy against variety',
          means:
            'At temperature 0 a model is greedy: always the favourite, often repetitive. Higher brings variety and more risk of nonsense.',
        },
      ],
      uses: [
        'Running a model cool for answers that should be the same every time, like data extraction.',
        'Running it warmer to brainstorm names, ideas or stories.',
      ],
      simplified:
        'Real chatbots also drop the least likely words before rolling (top-p sampling), which keeps a warm model from wandering into nonsense.',
      questions: [
        {
          ask: 'You want a chatbot to suggest ten very different names for a café. Which temperature?',
          choices: ['Low', 'High', 'It makes no difference'],
          answer: 1,
          why: 'A higher temperature evens out the odds, so less obvious words get picked more often.',
        },
        {
          ask: 'Why can a chatbot answer the same question in two different ways?',
          choices: [
            'It rolls for each next word by the odds',
            'It changes its mind about the facts',
            'Someone edits it in between',
          ],
          answer: 0,
          why: 'With sampling, each word is a weighted roll, so two runs can take different turns.',
        },
      ],
      sources: [GENERATE],
    },
    {
      n: 4,
      title: 'Pieces of words',
      line: "You've been working with tokens.",
      terms: [
        {
          did: "Pip heard 'unlock' as 'un' and 'lock'",
          called: 'Tokens',
          means:
            'The units a model reads and writes: common words whole, and rarer words in pieces. In English one token is about three quarters of a word.',
        },
        {
          did: "Pip said '{newWord}', a word it never heard whole",
          called: 'Subword tokenization',
          means:
            'Splitting words into reusable pieces lets a model handle words it never saw, built from pieces it knows.',
        },
      ],
      uses: [
        'Chatbot prices and limits are counted in tokens, so 400 tokens is roughly 300 English words.',
        'Languages that build long words from many parts are handled piece by piece.',
      ],
      simplified:
        'Real tokenizers learn their pieces from data, by joining the pairs of characters that most often appear together (byte pair encoding), until they have tens of thousands of pieces.',
      questions: [
        {
          ask: 'Chatbot limits are often counted in tokens. What is a token?',
          choices: ['A whole sentence', 'A word or a piece of one', 'A single letter'],
          answer: 1,
          why: 'Common words are one token each; rarer words are split into a few.',
        },
        {
          ask: 'How can a model write a word it never saw in its training text?',
          choices: [
            'It can’t, ever',
            'By joining word pieces it has seen elsewhere',
            'By looking it up online',
          ],
          answer: 1,
          why: "Pieces like 'un', 'lock' and 'able' combine into words the model never met whole.",
        },
      ],
      sources: [TOKENIZERS, LLM_INTRO],
    },
  ],
};
