import { Suspense } from "react";
import { BrainPage } from "@/components/brain/BrainPage";
import { GettingStarted } from "@/components/onboarding/GettingStarted";

export default function Page() {
  return (
    <Suspense>
      <GettingStarted />
      <BrainPage />
    </Suspense>
  );
}
