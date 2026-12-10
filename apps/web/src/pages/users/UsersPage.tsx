import { useState } from "react";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
  Page,
  PageHeader,
  Switch,
  toast,
} from "@coditas-ai/sunset-ui";
import { PlusIcon } from "@phosphor-icons/react";
import { useCreateUser, useUpdateUser, useUsers } from "@/api/users";
import type { Role, UserRow } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { DataTable, type Column } from "@/components/DataTable";
import { FilterSelect, ListFilters } from "@/components/Filters";
import { ListCard } from "@/components/ListCard";
import { formatDateTime } from "@/lib/format";
import { ROLES, roleLabel } from "@/lib/labels";
import { useListState } from "@/lib/useListState";

const columns: Column<UserRow>[] = [
  { key: "name", header: "Name", sortKey: "name", render: (u) => <><strong>{u.name}</strong><div className="tw-muted tw-small">{u.email}</div></> },
  { key: "role", header: "Role", sortKey: "role", render: (u) => <Badge variant={u.role === "admin" ? "violet" : "secondary"}>{roleLabel[u.role]}</Badge> },
  { key: "active", header: "Status", render: (u) => (u.active ? <Badge variant="success" dot>Active</Badge> : <Badge variant="secondary">Disabled</Badge>) },
  { key: "last", header: "Last sign-in", sortKey: "lastLoginAt", render: (u) => (u.lastLoginAt ? formatDateTime(u.lastLoginAt) : <span className="tw-muted">Never</span>) },
  { key: "created", header: "Added", sortKey: "createdAt", render: (u) => formatDateTime(u.createdAt) },
];

export function UsersPage() {
  const list = useListState(["role"] as const, { sort: "name" });
  const query = useUsers(list.query);
  const [editing, setEditing] = useState<UserRow | "new" | null>(null);

  return (
    <>
      <PageHeader
        title="Users"
        description="Who can sign in to Tankwise and what they can change."
        actions={
          <Button onClick={() => setEditing("new")}>
            <PlusIcon /> Add user
          </Button>
        }
      />
      <Page>
        <ListCard>
          <ListFilters search={list.q} onSearch={list.setQ} searchPlaceholder="Search name or email" activeCount={list.activeFilterCount} onClear={list.clear}>
            <FilterSelect label="Role" allLabel="All roles" value={list.filters.role} onChange={(v) => list.setFilter("role", v)} options={ROLES.map((r) => ({ value: r, label: roleLabel[r] }))} />
          </ListFilters>
          <DataTable
            columns={columns}
            rows={query.data?.data}
            rowKey={(u) => u.id}
            loading={query.isFetching}
            onRowClick={setEditing}
            sort={list.sort}
            order={list.order}
            onSortChange={list.setSort}
            filtered={list.activeFilterCount > 0}
            paging={{ page: list.page, pageSize: list.pageSize, total: query.data?.total ?? 0, onPageChange: list.setPage, onPageSizeChange: list.setPageSize, label: "users" }}
          />
        </ListCard>
      </Page>
      {editing && <UserDialog user={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function UserDialog({ user, onClose }: { user?: UserRow; onClose: () => void }) {
  const create = useCreateUser();
  const update = useUpdateUser();
  const { user: me } = useAuth();
  const mutation = user ? update : create;
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [role, setRole] = useState<Role>(user?.role ?? "viewer");
  const [active, setActive] = useState(user?.active ?? true);
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const isMe = user?.id === me?.id;

  const errors: Record<string, string> = {};
  if (!name.trim()) errors.name = "Enter a name.";
  if (!user && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a full email address.";
  if (!user && password.length < 8) errors.password = "At least 8 characters.";
  if (user && password && password.length < 8) errors.password = "At least 8 characters.";
  const err = (k: string) => (touched ? errors[k] : undefined);

  async function save() {
    setTouched(true);
    if (Object.keys(errors).length) return;
    try {
      if (user) await update.mutateAsync({ id: user.id, name: name.trim(), role, active, ...(password ? { password } : {}) });
      else await create.mutateAsync({ name: name.trim(), email: email.trim(), role, password });
      toast.success(user ? "User saved" : `${name} can now sign in`);
      onClose();
    } catch {
      /* shown below */
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{user ? `Edit ${user.name}` : "Add a user"}</DialogTitle>
        </DialogHeader>
        <div className="tw-form">
          <Field data-invalid={err("name") ? true : undefined}>
            <FieldLabel htmlFor="u-name">Name</FieldLabel>
            <Input id="u-name" value={name} onChange={(e) => setName(e.target.value)} />
            {err("name") && <FieldError errors={[{ message: err("name")! }]} />}
          </Field>
          <Field data-invalid={err("email") ? true : undefined}>
            <FieldLabel htmlFor="u-email">Email</FieldLabel>
            <Input id="u-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!!user} />
            {err("email") && <FieldError errors={[{ message: err("email")! }]} />}
          </Field>
          <Field>
            <FieldLabel htmlFor="u-role">Role</FieldLabel>
            <NativeSelect id="u-role" value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={isMe}>
              {ROLES.map((r) => (
                <NativeSelectOption key={r} value={r}>
                  {roleLabel[r]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {isMe && <FieldDescription>You can't change your own role.</FieldDescription>}
          </Field>
          <Field data-invalid={err("password") ? true : undefined}>
            <FieldLabel htmlFor="u-password">{user ? "New password" : "Password"}</FieldLabel>
            <Input id="u-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            {err("password") ? <FieldError errors={[{ message: err("password")! }]} /> : <FieldDescription>{user ? "Leave empty to keep the current password." : "At least 8 characters."}</FieldDescription>}
          </Field>
          {user && (
            <Field orientation="horizontal">
              <Switch id="u-active" checked={active} onCheckedChange={setActive} disabled={isMe} />
              <FieldLabel htmlFor="u-active">Can sign in</FieldLabel>
            </Field>
          )}
        </div>
        {mutation.error && (
          <Alert variant="destructive">
            <AlertDescription>{mutation.error.message}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={mutation.isPending}>
            {user ? "Save" : "Add user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
