import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDownToLine, ArrowRight, AudioLines, Bookmark, Check, ChevronDown,
  CircleHelp, Compass, GraduationCap, Headphones, Heart, History, ImagePlus,
  Leaf, Lightbulb, LoaderCircle, MessageCircle, Mic, MicOff, MonitorDown,
  MoreHorizontal, Pause, Play, Search, Send, Settings2, ShieldCheck, Smile,
  Sparkles, Sprout, Square, Star, Sun, Telescope, Trash2, Volume2, VolumeX, X,
} from 'lucide-react';
import type { ChatMessage, InstallPromptEvent, ModeId, SavedItem, Settings as SettingsType, TopicId } from './types';
import { MODES, MODE_MAP, TOPICS } from './data/content';
import { getKnowledgeReply } from './lib/knowledge';
import { getEnglishReply } from './lib/english';
import { isAiConfigured, requestAiReply } from './lib/api';
import { safetyReply } from './lib/safety';
import { loadChats, loadProgress, loadSaved, loadSettings, recordActivity, saveChats, saveProgress, saveSaved, saveSettings } from './lib/storage';
import { VoiceEngine, type VoiceState } from './lib/voice';
import { prepareHomeworkImage } from './lib/image';
import Modal from './components/Modal';
import Settings from './components/Settings';
import InstallDialog from './components/InstallDialog';
import EnglishPractice from './components/EnglishPractice';
import HomeworkPractice from './components/HomeworkPractice';

type View = 'home' | 'chat' | 'saved' | 'growth';
type Dialog = 'settings' | 'install' | 'topic' | 'about' | 'clear' | null;

const MODE_ICONS = { explore: Compass, english: MessageCircle, homework: GraduationCap, chat: Smile };
const GRADE_LABELS = { lower: '1–2 年级', middle: '3–4 年级', upper: '5–6 年级' };

function uid(): string { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }

function initialMode(): ModeId {
  const value = new URLSearchParams(window.location.search).get('mode');
  return value && value in MODE_MAP ? value as ModeId : 'explore';
}

function greeting(mode: ModeId): ChatMessage {
  return { id: `greeting-${mode}`, role: 'assistant', content: MODE_MAP[mode].greeting, mode, source: 'greeting', audio: MODE_MAP[mode].audio, createdAt: Date.now() };
}

