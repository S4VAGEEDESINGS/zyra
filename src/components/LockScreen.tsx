import { useEffect, useRef, useState } from "react";
import { Lock } from "lucide-react";
import { useT } from "../lib/i18n";
import { useSettingsStore } from "../stores/settingsStore";
import { useUiStore } from "../stores/uiStore";
import { hashPin } from "../lib/crypto";
import { Button } from "./ui";

export function LockScreen() {
  const t = useT();
  const settings = useSettingsStore((s) => s.settings);
  const setLocked = useUiStore((s) => s.setLocked);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async () => {
    if (checking || pin.length === 0) return;
    setChecking(true);
    const hash = await hashPin(pin, settings.pinSalt);
    setChecking(false);
    if (hash === settings.pinHash) {
      setPin("");
      setError(false);
      setLocked(false);
    } else {
      setError(true);
      setPin("");
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden p-4"
      style={{
        backgroundColor: "rgb(var(--c-bg))",
        backgroundImage:
          "radial-gradient(820px 560px at 6% -10%, rgb(var(--bg-glow) / 0.24), transparent 62%), radial-gradient(700px 520px at 98% 0%, rgb(var(--bg-glow-2) / 0.22), transparent 64%), radial-gradient(900px 640px at 54% 116%, rgb(var(--bg-glow-2) / 0.14), transparent 66%)",
      }}
    >
      <div className="glass-strong w-full max-w-xs animate-scale-in p-8 text-center">
        <div className="relative mx-auto mb-4 h-16 w-16">
          <div className="absolute inset-0 rounded-[18px] bg-accent/35 blur-xl" />
          <img
            src="/icon.png"
            alt="ZYRA"
            className="splash-icon relative h-16 w-16 rounded-[18px]"
          />
        </div>
        <h1 className="text-lg font-semibold tracking-tight">{t("lock.title")}</h1>
        <p className="mt-1 text-xs text-muted">{t("lock.subtitle")}</p>
        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <input
            ref={inputRef}
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
              setError(false);
            }}
            placeholder={t("lock.placeholder")}
            className={`input text-center text-xl tracking-[0.4em] ${
              error ? "border-red-400/70" : ""
            }`}
          />
          {error && <p className="text-xs text-red-400">{t("lock.wrong")}</p>}
          <Button
            type="submit"
            className="w-full"
            icon={<Lock size={15} />}
            disabled={checking || pin.length < 4}
          >
            {t("lock.unlock")}
          </Button>
        </form>
        <p className="mt-4 text-[10px] text-muted/60">ZYRA · {settings.username}</p>
      </div>
    </div>
  );
}
