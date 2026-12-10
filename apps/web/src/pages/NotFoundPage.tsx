import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Illustration, Page } from "@coditas-ai/sunset-ui";

export function NotFoundPage() {
  return (
    <Page>
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Illustration name="no-results" />
          </EmptyMedia>
          <EmptyTitle>Page not found</EmptyTitle>
          <EmptyDescription>The address may be wrong, or the page has moved.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button href="/">Go to the dashboard</Button>
        </EmptyContent>
      </Empty>
    </Page>
  );
}
