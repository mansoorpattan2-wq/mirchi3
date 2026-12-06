import { useEffect, useState } from "react";
import { loadAiKeyConfig } from "./aiKeyManager";

export function useOnlineStatus() {
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [offlineOnlyMode, setOfflineOnlyMode] = useState<boolean>(
    () => loadAiKeyConfig().offlineOnlyMode,
  );

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    const handleConfig = () => setOfflineOnlyMode(loadAiKeyConfig().offlineOnlyMode);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("mirchi_ai_config_updated", handleConfig);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("mirchi_ai_config_updated", handleConfig);
    };
  }, []);

  return {
    browserOnline,
    offlineOnlyMode,
    isEffectivelyOnline: browserOnline && !offlineOnlyMode,
  };
}
