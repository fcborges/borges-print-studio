import { useEffect, useState } from "react";
import { Download } from "lucide-react";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function useInstallControl() {
  const [installed, setInstalled] = useState(isStandalone);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => { setInstalled(true); setPrompt(null); setHelp(false); };
    const onModeChange = () => setInstalled(isStandalone());
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    media.addEventListener("change", onModeChange);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      media.removeEventListener("change", onModeChange);
    };
  }, []);

  async function install() {
    if (!prompt) { setHelp(value => !value); return; }
    const pending = prompt;
    setPrompt(null);
    try {
      await pending.prompt();
      await pending.userChoice;
    } catch { setHelp(true); }
  }

  if (installed) return null;
  return <div className="pwa-control">
    <button className="pwa-install" type="button" onClick={install} aria-expanded={prompt ? undefined : help}>
      <Download size={18} aria-hidden="true"/> Instalar Studio
    </button>
    {help && <div className="pwa-help" role="status">
      <p><strong>Android:</strong> no Chrome, abra o menu ⋮ e escolha Instalar app ou Adicionar à tela inicial.</p>
      <p><strong>iPhone:</strong> no Safari, toque em Compartilhar e em Adicionar à Tela de Início.</p>
      <p>Se estiver em outro aplicativo, abra o endereço do Studio no navegador.</p>
    </div>}
  </div>;
}
