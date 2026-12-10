import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, ChevronLeft, ChevronRight, Clock3, RefreshCw, Users, MapPin, Building2 } from "lucide-react";
import { apiBase } from "../../lib/apiBase";
import { formatIndianNumber } from "../../lib/utils";
import useDocumentTitle from "../../hooks/useDocumentTitle";

const SLIDES = [
  { id: "collector", eyebrow: "Collection network", title: "Collectors", subtitle: "Collector performance", icon: Users, color: "#38bdf8", keys: ["UserName", "CollectorName", "Collector", "Name"] },
  { id: "retailer", eyebrow: "Retail network", title: "Retailers", subtitle: "Closing balance by retailer", icon: Building2, color: "#a78bfa", keys: ["UserName", "RetailerName", "Name"] },
  { id: "retailer-hold", eyebrow: "Retail network", title: "Retailer hold amount", subtitle: "Held amount by retailer", icon: Building2, color: "#c084fc", keys: ["UserName", "RetailerName", "Name"] },
  { id: "zone-manager", eyebrow: "Leadership view", title: "Zone managers", subtitle: "Grouped balance by zone manager", icon: Activity, color: "#fbbf24", keys: ["ZoneManagerName", "ZoneManager", "ZoneManagerUser", "ZMName"], groupKeys: ["ZoneManagerId", "ZoneManagerName", "ZoneManager", "ZoneManagerUser", "ZMName"] },
  { id: "city", eyebrow: "Geography view", title: "Cities", subtitle: "Grouped balance by distributor city", icon: MapPin, color: "#34d399", keys: ["DistributorCity", "City", "DistributorCityName"] },
];

const valueOf = (row, keys) => {
  const value = keys.map((key) => row?.[key]).find((candidate) => candidate !== undefined && candidate !== null && String(candidate).trim());
  return String(value || "Unassigned").trim();
};

const amountOf = (row, mode, slideId) => {
  if (slideId === "retailer-hold") return Number(row?.ProjectionAmountBeforeXMinutes) || 0;
  if (mode === "current") return Number(row?.CurrentAmount) || 0;
  // The admin/zone-manager dashboard labels ProjectionAmount as "Closing
  // Amount". Use the same field here so both dashboards reconcile.
  const amountKey = slideId === "collector" || slideId === "zone-manager"
    ? "ProjectionAmount"
    : "ClosingAmount";
  return Number(row?.[amountKey]) || 0;
};

const groupRows = (rows, slide, mode) => {
  const grouped = new Map();
  rows.forEach((row) => {
    const name = valueOf(row, slide.keys);
    const groupKey = slide.groupKeys ? getId(row, slide.groupKeys) || name : name;
    const existing = grouped.get(groupKey);
    grouped.set(groupKey, {
      name: existing?.name || name,
      amount: (existing?.amount || 0) + amountOf(row, mode, slide.id),
    });
  });
  return [...grouped.values()]
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
};

const getId = (row, keys) => {
  const value = keys.map((key) => row?.[key]).find((candidate) => candidate !== undefined && candidate !== null && String(candidate).trim());
  return value === undefined || value === null ? "" : String(value).trim();
};

