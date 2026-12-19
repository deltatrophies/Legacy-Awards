import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { useLocation } from "@/compat/navigation";
import { settingsApi } from "../../services/apiClient.js";
import "../../styles/components/assistant.css";

const AwardGuide = lazy(() => import("./AwardGuide.jsx"));

let greeted = false;

function AssistantLauncher({ settings, pathname, turns, setTurns }) {
  const dialog = useRef(null);
  const [opened, setOpened] = useState(false);
  const [active, setActive] = useState(false);
  const [greeting, setGreeting] = useState(false);
  const [wave, setWave] = useState("welcome");
  useEffect(() => {
    if (greeted) return;
    const timer = window.setTimeout(() => {
      greeted = true;
      setGreeting(true);
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);
  function open() {
    greeted = true;
    setOpened(true);
    setActive(true);
    dialog.current.showModal();
  }

  return <>
    <button type="button" className="aa-ask" onClick={open} aria-label="Ask Award Arts AI" aria-haspopup="dialog" aria-expanded={active}>
      <span className="aa-mascot" aria-hidden="true" data-wave={wave}
        onPointerEnter={event => {
          if (event.pointerType === "mouse" && !wave) setWave("hello");
        }}
        onAnimationEnd={() => setWave("")} />
      <span aria-hidden="true" className={greeting && !opened ? "aa-hello is-greeting" : "aa-hello"}>Hi! How can I help you?</span>
    </button>
    <dialog ref={dialog} className="aa-chat" aria-labelledby="aa-chat-title" data-lenis-prevent=""
      onClose={() => setActive(false)} onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
      <div className="aa-chat-panel">
        <div className="aa-chat-head">
          <span className="aa-chat-mark"><Sparkles aria-hidden="true" size={21} strokeWidth={1.6} /></span>
          <div><strong id="aa-chat-title">Award Arts</strong><span>AI award guide</span></div>
          <button type="button" aria-label="Close award guide" onClick={() => dialog.current.close()}><X size={19} /></button>
        </div>
        {opened && <Suspense fallback={<p role="status" className="aa-chat-progress">Opening the guide…</p>}>
          <AwardGuide turns={turns} setTurns={setTurns} settings={settings} pathname={pathname} active={active} onNavigate={() => dialog.current.close()} />
        </Suspense>}
      </div>
    </dialog>
  </>;
}

export default function AwardAssistant() {
  const [turns, setTurns] = useState([]);
  const location = useLocation();
  const [settings, setSettings] = useState({});
  useEffect(() => {
    let active = true;
    settingsApi.get().then(value => { if (active && value) setSettings(value); }).catch(() => {});
    return () => { active = false; };
  }, []);

  if (["/login", "/cart"].includes(location.pathname)) return null;

  return <AssistantLauncher key={location.pathname} turns={turns} setTurns={setTurns} settings={settings} pathname={location.pathname} />;
}
