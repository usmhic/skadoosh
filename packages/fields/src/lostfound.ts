import type { Field, Source } from './types';

const EMBEDDING_SPACE: Source = {
  title: 'Google Machine Learning Crash Course: embedding space',
  url: 'https://developers.google.com/machine-learning/crash-course/embeddings/embedding-space',
};
const ANALOGIES: Source = {
  title:
    'Mikolov, Yih and Zweig (2013): linguistic regularities in continuous space word representations',
  url: 'https://aclanthology.org/N13-1090.pdf',
};
const VECTOR_SEARCH: Source = {
  title: 'Microsoft Learn: relevance in vector search',
  url: 'https://learn.microsoft.com/en-us/azure/search/vector-search-ranking',
};
const RAG: Source = {
  title: 'Anthropic: introducing contextual retrieval',
  url: 'https://anthropic.com/news/contextual-retrieval',
};

/**
 * What Lost & Found teaches. The {placeholders} in `did` come from the lesson that ends the
 * chapter: query and target (chapter 1), start, path and target (chapter 2), request and k
 * (chapter 3), question and k (chapter 4).
 */
export const LOSTFOUND_FIELD: Field = {
  gameId: 'lostfound',
  name: 'How AI finds meaning',
  summary:
    'Across four chapters you placed things by meaning, walked directions that mean something, searched for the nearest and fed the right notes to an assistant. That is how AI search, recommendations and chatbots that read your documents work.',
  chapters: [
    {
      n: 1,
      title: 'Near means alike',
      line: "You've been making embeddings.",
      terms: [
        {
          did: "You shelved '{query}' by what it is like, next to '{target}'",
          called: 'An embedding',
          means:
            'A list of numbers that places a word, picture or document as a point, so that alike things sit close together.',
        },
        {
          did: 'The office found things by how near they were, not by their names',
          called: 'Similarity as distance',
          means:
            'The closer two points are, the more alike their meanings. A search engine can measure that with plain arithmetic.',
        },
      ],
      uses: [
        'Searching photos for “beach” and finding ones never labelled beach.',
        'Shops showing things similar to what you looked at.',
      ],
      simplified:
        'The office floor has two directions. Real embeddings have hundreds, and no single one means something as tidy as “sweetness”.',
      questions: [
        {
          ask: "In an embedding, where would 'puppy' most likely sit?",
          choices: ["Near 'dog'", "Near 'pizza'", 'Anywhere: position means nothing'],
          answer: 0,
          why: 'Things that are alike in meaning end up close together; that is what an embedding is for.',
        },
        {
          ask: 'How does a search with embeddings decide two things are alike?',
          choices: [
            'They share the same letters',
            'Their points are close together',
            'Someone labelled them as alike',
          ],
          answer: 1,
          why: 'Distance between points stands for difference in meaning, so near means alike.',
        },
      ],
      sources: [EMBEDDING_SPACE],
    },
    {
      n: 2,
      title: 'Directions mean something',
      line: "You've been doing arithmetic with meaning.",
      terms: [
        {
          did: 'From {start}, walking {path} took you to {target}',
          called: 'Vector arithmetic',
          means:
            'Adding the step between two words to a third. In real word embeddings, king − man + woman lands very near queen.',
        },
        {
          did: 'The same step turned grown-ups young, or he into she, wherever you took it',
          called: 'Consistent directions',
          means:
            'A relationship such as male to female is roughly the same direction across many word pairs.',
        },
      ],
      uses: [
        'Finding words in a relationship: country to capital, singular to plural.',
        'Spotting bias: when a direction like he to she also lines up with job titles, the data carried a stereotype.',
      ],
      simplified:
        'The office map was laid out so every step is exact. Real embeddings only roughly line up, so the nearest word is usually, not always, the right one.',
      questions: [
        {
          ask: 'king − man + woman lands nearest to which word?',
          choices: ['queen', 'prince', 'man'],
          answer: 0,
          why: 'Taking away man and adding woman moves along the he-to-she direction, from king to queen.',
        },
        {
          ask: 'If cat to kitten is a step on the map, where does the same step from dog land?',
          choices: ['Near puppy', 'Near cat', 'Near king'],
          answer: 0,
          why: 'The step means grown-up to young, so it takes dog to puppy.',
        },
      ],
      sources: [ANALOGIES, EMBEDDING_SPACE],
    },
    {
      n: 3,
      title: 'How many to fetch',
      line: "You've been running a vector search.",
      terms: [
        {
          did: "You put the lamp down for '{request}' and brought back the {k} nearest",
          called: 'k nearest neighbours',
          means:
            'The search turns the request into a point and returns the k closest things. Choosing k is part of the job.',
        },
        {
          did: 'Too few missed things; too many dragged in neighbours that only looked alike',
          called: 'Precision and recall',
          means:
            'Recall is how much of what you wanted came back; precision is how much of what came back you wanted. Raising k trades one for the other.',
        },
      ],
      uses: [
        'Search boxes that understand what you meant, not just the words you typed.',
        'Vector databases, which store embeddings and find the nearest ones fast.',
      ],
      simplified:
        'Real searches compare millions of points, usually with a quick approximate method, and often measure closeness by angle (cosine) rather than straight distance.',
      questions: [
        {
          ask: 'You raise k from 3 to 10. What usually happens?',
          choices: [
            'More of what you wanted comes back, with more you didn’t',
            'Fewer results come back',
            'Exactly the same results',
          ],
          answer: 0,
          why: 'A bigger k reaches further out: better recall, worse precision.',
        },
        {
          ask: "A search for 'pets' brings back 'wolf'. What went wrong?",
          choices: [
            'Wolf sits near dog in meaning, so it came back as a neighbour',
            'The search can’t read',
            'Wolf is a pet',
          ],
          answer: 0,
          why: 'Nearness is about meaning in general. Something alike but not what you asked for can still be close.',
        },
      ],
      sources: [VECTOR_SEARCH, EMBEDDING_SPACE],
    },
    {
      n: 4,
      title: 'Look it up first',
      line: "You've been building retrieval-augmented generation.",
      terms: [
        {
          did: "For '{question}' you fetched {k} notes for the clerk to read",
          called: 'Retrieval-augmented generation (RAG)',
          means:
            'Before a chatbot answers, the system finds the most relevant passages and adds them to its prompt, so it answers from them.',
        },
        {
          did: 'With the note missing, the clerk made an answer up',
          called: 'Hallucination',
          means:
            'A confident answer with nothing behind it. Fetching the right passages is one of the best defences.',
        },
        {
          did: 'An old or nearby note gave a wrong answer',
          called: 'Retrieval quality',
          means:
            'The answer can only be as good as what was fetched. Better retrieval means better answers.',
        },
      ],
      uses: [
        'Company chatbots that answer from the company’s own help pages.',
        'Assistants that answer questions about files you upload.',
      ],
      simplified:
        'Real systems split documents into chunks, often mix meaning-based search with plain keyword search, and fetch more than a handful of chunks at a time.',
      questions: [
        {
          ask: 'Why does a chatbot built on RAG fetch passages before it answers?',
          choices: [
            'To answer from information it was never trained on',
            'To make the answer longer',
            'To check its spelling',
          ],
          answer: 0,
          why: 'Retrieval adds relevant facts, such as a company’s own policies, to the prompt.',
        },
        {
          ask: 'A RAG chatbot answers with an outdated price. What is the likeliest cause?',
          choices: [
            'It fetched an old page that sat close in meaning',
            'It can’t do arithmetic',
            'The question was too short',
          ],
          answer: 0,
          why: 'An old page about the same thing sits near the new one, and the answer follows whatever was fetched.',
        },
      ],
      sources: [RAG, VECTOR_SEARCH],
    },
  ],
};