function App() {
  const [mode, setMode] = useState<ModeId>(initialMode);
  const [view, setView] = useState<View>('home');
  const [settings, setSettings] = useState(loadSettings);
  const [progress, setProgress] = useState(loadProgress);
  const [saved, setSaved] = useState<SavedItem[]>(loadSaved);
  const [chats, setChats] = useState<Record<ModeId, ChatMessage[]>>(() => {
    const stored = loadChats();
    for (const item of MODES) if (!stored[item.id].length) stored[item.id] = [greeting(item.id)];
    return stored;
  });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [topicId, setTopicId] = useState<TopicId>('space');
  const [input, setInput] = useState('');
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [interim, setInterim] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState('');
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [image, setImage] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [savedSearch, setSavedSearch] = useState('');
  const [breakDue, setBreakDue] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const engineRef = useRef<VoiceEngine | null>(null);
  const sendRef = useRef<(text: string, source?: 'text' | 'voice', sceneId?: string, imageData?: string | null) => Promise<void>>(async () => undefined);
  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settingsRef = useRef(settings);
  const modeRef = useRef(mode);
  const viewRef = useRef(view);
  const sendingRef = useRef(sending);
  const sessionStart = useRef(Date.now());
  settingsRef.current = settings;
  modeRef.current = mode;
  viewRef.current = view;
  sendingRef.current = sending;

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4200);
  }, []);

  useEffect(() => {
    const engine = new VoiceEngine();
    engineRef.current = engine;
    engine.onState = setVoiceState;
    engine.onInterim = setInterim;
    engine.onError = (message) => { setVoiceError(message); notify(message); };
    engine.onResult = (text) => { void sendRef.current(text, 'voice'); };
    engine.onFinished = () => {
      if (settingsRef.current.continuous && viewRef.current === 'chat' && !sendingRef.current) {
        void engine.listen(settingsRef.current, modeRef.current);
      }
    };
    return () => { engine.stop(); abortRef.current?.abort(); if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, [notify]);

  useEffect(() => { saveSettings(settings); }, [settings]);
  useEffect(() => { saveProgress(progress); }, [progress]);
  useEffect(() => { saveSaved(saved); }, [saved]);
  useEffect(() => { saveChats(chats); }, [chats]);

  useEffect(() => {
    const handleInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    const handleInstalled = () => { setInstallPrompt(null); notify('星芽已经安装到桌面啦！'); };
    const handleOnline = () => setOnline(navigator.onLine);
    window.addEventListener('beforeinstallprompt', handleInstall);
    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOnline);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOnline);
    };
  }, [notify]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (settingsRef.current.breakReminder && Date.now() - sessionStart.current >= 20 * 60 * 1000) setBreakDue(true);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) { engineRef.current?.stop(); abortRef.current?.abort(); }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (view === 'chat') chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chats, mode, view, sending, interim]);

  const changeMode = (next: ModeId, openChat = false) => {
    engineRef.current?.stop();
    abortRef.current?.abort();
    setSending(false);
    setVoiceError('');
    setMode(next);
    setInput('');
    setImage(null);
    if (openChat) setView('chat');
    setMobileNav(false);
    const url = new URL(window.location.href);
    url.searchParams.set('mode', next);
    window.history.replaceState({}, '', url);
  };

  const navigate = (next: View) => {
    engineRef.current?.stop();
    setView(next);
    setMobileNav(false);
    setVoiceError('');
  };

  const updateSettings = (patch: Partial<SettingsType>) => setSettings((current) => ({ ...current, ...patch }));

  const speak = (message: ChatMessage, force = false) => {
    if (!force && voiceState === 'speaking' && !settings.autoSpeak) { engineRef.current?.stop(); return; }
    setVoiceError('');
    void engineRef.current?.speak(message.content, settingsRef.current, message.mode, message.audio);
  };

  const sendMessage = async (raw: string, source: 'text' | 'voice' = 'text', sceneId?: string, imageData?: string | null) => {
    const text = raw.trim().slice(0, 1200);
    const attached = imageData === undefined ? image : imageData;
    if ((!text && !attached) || sendingRef.current) return;
    const currentMode = modeRef.current;
    const currentSettings = settingsRef.current;
    const question = text || '请看这张题目照片，帮我理解题意。';
    const userMessage: ChatMessage = { id: uid(), role: 'user', content: question, mode: currentMode, createdAt: Date.now(), ...(attached ? { image: attached } : {}) };
    setChats((current) => ({ ...current, [currentMode]: [...current[currentMode], userMessage].slice(-60) }));
    setInput('');
    setImage(null);
    setSending(true);
    sendingRef.current = true;
    setView('chat');
    setVoiceError('');
    engineRef.current?.stop();
    const guarded = safetyReply(question);
    let reply: ChatMessage;
    let itemId: string | undefined;
    if (guarded) {
      reply = { id: uid(), role: 'assistant', content: guarded, mode: currentMode, source: 'safety', createdAt: Date.now() };
    } else if (isAiConfigured(currentSettings.llm) && !(currentMode === 'english' && !attached && !sceneId && !/[\u4e00-\u9fff]/.test(question) && getEnglishReply(question, sceneId ?? 'animals').tip === undefined && !/let us take a small step/i.test(getEnglishReply(question, sceneId ?? 'animals').text))) {
      abortRef.current = new AbortController();
      try {
        const history = [...chats[currentMode], userMessage].slice(-10);
        const content = await requestAiReply(currentSettings.llm, currentMode, history, GRADE_LABELS[currentSettings.grade], abortRef.current.signal, attached ?? undefined);
        reply = { id: uid(), role: 'assistant', content, mode: currentMode, source: 'ai', createdAt: Date.now() };
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') { sendingRef.current = false; setSending(false); return; }
        const fallback = currentMode === 'english' ? getEnglishReply(question, sceneId ?? 'animals') : getKnowledgeReply(question, currentMode, currentSettings.grade);
        reply = { id: uid(), role: 'assistant', content: typeof fallback === 'string' ? fallback : fallback.text, mode: currentMode, source: 'curated', createdAt: Date.now(), notice: error instanceof Error ? error.message : '连接失败，已使用离线内容。', suggestions: typeof fallback === 'string' ? [] : fallback.suggestions };
      }
    } else if (currentMode === 'english') {
      const result = getEnglishReply(question, sceneId ?? 'animals');
      reply = { id: uid(), role: 'assistant', content: `${result.text}\n${result.translation}${result.tip ? `\n${result.tip}` : ''}`, mode: currentMode, source: 'curated', createdAt: Date.now(), suggestions: result.suggestions };
    } else {
      const result = getKnowledgeReply(question, currentMode, currentSettings.grade);
      reply = { id: uid(), role: 'assistant', content: result.text, mode: currentMode, source: 'curated', createdAt: Date.now(), suggestions: result.suggestions };
      if (currentMode === 'explore') itemId = TOPICS.find((topic) => question.includes(topic.id) || topic.question === question)?.id ?? (result.suggestions.length ? 'curated' : undefined);
    }
    if (attached && !isAiConfigured(currentSettings.llm)) {
      reply.content = '照片已在本机读取，但离线模式不能识别题目内容。请把题目文字打出来，或请家长连接支持图片理解的模型。我不会假装看懂照片。';
      reply.notice = '图片没有上传；当前使用离线模式。';
      reply.source = 'curated';
    }
    setChats((current) => ({ ...current, [currentMode]: [...current[currentMode], reply].slice(-60) }));
    setProgress((current) => recordActivity(current, currentMode, itemId ?? sceneId));
    setSending(false);
    sendingRef.current = false;
    if (currentSettings.autoSpeak || source === 'voice') {
      void engineRef.current?.speak(reply.content, currentSettings, currentMode);
    } else if (currentSettings.continuous) {
      void engineRef.current?.listen(currentSettings, currentMode);
    }
  };
  sendRef.current = sendMessage;

  const submit = (event: FormEvent) => { event.preventDefault(); void sendMessage(input); };

  const toggleMic = () => {
    if (voiceState === 'listening') { engineRef.current?.stopListening(); return; }
    if (voiceState === 'speaking') { engineRef.current?.stop(); return; }
    engineRef.current?.stop();
    setVoiceError('');
    if (view !== 'chat') setView('chat');
    void engineRef.current?.listen(settingsRef.current, modeRef.current);
  };

  const toggleSaved = (message: ChatMessage) => {
    const existing = saved.find((item) => item.id === message.id);
    if (existing) { setSaved((current) => current.filter((item) => item.id !== message.id)); notify('已从收藏移除'); return; }
    const item: SavedItem = { id: message.id, title: message.content.split('\n')[0].slice(0, 42), content: message.content, mode: message.mode, savedAt: Date.now() };
    setSaved((current) => [item, ...current].slice(0, 100));
    notify('已收进「我的收藏」，离线也能复习');
  };

  const openTopic = (id: TopicId) => { setTopicId(id); setDialog('topic'); };
  const topic = TOPICS.find((entry) => entry.id === topicId)!;
  const currentMode = MODE_MAP[mode];
  const messages = chats[mode];
  const filteredSaved = saved.filter((item) => `${item.title} ${item.content}`.toLowerCase().includes(savedSearch.toLowerCase()));
  const todayQuestions = progress.totalQuestions;
  const badges = [
    { title: '第一颗好奇心', description: '完成第一次提问', icon: Star, earned: progress.totalQuestions > 0 },
    { title: '宇宙小访客', description: '探索一个天文话题', icon: Telescope, earned: progress.discoveries.includes('space') },
    { title: '勇敢开口', description: '完成一次英语练习', icon: MessageCircle, earned: progress.practiced.length > 0 },
    { title: '知识收藏家', description: '收藏 3 条小知识', icon: Bookmark, earned: saved.length >= 3 },
    { title: '探索小达人', description: '累计提问 20 次', icon: Compass, earned: progress.totalQuestions >= 20 },
    { title: '坚持的力量', description: '累计 3 天来到星芽', icon: Sprout, earned: progress.days.length >= 3 },
  ];

  return (
    <div className={`app mode-${mode}`}>
      <a className="skip-link" href="#main-content">跳到主要内容</a>
      <aside className={`sidebar ${mobileNav ? 'mobile-open' : ''}`}>
        <button className="brand" onClick={() => navigate('home')} aria-label="星芽首页"><img src="./media/avatar.webp" alt="" /><span><strong>星芽<span className="brand-dot">.</span></strong><small>小小探索家</small></span></button>
        <div className="sidebar-section-label">我的陪伴空间</div>
        <nav className="main-nav" aria-label="主要导航">
          <button className={view === 'home' ? 'active' : ''} onClick={() => navigate('home')}><Compass size={20} /><span>发现首页</span>{view === 'home' && <span className="nav-active-dot" />}</button>
          <button className={view === 'chat' ? 'active' : ''} onClick={() => navigate('chat')}><AudioLines size={20} /><span>语音陪聊</span><span className="tiny-tag">AI</span></button>
          <button className={view === 'saved' ? 'active' : ''} onClick={() => navigate('saved')}><Bookmark size={20} /><span>我的收藏</span>{saved.length > 0 && <span className="nav-count">{saved.length}</span>}</button>
          <button className={view === 'growth' ? 'active' : ''} onClick={() => navigate('growth')}><Sprout size={20} /><span>成长足迹</span></button>
        </nav>
        <div className="sidebar-section-label mode-label">换个频道，换个心情</div>
        <nav className="mode-nav" aria-label="陪伴模式">{MODES.map((item) => {
          const Icon = MODE_ICONS[item.id];
          return <button key={item.id} className={mode === item.id ? 'selected' : ''} style={{ '--mode-color': item.color, '--mode-soft': item.soft } as React.CSSProperties} onClick={() => changeMode(item.id, true)} aria-pressed={mode === item.id}><span className="mode-icon"><Icon size={19} /></span><span><strong>{item.label}</strong><small>{item.role}</small></span>{mode === item.id && <Check size={16} className="mode-check" />}</button>;
        })}</nav>
        <div className="sidebar-bottom">
          <div className="install-card"><span className="install-card-icon"><MonitorDown size={22} /></span><strong>把星芽带到桌面</strong><p>下一次探索，一点就出发。</p><button onClick={() => setDialog('install')}>安装桌面应用<ArrowRight size={15} /></button><span className="install-spark spark-one">✦</span><span className="install-spark spark-two">✧</span></div>
          <button className="sidebar-settings" onClick={() => setDialog('settings')}><Settings2 size={18} />家长与语音设置</button>
          <div className="sidebar-safe"><ShieldCheck size={14} />为孩子用心设计 · 无广告</div>
        </div>
      </aside>
      {mobileNav && <button className="mobile-scrim" aria-label="关闭导航" onClick={() => setMobileNav(false)} />}
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="打开导航"><MoreHorizontal size={23} /></button><span className="breadcrumb">我的陪伴空间 <span>/</span> <b>{view === 'home' ? '发现首页' : view === 'chat' ? '语音陪聊' : view === 'saved' ? '我的收藏' : '成长足迹'}</b></span></div>
          <div className="topbar-actions"><span className={`connection-status ${isAiConfigured(settings.llm) ? 'connected' : ''}`}><span />{!online ? '离线陪伴' : isAiConfigured(settings.llm) ? '大模型已连接' : '离线精选内容'}</span><button className="topbar-help" onClick={() => setDialog('about')}><CircleHelp size={18} /><span>使用帮助</span></button><span className="topbar-divider" /><button className="profile-button" onClick={() => setDialog('settings')}><span className="profile-avatar"><img src="./media/avatar.webp" alt="" /></span><span>{settings.nickname || '小小探索家'}<small>{GRADE_LABELS[settings.grade]}</small></span><ChevronDown size={15} /></button></div>
        </header>
        <main id="main-content" className={`main-content view-${view}`}>
          {breakDue && <div className="break-banner"><Sun size={21} /><span>已经探索 20 分钟啦，看看远处，给眼睛放个小假吧。</span><button onClick={() => { setBreakDue(false); sessionStart.current = Date.now(); engineRef.current?.stop(); }}>好，休息一下<Check size={15} /></button></div>}
          {!online && <div className="offline-banner"><Leaf size={17} />网络暂时休息了，精选知识、收藏和预生成配音仍可使用。</div>}
          {view === 'home' && <>
            <div className="page-heading"><div><div className="greeting-line"><Sun size={19} />你好呀，{settings.nickname || '小小探索家'}<span className="greeting-wave">👋</span></div><h1>今天，想探索点什么？</h1><p>每一个小小的「为什么」，都藏着大大的世界。</p></div><button className="button button-outline heading-install" onClick={() => setDialog('install')}><MonitorDown size={17} />添加到桌面</button></div>
            <section className="hero-card">
              <img className="hero-image" src="./media/space.webp" alt="星芽乘坐小火箭，在行星与星云之间探索" fetchPriority="high" />
              <div className="hero-shade" />
              <div className="hero-content"><span className="hero-kicker"><Sparkles size={15} />你的专属 AI 语音学伴</span><h2>世界很大，<br />我们慢慢探索。</h2><p>聊喜欢的事，练大胆的英语。<br />难题一起想，快乐一起装进口袋。</p><div className="hero-actions"><button className="button button-hero" onClick={() => { changeMode('explore', true); void engineRef.current?.speak(MODE_MAP.explore.greeting, settings, 'explore', MODE_MAP.explore.audio); }}><Mic size={19} />和星芽说说话<ArrowRight size={17} /></button><span><Headphones size={15} />用声音，陪伴好奇心</span></div></div>
              <span className="hero-orbit-label"><span />好奇心，已就位</span>
            </section>
            <section className="mode-section" aria-labelledby="modes-title"><div className="section-heading"><h2 id="modes-title">选一个今天的频道<span>不一样的我，一样认真听你说</span></h2><span className="section-hint"><AudioLines size={15} />页面 / 语音都能切换</span></div><div className="mode-cards">{MODES.map((item, index) => {
              const Icon = MODE_ICONS[item.id];
              return <button key={item.id} className={`mode-card mode-card-${item.id} ${mode === item.id ? 'is-active' : ''}`} onClick={() => changeMode(item.id, true)} style={{ '--mode-color': item.color, '--mode-soft': item.soft } as React.CSSProperties}><div className="mode-card-top"><span className="mode-card-icon"><Icon size={23} strokeWidth={1.8} /></span><span className="mode-card-number">0{index + 1}</span>{mode === item.id && <span className="mode-card-selected"><Check size={12} />当前频道</span>}</div><h3>{item.label}</h3><p>{item.description}</p><span className="mode-card-link">{item.id === 'explore' ? '出发去看看' : item.id === 'english' ? 'Hello, let’s talk!' : item.id === 'homework' ? '一起想办法' : '分享小心情'}<ArrowRight size={16} /></span></button>;
            })}</div></section>
            <div className="home-lower-grid">
              <section className="discover-section"><div className="section-heading"><h2 id="discover-title">好奇心补给站<span>从一个为什么，开始新发现</span></h2><button className="text-button" onClick={() => { setTopicId(TOPICS[Math.floor(Math.random() * TOPICS.length)].id); setDialog('topic'); }}>随便逛逛<ArrowRight size={15} /></button></div><div className="topic-grid">{TOPICS.map((item) => <button key={item.id} className="topic-card" onClick={() => openTopic(item.id)}><div className="topic-image-wrap"><img src={`./media/${item.image}`} alt={item.title} loading="lazy" /><span className="topic-tag">{item.label}</span><span className="topic-play"><Play size={15} fill="currentColor" /></span></div><div className="topic-copy"><h3>{item.title}</h3><p>{item.subtitle}<ArrowRight size={15} /></p></div></button>)}</div></section>
              <aside className="companion-card"><div className="companion-card-heading"><span className="soft-badge green"><Heart size={13} />今天也在认真陪你</span><MoreHorizontal size={19} /></div><div className="companion-avatar-wrap"><span className="avatar-orbit orbit-a" /><span className="avatar-orbit orbit-b" /><img src="./media/avatar.webp" alt="薄荷绿的小星芽" /><span className="avatar-star star-a">✦</span><span className="avatar-star star-b">✧</span><span className="online-dot" /></div><h3>我是星芽，很高兴认识你！</h3><p>不用急着变厉害，<br />每一个小进步，都值得被看见。</p><div className="companion-stats"><div><strong>{progress.stars}</strong><span>好奇星星</span></div><span /><div><strong>{progress.days.length}</strong><span>相伴天数</span></div></div><button className="button button-soft button-full" onClick={() => navigate('chat')}><MessageCircle size={17} />去找星芽聊聊</button><span className="companion-footnote"><ShieldCheck size={13} />不催促，不比较，慢慢来</span></aside>
            </div>
            <section className="daily-strip"><span className="daily-icon"><Lightbulb size={24} /></span><div><strong>今日小挑战</strong><p>用英语说出你最喜欢的一种动物。大胆开口，就是第一步！</p></div><button onClick={() => { changeMode('english', true); }}>挑战一下<ArrowRight size={16} /></button></section>
            <footer className="page-footer"><span><Sprout size={15} />让好奇心发芽，让每一步都有回应。</span><button onClick={() => setDialog('about')}>关于星芽 · 隐私与安全</button></footer>
          </>}

          {view === 'chat' && <>
            <div className="chat-page-heading"><div><span className="eyebrow">YOUR LITTLE COMPANION</span><h1>{currentMode.label}<span className="soft-badge" style={{ background: currentMode.soft, color: currentMode.color }}>{currentMode.role}</span></h1><p>{currentMode.description}</p></div><button className="button button-outline" onClick={() => setDialog('settings')}><Settings2 size={17} />语音设置</button></div>
            <div className="chat-mode-tabs" role="tablist" aria-label="切换陪伴模式">{MODES.map((item) => { const Icon = MODE_ICONS[item.id]; return <button key={item.id} role="tab" aria-selected={mode === item.id} onClick={() => changeMode(item.id)}><Icon size={18} />{item.label}</button>; })}</div>
            <div className="chat-layout">
              <section className="chat-panel panel" aria-label="与星芽聊天">
                <header className="chat-panel-header"><div className="chat-avatar"><img src={mode === 'homework' ? './media/teacher.webp' : './media/avatar.webp'} alt="" /><span /></div><div><strong>{mode === 'homework' ? '星芽老师' : mode === 'english' ? 'Xingya · 英语小伙伴' : '星芽'}</strong><small><span className="status-dot" />{sending ? '正在认真思考…' : voiceState === 'listening' ? '正在听你说…' : voiceState === 'speaking' ? '正在温柔回应…' : '在这里，认真听你说'}</small></div><div className="chat-header-actions"><button className={`icon-button ${settings.autoSpeak ? 'is-on' : ''}`} title={settings.autoSpeak ? '关闭自动朗读' : '开启自动朗读'} aria-label={settings.autoSpeak ? '关闭自动朗读' : '开启自动朗读'} onClick={() => updateSettings({ autoSpeak: !settings.autoSpeak })}>{settings.autoSpeak ? <Volume2 size={19} /> : <VolumeX size={19} />}</button><button className="icon-button" title="清空当前频道记录" aria-label="清空当前频道记录" onClick={() => setDialog('clear')}><Trash2 size={18} /></button></div></header>
                <div className="chat-messages" ref={chatScrollRef} onScroll={() => { const element = chatScrollRef.current; if (element) setShowScrollButton(element.scrollHeight - element.scrollTop - element.clientHeight > 180); }} role="log" aria-live="polite" aria-relevant="additions text">
                  <div className="chat-date"><span />今天 · 一起发现一点新东西<span /></div>
                  {messages.map((message) => <div key={message.id} className={`message message-${message.role}`}>
                    {message.role === 'assistant' && <img className="message-avatar" src={message.mode === 'homework' ? './media/teacher.webp' : './media/avatar.webp'} alt="星芽" />}
                    <div className="message-body"><div className="message-bubble">{message.image && <img className="message-image" src={message.image} alt="上传的题目照片" />}{message.content.split('\n').map((line, index) => <p key={index}>{line}</p>)}{message.notice && <details className="message-notice"><summary><CircleHelp size={14} />已使用离线内容 · 查看原因</summary><p>{message.notice}</p></details>}</div>
                      {message.role === 'assistant' && <div className="message-actions"><button onClick={() => speak(message)}>{voiceState === 'speaking' ? <AudioLines size={14} /> : <Volume2 size={14} />}{voiceState === 'speaking' ? '播放中' : '听一听'}</button><button onClick={() => toggleSaved(message)}>{saved.some((item) => item.id === message.id) ? <Check size={14} /> : <Bookmark size={14} />}{saved.some((item) => item.id === message.id) ? '已收藏' : '收藏'}</button><span>{message.source === 'ai' ? '大模型回复' : message.source === 'safety' ? '隐私守护' : message.source === 'greeting' ? '欢迎来到星芽小站' : '精选离线内容'}</span></div>}
                      {message.suggestions && message.suggestions.length > 0 && <div className="message-suggestions">{message.suggestions.map((suggestion) => <button key={suggestion} onClick={() => void sendMessage(suggestion)}>{suggestion}<ArrowRight size={13} /></button>)}</div>}
                    </div>
                  </div>)}
                  {sending && <div className="message message-assistant"><img className="message-avatar" src="./media/avatar.webp" alt="" /><div className="thinking-bubble"><span /><span /><span /><small>让我想一想…</small></div></div>}
                  {interim && <div className="interim-bubble"><Mic size={16} />{interim}</div>}
                  <div ref={chatEndRef} />
                </div>
                {showScrollButton && <button className="scroll-bottom" onClick={() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })}><ArrowRight size={15} className="rotate-90" />最新消息</button>}
                {voiceError && <div className="voice-error" role="alert"><MicOff size={16} /><span>{voiceError}</span><button aria-label="关闭语音提示" onClick={() => setVoiceError('')}><X size={15} /></button></div>}
                <div className="composer-area">
                  {image && <div className="image-attachment"><img src={image} alt="待发送题目" /><span>题目照片 · 仅本机处理</span><button className="icon-button" onClick={() => setImage(null)} aria-label="移除图片"><X size={16} /></button></div>}
                  <div className="quick-prompts">{currentMode.prompts.slice(0, 3).map((prompt) => <button key={prompt} onClick={() => void sendMessage(prompt)}>{prompt}</button>)}</div>
                  <form className="composer" onSubmit={submit}>
                    <button type="button" className={`mic-button ${voiceState === 'listening' ? 'listening' : ''} ${voiceState === 'speaking' ? 'speaking' : ''}`} onClick={toggleMic} disabled={sending || voiceState === 'thinking'} aria-label={voiceState === 'listening' ? '停止聆听' : voiceState === 'speaking' ? '停止朗读' : '开始语音输入'}>{voiceState === 'listening' ? <Square size={19} fill="currentColor" /> : voiceState === 'speaking' ? <AudioLines size={21} /> : voiceState === 'thinking' ? <LoaderCircle size={20} className="spin" /> : <Mic size={21} />}</button>
                    <textarea ref={inputRef} rows={1} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void sendMessage(input); } }} placeholder={voiceState === 'listening' ? '我在听，慢慢说…' : mode === 'english' ? 'Say something in English, or type here…' : '把好奇的问题，说给星芽听…'} maxLength={1200} aria-label="给星芽的消息" />
                    {mode === 'homework' && <><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; setImageLoading(true); try { setImage(await prepareHomeworkImage(file)); } catch (error) { notify(error instanceof Error ? error.message : '图片读取失败'); } finally { setImageLoading(false); event.target.value = ''; } }} /><button type="button" className="icon-button attach-button" onClick={() => fileRef.current?.click()} disabled={imageLoading} aria-label="上传题目照片">{imageLoading ? <LoaderCircle size={19} className="spin" /> : <ImagePlus size={20} />}</button></>}
                    <button type="submit" className="send-button" disabled={sending || (!input.trim() && !image)} aria-label="发送消息">{sending ? <LoaderCircle size={19} className="spin" /> : <Send size={19} />}</button>
                  </form>
                  <div className="composer-footer"><span><ShieldCheck size={13} />不发送隐私信息，星芽会帮你守护</span><label><input type="checkbox" checked={settings.continuous} onChange={(event) => updateSettings({ continuous: event.target.checked })} />连续对话</label><button onClick={() => { engineRef.current?.stop(); abortRef.current?.abort(); setSending(false); }}><Pause size={13} />停止</button></div>
                </div>
              </section>
              <aside className="chat-side">
                {mode === 'english' ? <EnglishPractice onSend={(text, sceneId) => void sendMessage(text, 'text', sceneId)} onSpeak={(text) => void engineRef.current?.speak(text, settings, 'english')} onProgress={(sceneId) => setProgress((current) => ({ ...current, practiced: current.practiced.includes(sceneId) ? current.practiced : [...current.practiced, sceneId], stars: current.stars + 3 }))} /> : mode === 'homework' ? <HomeworkPractice onSend={(text) => void sendMessage(text)} onComplete={() => { setProgress((current) => ({ ...current, stars: current.stars + 2 })); notify('思路正确！收获 2 颗好奇星星'); }} /> : <section className="voice-companion-card panel"><div className="voice-orb-wrap"><span className="voice-ring ring-1" /><span className="voice-ring ring-2" /><span className="voice-ring ring-3" /><img src="./media/avatar.webp" alt="星芽正在等你说话" /><span className="voice-orb-star">✦</span></div><span className="eyebrow">A LITTLE VOICE, A BIG WORLD</span><h2>{voiceState === 'listening' ? '我在听，你说吧' : voiceState === 'speaking' ? '让星芽说给你听' : '不用打字，也能聊'}</h2><p>{voiceState === 'listening' ? interim || '慢慢说，不着急。说完点一下停止。' : '点一下话筒，把问题说出来。星芽会用温暖的声音回应你。'}</p><button className={`button button-primary button-full ${voiceState === 'listening' ? 'is-listening' : ''}`} onClick={toggleMic} disabled={sending}>{voiceState === 'listening' ? <Square size={17} /> : <Mic size={18} />}{voiceState === 'listening' ? '说完了' : voiceState === 'speaking' ? '停止朗读' : '开始语音对话'}</button><div className="voice-mode-info"><Volume2 size={16} /><span>{currentMode.voiceName}</span><button onClick={() => void engineRef.current?.speak(currentMode.greeting, settings, mode, currentMode.audio)} aria-label="试听当前音色"><Play size={14} fill="currentColor" /></button></div><span className="fine-print">首次使用需要允许麦克风。也可以随时用文字。</span></section>}
                <section className="chat-tip-card"><Lightbulb size={20} /><div><strong>{mode === 'english' ? '说错也没关系' : mode === 'homework' ? '先想一小步' : '好奇心小提示'}</strong><p>{mode === 'english' ? '先听懂，再模仿，最后自己说。每次只练一句，进步会慢慢发生。' : mode === 'homework' ? '圈出已知条件，再找问题。卡住时要一个提示，比直接看答案更有收获。' : '试着问“为什么”和“如果……会怎样”。一个好问题，就是一段新旅程的起点。'}</p></div></section>
                <button className="switch-mode-note" onClick={() => setDialog('settings')}><Settings2 size={16} />想换个声音？去语音设置<ArrowRight size={14} /></button>
              </aside>
            </div>
          </>}

          {view === 'saved' && <>
            <div className="page-heading"><div><span className="eyebrow">LITTLE THINGS WORTH KEEPING</span><h1>把喜欢的小知识，装进口袋</h1><p>收藏的回复保存在这台设备上，离线也能随时复习。</p></div><span className="soft-badge green"><Bookmark size={15} />{saved.length} 条收藏</span></div>
            <label className="saved-search"><Search size={19} /><input value={savedSearch} onChange={(event) => setSavedSearch(event.target.value)} placeholder="搜一搜收藏的知识、句子或小故事" /></label>
            {filteredSaved.length ? <div className="saved-grid">{filteredSaved.map((item) => <article key={item.id} className="saved-card panel"><div><span className="soft-badge" style={{ background: MODE_MAP[item.mode].soft, color: MODE_MAP[item.mode].color }}>{MODE_MAP[item.mode].label}</span><button className="icon-button" aria-label={`删除收藏：${item.title}`} onClick={() => setSaved((current) => current.filter((entry) => entry.id !== item.id))}><Trash2 size={17} /></button></div><h2>{item.title}</h2><p>{item.content}</p><footer><button className="text-button" onClick={() => void engineRef.current?.speak(item.content, settings, item.mode)}><Volume2 size={16} />听一听</button><button className="text-button" onClick={() => { changeMode(item.mode, true); void sendMessage(item.content); }}>继续聊聊<ArrowRight size={15} /></button></footer></article>)}</div> : <div className="empty-state panel"><span><Bookmark size={34} /></span><h2>{savedSearch ? '还没有找到这条小知识' : '你的知识口袋，等着装满惊喜'}</h2><p>{savedSearch ? '换个关键词试试，或者清空搜索看看全部收藏。' : '聊天时点一下回复下方的「收藏」，喜欢的内容就会出现在这里。'}</p><button className="button button-primary" onClick={() => savedSearch ? setSavedSearch('') : navigate('home')}>{savedSearch ? '查看全部收藏' : '去发现新知识'}<ArrowRight size={16} /></button></div>}
          </>}

          {view === 'growth' && <>
            <div className="page-heading"><div><span className="eyebrow">EVERY LITTLE STEP COUNTS</span><h1>你看，好奇心正在发芽</h1><p>不和别人比较，只记录属于自己的每一个小进步。</p></div><span className="soft-badge green"><Sprout size={16} />成长档案</span></div>
            <section className="growth-banner"><div><span>我的好奇星星</span><strong>{progress.stars}<Star size={30} fill="currentColor" /></strong><p>认真提问、勇敢开口、发现新知识，都值得一颗星星。</p></div><img src="./media/friends.webp" alt="星芽在星星和气球之间庆祝" /></section>
            <div className="growth-stats"><div><Compass size={23} /><strong>{todayQuestions}</strong><span>累计好奇提问</span></div><div><MessageCircle size={23} /><strong>{progress.englishTurns}</strong><span>英语交流次数</span></div><div><Sun size={23} /><strong>{progress.days.length}</strong><span>相伴探索天数</span></div><div><Bookmark size={23} /><strong>{saved.length}</strong><span>口袋里的知识</span></div></div>
            <section className="badges-section panel"><div className="panel-heading"><div><span className="eyebrow">MY LITTLE ACHIEVEMENTS</span><h2>成长徽章墙</h2></div><span className="muted">{badges.filter((badge) => badge.earned).length} / {badges.length} 已点亮</span></div><div className="badge-grid">{badges.map((badge) => { const Icon = badge.icon; return <div key={badge.title} className={`achievement ${badge.earned ? 'earned' : ''}`}><span><Icon size={29} /></span><h3>{badge.title}</h3><p>{badge.description}</p><small>{badge.earned ? <><Check size={12} />已点亮</> : '等你来发现'}</small></div>; })}</div></section>
            <section className="recent-section panel"><div className="panel-heading"><h2>最近的好奇心</h2><History size={19} /></div>{progress.totalQuestions ? <div className="recent-list">{Object.values(chats).flat().filter((message) => message.role === 'user').sort((left, right) => right.createdAt - left.createdAt).slice(0, 6).map((message) => <button key={message.id} onClick={() => { changeMode(message.mode, true); }}><span className="recent-mode" style={{ background: MODE_MAP[message.mode].soft, color: MODE_MAP[message.mode].color }}>{MODE_MAP[message.mode].label}</span><span>{message.content}</span><ArrowRight size={16} /></button>)}</div> : <p className="muted">第一颗好奇星星，正等着你提出第一个问题。</p>}</section>
            <div className="growth-actions"><button className="button button-outline" onClick={() => { const blob = new Blob([JSON.stringify({ progress, saved, settings: { ...settings, llm: { ...settings.llm, apiKey: '' } } }, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'xingya-growth.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); notify('成长档案已导出，不包含 API 密钥'); }}><ArrowDownToLine size={17} />导出成长档案</button><button className="text-button danger" onClick={() => setDialog('clear')}><Trash2 size={16} />清除本机记录</button></div>
          </>}
        </main>
      </div>
      <nav className="mobile-bottom-nav" aria-label="移动端导航"><button className={view === 'home' ? 'active' : ''} onClick={() => navigate('home')}><Compass size={21} /><span>发现</span></button><button className={view === 'chat' ? 'active' : ''} onClick={() => navigate('chat')}><AudioLines size={21} /><span>陪聊</span></button><button className={view === 'saved' ? 'active' : ''} onClick={() => navigate('saved')}><Bookmark size={21} /><span>收藏</span></button><button className={view === 'growth' ? 'active' : ''} onClick={() => navigate('growth')}><Sprout size={21} /><span>成长</span></button></nav>
      {toast && <div className="toast" role="status"><Check size={18} />{toast}<button aria-label="关闭提示" onClick={() => setToast('')}><X size={15} /></button></div>}
      {dialog === 'settings' && <Settings settings={settings} onChange={updateSettings} onClose={() => setDialog(null)} />}
      {dialog === 'install' && <InstallDialog onClose={() => setDialog(null)} promptEvent={installPrompt} onInstall={async () => { if (!installPrompt) return; await installPrompt.prompt(); const choice = await installPrompt.userChoice; if (choice.outcome === 'accepted') { setDialog(null); notify('安装请求已确认，请在桌面找到星芽'); } setInstallPrompt(null); }} />}
      {dialog === 'topic' && <Modal title={topic.label} subtitle="一个为什么，一段新旅程。" onClose={() => setDialog(null)} wide><div className="topic-modal-image"><img src={`./media/${topic.image}`} alt={topic.title} /><span>{topic.title}</span></div><div className="topic-fact"><span><Lightbulb size={17} />你知道吗？</span><p>{topic.fact}</p></div><h3 className="topic-question">{topic.question}</h3><p className="topic-answer">{topic.answer}</p><div className="button-row"><button className="button button-primary" onClick={() => void engineRef.current?.speak(topic.answer, settings, 'explore', topic.audio)}><Volume2 size={18} />听星芽讲一讲</button><button className="button button-soft" onClick={() => { setDialog(null); changeMode('explore', true); void sendMessage(topic.question); }}>继续问一问<ArrowRight size={17} /></button><button className="button button-quiet" onClick={() => { const item: SavedItem = { id: `topic-${topic.id}`, title: topic.question, content: topic.answer, mode: 'explore', image: topic.image, savedAt: Date.now() }; setSaved((current) => current.some((entry) => entry.id === item.id) ? current : [item, ...current]); notify('这个小知识已经放进口袋啦'); }}><Bookmark size={17} />收藏知识</button></div><p className="fine-print">插图是 AI 生成的想象场景，不是科学示意图；知识文字经过基础核对。</p></Modal>}
      {dialog === 'about' && <Modal title="关于星芽小站" subtitle="让好奇心发芽，让每一步都有回应。" onClose={() => setDialog(null)}><div className="about-brand"><img src="./media/avatar.webp" alt="星芽" /><div><h3>你好，我是星芽！</h3><p>一个认真听你说话的 AI 小伙伴。</p></div></div><div className="about-list"><p><Compass size={19} /><span><strong>四种陪伴模式</strong>探索世界、英语口语、作业辅导、快乐聊天；页面和语音都能切换。</span></p><p><ShieldCheck size={19} /><span><strong>隐私与安全</strong>不索取个人身份；疑似隐私内容不会发给模型。聊天只保存在本机，家长可随时清除。</span></p><p><Headphones size={19} /><span><strong>声音是怎么来的</strong>固定讲解使用 MiniMax 大模型预生成配音；自由回复可连接兼容语音服务，或使用设备朗读。</span></p><p><Leaf size={19} /><span><strong>离线也能陪伴</strong>首次联网打开后，精选内容、收藏和预生成音频可离线使用。自由问答、拍题与云端听写需要网络。</span></p><p><Heart size={19} /><span><strong>给家长的话</strong>星芽不能替代真实陪伴、老师或专业建议。请陪孩子约定使用时间，遇到重要问题一起找可信的大人。</span></p></div><button className="button button-primary button-full" onClick={() => setDialog('settings')}><Settings2 size={17} />打开家长设置</button></Modal>}
      {dialog === 'clear' && <Modal title="清除本机记录？" subtitle="这个操作只影响当前浏览器，不会影响其他设备。" onClose={() => setDialog(null)}><p className="clear-warning">将删除四个频道的聊天记录、成长星星、收藏和最近足迹。家长设置与 API 连接会保留。此操作不能撤销。</p><div className="button-row"><button className="button button-danger" onClick={() => { engineRef.current?.stop(); abortRef.current?.abort(); const fresh = { explore: [greeting('explore')], english: [greeting('english')], homework: [greeting('homework')], chat: [greeting('chat')] }; setChats(fresh); setSaved([]); setProgress({ stars: 0, discoveries: [], practiced: [], days: [], totalQuestions: 0, englishTurns: 0 }); setDialog(null); notify('本机记录已清除，新的探索从这里开始'); }}>确认清除</button><button className="button button-quiet" onClick={() => setDialog(null)}>先保留</button></div></Modal>}
    </div>
  );
}

export default App;
