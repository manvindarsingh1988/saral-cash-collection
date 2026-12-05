import React, { useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight, Eye, KeyRound, RefreshCw, TrendingUp, X } from "lucide-react";
import { apiBase } from "../../lib/apiBase";
import { sortTableRows } from "../../lib/tableSort";
import { formatIndianNumber } from "../../lib/utils";
import LadgerDetailsDialog from "../LedgerDetailsDialog";
import RetailerProjectionHistoryDialog from "../RetailerProjectionHistoryDialog";
import TooltipIconButton from "../TooltipIconButton";
import TruncatedCell from "../TruncatedCell";

function getColumns() {
  const columns = [
    { heading: "Retailer Name", key: "UserName", width: "240px" },
    { heading: "Opening Balance", key: "ClosingAmount", width: "140px" },
    { heading: "Current Sale", key: "CurrentAmount", width: "140px" },
    { heading: "Ewallet Pending Sale", key: "PendingAmount", width: "160px" },
    { heading: "Today Received Amount", key: "ReceivedAmount", width: "150px" },
    { heading: "Closing Amount", key: "ProjectionAmount", width: "140px" },
    { heading: "Hold Amount", key: "ProjectionAmountBeforeXMinutes", width: "140px" },
    { heading: "Pending Approval Amount", key: "PendingApprovalAmount", width: "160px" },
    { heading: "Laibility Amount", key: "LaibilityAmount", width: "140px" },
    { heading: "Projection Without Current Sale", key: "ProjectionAmountWithoutCurrentSale", width: "180px" },
    { heading: "Pending Amount(Collector)", key: "RetailerInitiatedAmount", width: "180px" },
    { heading: "Pending Amount(Accountent)", key: "CollectorInitiatedAmount", width: "190px" },
    { heading: "Counter Location", key: "CounterLocation", width: "180px" },
    { heading: "Distributor City", key: "DistributorCity", width: "170px" },
    { heading: "Market Location", key: "Remark", width: "190px" },
    { heading: "Action", key: "Action", width: "148px", isAction: true },
    { heading: "Linked Collector", key: "LinkedCollector", width: "180px" },
    { heading: "Linked Accountent", key: "LinkedMasterCashier", width: "220px" },
  ];

  

  return columns;
}

