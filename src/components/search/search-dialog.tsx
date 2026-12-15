"use client";

import { Search } from "lucide-react";
import {
  createContext,
  use,
  useCallback,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type SearchOption = { slug: string; name: string; hint?: string };

type FlowProps = {
  initialService: SearchOption | null;
  popularServices: SearchOption[];
  popularCities: SearchOption[];
  onDone: () => void;
};

const SearchContext = createContext<{ open: (service?: SearchOption) => void }>(
  {
    open: () => {},
  },
);

export const useSearch = () => use(SearchContext);

export function SearchProvider({
  children,
  popularServices,
  popularCities,
}: {
  children: ReactNode;
  popularServices: SearchOption[];
  popularCities: SearchOption[];
}) {
  const [isOpen, setOpen] = useState(false);
  const [initialService, setInitialService] = useState<SearchOption | null>(
    null,
  );
  // The flow (and the Supabase client it searches with) loads on open, not
  // with the first paint.
  const [Flow, setFlow] = useState<ComponentType<FlowProps> | null>(null);

  const open = useCallback((service?: SearchOption) => {
    setInitialService(service ?? null);
    setOpen(true);
    void import("./search-flow").then((mod) => {
      setFlow(() => mod.SearchFlow);
    });
  }, []);

  return (
    <SearchContext value={{ open }}>
      {children}
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="top-0 max-w-none translate-y-0 gap-0 rounded-none p-0 sm:top-[12%] sm:max-w-lg sm:rounded-2xl"
        >
          {isOpen && Flow && (
            <Flow
              initialService={initialService}
              popularServices={popularServices}
              popularCities={popularCities}
              onDone={() => setOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </SearchContext>
  );
}

/** Button that opens the search dialog (header pill or hero search bar). */
export function SearchTrigger({
  label,
  variant = "pill",
  className,
}: {
  label: string;
  variant?: "pill" | "hero";
  className?: string;
}) {
  const { open } = useSearch();
  return (
    <button
      type="button"
      onClick={() => open()}
      className={cn(
        "flex items-center gap-2 border bg-white text-left text-muted-foreground transition-colors hover:border-primary/40",
        variant === "pill" && "h-10 rounded-full px-4 text-sm",
        variant === "hero" &&
          "h-14 w-full rounded-2xl px-5 text-base shadow-sm",
        className,
      )}
    >
      <Search
        className={variant === "hero" ? "size-5 text-primary" : "size-4"}
        aria-hidden
      />
      <span className="truncate">{label}</span>
    </button>
  );
}
