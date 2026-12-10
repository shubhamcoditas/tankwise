import { createBrowserRouter } from "react-router";
import { AppShell } from "@/components/AppShell";
import { RouteError } from "@/components/RouteError";
import { RequireAuth, RequireRole } from "@/auth/RequireAuth";
import { LoginPage } from "@/pages/auth/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { DashboardPage } from "@/pages/dashboard/DashboardPage";
import { VesselsPage } from "@/pages/vessels/VesselsPage";
import { VesselDetailPage } from "@/pages/vessels/VesselDetailPage";
import { PortsPage } from "@/pages/ports/PortsPage";
import { PortDetailPage } from "@/pages/ports/PortDetailPage";
import { ProductsPage } from "@/pages/products/ProductsPage";
import { ProductDetailPage } from "@/pages/products/ProductDetailPage";
import { CustomersPage } from "@/pages/customers/CustomersPage";
import { CustomerDetailPage } from "@/pages/customers/CustomerDetailPage";
import { OrdersPage } from "@/pages/orders/OrdersPage";
import { OrderDetailPage } from "@/pages/orders/OrderDetailPage";
import { VoyagesPage } from "@/pages/voyages/VoyagesPage";
import { VoyageDetailPage } from "@/pages/voyages/VoyageDetailPage";
import { ManifestsPage } from "@/pages/manifests/ManifestsPage";
import { ManifestDetailPage } from "@/pages/manifests/ManifestDetailPage";
import { CleaningsPage } from "@/pages/cleanings/CleaningsPage";
import { RulesPage } from "@/pages/rules/RulesPage";
import { UsersPage } from "@/pages/users/UsersPage";

/** Every page in the app. Add a sidebar entry for a new top-level page in components/AppShell.tsx. */
export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [
      {
        element: <AppShell />,
        errorElement: <RouteError />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: "orders", element: <OrdersPage /> },
          { path: "orders/:id", element: <OrderDetailPage /> },
          { path: "customers", element: <CustomersPage /> },
          { path: "customers/:id", element: <CustomerDetailPage /> },
          { path: "voyages", element: <VoyagesPage /> },
          { path: "voyages/:id", element: <VoyageDetailPage /> },
          { path: "manifests", element: <ManifestsPage /> },
          { path: "manifests/:id", element: <ManifestDetailPage /> },
          { path: "cleanings", element: <CleaningsPage /> },
          { path: "vessels", element: <VesselsPage /> },
          { path: "vessels/:id", element: <VesselDetailPage /> },
          { path: "ports", element: <PortsPage /> },
          { path: "ports/:id", element: <PortDetailPage /> },
          { path: "products", element: <ProductsPage /> },
          { path: "products/:id", element: <ProductDetailPage /> },
          { path: "rules", element: <RulesPage /> },
          { element: <RequireRole roles={["admin"]} />, children: [{ path: "users", element: <UsersPage /> }] },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