export default function RetailerLiabilityTable({
  data,
  visibleColumnKeys = null,
  enableHistoryOnName = true,
  showProjectionSnapshotAction = false,
  onProjectionSnapshotUpdated,
  groupByCity = false,
  groupByMarketLocation = false,
  enableOtpGeneration = false,
  otpCollectorId = "",
  hideDetailsActions = false,
  headingOverrides = {},
}) {
  const columns = (visibleColumnKeys?.length
    ? getColumns().filter((column) => visibleColumnKeys.includes(column.key))
    : getColumns()).map((column) => ({
      ...column,
      heading: headingOverrides[column.key] || column.heading,
    }));
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedRetailer, setSelectedRetailer] = useState(null);
  const [projectionRetailer, setProjectionRetailer] = useState(null);
  const [historyRetailer, setHistoryRetailer] = useState(null);
  const [updatingProjectionRetailerId, setUpdatingProjectionRetailerId] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());
  const [otpLoadingRetailerId, setOtpLoadingRetailerId] = useState("");
  const [generatedOtp, setGeneratedOtp] = useState(null);

  const [filters, setFilters] = useState({
    UserName: "",
    Amt: "",
    HandoverAmt: "",
    CollectedAmt: "",
    Status: "",
  });

  const [sortConfig, setSortConfig] = useState({
    key: null,
    direction: "asc",
  });

  const onSort = (key) => {
    setSortConfig((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" }
    );
  };

  const onFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const filteredData = sortTableRows(
    data.filter((item) => {
      return Object.entries(filters).every(([key, value]) => {
        if (!value) return true;
        const itemValue = item[key];
        if (itemValue === null || itemValue === undefined) return false;
        return itemValue.toString().toLowerCase().includes(value.toLowerCase());
      });
    }),
    sortConfig
  );

  const activeGroupKey = groupByMarketLocation
    ? "Remark"
    : groupByCity
    ? "DistributorCity"
    : null;
  const activeGroupLabel = groupByMarketLocation ? "market location" : "city";
  const activeGroupPluralLabel = groupByMarketLocation ? "market locations" : "cities";

  const groupedData = activeGroupKey
    ? Array.from(
        filteredData.reduce((groups, item) => {
          const groupValue = String(item[activeGroupKey] || "").trim() || `Unknown ${activeGroupLabel}`;
          const group = groups.get(groupValue) || [];
          group.push(item);
          groups.set(groupValue, group);
          return groups;
        }, new Map())
      ).sort(([groupA], [groupB]) => groupA.localeCompare(groupB))
    : null;

  const groupTotalKeys = new Set([
    "ClosingAmount",
    "CurrentAmount",
    "ReceivedAmount",
    "ProjectionAmount",
    "ProjectionAmountBeforeXMinutes",
    "PendingApprovalAmount",
    "LaibilityAmount",
    "ProjectionAmountWithoutCurrentSale",
  ]);

  const getGroupTotal = (items, key) =>
    items.reduce((sum, item) => sum + (Number(item[key]) || 0), 0);

  const toggleGroup = (groupValue) => {
    setCollapsedGroups((previous) => {
      const next = new Set(previous);
      if (next.has(groupValue)) next.delete(groupValue);
      else next.add(groupValue);
      return next;
    });
  };

  const allGroupsCollapsed =
    Boolean(groupedData?.length) &&
    groupedData.every(([groupValue]) => collapsedGroups.has(groupValue));

  const toggleAllGroups = () => {
    setCollapsedGroups(
      allGroupsCollapsed
        ? new Set()
        : new Set((groupedData || []).map(([groupValue]) => groupValue))
    );
  };

  const onMoreDetails = (retailUserId) => {
    setSelectedRetailer(retailUserId);
    setOpenDialog(true);
  };

  const onProjectionAmount = (retailer) => {
    setProjectionRetailer(retailer);
  };

  const onProjectionHistory = (retailer) => {
    setHistoryRetailer(retailer);
  };

  const onUpdateProjectionSnapshot = async (retailer) => {
    try {
      setUpdatingProjectionRetailerId(retailer.UserId);
      const result = await apiBase.updateRetailerProjectionAmountByDate(
        retailer.UserId
      );

      if (result?.Response === false) {
        throw new Error("Failed to update retailer projection amount.");
      }

      await onProjectionSnapshotUpdated?.();
    } catch (error) {
      alert(error.message || "Failed to update retailer projection amount.");
    } finally {
      setUpdatingProjectionRetailerId("");
    }
  };

  const onGenerateOtp = async (retailer) => {
    try {
      setOtpLoadingRetailerId(retailer.UserId);
      const result = await apiBase.generateLedgerOtp(retailer.UserId, otpCollectorId);
      if (!result?.Response || !result?.Otp) {
        throw new Error(result?.Message || "OTP generation failed.");
      }
      setGeneratedOtp({ retailerId: retailer.UserId, retailerName: retailer.UserName, otp: result.Otp });
    } catch (error) {
      alert(error.message || "OTP generation failed.");
    } finally {
      setOtpLoadingRetailerId("");
    }
  };

  const renderCellValue = (item, key) => {
    const numericKeys = [
      "LaibilityAmount",
      "PendingAmount",
      "PendingApprovalAmount",
      "ProjectionAmount",
      "ProjectionAmountBeforeXMinutes",
      "ClosingAmount",
      "CurrentAmount",
      "ReceivedAmount",
      "RetailerInitiatedAmount",
      "CollectorInitiatedAmount",
    ];

    const value = item[key];
    if (value === null || value === undefined || value === "") {
      return "";
    }

    if (numericKeys.includes(key)) {
      return `Rs ${formatIndianNumber(value)}`;
    }

    return value;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-lg bg-white p-4 shadow sm:p-6">
      {generatedOtp && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>OTP for {generatedOtp.retailerName || generatedOtp.retailerId}: <strong className="text-lg tracking-widest">{generatedOtp.otp}</strong> <span className="text-xs">(valid for 15 minutes)</span></span>
          <button type="button" onClick={() => setGeneratedOtp(null)} className="text-emerald-700 underline">Hide</button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-x-auto">
        <div className="app-table-shell h-full min-h-0 overflow-y-auto text-xs">
          <table
            className="app-table min-w-max table-fixed divide-y divide-gray-200"
            style={{ width: "max-content", minWidth: "100%" }}
          >
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 py-2 text-left ${
                      col.key === "UserName" ? "whitespace-nowrap" : "whitespace-normal"
                    }`}
                    style={{ width: col.width, minWidth: col.width, maxWidth: col.width }}
                  >
                    {col.isAction ? (
                      <span>{col.heading}</span>
                    ) : (
                      <div className="flex min-w-0 items-center gap-1 whitespace-nowrap">
                        {activeGroupKey && col.key === "UserName" ? (
                          <button
                            type="button"
                            onClick={toggleAllGroups}
                            title={allGroupsCollapsed ? `Expand all ${activeGroupPluralLabel} groups` : `Collapse all ${activeGroupPluralLabel} groups`}
                            aria-label={allGroupsCollapsed ? `Expand all ${activeGroupPluralLabel} groups` : `Collapse all ${activeGroupPluralLabel} groups`}
                            className="inline-flex h-5 w-5 flex-none items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                          >
                            {allGroupsCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                          </button>
                        ) : null}
                      <button
                        type="button"
                        onClick={() => onSort(col.key)}
                        className={`inline-flex min-w-0 items-center gap-1 text-left ${
                          col.key === "UserName"
                            ? "whitespace-nowrap"
                            : "whitespace-normal break-words"
                        } ${col.key === "Warning" ? "text-red-600" : ""}`}
                      >
                        <span>{col.heading}</span>
                        <span className="text-[10px] text-slate-400">
                          {sortConfig.key === col.key
                            ? sortConfig.direction === "asc"
                              ? "▲"
                              : "▼"
                            : "↕"}
                        </span>
                      </button>
                      </div>
                    )}
                  </th>
                ))}
              </tr>
              <tr className="bg-white">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className="px-4 py-2"
                    style={{ width: col.width, minWidth: col.width, maxWidth: col.width }}
                  >
                    {col.isAction ? null : (
                      <input
                        type="text"
                        placeholder="Filter"
                        value={filters[col.key] || ""}
                        onChange={(e) => onFilterChange(col.key, e.target.value)}
                        className="w-full rounded border px-2 py-1 text-sm"
                      />
                    )}
                  </td>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {(groupedData || [[null, filteredData]]).flatMap(([groupValue, items]) => [
                ...(activeGroupKey
                  ? [
                      <tr key={`group-${groupValue}`} className="bg-slate-100">
                        {columns.map((col) => {
                          const total = groupTotalKeys.has(col.key)
                            ? getGroupTotal(items, col.key)
                            : null;

                          return (
                            <td
                              key={col.key}
                              className="px-4 py-2 text-left text-xs font-bold text-slate-700"
                              style={{ width: col.width, minWidth: col.width, maxWidth: col.width }}
                            >
                              {col.key === "UserName" ? (
                                <button
                                  type="button"
                                  onClick={() => toggleGroup(groupValue)}
                                  aria-expanded={!collapsedGroups.has(groupValue)}
                                  className="flex items-center gap-2 text-left uppercase tracking-wide hover:text-blue-700"
                                >
                                  <span aria-hidden="true" className="inline-flex h-5 w-5 flex-none items-center justify-center">
                                    {collapsedGroups.has(groupValue) ? (
                                      <ChevronRight size={15} />
                                    ) : (
                                      <ChevronDown size={15} />
                                    )}
                                  </span>
                                  <span>
                                    {groupValue} <span className="font-normal text-slate-500">({items.length})</span>
                                  </span>
                                </button>
                              ) : total !== null ? (
                                <span title={`Total ${col.heading}`}>
                                  Rs {formatIndianNumber(total)}
                                </span>
                              ) : null}
                            </td>
                          );
                        })}
                      </tr>,
                    ]
                  : []),
                ...(!activeGroupKey || !collapsedGroups.has(groupValue)
                  ? items.map((item) => (
                  <tr key={item.UserId}>
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-2 whitespace-nowrap text-xs ${
                          col.key === "Warning" ? "text-red-600" : "text-gray-900"
                        }`}
                        style={{ width: col.width, minWidth: col.width, maxWidth: col.width }}
                      >
                        {col.isAction ? (
                          <div className="flex min-w-[116px] items-center gap-2 whitespace-nowrap">
                            {!hideDetailsActions ? (
                              <>
                                <ActionIconButton
                                  label="More Details"
                                  onClick={() => onMoreDetails(item.UserId)}
                                  className="border-blue-200 text-blue-700 hover:bg-blue-50"
                                >
                                  <Eye size={16} />
                                </ActionIconButton>
                                <ActionIconButton
                                  label="Get Projection"
                                  onClick={() => onProjectionAmount(item)}
                                  className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                >
                                  <TrendingUp size={16} />
                                </ActionIconButton>
                              </>
                            ) : null}
                            {showProjectionSnapshotAction ? (
                              <ActionIconButton
                                label="Update Projection Snapshot"
                                onClick={() => onUpdateProjectionSnapshot(item)}
                                disabled={updatingProjectionRetailerId === item.UserId}
                                className="border-amber-200 text-amber-700 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <RefreshCw
                                  size={16}
                                  className={
                                    updatingProjectionRetailerId === item.UserId
                                      ? "animate-spin"
                                      : ""
                                  }
                                />
                              </ActionIconButton>
                            ) : null}
                            {enableOtpGeneration ? (
                              <ActionIconButton
                                label="Generate retailer OTP"
                                onClick={() => onGenerateOtp(item)}
                                disabled={otpLoadingRetailerId === item.UserId}
                                className="border-violet-200 text-violet-700 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <KeyRound size={16} className={otpLoadingRetailerId === item.UserId ? "animate-pulse" : ""} />
                              </ActionIconButton>
                            ) : null}
                          </div>
                        ) : col.key === "UserName" && enableHistoryOnName ? (
                          <button
                            type="button"
                            onClick={() => onProjectionHistory(item)}
                            title={renderCellValue(item, col.key)}
                            className="block w-full max-w-full cursor-pointer overflow-hidden text-ellipsis whitespace-nowrap text-left text-blue-600 underline underline-offset-2 hover:text-blue-800"
                          >
                            {renderCellValue(item, col.key)}
                          </button>
                        ) : col.key === "UserName" ? (
                          <TruncatedCell>{renderCellValue(item, col.key)}</TruncatedCell>
                        ) : (
                          <TruncatedCell className={col.key === "Warning" ? "text-red-600" : ""}>
                            {renderCellValue(item, col.key)}
                          </TruncatedCell>
                        )}
                      </td>
                    ))}
                  </tr>
                  ))
                  : []),
              ])}
            </tbody>
          </table>
        </div>
      </div>

      {openDialog && selectedRetailer && (
        <LadgerDetailsDialog
          userId={selectedRetailer}
          onClose={() => {
            setOpenDialog(false);
            setSelectedRetailer(null);
          }}
        />
      )}

      {projectionRetailer && (
        <ProjectionAmountDialog
          retailer={projectionRetailer}
          onClose={() => setProjectionRetailer(null)}
        />
      )}

      {historyRetailer && (
        <RetailerProjectionHistoryDialog
          userId={historyRetailer.UserId}
          userName={historyRetailer.UserName}
          onClose={() => setHistoryRetailer(null)}
        />
      )}
    </div>
  );
}

