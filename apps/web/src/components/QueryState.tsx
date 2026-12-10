import type { ReactNode } from "react";
import { Button, Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Illustration, PageState } from "@coditas-ai/sunset-ui";
import { ApiError } from "@/api/client";

/** Shows loading or error for a page-level query, or renders the page when the data is there. */
export function QueryState<T>({
  query,
  children,
  loadingTitle = "Loading",
}: {
  query: { data: T | undefined; isLoading: boolean; error: unknown; refetch: () => unknown };
  children: (data: T) => ReactNode;
  loadingTitle?: string;
}) {
  if (query.isLoading) return <PageState state="loading" title={loadingTitle} />;
  if (query.error || query.data === undefined) {
    const err = query.error;
    const notFound = err instanceof ApiError && err.status === 404;
    return (
      <PageState
        state="error"
        title={notFound ? "Not found" : "Couldn't load this page"}
        description={err instanceof Error ? err.message : "Something went wrong."}
      >
        {!notFound && (
          <Button variant="secondary" onClick={() => query.refetch()}>
            Try again
          </Button>
        )}
      </PageState>
    );
  }
  return <>{children(query.data)}</>;
}

/** The placeholder for an empty list. */
export function EmptyState({ title, description, filtered }: { title: string; description?: string; filtered?: boolean }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <Illustration name={filtered ? "no-results" : "no-data"} />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
    </Empty>
  );
}
