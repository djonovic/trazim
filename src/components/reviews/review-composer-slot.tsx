"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";

type Props = {
  businessId: string;
  businessName: string;
  ownerId: string | null;
};

/**
 * The composer sits under the reviews, well below the first screen. Load its
 * client code (and the photo uploader) once the section is near the viewport.
 */
export function ReviewComposerSlot(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [Composer, setComposer] = useState<ComponentType<Props> | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        void import("./review-composer").then((mod) => {
          setComposer(() => mod.ReviewComposer);
        });
      },
      { rootMargin: "600px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={Composer ? undefined : "h-11"}>
      {Composer && <Composer {...props} />}
    </div>
  );
}