export default function AdminLiveDashboard({ userType, id }) {
  useDocumentTitle("Admin Live Dashboard");
  const [activeIndex, setActiveIndex] = useState(0);
  const [mode, setMode] = useState("closing");
  const [slideSeconds, setSlideSeconds] = useState(20);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedOnce = useRef(false);
  const requestIdRef = useRef(0);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const activeSlide = SLIDES[activeIndex];
  const loadLatest = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const hasExistingData = hasLoadedOnce.current;
    if (hasExistingData) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      let data;
      if (activeSlide.id === "collector") {
        data = await apiBase.getCollectorLiabilities(id, userType);
      } else if (activeSlide.id === "zone-manager") {
        // Load the complete retailer liability snapshot first, then map each
        // retailer into its Zone Manager using the ZM mapping response.
        const retailerLiabilities = await apiBase.getLiabilityAmountOfAllRetailers(id, userType);
        const mappedUsers = await apiBase.getMappedUsersByCollectorId("ZM");
        const liabilityRows = Array.isArray(retailerLiabilities) ? retailerLiabilities : [];
        const mappingRows = Array.isArray(mappedUsers)
          ? mappedUsers
          : (mappedUsers?.Retailers || mappedUsers?.Data || []);
        const liabilitiesByRetailerId = new Map(
          liabilityRows.map((row) => [
            getId(row, ["UserId", "RetailerUserId", "RetailerId", "Id"]),
            row,
          ])
        );

        // The all-ZM mapping endpoint can contain duplicate rows. Remove only
        // duplicate (zone manager, retailer) pairs: the same retailer may be
        // present under more than one zone manager, and each selected ZM view
        // must include the rows returned for that ZM by the procedure.
        const mappedRetailers = new Map();
        mappingRows.forEach((mapping) => {
            const retailerId = getId(mapping, ["RetailerUserId", "RetailerId", "UserId"]);
            const zoneManagerId = getId(mapping, ["CollectorUserId", "ZoneManagerId"]);
            const liability = liabilitiesByRetailerId.get(retailerId);
            const mappingKey = `${zoneManagerId}:${retailerId}`;
            if (!liability || !retailerId || mappedRetailers.has(mappingKey)) return;
            mappedRetailers.set(mappingKey, {
              ...liability,
              ZoneManagerId: mapping.CollectorUserId,
              ZoneManagerName: mapping.CollectorUserName,
              RetailerUserId: retailerId,
              RetailerUserName: mapping.RetailerUserName,
            });
        });
        data = [...mappedRetailers.values()];
      } else {
        data = await apiBase.getLiabilityAmountOfAllRetailers(id, userType);
      }
      if (requestId !== requestIdRef.current) return;
      setRows(Array.isArray(data) ? data : []);
      hasLoadedOnce.current = true;
      setLastUpdated(new Date());
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return;
      setError(loadError.message || "Unable to load the latest dashboard data.");
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [activeSlide.id, id, userType]);

  useEffect(() => {
    hasLoadedOnce.current = false;
    setRows([]);
    setError("");
    setLoading(true);
    loadLatest();
  }, [activeIndex, loadLatest]);

  useEffect(() => {
    const timer = window.setInterval(() => setActiveIndex((index) => (index + 1) % SLIDES.length), slideSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [slideSeconds]);

  const items = useMemo(() => groupRows(rows, activeSlide, mode), [rows, activeSlide, mode]);
  const total = useMemo(() => items.reduce((sum, item) => sum + item.amount, 0), [items]);
  const maxAmount = items[0]?.amount || 1;
  const metricLabel = activeSlide.id === "retailer-hold"
    ? "Hold amount"
    : activeSlide.id === "collector"
    ? (mode === "current" ? "Today collection amount" : "Closing amount")
    : (mode === "current" ? "Current sale" : "Closing balance");

  return (
    <section className="admin-live-dashboard">
      <div className="admin-live-toolbar">
        <div className="admin-live-toolbar-title">
          <span>Admin Live Dashboard</span>
          <strong>{activeSlide.title}</strong>
        </div>
        {activeSlide.id !== "retailer-hold" && (
          <div className="admin-live-mode" role="group" aria-label="Dashboard metric">
            <span className="admin-live-mode-label">Show</span>
            <button type="button" className={mode === "closing" ? "is-selected" : ""} onClick={() => setMode("closing")}>
              {activeSlide.id === "collector" ? "Closing amount" : "Closing balance"}
            </button>
            <button type="button" className={mode === "current" ? "is-selected" : ""} onClick={() => setMode("current")}>
              {activeSlide.id === "collector" ? "Today collection amount" : "Current sale"}
            </button>
          </div>
        )}
        <label className="admin-live-time"><Clock3 size={16} /><span>Slide time</span><input type="number" min="5" max="300" value={slideSeconds} onChange={(event) => setSlideSeconds(Math.min(300, Math.max(5, Number(event.target.value) || 5)))} /><span>sec</span></label>
        <button type="button" className="admin-live-refresh" onClick={loadLatest} disabled={loading || refreshing}><RefreshCw size={16} className={loading || refreshing ? "spin" : ""} /> Refresh now</button>
        <div className="admin-live-slide-nav" aria-label="Dashboard slides">
          <button type="button" className="admin-live-arrow" onClick={() => setActiveIndex((activeIndex - 1 + SLIDES.length) % SLIDES.length)} aria-label="Previous slide"><ChevronLeft size={20} /></button>
          <div className="admin-live-dots">{SLIDES.map((slide, index) => <button type="button" key={slide.id} className={index === activeIndex ? "is-active" : ""} style={{ "--dot-color": slide.color }} onClick={() => setActiveIndex(index)} aria-label={`Show ${slide.title}`} />)}</div>
          <button type="button" className="admin-live-arrow" onClick={() => setActiveIndex((activeIndex + 1) % SLIDES.length)} aria-label="Next slide"><ChevronRight size={20} /></button>
          <span className="admin-live-slide-count">{activeIndex + 1} / {SLIDES.length}</span>
        </div>
      </div>

      <div className="admin-live-card">
        {error && <div className="admin-live-error">{error} <button type="button" onClick={loadLatest}>Try again</button></div>}
        {loading && <div className="admin-live-empty"><div className="admin-live-loader" /> Loading latest data…</div>}
        {!loading && !error && !items.length && <div className="admin-live-empty">No data available for this slide.</div>}
        {!loading && !error && items.length > 0 && <div className="admin-live-list">{items.map((item, index) => <div className={`admin-live-row ${index < 3 ? "top-three" : ""}`} key={`${item.name}-${index}`}><div className="admin-live-rank">{index < 3 ? <span className={`admin-live-medal medal-${index + 1}`}>{index + 1}</span> : <span>{String(index + 1).padStart(2, "0")}</span>}</div><div className="admin-live-name"><strong>{item.name}</strong><div className="admin-live-progress"><span style={{ width: `${Math.max(4, (item.amount / maxAmount) * 100)}%` }} /></div></div><div className="admin-live-amount"><span>{metricLabel}</span><strong>Rs {formatIndianNumber(item.amount)}</strong></div></div>)}</div>}
      </div>
    </section>
  );
}
