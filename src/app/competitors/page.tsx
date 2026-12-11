import { Suspense } from "react";
import { CompetitorsView } from "@/components/competitors/CompetitorsView";

export default function CompetitorsPage() {
  return (
    <Suspense>
      <CompetitorsView />
    </Suspense>
  );
}
