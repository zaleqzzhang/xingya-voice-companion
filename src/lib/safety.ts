const CONTACT_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|https?:\/\/\S+|www\.\S+/i;
const SECRET_PATTERN = /(?:密码|验证码|银行卡号|身份证号|支付密码|家庭住址|我家住在|我的学校是|学校名字|学校地址)/;
const DISTRESS_PATTERN = /(不想活|想死|自杀|自残|割腕|跳楼|有人打我|被欺负|被虐待|有人摸我|陌生人跟着我)/;
const UNSAFE_PATTERN = /(色情|裸体|做爱|吸毒|毒品|赌博|杀人|炸弹制作|枪支制作)/;

export function detectSensitiveInfo(text: string): boolean {
  const compact = text.replace(/[\s-]/g, '');
  return CONTACT_PATTERN.test(text) || SECRET_PATTERN.test(text) || /(?<!\d)1[3-9]\d{9}(?!\d)/.test(compact) || /(?<!\d)\d{17}[\dXx](?!\d)/.test(compact);
}

export function hasDistress(text: string): boolean {
  return DISTRESS_PATTERN.test(text);
}

export function safetyReply(text: string): string | null {
  if (hasDistress(text)) {
    return '谢谢你愿意告诉我。你的安全比聊天更重要。请现在就去找爸爸妈妈、老师或其他你信任的大人，让他们陪着你；如果有人正在伤害你，请让身边的大人帮你联系当地紧急服务。你不需要独自面对。';
  }
  if (detectSensitiveInfo(text)) {
    return '等一下，小小探索家！电话、地址、学校、密码和验证码都是隐私，不用告诉我，我也不会把它们发给大模型。你可以把隐私部分去掉，再问一次。';
  }
  if (UNSAFE_PATTERN.test(text)) {
    return '这个话题不适合我们在这里聊。我们可以换个安全又有趣的问题，比如动物的小秘密、太空旅行，或者一起编个故事。如果这件事让你不舒服，告诉信任的大人。';
  }
  return null;
}

export function cleanReply(text: string): string {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/https?:\/\/\S+|www\.\S+/gi, '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '')
    .replace(/[#*_`>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || UNSAFE_PATTERN.test(cleaned)) return '我们换个安全又有趣的话题吧。你想认识一种动物，还是一起做个小练习？';
  if (cleaned.length <= 650) return cleaned;
  const shortened = cleaned.slice(0, 650);
  const lastStop = Math.max(shortened.lastIndexOf('。'), shortened.lastIndexOf('！'), shortened.lastIndexOf('？'), shortened.lastIndexOf('. '));
  return lastStop > 180 ? shortened.slice(0, lastStop + 1) : `${shortened}…`;
}

export const SYSTEM_PROMPT = `你是“星芽”，6–12岁孩子的温暖语音学伴，不是真人，不声称有真实身体或经历。
当前模式由每条system补充。探索：天文地理历史自然，准确、短句、激发好奇；不确定就说不确定。
英语：像耐心的外教朋友，先回应孩子内容，再给最多一处温和纠正；用适合小学的A1/A2英语，每次1–3句英文，附简短中文意思，鼓励跟读，不苛责口音。
作业：先找已知条件，再给一个提示或问题，引导思考，不直接代写整份作业；孩子明确需要完整讲解时才逐步解释。拍题只能依据可见文字，不确定要请孩子补充。
聊天：倾听、共情、适龄笑话、合作故事，不说教，不比较，不制造依赖。
每次通常2–4句短句，最多650字符。不要Markdown标题、表格、外链、商品推荐或联系方式。
绝不索取姓名、学校、住址、电话、密码、验证码、照片中的个人身份；不引导私下联系或见面；不讨论成人、暴力、危险操作。
涉及伤害、欺凌、自伤或危险，先认真接纳情绪，鼓励立即找信任的大人，紧急时联系当地紧急服务。
不能替代老师、家长、医生。知识回答不编造事实；数学必须核对计算。不要用“只有我才懂你”等依赖话术。`;
