import { createFileRoute, redirect } from "@tanstack/react-router";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { isGuestSessionActive } from "@/lib/localDb";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    if (typeof window === "undefined") return;

    if (isGuestSessionActive()) {
      throw redirect({ to: "/home" });
    }

    const firebaseUser = await new Promise((resolve) => {
      if (auth.currentUser) {
        resolve(auth.currentUser);
        return;
      }
      const timeout = setTimeout(() => resolve(null), 1500);
      const unsubscribe = onAuthStateChanged(
        auth,
        (u) => {
          clearTimeout(timeout);
          unsubscribe();
          resolve(u);
        },
        () => {
          clearTimeout(timeout);
          resolve(null);
        }
      );
    });

    if (firebaseUser) throw redirect({ to: "/home" });

    const seenOnboarding = window.localStorage.getItem("mr-onboarded");
    if (seenOnboarding) throw redirect({ to: "/auth" });
    throw redirect({ to: "/onboarding" });
  },
  component: () => null,
});
