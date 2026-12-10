import { useReference } from "@/api/dashboard";
import { humanize } from "@/lib/format";

/** Looks up a cargo category's name and colour from the reference data. */
export function useCategory(code: string | null | undefined) {
  const { data } = useReference();
  const cat = data?.categories.find((c) => c.code === code);
  return { name: cat?.name ?? humanize(code ?? ""), colour: cat?.colour ?? "var(--sunset-muted-foreground)", edible: cat?.edible ?? false };
}

/** A cargo category with its colour dot. */
export function CategoryChip({ code }: { code: string | null | undefined }) {
  const { name, colour } = useCategory(code);
  if (!code) return <span className="tw-muted">—</span>;
  return (
    <span className="tw-chip">
      <span className="tw-dot" style={{ background: colour }} aria-hidden="true" />
      {name}
    </span>
  );
}

/** A coating code as its readable name. */
export function CoatingName({ code }: { code: string }) {
  const { data } = useReference();
  return <>{data?.coatings.find((c) => c.code === code)?.name ?? humanize(code)}</>;
}
