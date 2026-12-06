import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import { PhoneShell } from "@/components/PhoneShell";
import { useLang } from "@/lib/i18n";
import { enableGuestSession } from "@/lib/localDb";
import { Mail, Lock, User as UserIcon, ArrowLeft, Phone, WifiOff } from "lucide-react";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in — MirchiRakshak AI" },
      { name: "description", content: "Sign in or create an account to protect your chili crop." },
    ],
  }),
  component: AuthPage,
});

function formatPhone(num: string) {
  const digits = num.replace(/\D/g, "");
  const nationalNumber = digits.startsWith("91") && digits.length === 12 ? digits.slice(2) : digits;
  if (!/^[6-9]\d{9}$/.test(nationalNumber)) {
    throw new Error("Enter a valid 10-digit Indian mobile number.");
  }
  return `+91${nationalNumber}`;
}

function getPhoneLoginEmail(phoneNumber: string) {
  return `phone_${phoneNumber.replace(/\D/g, "")}@phone.mirchirakshak.invalid`;
}

function AuthPage() {
  const { t } = useLang();
  const nav = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signInType, setSignInType] = useState<"email" | "phone">("email");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function google() {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      toast.success("Signed in with Google!");
      nav({ to: "/home" });
    } catch (e: any) {
      console.error("Google auth error:", e);
      if (e?.code === "auth/popup-closed-by-user") return;
      if (e?.code === "auth/operation-not-allowed") {
        toast.error("Google Auth is not enabled in Firebase Console yet. Please use Email sign-in.");
      } else {
        toast.error(e?.message?.replace("Firebase: ", "") || "Google sign-in failed.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const phoneLoginEmail = signInType === "phone"
        ? getPhoneLoginEmail(formatPhone(phone))
        : undefined;
      const loginEmail = phoneLoginEmail || email;

      if (mode === "signup") {
        const userCredential = await createUserWithEmailAndPassword(auth, loginEmail, password);
        if (name.trim() && userCredential.user) {
          await updateProfile(userCredential.user, { displayName: name.trim() });
        }
        toast.success("Account created successfully!");
      } else {
        await signInWithEmailAndPassword(auth, loginEmail, password);
        toast.success("Signed in successfully!");
      }
      nav({ to: "/home" });
    } catch (e: any) {
      console.error("Auth error:", e);
      const msg = e?.message || "Authentication failed";
      toast.error(msg.replace("Firebase: ", ""));
    } finally {
      setLoading(false);
    }
  }

  return (
    <PhoneShell>
      <div className="min-h-screen flex flex-col px-6 pt-14 pb-8">
        <Link
          to="/onboarding"
          className="size-10 rounded-full bg-white ring-1 ring-black/5 grid place-items-center shadow-sm mb-6"
          aria-label="Back"
        >
          <ArrowLeft className="size-4" />
        </Link>

        <div className="mb-6">
          <p className="text-chili-600 font-telugu font-medium text-sm mb-1">{t("greeting")} 🙏</p>
          <h1 className="text-3xl font-bold tracking-tight text-stone-900">
            {mode === "signin" ? t("welcomeBack") : t("createAccount")}
          </h1>
          <p className="mt-1.5 text-stone-500 text-sm">
            {mode === "signin" ? t("signInSub") : t("signUpSub")}
          </p>
        </div>

        <button
          onClick={google}
          disabled={loading}
          className="w-full bg-white ring-1 ring-black/10 rounded-2xl py-3.5 flex items-center justify-center gap-3 font-semibold text-stone-800 shadow-sm active:scale-[0.98] transition disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className="size-5">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.75h3.57c2.08-1.92 3.28-4.74 3.28-8.07z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.75c-.99.66-2.25 1.06-3.71 1.06-2.85 0-5.27-1.92-6.13-4.5H2.18v2.82C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.87 14.15A6.94 6.94 0 015.5 12c0-.75.13-1.48.36-2.15V7.03H2.18A11 11 0 001 12c0 1.77.42 3.45 1.18 4.97l3.69-2.82z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.03l3.69 2.82C6.73 7.3 9.15 5.38 12 5.38z"
            />
          </svg>
          {t("continueWithGoogle")}
        </button>

        <button
          type="button"
          onClick={() => {
            enableGuestSession(name.trim() || "Kisan Farmer");
            toast.success("Offline Field Mode activated!");
            nav({ to: "/home" });
          }}
          disabled={loading}
          className="mt-3 w-full bg-emerald-50 hover:bg-emerald-100 ring-1 ring-emerald-200 rounded-2xl py-3 flex items-center justify-center gap-2.5 text-sm font-bold text-emerald-900 shadow-2xs active:scale-[0.98] transition"
        >
          <WifiOff className="size-4 text-emerald-700" />
          <span>{t("continueOfflineField")}</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-stone-300 text-[10px] font-bold uppercase tracking-widest">
          <div className="flex-1 h-px bg-stone-200" /> {t("or")} {signInType === "phone" ? t("phone") : t("email")} <div className="flex-1 h-px bg-stone-200" />
        </div>

        <div className="grid grid-cols-2 p-1 bg-stone-100 rounded-2xl mb-4 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setSignInType("email");
              }}
              className={`py-2.5 rounded-xl transition flex items-center justify-center gap-2 ${
                signInType === "email"
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-500 hover:text-stone-700"
              }`}
            >
              <Mail className="size-3.5" />
              {t("signInWithEmail")}
            </button>
            <button
              type="button"
              onClick={() => {
                setSignInType("phone");
              }}
              className={`py-2.5 rounded-xl transition flex items-center justify-center gap-2 ${
                signInType === "phone"
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-500 hover:text-stone-700"
              }`}
            >
              <Phone className="size-3.5" />
              {t("signInWithPhone")}
            </button>
          </div>

          <form onSubmit={submit} className="space-y-3">
            {mode === "signup" && (
              <>
                <div className="relative">
                  <UserIcon className="size-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder={t("fullName")}
                    className="w-full pl-11 pr-4 py-3.5 bg-white ring-1 ring-black/10 rounded-2xl text-sm placeholder:text-stone-400 focus:ring-2 focus:ring-chili-600 outline-none"
                  />
                </div>
                {signInType === "email" && (
                  <div className="relative">
                    <Phone className="size-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      type="tel"
                      placeholder={t("phonePlaceholder")}
                      className="w-full pl-11 pr-4 py-3.5 bg-white ring-1 ring-black/10 rounded-2xl text-sm placeholder:text-stone-400 focus:ring-2 focus:ring-chili-600 outline-none"
                    />
                  </div>
                )}
              </>
            )}
            {signInType === "phone" ? (
              <div className="relative">
                <Phone className="size-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={t("phonePlaceholder")}
                  className="w-full pl-11 pr-4 py-3.5 bg-white ring-1 ring-black/10 rounded-2xl text-sm placeholder:text-stone-400 focus:ring-2 focus:ring-chili-600 outline-none"
                />
              </div>
            ) : (
              <div className="relative">
                <Mail className="size-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  type="email"
                  autoComplete="email"
                  placeholder={t("email")}
                  className="w-full pl-11 pr-4 py-3.5 bg-white ring-1 ring-black/10 rounded-2xl text-sm placeholder:text-stone-400 focus:ring-2 focus:ring-chili-600 outline-none"
                />
              </div>
            )}
            <div className="relative">
              <Lock className="size-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                type="password"
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                placeholder={t("password")}
                className="w-full pl-11 pr-4 py-3.5 bg-white ring-1 ring-black/10 rounded-2xl text-sm placeholder:text-stone-400 focus:ring-2 focus:ring-chili-600 outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-chili-600 text-white rounded-2xl py-4 font-semibold shadow-lg shadow-chili-600/30 active:scale-[0.98] transition disabled:opacity-60"
            >
              {loading ? "…" : mode === "signin" ? t("signIn") : t("signUp")}
            </button>
          </form>

        <button
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
          }}
          className="mt-auto pt-8 text-center text-sm text-stone-500"
        >
          {mode === "signin" ? (
            <>
              {t("newHere")}{" "}
              <span className="font-semibold text-chili-600">{t("signUp")}</span>
            </>
          ) : (
            <>
              {t("alreadyAccount")}{" "}
              <span className="font-semibold text-chili-600">{t("signIn")}</span>
            </>
          )}
        </button>
      </div>
    </PhoneShell>
  );
}
