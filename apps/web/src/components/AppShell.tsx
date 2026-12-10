import { Outlet, useLocation, useNavigate } from "react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  Sidebar,
  SidebarBrand,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarNav,
  SidebarProvider,
  SidebarSearch,
  SidebarUser,
  TopBar,
  UserBadge,
  useCanvasScrollReset,
} from "@coditas-ai/sunset-ui";
import {
  SignOutIcon,
  BroomIcon,
  ClipboardTextIcon,
  DropIcon,
  FlaskIcon,
  MapPinIcon,
  NavigationArrowIcon,
  ShieldCheckIcon,
  BoatIcon,
  SquaresFourIcon,
  UsersIcon,
  UserGearIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useAuth } from "@/auth/AuthProvider";
import { roleLabel } from "@/lib/labels";
import type { Role } from "@/api/types";

interface NavItem {
  label: string;
  path: string;
  icon: Icon;
  roles?: Role[];
}

/** The sidebar menu. Add a page here and in router.tsx. */
export const NAV: { label: string; items: NavItem[] }[] = [
  { label: "Overview", items: [{ label: "Dashboard", path: "/", icon: SquaresFourIcon }] },
  {
    label: "Commercial",
    items: [
      { label: "Cargo orders", path: "/orders", icon: DropIcon },
      { label: "Customers", path: "/customers", icon: UsersIcon },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Voyages", path: "/voyages", icon: NavigationArrowIcon },
      { label: "Manifests", path: "/manifests", icon: ClipboardTextIcon },
      { label: "Tank cleanings", path: "/cleanings", icon: BroomIcon },
    ],
  },
  {
    label: "Fleet",
    items: [
      { label: "Vessels", path: "/vessels", icon: BoatIcon },
      { label: "Ports", path: "/ports", icon: MapPinIcon },
    ],
  },
  {
    label: "Reference",
    items: [
      { label: "Products", path: "/products", icon: FlaskIcon },
      { label: "Safety rules", path: "/rules", icon: ShieldCheckIcon },
    ],
  },
  { label: "Admin", items: [{ label: "Users", path: "/users", icon: UserGearIcon, roles: ["admin"] }] },
];

function isActive(path: string, pathname: string) {
  return path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);
}

function Logo() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--sunset-primary)" />
      <path d="M4 13.5h16l-2.6 4.5H6.6z M8 12.5V8h8v4.5" fill="var(--sunset-primary-foreground)" />
    </svg>
  );
}

function Crumbs() {
  const { pathname } = useLocation();
  const section = NAV.find((g) => g.items.some((i) => isActive(i.path, pathname)));
  const item = section?.items.find((i) => isActive(i.path, pathname));
  if (!section || !item) return null;
  const isDetail = pathname !== item.path;
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>{section.label}</BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          {isDetail ? <BreadcrumbLink href={item.path}>{item.label}</BreadcrumbLink> : <BreadcrumbPage>{item.label}</BreadcrumbPage>}
        </BreadcrumbItem>
        {isDetail && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Details</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

export function AppShell() {
  const { user, logout, can } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useCanvasScrollReset(pathname);

  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || can(...i.roles)) })).filter((g) => g.items.length);

  return (
    <SidebarProvider persist="tankwise_sidebar">
      <Sidebar collapsible="icon">
        <SidebarContent>
          <SidebarHeader>
            <SidebarBrand name="Tankwise" description="Chemical tanker operations" logo={<Logo />} collapsedLogo={<Logo />} href="/" themeToggle={false} />
          </SidebarHeader>
          <SidebarNav>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarSearch>
                  <CommandInput placeholder="Go to a page…" />
                  <CommandList>
                    {groups.map((g) => (
                      <CommandGroup key={g.label} heading={g.label}>
                        {g.items.map((i) => (
                          <CommandItem key={i.path} onSelect={() => navigate(i.path)}>
                            {i.label}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    ))}
                  </CommandList>
                </SidebarSearch>
              </SidebarGroupContent>
            </SidebarGroup>
            {groups.map((g) => (
              <SidebarGroup key={g.label}>
                <SidebarGroupLabel>{g.label}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {g.items.map(({ label, path, icon: ItemIcon }) => (
                      <SidebarMenuItem key={path}>
                        <SidebarMenuButton href={path} isActive={isActive(path, pathname)} tooltip={label}>
                          <ItemIcon weight="duotone" />
                          <span>{label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </SidebarNav>
          <SidebarGroup>
            {user && (
              <SidebarUser name={user.name} subtitle={roleLabel[user.role]}>
                <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => logout()}>Sign out</DropdownMenuItem>
              </SidebarUser>
            )}
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <TopBar
          breadcrumb={<Crumbs />}
          actions={
            user && (
              <>
                <UserBadge name={user.name} subtitle={roleLabel[user.role]} variant="badge-name" />
                <Button variant="ghost" size="small" onClick={logout}>
                  <SignOutIcon /> Sign out
                </Button>
              </>
            )
          }
        />
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
}
