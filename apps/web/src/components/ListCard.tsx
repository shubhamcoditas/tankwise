import type { ReactNode } from "react";
import { Card, CardContent } from "@coditas-ai/sunset-ui";

/** The card a list page's filters, table and pager sit in. It never cuts the table short. */
export function ListCard({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardContent collapse={false}>{children}</CardContent>
    </Card>
  );
}
