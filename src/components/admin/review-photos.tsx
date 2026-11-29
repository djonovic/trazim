"use client";

import { useState, useTransition } from "react";
import { removeReviewPhoto } from "@/app/actions/admin";
import { ReviewPhotos } from "@/components/reviews/review-photos";
import { useRouter } from "@/i18n/navigation";

/** Thumbnails an admin can open, and remove, on the review moderation list. */
export function AdminReviewPhotos({
  photos,
}: {
  photos: { id: string; url: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState(false);
  const [, startTransition] = useTransition();
  if (!photos.length) return null;
  return (
    <div className="space-y-1">
      <ReviewPhotos
        photos={photos}
        alt="Fotografija uz recenziju"
        removeLabel="Ukloni sliku"
        onRemove={(id) => {
          if (
            !window.confirm(
              "Ukloniti ovu fotografiju? Više se neće vidjeti na profilu.",
            )
          )
            return;
          startTransition(async () => {
            const res = await removeReviewPhoto(id);
            setError(!res.ok);
            if (res.ok) router.refresh();
          });
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          Fotografija nije uklonjena.
        </p>
      )}
    </div>
  );
}
