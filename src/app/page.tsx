import { Suspense } from "react";
import { ReviewRoomClient } from "@/components/review/review-room-client";

export default function Home() {
  return (
    <Suspense fallback={<main className="loading-screen">Opening review room</main>}>
      <ReviewRoomClient />
    </Suspense>
  );
}
