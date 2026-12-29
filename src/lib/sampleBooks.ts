import { Book, SavedWord } from '../types';

function countWords(chapters: { paragraphs: string[] }[]): number {
  let count = 0;
  for (const ch of chapters) {
    for (const p of ch.paragraphs) {
      count += p.trim().split(/\s+/).filter(Boolean).length;
    }
  }
  return count;
}

const sherlockChapters = [
  {
    id: 'sh-ch-1',
    title: 'Chapter I. A Scandal in Bohemia',
    paragraphs: [
      'To Sherlock Holmes she is always the woman. I have seldom heard him mention her under any other name. In his eyes she eclipses and predominates the whole of her sex. It was not that he felt any emotion akin to love for Irene Adler. All emotions, and that one particularly, were abhorrent to his cold, precise but admirably balanced mind.',
      'He was, I take it, the most perfect reasoning and observing machine that the world has seen, but as a lover he would have placed himself in a false position. He never spoke of the softer passions, save with a gibe and a sneer. They were admirable things for the observer — excellent for drawing the veil from motives and actions.',
      'But for the trained reasoner to admit such intrusions into his own delicate and finely adjusted temperament was to introduce a distracting factor which might throw a doubt upon all his mental results. Grit in a sensitive instrument, or a crack in one of his own high-power lenses, would not be more disturbing than a strong emotion in a nature such as his.',
      'I had seen little of Holmes lately. My marriage had drifted us away from each other. My own complete happiness, and the home-centred interests which rise up around the man who first finds himself master of his own establishment, were sufficient to absorb all my attention, while Holmes, who loathed every form of society with his whole Bohemian soul, remained in our lodgings in Baker Street, buried among his old books.',
    ],
  },
  {
    id: 'sh-ch-2',
    title: 'Chapter II. The Evening Visitor',
    paragraphs: [
      'One night — it was on the twentieth of March, 1888 — I was returning from a journey to a patient, for I had now returned to civil practice, when my way led me through Baker Street. As I passed the well-remembered door, which must always be associated in my mind with my wooing, and with the dark incidents of the Study in Scarlet, I was seized with a keen desire to see Holmes again, and to know how he was employing his extraordinary powers.',
      'His rooms were brilliantly lit, and, even as I looked up, I saw his tall, spare figure pass twice in a dark silhouette against the blind. He was pacing the room swiftly, eagerly, with his head sunk upon his chest and his hands clasped behind him. To me, who knew his every mood and habit, his attitude and manner told their own story. He was at work again.',
      'I rang the bell and was shown up to the chamber which had formerly been in part my own. His manner was not effusive. It seldom was; but he was glad, I think, to see me. With hardly a word spoken, but with a kindly eye, he waved me to an armchair, threw across his case of cigars, and indicated a spirit case and a gasogene in the corner.',
      '“Wedlock suits you,” he remarked. “I think, Watson, that you have put on seven and a half pounds since I saw you.” He smiled quietly as a distant carriage rattled past the street lamp outside in the fog.',
    ],
  },
  {
    id: 'sh-ch-3',
    title: 'Chapter III. The Curious Letter',
    paragraphs: [
      'A curious letter lay upon the table beside a small brass lamp. The envelope was thick and heavy, written in a bold, slightly slanted hand. Holmes picked it up carefully, studying the paper against the bright light of the window before turning to me with a faint whisper of amusement.',
      '“Observe the texture of the paper,” he said. “It was not woven in London. Every detail leaves a trace for the patient observer, and every mystery yields once the small facts are arranged in calm, logical order.”',
      'Outside, a gentle rain swept across the quiet avenue, and the warm glow of the fireplace filled the room with shadow and light. For a long moment neither of us spoke; there was only the slow ticking of the clock and the soft echo of footsteps fading into the night mist.',
    ],
  },
];

