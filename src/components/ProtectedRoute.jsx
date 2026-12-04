import React, { useEffect, useState } from "react";
import { Navigate, useNavigate, useLocation } from "react-router-dom";
import { apiBase } from "../lib/apiBase";

const routesForRoles = {
  Admin: [
    "/",
    "/liabilities/retailer",
    "/liabilities/collector",
    "/ledgers/cashier",
    "/users/assign-retail",
    "/approvals/pending",
    "/dashboard/create",
    "/dashboard/admin-live",
    "/dashboard/retailer-view",
    "/dashboard/accountent-view",
    "/dashboard/zone-manager-view",
    "/dashboard/collector-view",
    "/fund/additional",
    "/users/add",
    "/users/info",
    "/users/qr-mapping",
    "/master-data/market-locations"
  ],
  Cashier: [
    "/",
    "/liabilities/retailer",
    "/liabilities/collector",
    "/ledgers/cashier",
    "/users/assign-retail",
    "/approvals/pending",
    "/dashboard/create",
    "/users/add",
    "/users/info"
  ],
  MasterCashier: [
    "/",
    "/liabilities/retailer",
    "/liabilities/collector",
    "/ledgers/cashier",
    "/users/assign-retail",
    "/approvals/pending",
    "/dashboard/create",
    "/users/add",
    "/users/info"
  ],
  ZoneManager: [
    "/",
    "/liabilities/retailer",
    "/liabilities/collector"
  ],
  Collector: ["/", "/collector-ledgers", "/pending-approvals", "/otp-requests"],
  Retailer: ["/"],
};

export default function ProtectedRoute({ children }) {
  const [user, setUser] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const currentUser = apiBase.getCurrentUser();
    if (!currentUser?.UserType || !routesForRoles[currentUser.UserType]) {
      navigate("/signin", { replace: true });
    } else {
      setUser(currentUser);
    }
  }, [navigate, location.pathname]);

  if (!user) return null;

  const allowedRoutes = routesForRoles[user.UserType] || [];

  return allowedRoutes.includes(location.pathname)
    ? children
    : <Navigate to="/" replace />;
}
