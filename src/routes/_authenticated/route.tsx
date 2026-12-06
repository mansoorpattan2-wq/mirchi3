import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { isGuestSessionActive, loadFarmerProfile } from "@/lib/localDb";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    if (typeof window !== "undefined" && isGuestSessionActive()) {
      return { user: loadFarmerProfile() };
    }

    const firebaseUser = await new Promise((resolve) => {
      if (auth.currentUser) {
        resolve(auth.currentUser);
        return;
      }
      const timeout = setTimeout(() => resolve(null), 2000);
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

    if (firebaseUser) return { user: firebaseUser };

    throw redirect({ to: "/auth" });
  },
  component: () => <Outlet />,
});
