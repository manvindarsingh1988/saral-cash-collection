import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { apiBase } from "../lib/apiBase";

import AdminLayout from "./layouts/AdminLayout";
import RetailUserLayout from "./layouts/RetailUserLayout";
import CollectorLayout from "./layouts/CollectorLayout";

import AdminDashboard from "../pages/dashboards/AdminDashboard";
import AdminLiveDashboard from "../pages/dashboards/AdminLiveDashboard";
import RetailDashboard from "../pages/dashboards/RetailDashboard";
import CollectorLedger from "../pages/collector/CollectorLedger";
import PendingApprovalsForCollector from "../pages/collector/PendingApprovalsForCollector";
import RetailerLiabilitiesForCollector from "../pages/collector/RetailerLiabilitiesForCollector";
import LedgerOtpRequests from "../pages/collector/LedgerOtpRequests";

import AddUser from "../pages/admin/AddUser";
import AssignRetail from "../pages/admin/AssignRetail";
import CollectorLiabilities from "../pages/admin/CollectorLiabilities";
import PendingApprovals from "../pages/admin/PendingApprovals";
import CreateDashboard from "../pages/admin/CreateDashboard";
import CollectorView from "../pages/admin/CollectorView";
import RetailerView from "../pages/admin/RetailerView";
import AccountentView from "../pages/admin/AccountentView";
import ZoneManagerView from "../pages/admin/ZoneManagerView";
import UserInfo from "../pages/admin/UserInfo";
import UserQRMapping from "../pages/admin/UserQRMapping";
import AdditionalFund from "../pages/admin/AdditionalFund";
import MarketLocations from "../pages/admin/MarketLocations";
import CashierLedger from "../pages/cashier/CashierLedger";

export default function UserSpecificDashboard() {
  const user = apiBase.getCurrentUser();
  const { UserType, Id } = user || {};
  const resolvedUserType =
    UserType === "Cashier" ? 13 : UserType === "MasterCashier" ? 14 : UserType === "ZoneManager" ? 20 : 15;

  if (
    UserType === "Admin" ||
    UserType === "Cashier" ||
    UserType === "MasterCashier" ||
    UserType === "ZoneManager"
  ) {
    return (
      <Routes>
        <Route element={<AdminLayout />}>
          <Route
            index
            element={
              <Navigate
                to={UserType === "Admin" ? "/dashboard/admin-live" : "/liabilities/retailer"}
                replace
              />
            }
          />

          <Route
            path="liabilities/retailer"
            element={<AdminDashboard userType={resolvedUserType} id={Id} />}
          />

          <Route
            path="liabilities/collector"
            element={<CollectorLiabilities userType={resolvedUserType} id={Id} />}
          />

          {UserType === "Cashier" && (
            <Route path="ledgers/cashier" element={<CashierLedger cashierUserId={Id} />} />
          )}

          <Route path="users/add" element={<AddUser />} />
          <Route path="users/assign-retail" element={<AssignRetail />} />
          <Route path="users/info" element={<UserInfo />} />
          {UserType === "Admin" && (
            <Route path="master-data/market-locations" element={<MarketLocations />} />
          )}

          {UserType === "Admin" && (
            <Route path="users/qr-mapping" element={<UserQRMapping />} />
          )}

          <Route
            path="approvals/pending"
            element={<PendingApprovals userType={resolvedUserType} id={Id} />}
          />

          <Route
            path="dashboard/create"
            element={<CreateDashboard userType={resolvedUserType} id={Id} />}
          />

          {UserType === "Admin" && (
            <Route path="dashboard/admin-live" element={<AdminLiveDashboard userType={resolvedUserType} id={Id} />} />
          )}

          {UserType === "Admin" && (
            <Route path="dashboard/retailer-view" element={<RetailerView />} />
          )}

          {UserType === "Admin" && (
            <Route path="dashboard/accountent-view" element={<AccountentView />} />
          )}

          {UserType === "Admin" && (
            <Route path="dashboard/zone-manager-view" element={<ZoneManagerView />} />
          )}

          {UserType === "Admin" && (
            <Route path="dashboard/collector-view" element={<CollectorView />} />
          )}

          {UserType === "Admin" && (
            <Route path="fund/additional" element={<AdditionalFund />} />
          )}
        </Route>
      </Routes>
    );
  }

  if (UserType === "Collector") {
    const renderCollectorRoutes = () => (
      <Routes>
        <Route
          path="/collector-ledgers"
          element={<CollectorLedger collectorUserId={Id} />}
        />
        <Route
          path="/pending-approvals"
          element={<PendingApprovalsForCollector collectorUserId={Id} />}
        />
        <Route
          path="/otp-requests"
          element={<LedgerOtpRequests collectorUserId={Id} />}
        />
        <Route
          path="/"
          element={<RetailerLiabilitiesForCollector collectorUserId={Id} />}
        />
      </Routes>
    );

    return <CollectorLayout>{renderCollectorRoutes()}</CollectorLayout>;
  }

  if (UserType === "Retailer") {
    const renderRetailRoutes = () => (
      <Routes>
        <Route path="/" element={<RetailDashboard retailUserId={Id} />} />
      </Routes>
    );

    return <RetailUserLayout>{renderRetailRoutes()}</RetailUserLayout>;
  }
}
