import { useEffect, useState } from "react";
import { BrandLockup } from "../layout/BrandMark.jsx";

// The brand transition must not hide already-rendered content while unrelated
// images continue downloading.
const MAXIMUM_WAIT = 650;
const FADE_DURATION = 180;

export default function FirstLoadLoader() {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let waitTimer;
    let exitTimer;

    const finish = () => {
      window.clearTimeout(waitTimer);
      window.removeEventListener("load", finish);
      setLeaving(true);
      exitTimer = window.setTimeout(() => setVisible(false), FADE_DURATION);
    };

    if (document.readyState === "complete") {
      finish();
    } else {
      window.addEventListener("load", finish, { once: true });
      waitTimer = window.setTimeout(finish, MAXIMUM_WAIT);
    }

    return () => {
      window.removeEventListener("load", finish);
      window.clearTimeout(waitTimer);
      window.clearTimeout(exitTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className={`first-load-loader${leaving ? " is-leaving" : ""}`} role="status" aria-live="polite" aria-label="Loading Award Arts">
      <div className="first-load-loader__panel" aria-hidden="true">
        <BrandLockup />
        <div className="first-load-loader__bar">
          <span />
        </div>
      </div>
    </div>
  );
}
