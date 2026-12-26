# 星芽 · 小小探索家

给 6–12 岁孩子的温暖语音学伴：聊世界、练英语、解作业、分享快乐。四种模式，页面与语音双通道切换，可安装为桌面 / 主屏幕应用。

**在线体验：** https://zaleqzzhang.github.io/xingya-voice-companion/

**源码仓库：** https://github.com/zaleqzzhang/xingya-voice-companion

## 功能

- **探索世界**：天文、地理、历史、自然精选知识，离线可用；连接大模型后自由问答。
- **英语口语**：动物、自我介绍、冰淇淋店三个情景；跟读、文本核对、温和语法提示。
- **作业辅导**：分数、周长、古诗、的地得、科学小练习；先提示再讲解，支持拍题（需连接视觉模型）。
- **快乐聊天**：笑话、合作故事、情绪倾听、课间安全小游戏。
- **语音**：四段 MiniMax 大模型预生成配音，音色随模式切换；浏览器语音识别 / 朗读，可选云端听写与合成。
- **桌面应用**：PWA manifest + Service Worker，支持 Chrome / Edge 安装、iOS 添加到主屏幕、安卓安装。
- **隐私守护**：疑似电话、地址、密码等隐私不发送给模型；聊天仅存本机；20 分钟休息提醒。
- **成长足迹**：好奇星星、徽章、收藏、最近提问，可导出 JSON（不含密钥）。

## 快速开始

```bash
npm install
npm run dev       # http://127.0.0.1:4173
npm test
npm run build
npm run preview   # http://127.0.0.1:4174
```

## 大模型连接（可选）

不配置也能使用全部精选内容、练习与预生成配音。自由问答需要兼容 OpenAI Chat Completions 的 HTTPS 服务：

1. 打开「家长与语音设置」。
2. 填写接口地址（到 `/v1`）、API Key、对话模型。
3. 可选填写语音识别 / 合成模型与四种音色。
4. 点击「测试并保存」。

密钥只保存在当前浏览器 `localStorage`，不进入源码、聊天记录或 GitHub。公共设备请用后清除。

## 部署

仓库已开启 GitHub Pages（GitHub Actions）。推送到 `main` 后自动测试、构建并部署到：

https://zaleqzzhang.github.io/xingya-voice-companion/

## 素材与配音

- 插画：混元图像大模型生成的原创高保真 3D 黏土场景（宇宙、英语课堂、冰淇淋店、作业辅导、森林自然、地理旅行、历史亭台、快乐聊天），统一薄荷绿小龙、珊瑚围巾、金星触角；部分基础角色沿用「星芽打字岛」原创设定。
- 配音：MiniMax Speech 2.8 HD，四种模式音色 + 四段知识讲解，共 8 段预生成音频，AAC-LC 48 kHz，响度归一 -16 LUFS。
- 图标：由角色头像裁切生成 192 / 512 / maskable / apple-touch-icon。

## 技术栈

React 19 + TypeScript + Vite 8 + 原生 CSS 设计系统 + Lucide 图标 + Vitest + Playwright。

## 浏览器建议

- 桌面 Chrome / Edge：语音识别与安装体验最佳。
- Safari / Firefox：文字聊天、练习、收藏与预生成配音可用；语音识别需云端听写。
- 麦克风与语音需要 HTTPS（GitHub Pages 已提供）。

## 许可与说明

星芽是 AI 学伴，不替代家长、老师或专业人士。插画为想象场景，不是科学示意图。
