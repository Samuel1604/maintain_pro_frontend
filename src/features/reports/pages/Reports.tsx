import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { usePortalPath } from "@/hooks/usePortal";
import { Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppHeader } from "@/components/navigation/Navbar";
import { PageIntro } from "@/components/layout/PageIntro";
import { toast } from "sonner";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { SkeletonTable } from "@/components/feedback/Skeletons";
import {
  inventoryService,
  type InventoryItemRecord,
  type InventoryOverview,
} from "@/features/inventory/services/inventory.service";
import { downloadBlob } from "@/utils/downloadFile";
import { useReports } from "../hooks/useReports";
import { StatusBadge, PriorityBadge } from "@/components/ui/badge";
import type { TrendPoint, WorkOrderReportRow } from "../api/reports.api";

export function Reports() {
  const [activeTab, setActiveTab] = useState<
    "generation_hub" | "maintenance_summary" | "inventory_report"
  >("generation_hub");
  const navigate = useNavigate();
  const reportsPath = usePortalPath("reports");

  return (
    <div className="min-h-full bg-background text-foreground">
      {/* Top Bar Header */}
      <AppHeader
        title={
          activeTab === "generation_hub"
            ? "Generation Hub"
            : activeTab === "maintenance_summary"
              ? "Maintenance Summary"
              : "Inventory Report"
        }
        subtitle="Reports"
        hideQuickCreate
      />
      {/* Main Page Top Header & Sub-Navigation */}
      <div className="border-b border-border bg-card px-8 py-5">
        <div className="flex items-center justify-between">
          <PageIntro
            title={
              activeTab === "generation_hub"
                ? "Generation Hub"
                : activeTab === "maintenance_summary"
                  ? "Maintenance Summary"
                  : "Inventory Report"
            }
            description={
              activeTab === "generation_hub"
                ? "Instantly compile data models, audits, compliance rates, and vendor performance history."
                : activeTab === "maintenance_summary"
                  ? "Review and analyze cross-facility hardware performance, dispatch duration, and SLA rates."
                  : "Monitor storage reserves, parts valuation, low-stock triggers, and critical safety thresholds."
            }
          />

          <div className="flex items-center gap-3">
            {activeTab === "inventory_report" ? (
              <Button
                disabled
                title="Restock request creation is not exposed by the inventory API yet"
                className="flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold transition-colors"
              >
                <Plus className="h-4 w-4" />
                Create Restock Request
              </Button>
            ) : null}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="mt-5 flex items-center rounded-lg border border-border bg-muted/30 p-1 text-[12px] font-semibold w-fit">
          <button
            onClick={() => setActiveTab("generation_hub")}
            className={`rounded-md px-4 py-1.5 transition-colors ${activeTab === "generation_hub" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            Reports Hub
          </button>
          <button
            onClick={() => setActiveTab("maintenance_summary")}
            className={`rounded-md px-4 py-1.5 transition-colors ${activeTab === "maintenance_summary" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            Maintenance Summary
          </button>
          <button
            onClick={() => setActiveTab("inventory_report")}
            className={`rounded-md px-4 py-1.5 transition-colors ${activeTab === "inventory_report" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            Inventory Report
          </button>
        </div>
      </div>

      {/* Main Tab Contents */}
      <div className="p-8">
        {activeTab === "generation_hub" ? (
          <GenerationHubView
            setActiveTab={setActiveTab}
            onOpenReport={(slug) => navigate(`${reportsPath}/${slug}`)}
          />
        ) : activeTab === "maintenance_summary" ? (
          <MaintenanceSummaryView />
        ) : (
          <InventoryReportView />
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   1. GENERATION HUB VIEW
   ───────────────────────────────────────────────────────────────────────────── */
function GenerationHubView({
  setActiveTab,
  onOpenReport,
}: {
  setActiveTab: (t: "generation_hub" | "maintenance_summary" | "inventory_report") => void;
  onOpenReport: (slug: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
        Reports use live organization data for the selected report and its supported date range.
        Choose a report below to view its filters and export the loaded results.
      </div>

      {/* 6 Report Generation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          {
            title: "Maintenance Summary",
            desc: "Live work-order totals, completion rates, backlog, and maintenance trends.",
            actionLabel: "View Summary",
            tabTarget: "maintenance_summary" as const,
          },
          {
            title: "Work Order Analysis",
            desc: "Distribution of tickets by severity level, priority category, average times, and backlog age.",
            actionLabel: "View Analysis",
            reportSlug: "work-order-analysis",
          },
          {
            title: "SLA Compliance Report",
            desc: "Vendor performance benchmarks, emergency response success, and breach warning tallies.",
            actionLabel: "View SLA Report",
            reportSlug: "sla-compliance",
          },
          {
            title: "PM Schedule Report",
            desc: "Preventive maintenance schedules, approvals, generated work orders, and upcoming activities.",
            actionLabel: "View PM Report",
            reportSlug: "pm-compliance",
          },
          {
            title: "Inventory Report",
            desc: "Total stock valuation, low thresholds list, replacement frequency, and safety margins.",
            actionLabel: "View Inventory Report",
            tabTarget: "inventory_report" as const,
          },
          {
            title: "Vendor Performance Report",
            desc: "Rating summaries, dispatch frequency, invoice accuracies, and technician evaluations.",
            actionLabel: "View Vendor Report",
            reportSlug: "vendor-performance",
          },
        ].map((card, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between space-y-4"
          >
            <div className="space-y-1.5">
              <h3 className="text-[15px] font-bold text-foreground">{card.title}</h3>
              <p className="text-[12.5px] text-muted-foreground leading-relaxed">{card.desc}</p>
            </div>
            <Button
              onClick={() => {
                if (card.tabTarget) setActiveTab(card.tabTarget);
                else if (card.reportSlug) onOpenReport(card.reportSlug);
              }}
              className="w-fit rounded-xl bg-primary px-4 py-2 text-[12.5px] font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
            >
              {card.actionLabel}
            </Button>
          </div>
        ))}
      </div>

      {/* Recently Generated Reports Table */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-[15px] font-bold text-foreground">Recently Generated Reports</h2>
          <p className="text-[12px] text-muted-foreground">
            Download previously compiled report executions from history cache
          </p>
        </div>

        <div className="rounded-lg border border-dashed border-border bg-muted/20 p-8 text-center">
          <p className="text-sm font-medium text-foreground">No reports have been generated yet.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Report history will appear here once report execution and download history are available
            from the backend.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   2. MAINTENANCE SUMMARY VIEW
   ───────────────────────────────────────────────────────────────────────────── */
function MaintenanceSummaryView() {
  const safeDate = (value?: string) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
  };
  const query = useMemo(() => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - 30);
    return { startDate: start.toISOString(), endDate: end.toISOString(), page: 1, pageSize: 100 };
  }, []);
  const report = useReports(query);
  const [priority, setPriority] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 8;
  const rows = useMemo(
    () =>
      (report.workOrders?.items ?? []).filter(
        (item: WorkOrderReportRow) =>
          (priority === "all" || item.priority.toLowerCase() === priority) &&
          (status === "all" || item.status.toLowerCase() === status),
      ),
    [report.workOrders, priority, status],
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visible = rows.slice((page - 1) * pageSize, page * pageSize);
  const summary = report.summary;
  const trends = report.trends;
  const statuses = Array.from(
    new Set<string>(
      (report.workOrders?.items ?? []).map((item: WorkOrderReportRow) =>
        String(item.status).toLowerCase(),
      ),
    ),
  );
  const priorities = Array.from(
    new Set<string>(
      (report.workOrders?.items ?? []).map((item: WorkOrderReportRow) =>
        String(item.priority).toLowerCase(),
      ),
    ),
  );

  const exportCsv = () => {
    if (!summary) return;
    const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const lines = [
      ["Maintenance Summary", `${query.startDate} to ${query.endDate}`],
      [],
      ["Metric", "Value"],
      ["Total Work Orders", summary.totalWorkOrders],
      ["Completed Work Orders", summary.completedWorkOrders],
      ["Open Work Orders", summary.openWorkOrders],
      ["Completion Rate", `${summary.completionRate}%`],
      [],
      [
        "Work Order",
        "Status",
        "Priority",
        "Service Category",
        "Created At",
        "Due Date",
        "Completed At",
      ],
      ...(report.workOrders?.items ?? []).map((item: WorkOrderReportRow) => [
        item.id,
        item.status,
        item.priority,
        item.serviceCategory,
        item.createdAt,
        item.dueDate ?? "",
        item.completedAt ?? "",
      ]),
    ];
    downloadBlob(
      "maintainpro-maintenance-summary.csv",
      lines.map((row) => row.map(escape).join(",")).join("\n"),
      "text/csv;charset=utf-8",
    );
    toast.success("Maintenance summary downloaded");
  };

  if (report.loading) return <SkeletonTable rows={5} columns={5} />;
  if (report.error)
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center text-destructive">
        {report.error}
      </div>
    );
  if (!summary)
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center">
        <h3 className="text-lg font-semibold text-foreground">No maintenance data available</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Create work orders or adjust the reporting period to populate this view.
        </p>
      </div>
    );

  const categoryCounts = (report.workOrders?.items ?? []).reduce<Record<string, number>>(
    (result: Record<string, number>, item: WorkOrderReportRow) => {
      result[item.serviceCategory] = (result[item.serviceCategory] ?? 0) + 1;
      return result;
    },
    {},
  );
  const categories = Object.entries(categoryCounts).map(([name, value]) => ({ name, value }));
  const trend = trends.map((point: TrendPoint) => ({
    day: point.period,
    created: point.created,
    completed: point.completed,
  }));
  const colors = ["var(--primary)", "var(--info)", "var(--warning)", "var(--muted-foreground)"];
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div>
          <p className="font-medium text-foreground">Export this report</p>
          <p className="text-sm text-muted-foreground">
            Download the currently loaded report results for the selected reporting period.
          </p>
        </div>
        <Button onClick={exportCsv} variant="outline" className="shrink-0">
          <Download className="mr-2 h-4 w-4" />
          Download CSV
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {[
          ["Total Work Orders", summary.totalWorkOrders],
          ["Completed Orders", summary.completedWorkOrders],
          ["Open Backlog", summary.openWorkOrders],
          ["Completion Rate", `${summary.completionRate}%`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-semibold text-foreground">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm xl:col-span-3">
          <h2 className="font-semibold text-foreground">Work order flow</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Created versus completed in the selected period
          </p>
          <div className="h-64">
            {trend.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                No trend data for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" />
                  <YAxis />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="created"
                    stroke="var(--primary)"
                    fill="var(--primary)"
                    fillOpacity={0.15}
                  />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    stroke="var(--success)"
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm xl:col-span-2">
          <h2 className="font-semibold text-foreground">Requests by category</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Live work-order volume by service category
          </p>
          <div className="h-64">
            {categories.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                No category data for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={82}
                  >
                    {categories.map((entry, index) => (
                      <Cell key={entry.name} fill={colors[index % colors.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <Select
          value={priority}
          onValueChange={(value) => {
            setPriority(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All priorities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            {priorities.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {statuses.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[13px]">
            <thead className="border-b border-border bg-muted/30 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3.5">Work order</th>
                <th className="px-5 py-3.5">Facility</th>
                <th className="px-5 py-3.5">Location</th>
                <th className="px-5 py-3.5">Asset</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Priority</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Created</th>
                <th className="px-5 py-3.5">Due date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-sm text-muted-foreground">
                    No work orders match the selected filters. Adjust the priority or status to
                    broaden the report.
                  </td>
                </tr>
              ) : (
                visible.map((item: WorkOrderReportRow) => (
                  <tr key={item.id} className="hover:bg-muted/20">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-foreground">{item.title}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{item.id}</p>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">{item.facilityId || "—"}</td>
                    <td className="px-5 py-4 text-muted-foreground">{item.locationId || "—"}</td>
                    <td className="px-5 py-4 text-muted-foreground">{item.assetId || "—"}</td>
                    <td className="px-5 py-4">{item.serviceCategory}</td>
                    <td className="px-5 py-4 capitalize">{item.priority.toLowerCase()}</td>
                    <td className="px-5 py-4 capitalize">
                      {item.status.toLowerCase().replace(/_/g, " ")}
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">{safeDate(item.createdAt)}</td>
                    <td className="px-5 py-4 text-muted-foreground">{safeDate(item.dueDate)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border p-4 text-sm text-muted-foreground">
          <span>
            Showing {rows.length ? (page - 1) * pageSize + 1 : 0}-
            {Math.min(page * pageSize, rows.length)} of {rows.length} entries
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pageCount}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

}

/* ─────────────────────────────────────────────────────────────────────────────
   3. INVENTORY REPORT VIEW
   ───────────────────────────────────────────────────────────────────────────── */
function InventoryReportView() {
  const [overview, setOverview] = useState<InventoryOverview | null>(null);
  const [items, setItems] = useState<InventoryItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    Promise.all([inventoryService.overview(), inventoryService.listItems()])
      .then(([nextOverview, nextItems]) => {
        setOverview(nextOverview);
        setItems(nextItems ?? []);
      })
      .catch((err: { message?: string }) =>
        setError(err.message ?? "Unable to load inventory report"),
      )
      .finally(() => setLoading(false));
  }, []);

  const filteredItems = items.filter(
    (item) => status === "all" || (item.status ?? "").toLowerCase() === status,
  );
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const visibleItems = filteredItems.slice((page - 1) * pageSize, page * pageSize);
  const stockLevels = [
    {
      name: "In stock",
      value: items.filter((item) =>
        ["active", "in_stock"].includes((item.status ?? "").toLowerCase()),
      ).length,
    },
    {
      name: "Low stock",
      value: items.filter((item) =>
        ["low", "low_stock"].includes((item.status ?? "").toLowerCase()),
      ).length,
    },
    {
      name: "Critical",
      value: items.filter((item) =>
        ["critical", "critical_low", "out_of_stock"].includes((item.status ?? "").toLowerCase()),
      ).length,
    },
  ];
  const categoryCounts = items.reduce<Record<string, number>>((counts, item) => {
    const category = item.categoryId ?? "Uncategorized";
    counts[category] = (counts[category] ?? 0) + 1;
    return counts;
  }, {});
  const categoryLevels = Object.entries(categoryCounts).map(([name, value]) => ({ name, value }));
  if (loading) return <SkeletonTable rows={5} columns={5} />;
  if (error || !overview)
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center text-destructive">
        {error ?? "Unable to load inventory report"}
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {[
          ["Total Monitored Items", overview.totalItems],
          ["Low Stock Warnings", overview.lowStockItems],
          ["Reserved Items", overview.reservedItems],
          ["Total Categories", overview.categoriesCount],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-extrabold text-foreground">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold text-foreground">Stock health</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Inventory grouped by replenishment state.
          </p>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stockLevels}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="var(--primary)" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold text-foreground">Items by category</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Current inventory distribution across categories.
          </p>
          <div className="mt-4 h-56">
            {categoryLevels.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                No category data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryLevels}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                  >
                    {categoryLevels.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={
                          [
                            "var(--primary)",
                            "var(--info)",
                            "var(--warning)",
                            "var(--success)",
                            "var(--destructive)",
                          ][index % 5]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b border-border p-5">
          <div>
            <h2 className="font-semibold text-foreground">Inventory items</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Stock thresholds and replenishment status by item.
            </p>
          </div>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {[...new Set(items.map((item) => (item.status ?? "").toLowerCase()))]
                .filter(Boolean)
                .map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[13px]">
            <thead className="border-b border-border bg-muted/30 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3.5">Item / SKU</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Current stock</th>
                <th className="px-5 py-3.5">Minimum</th>
                <th className="px-5 py-3.5">Reorder level</th>
                <th className="px-5 py-3.5">Maximum</th>
                <th className="px-5 py-3.5">Unit</th>
                <th className="px-5 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-sm text-muted-foreground">
                    No inventory items match the selected status. Adjust the filter or add inventory
                    items to populate this report.
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => (
                  <tr key={item._id} className="hover:bg-muted/20">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-foreground">{item.name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{item.sku}</p>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">{item.categoryId ?? "—"}</td>
                    <td className="px-5 py-4 font-semibold">{item.quantity ?? "—"}</td>
                    <td className="px-5 py-4">{item.minimumStockLevel}</td>
                    <td className="px-5 py-4">{item.reorderLevel}</td>
                    <td className="px-5 py-4">{item.maximumStockLevel ?? "—"}</td>
                    <td className="px-5 py-4 text-muted-foreground">{item.unitOfMeasure}</td>
                    <td className="px-5 py-4 capitalize">
                      {(item.status ?? "unknown").toLowerCase().replace(/_/g, " ")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border p-4 text-sm text-muted-foreground">
          <span>
            Showing {filteredItems.length ? (page - 1) * pageSize + 1 : 0}-
            {Math.min(page * pageSize, filteredItems.length)} of {filteredItems.length} entries
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pageCount}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );


}
