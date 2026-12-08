import { Suspense } from "react";
import { CreateBoard } from "@/components/create/CreateBoard";
import { GettingStarted } from "@/components/onboarding/GettingStarted";

export default function CreatePage() {
  return (
    <Suspense>
      <GettingStarted />
      <CreateBoard />
    </Suspense>
  );
}