const aliceChapters = [
  {
    id: 'al-ch-1',
    title: 'Chapter I. Down the Rabbit-Hole',
    paragraphs: [
      'Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it, “and what is the use of a book,” thought Alice, “without pictures or conversations?”',
      'So she was considering in her own mind (as well as she could, for the hot day made her feel very sleepy and stupid), whether the pleasure of making a daisy-chain would be worth the trouble of getting up and picking the daisies, when suddenly a White Rabbit with pink eyes ran close by her.',
      'There was nothing so very remarkable in that; nor did Alice think it so very much out of the way to hear the Rabbit say to itself, “Oh dear! Oh dear! I shall be late!” But when the Rabbit actually took a watch out of its waistcoat-pocket, and looked at it, and then hurried on, Alice started to her feet, for it flashed across her mind that she had never before seen a rabbit with either a waistcoat-pocket, or a watch to take out of it.',
      'Burning with curiosity, she ran across the field after it, and fortunately was just in time to see it pop down a large rabbit-hole under the hedge. In another moment down went Alice after it, never once considering how in the world she was to get out again.',
    ],
  },
  {
    id: 'al-ch-2',
    title: 'Chapter II. The Long Fall',
    paragraphs: [
      'Either the well was very deep, or she fell very slowly, for she had plenty of time as she went down to look about her and to wonder what was going to happen next. First, she tried to look down and make out what she was coming to, but it was too dark to see anything; then she looked at the sides of the well, and noticed that they were filled with cupboards and book-shelves.',
      'Here and there she saw maps and pictures hung upon pegs. She took down a jar from one of the shelves as she passed; it was labelled orange marmalade, but to her great disappointment it was empty. She did not like to drop the jar for fear of killing somebody, so managed to put it into one of the cupboards as she fell past it.',
      'Down, down, down. Would the fall never come to an end? She began to imagine a wonderful garden behind a small glass door, bright with sunshine, cool water, and quiet green leaves swaying gently in the afternoon wind.',
    ],
  },
];

const gatsbyChapters = [
  {
    id: 'gg-ch-1',
    title: 'Chapter I. In My Younger Years',
    paragraphs: [
      'In my younger and more vulnerable years my father gave me some advice that I have been turning over in my mind ever since. “Whenever you feel like criticizing anyone,” he told me, “just remember that all the people in this world have not had the advantages that you have had.”',
      'He did not say any more, but we have always been unusually communicative in a reserved way, and I understood that he meant a great deal more than that. In consequence, I am inclined to reserve all judgments, a habit that has opened up many curious natures to me and also made me the victim of not a few veteran bores.',
      'Reserving judgments is a matter of infinite hope. I am still a little afraid of missing something if I forget that, as my father snobbishly suggested, and I snobbishly repeat, a sense of the fundamental decencies is parcelled out unequally at birth.',
    ],
  },
  {
    id: 'gg-ch-2',
    title: 'Chapter II. The Green Light',
    paragraphs: [
      'The bay was quiet at twilight, and the calm water reflected a soft horizon of midnight blue. Across the narrow stretch of river stood a wealthy mansion with warm music drifting over the wide green lawn into the evening air.',
      'From the end of the wooden pier, a single distant green lantern burned clearly in the shadow of the night. It seemed close enough to touch, yet unreachable as a bright star — a silent promise of the future suspended between memory and dream.',
      'I stood alone for a long while listening to the gentle wind and watching the sparkling lights shimmer across the dock. Somewhere beyond the mist, the summer evening carried the faint laughter of a party just beginning.',
    ],
  },
];

export const SAMPLE_BOOKS: Book[] = [
  {
    id: 'sample-sherlock',
    title: 'The Adventures of Sherlock Holmes',
    author: 'Arthur Conan Doyle',
    format: 'EPUB',
    language: 'en',
    coverUrl: '/src/assets/images/cover_sherlock_1798548754484.jpg',
    coverAccent: '#253245',
    chapters: sherlockChapters,
    addedAt: Date.now() - 86400000 * 6,
    lastReadAt: Date.now() - 3600000 * 2,
    currentChapterIndex: 0,
    currentParagraphIndex: 0,
    progress: 14,
    isSample: true,
    wordCount: countWords(sherlockChapters),
  },
  {
    id: 'sample-alice',
    title: "Alice's Adventures in Wonderland",
    author: 'Lewis Carroll',
    format: 'FB2',
    language: 'en',
    coverUrl: '/src/assets/images/cover_alice_1798548755388.jpg',
    coverAccent: '#56684f',
    chapters: aliceChapters,
    addedAt: Date.now() - 86400000 * 4,
    lastReadAt: Date.now() - 86400000,
    currentChapterIndex: 0,
    currentParagraphIndex: 0,
    progress: 0,
    isSample: true,
    wordCount: countWords(aliceChapters),
  },
  {
    id: 'sample-gatsby',
    title: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    format: 'EPUB',
    language: 'en',
    coverUrl: '/src/assets/images/cover_gatsby_1798548755309.jpg',
    coverAccent: '#13313d',
    chapters: gatsbyChapters,
    addedAt: Date.now() - 86400000 * 2,
    lastReadAt: Date.now() - 86400000 * 3,
    currentChapterIndex: 0,
    currentParagraphIndex: 0,
    progress: 0,
    isSample: true,
    wordCount: countWords(gatsbyChapters),
  },
];