function ActionIconButton({
  label,
  onClick,
  className = "",
  children,
  disabled = false,
}) {
  return (
    <TooltipIconButton
      label={label}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-7 w-7 flex-none items-center justify-center rounded border bg-white ${className}`}
    >
      {children}
    </TooltipIconButton>
  );
}

function ProjectionAmountDialog({ retailer, onClose }) {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());

  const [selectedDate, setSelectedDate] = useState(
    now.toISOString().slice(0, 16)
  );
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchProjectionAmount = async () => {
    try {
      setLoading(true);
      setError("");
      const result = await apiBase.getProjectAmountByDate(
        retailer.UserId,
        selectedDate
      );
      setAmount(formatIndianNumber(result?.amount ?? result?.Amount ?? 0));
    } catch (err) {
      setError(err.message || "Failed to fetch projection amount.");
      setAmount("");
    } finally {
      setLoading(false);
    }
  };

  const modalContent = (
    <div className="app-modal-overlay" onClick={onClose}>
      <div className="app-modal app-modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="app-modal-header">
          <div>
            <h2 className="app-modal-title">Projection Amount</h2>
            <p className="app-modal-subtitle">
              Check the projected amount for a selected retailer and time.
            </p>
          </div>
          <button
            onClick={onClose}
            className="app-modal-close"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="app-modal-body">
          <div className="app-modal-form">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="app-modal-field">
                <label className="app-modal-label">Retailer ID</label>
                <input
                  value={retailer.UserId || ""}
                  readOnly
                  className="w-full rounded-lg border bg-slate-100 px-3 py-2 text-sm"
                />
              </div>
              <div className="app-modal-field">
                <label className="app-modal-label">Retailer Name</label>
                <input
                  value={retailer.UserName || ""}
                  readOnly
                  className="w-full rounded-lg border bg-slate-100 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="app-modal-field">
              <label className="app-modal-label">Date Time</label>
              <input
                type="datetime-local"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setAmount("");
                  setError("");
                }}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>

            <div className="app-modal-field">
              <label className="app-modal-label">Projection Amount</label>
              <input
                value={amount ? `Rs ${amount}` : ""}
                readOnly
                className="w-full rounded-lg border bg-slate-100 px-3 py-2 text-sm"
              />
            </div>

            {error && <div className="text-sm text-red-600">{error}</div>}
          </div>
        </div>

        <div className="app-modal-actions">
          <button onClick={onClose} className="app-button-secondary">
            Cancel
          </button>
          <button
            onClick={fetchProjectionAmount}
            disabled={loading || !selectedDate}
            className="app-button-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Fetching..." : "Get Projection Amount"}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
