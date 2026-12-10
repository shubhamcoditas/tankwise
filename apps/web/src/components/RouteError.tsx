import { isRouteErrorResponse, useRouteError } from "react-router";
import { Button, PageState } from "@coditas-ai/sunset-ui";

/** Shown when a page throws while rendering. */
export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error instanceof Error ? error.message : "Unknown error";
  return (
    <PageState state="error" title="This page hit a problem" description={message}>
      <Button variant="secondary" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </PageState>
  );
}
