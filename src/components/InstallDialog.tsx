import { useEffect, useState } from 'react';
import { Check, Download, ExternalLink, Monitor, Smartphone, SquarePlus } from 'lucide-react';
import type { InstallPromptEvent } from '../types';
import Modal from './Modal';

export default function InstallDialog({ onClose, promptEvent, onInstall }: { onClose: () => void; promptEvent: InstallPromptEvent | null; onInstall: () => Promise<void> }) {
  const [platform, setPlatform] = useState<'desktop' | 'ios' | 'android'>('desktop');
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) setPlatform('ios');
    else if (/Android/.test(navigator.userAgent)) setPlatform('android');
    if (window.matchMedia('(display-mode: standalone)').matches) setInstalled(true);
  }, []);
  return (
    <Modal title="把星芽放到桌面" subtitle="像普通应用一样打开，不打扰电脑和手机的其他功能。" onClose={onClose}>
      <div className="install-preview"><img src="./media/avatar.webp" alt="星芽" /><div><strong>星芽 · 小小探索家</strong><span>独立窗口 · 无广告 · 可离线</span></div><Download size={24} /></div>
      {installed ? <div className="privacy-callout"><Check size={22} /><p>已经以桌面应用方式打开啦，下次从桌面图标进入即可。</p></div> : <>
        <div className="segmented install-tabs" role="tablist" aria-label="安装设备">
          <button role="tab" aria-selected={platform === 'desktop'} onClick={() => setPlatform('desktop')}><Monitor size={17} />电脑</button>
          <button role="tab" aria-selected={platform === 'ios'} onClick={() => setPlatform('ios')}><Smartphone size={17} />iPhone / iPad</button>
          <button role="tab" aria-selected={platform === 'android'} onClick={() => setPlatform('android')}><Smartphone size={17} />安卓</button>
        </div>
        {platform === 'desktop' && <ol className="install-steps"><li><b>1</b><span>用 Chrome 或 Edge 打开本站。</span></li><li><b>2</b><span>点击地址栏右侧的安装图标，或浏览器菜单中的“安装星芽学伴”。</span></li><li><b>3</b><span>确认安装。桌面会出现独立应用图标，可固定到任务栏或 Dock。</span></li></ol>}
        {platform === 'ios' && <ol className="install-steps"><li><b>1</b><span>用 Safari 打开本站，不要用应用内嵌浏览器。</span></li><li><b>2</b><span>点击“分享”按钮 <ExternalLink size={15} />，选择“添加到主屏幕”。</span></li><li><b>3</b><span>确认添加，从主屏幕图标打开即可全屏使用。</span></li></ol>}
        {platform === 'android' && <ol className="install-steps"><li><b>1</b><span>用 Chrome 打开本站，等待页面加载完成。</span></li><li><b>2</b><span>点击右上角菜单，选择“安装应用”或“添加到主屏幕”。</span></li><li><b>3</b><span>确认后，桌面会出现星芽图标。</span></li></ol>}
        {promptEvent && <button className="button button-primary button-full" onClick={() => void onInstall()}><SquarePlus size={18} />一键安装到桌面</button>}
        <p className="inline-note">这是可安装的网页应用（PWA），不是原生系统小组件。系统不支持直接安装时，仍可“创建快捷方式”。离线功能需先联网打开一次；语音识别和大模型服务仍可能需要网络。</p>
      </>}
    </Modal>
  );
}
