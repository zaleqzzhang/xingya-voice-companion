import { ENGLISH_SCENES } from '../data/content';
import { cleanReply, safetyReply } from './safety';

export interface EnglishReply {
  text: string;
  translation: string;
  tip?: string;
  suggestions: string[];
}

export function normalizeEnglish(text: string): string {
  return text.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function englishFeedback(input: string): string | undefined {
  const normalized = normalizeEnglish(input);
  if (/\bi likes\b/.test(normalized)) return '小小调整：I like…，不是 I likes。再试着说一次吧！';
  if (/\bhe like\b/.test(normalized)) return '小小调整：He likes…，he 后面的动词常加 s。你已经表达得很清楚啦！';
  if (/\bshe like\b/.test(normalized)) return '小小调整：She likes…，she 后面的动词常加 s。慢慢说就很好。';
  if (/\bi am like\b/.test(normalized)) return '表达喜好可以说 I like…，不需要 am。试着说：I like cats.';
  if (/\bmore better\b/.test(normalized)) return 'better 已经表示“更好”，前面不用 more。说 much better 就可以。';
  if (/\ba apple\b/.test(normalized)) return 'apple 以元音音素开头，前面用 an：an apple。这个小小的调整很自然！';
  return undefined;
}

export function getEnglishReply(input: string, sceneId: string): EnglishReply {
  const guarded = safetyReply(input);
  if (guarded) return { text: 'Let us keep our private information safe. You do not need to tell me your real name, school, or address.', translation: guarded, suggestions: ['Let’s talk about animals!'] };
  const normalized = normalizeEnglish(input);
  const scene = ENGLISH_SCENES.find((entry) => entry.id === sceneId) ?? ENGLISH_SCENES[0];
  const tip = englishFeedback(input);
  if (/help me introduce|greetings/.test(normalized)) {
    return {
      text: 'Hello! You can say: You can call me Little Star. I like drawing. Nice to meet you! Your turn: tell me one hobby.',
      translation: '你好！你可以说：你可以叫我小星星。我喜欢画画。很高兴认识你！轮到你啦：告诉我一个爱好。',
      suggestions: ['I like drawing.', 'I like reading.', 'Nice to meet you!'],
      tip,
    };
  }
  if (/order ice cream|ice cream/.test(normalized) && !/chocolate|vanilla|strawberry|scoop/.test(normalized)) {
    return {
      text: scene.id === 'ice-cream' ? scene.opening : 'Welcome to the ice cream shop! What flavor would you like: vanilla, chocolate, or strawberry?',
      translation: '欢迎来到冰淇淋店！你想要什么口味：香草、巧克力，还是草莓？',
      suggestions: ['Chocolate, please.', 'Vanilla, please.', 'One scoop, please.'],
      tip,
    };
  }
  if (/talk about animals|favorite animal/.test(normalized) && !/cat|dog|panda|bird|rabbit|lion|tiger|elephant/.test(normalized)) {
    return {
      text: 'Great! My favorite animal is a panda. What is your favorite animal? You can say: My favorite animal is a cat.',
      translation: '好呀！我最喜欢的动物是熊猫。你最喜欢什么动物？可以说：我最喜欢的动物是猫。',
      suggestions: ['My favorite animal is a cat.', 'I like pandas.', 'I like dogs.'],
      tip,
    };
  }
  const reply = scene.replies.find((entry) => normalized.includes(entry.match));
  if (reply) return { ...reply, tip, suggestions: scene.phrases.map((phrase) => phrase.english) };
  if (/\b(cat|dog|panda|bird|rabbit|lion|tiger|elephant)\b/.test(normalized)) {
    const animal = normalized.match(/\b(cat|dog|panda|bird|rabbit|lion|tiger|elephant)\b/)![1];
    return {
      text: cleanReply(`A ${animal}! Nice choice. You can say: I like ${animal}s. Why do you like them? Try: Because they are cute.`),
      translation: '选得真好！可以说“我喜欢这种动物”。你为什么喜欢它们？试着用 Because they are cute. 来回答。',
      tip,
      suggestions: ['Because they are cute.', 'They are friendly.', 'What about you?'],
    };
  }
  if (/\b(one|two|three|1|2|3)\b.*scoop|cup|cone/.test(normalized)) {
    return { text: 'Wonderful! Here you are. Can you say: Thank you!?', translation: '太棒啦！给你。你能说一声“谢谢你”吗？', suggestions: ['Thank you!', 'Goodbye!', 'Chocolate, please.'], tip };
  }
  if (/thank|goodbye|bye/.test(normalized)) {
    return { text: 'You did a great job speaking English today! See you next time, little explorer!', translation: '你今天开口说英语做得很棒！下次见，小小探索家！', suggestions: ['Let’s talk about animals!', 'Can we practice greetings?'], tip };
  }
  if (/because|cute|friendly|fast|small|big/.test(normalized)) {
    return { text: 'That is a lovely reason! You are expressing your ideas in English. Can you add one more sentence?', translation: '这个理由很棒！你已经在用英语表达自己的想法啦。能再加一句吗？', suggestions: ['They are friendly.', 'I like them very much.', 'What about you?'], tip };
  }
  if (/i like|my favorite|drawing|reading/.test(normalized)) {
    return { text: 'Thank you for sharing! That sounds interesting. What else do you like?', translation: '谢谢你的分享！听起来很有趣。你还喜欢什么呢？', suggestions: ['I like reading.', 'I like drawing.', 'I like music.'], tip };
  }
  return {
    text: 'Let us take a small step. Try this sentence: I like animals. You can change animals to something you like.',
    translation: '我们一小步一小步来。试着说：I like animals. 也可以把 animals 换成你喜欢的东西。当前离线练习支持动物、自我介绍、问候和冰淇淋场景；连接大模型后可以自由对话。',
    suggestions: ['I like animals.', 'I like drawing.', 'Let’s talk about animals!'],
    tip,
  };
}