export const INITIAL_SAVED_WORDS: SavedWord[] = [
  {
    id: 'seed-seldom',
    word: 'seldom',
    lemma: 'seldom',
    translation: 'редко',
    transcription: '/ˈseldəm/',
    partOfSpeech: 'наречие',
    contextualMeaning: 'Указывает на очень редкое событие в книжной и спокойной речи.',
    alternatives: ['изредка', 'нечасто'],
    contextSentence: 'I have seldom heard him mention her under any other name.',
    bookId: 'sample-sherlock',
    bookTitle: 'The Adventures of Sherlock Holmes',
    sourceLang: 'en',
    targetLang: 'ru',
    createdAt: Date.now() - 86400000 * 2,
    repetition: 0,
    interval: 0,
    easeFactor: 2.5,
    nextReviewAt: Date.now() - 1000,
  },
  {
    id: 'seed-abhorrent',
    word: 'abhorrent',
    lemma: 'abhorrent',
    translation: 'отвратительный',
    transcription: '/əbˈhɒrənt/',
    partOfSpeech: 'прилагательное',
    contextualMeaning: 'В контексте книги — глубоко чуждый, неприемлемый для склада ума Холмса.',
    alternatives: ['неприемлемый', 'чуждый'],
    contextSentence: 'All emotions, and that one particularly, were abhorrent to his cold, precise mind.',
    bookId: 'sample-sherlock',
    bookTitle: 'The Adventures of Sherlock Holmes',
    sourceLang: 'en',
    targetLang: 'ru',
    createdAt: Date.now() - 86400000 * 3,
    repetition: 1,
    interval: 1,
    easeFactor: 2.5,
    nextReviewAt: Date.now() - 500,
    lastReviewedAt: Date.now() - 86400000,
  },
  {
    id: 'seed-curiosity',
    word: 'curiosity',
    lemma: 'curiosity',
    translation: 'любопытство',
    transcription: '/ˌkjʊəriˈɒsəti/',
    partOfSpeech: 'существительное',
    alternatives: ['диковинка', 'интерес'],
    contextSentence: 'Burning with curiosity, she ran across the field after it.',
    bookId: 'sample-alice',
    bookTitle: "Alice's Adventures in Wonderland",
    sourceLang: 'en',
    targetLang: 'ru',
    createdAt: Date.now() - 86400000,
    repetition: 0,
    interval: 0,
    easeFactor: 2.5,
    nextReviewAt: Date.now() - 2000,
  },
  {
    id: 'seed-vulnerable',
    word: 'vulnerable',
    lemma: 'vulnerable',
    translation: 'уязвимый',
    transcription: '/ˈvʌlnərəbəl/',
    partOfSpeech: 'прилагательное',
    contextualMeaning: 'В юные годы — впечатлительный, открытый влиянию.',
    alternatives: ['впечатлительный', 'восприимчивый'],
    contextSentence: 'In my younger and more vulnerable years my father gave me some advice.',
    bookId: 'sample-gatsby',
    bookTitle: 'The Great Gatsby',
    sourceLang: 'en',
    targetLang: 'ru',
    createdAt: Date.now() - 86400000 * 5,
    repetition: 3,
    interval: 16,
    easeFactor: 2.6,
    nextReviewAt: Date.now() + 86400000 * 12,
    lastReviewedAt: Date.now() - 86400000 * 4,
  },
];
