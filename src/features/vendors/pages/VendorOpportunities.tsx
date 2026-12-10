import { useState, useMemo, useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge, StatusBadge, PriorityBadge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/components/navigation/Navbar";
import { workOrdersService } from "@/features/work-orders/services/workOrders.service";
import { PageLoader } from "@/components/feedback/PageLoader";
import { PageError } from "@/components/feedback/PageError";
import { apiClient } from "@/api/client";
import { PageHeader } from "@/components/ui/page-header";
import { useVendorProfile } from "../hooks/useVendorProfile";
import { displayLabel, displayReference } from "@/utils/display-ids";

export interface OpportunityRow {
  id: string;
  organization: string;
  serviceCategory: string;
  categoryDetail: string;
  locationProximity: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  slaRequirement: string;
  status: "open" | "completed" | "cancelled" | "assigned" | "in_progress" | "on_hold";
}

interface VendorApplicationSummary {
  id: string;
  workOrderId: string | { id?: string; _id?: string };
  status: string;
  hasQuotation?: boolean;
  quotation?: { id?: string; _id?: string } | null;
}

function getWorkOrderId(value: VendorApplicationSummary["workOrderId"]): string {
  return typeof value === "string" ? value : (value.id ?? value._id ?? "");
}

export function VendorOpportunities() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [apiOpportunities, setApiOpportunities] = useState<OpportunityRow[]>([]);
  const [appliedWorkOrderIds, setAppliedWorkOrderIds] = useState<Set<string>>(new Set());
  const [applicationsWithoutQuotes, setApplicationsWithoutQuotes] = useState<Map<string, string>>(
    new Map(),
  );
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationsError, setApplicationsError] = useState<string | null>(null);
  const [isSubmittingBid, setIsSubmittingBid] = useState(false);
  const submittingBidRef = useRef(false);
  const [apiLoading, setApiLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const { data: vendorProfile } = useVendorProfile();
  const loadVendorOpportunities = async () => {
    setApiLoading(true);
    setApiError(null);
    try {
      const result = await workOrdersService.listMarketplace({ limit: 100 });
      setApiOpportunities(
        result.data.map((item) => ({
          id: item.id,
          organization: item.organizationName || "Organization unavailable",
          serviceCategory: item.category,
          categoryDetail: item.description,
          locationProximity:
            item.distanceKm != null
              ? `${item.distanceKm.toFixed(1)} km`
              : item.locationName || "Location unavailable",
          priority: item.priority.toUpperCase() as OpportunityRow["priority"],
          slaRequirement: item.dueDate
            ? `Due ${new Date(item.dueDate).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}`
            : "No SLA configured",
          status: (item.status || "open") as OpportunityRow["status"],
        })),
      );
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Unable to load opportunities");
    } finally {
      setApiLoading(false);
    }
  };
  const loadAppliedWorkOrders = async () => {
    setApplicationsLoading(true);
    setApplicationsError(null);
    try {
      const applications = await apiClient.get<VendorApplicationSummary[]>(
        "/vendor-applications/mine",
      );
      const allApplied = new Set<string>();
      const resumable = new Map<string, string>();
      for (const application of applications) {
        const workOrderId = getWorkOrderId(application.workOrderId);
        if (!workOrderId) continue;
        allApplied.add(workOrderId);
        const hasQuotation = application.hasQuotation ?? Boolean(application.quotation);
        if (
          !hasQuotation &&
          ["submitted", "under_review"].includes(application.status) &&
          application.id
        ) {
          resumable.set(workOrderId, application.id);
        }
      }
      setAppliedWorkOrderIds(allApplied);
      setApplicationsWithoutQuotes(resumable);
    } catch (error) {
      setApplicationsError(
        error instanceof Error ? error.message : "Unable to check your existing applications.",
      );
    } finally {
      setApplicationsLoading(false);
    }
  };
  useEffect(() => {
    void loadVendorOpportunities();
    void loadAppliedWorkOrders();
  }, []);
  const [selectedOpp, setSelectedOpp] = useState<OpportunityRow | null>(null);
  const [bidAmount, setBidAmount] = useState("");
  const [bidDuration, setBidDuration] = useState("");
  const [bidNotes, setBidNotes] = useState("");

  const filtered = useMemo(() => {
    return apiOpportunities.filter((item) => {
      if (appliedWorkOrderIds.has(item.id) && !applicationsWithoutQuotes.has(item.id)) return false;
      const matchSearch =
        item.id.toLowerCase().includes(search.toLowerCase()) ||
        item.organization.toLowerCase().includes(search.toLowerCase()) ||
        item.serviceCategory.toLowerCase().includes(search.toLowerCase());
      const matchCategory =
        categoryFilter === "all" ||
        item.serviceCategory.toLowerCase().includes(categoryFilter.toLowerCase());
      const matchPriority =
        priorityFilter === "all" || item.priority.toLowerCase() === priorityFilter.toLowerCase();
      return matchSearch && matchCategory && matchPriority;
    });
  }, [
    apiOpportunities,
    appliedWorkOrderIds,
    applicationsWithoutQuotes,
    search,
    categoryFilter,
    priorityFilter,
  ]);

  const categoryOptions = useMemo(
    () =>
      [
        ...new Set(
          [
            ...(vendorProfile?.serviceCategories ?? []),
            ...apiOpportunities.map((item) => item.serviceCategory),
          ].filter(Boolean),
        ),
      ].sort(),
    [apiOpportunities, vendorProfile?.serviceCategories],
  );

  if (apiLoading) return <PageLoader label="Loading opportunities..." />;
  if (apiError)
    return (
      <PageError
        title="Opportunities unavailable"
        message={apiError}
        onRetry={() => void loadVendorOpportunities()}
      />
    );

  const handleSubmitBid = async () => {
    if (
      !selectedOpp ||
      submittingBidRef.current ||
      applicationsLoading ||
      applicationsError
    ) {
      return;
    }
    const amount = Number(bidAmount);
    const durationDays = Number(bidDuration);
    if (
      !Number.isFinite(amount) ||
      amount < 0 ||
      !Number.isFinite(durationDays) ||
      durationDays <= 0
    ) {
      toast.error("Enter a valid bid amount and duration.");
      return;
    }
    submittingBidRef.current = true;
    setIsSubmittingBid(true);
    let applicationId = applicationsWithoutQuotes.get(selectedOpp.id);
    try {
      if (!applicationId) {
        const application = await apiClient.post<{
          id?: string;
          _id?: string;
          hasQuotation?: boolean;
          quotation?: { id?: string; _id?: string } | null;
        }>(
          "/vendor-applications",
          {
            workOrderId: selectedOpp.id,
            note: bidNotes || undefined,
          },
        );
        applicationId = application.id ?? application._id;
        if (!applicationId) throw new Error("The application was created without an identifier.");
        setAppliedWorkOrderIds((current) => new Set(current).add(selectedOpp.id));
        setApplicationsWithoutQuotes((current) =>
          new Map(current).set(selectedOpp.id, applicationId!),
        );
        if (application.hasQuotation ?? Boolean(application.quotation)) {
          toast.success(`A bid already exists for ${displayReference("WO", selectedOpp.id)}`);
          setApplicationsWithoutQuotes((current) => {
            const next = new Map(current);
            next.delete(selectedOpp.id);
            return next;
          });
          await Promise.all([loadVendorOpportunities(), loadAppliedWorkOrders()]);
          setSelectedOpp(null);
          return;
        }
      }
      await apiClient.post("/quotations", {
        vendorApplicationId: applicationId,
        laborCost: amount,
        materialCost: 0,
        estimatedDurationHours: durationDays * 8,
        notes: bidNotes || undefined,
      });
      toast.success(`Bid submitted for ${displayReference("WO", selectedOpp.id)}`);
      setAppliedWorkOrderIds((current) => new Set(current).add(selectedOpp.id));
      setApplicationsWithoutQuotes((current) => {
        const next = new Map(current);
        next.delete(selectedOpp.id);
        return next;
      });
      await Promise.all([loadVendorOpportunities(), loadAppliedWorkOrders()]);
      setSelectedOpp(null);
      setBidNotes("");
    } catch (error) {
      toast.error(
        applicationId
          ? "Your application is saved, but the quotation was not submitted. Retry Complete Bid to continue."
          : error instanceof Error
            ? error.message
            : "Unable to submit bid.",
      );
      // Keep the dialog open. The application ID is retained so the next attempt
      // retries only quotation creation instead of creating another application.
    } finally {
      submittingBidRef.current = false;
      setIsSubmittingBid(false);
    }
  };

  return (
    <div className="flex flex-col bg-background min-h-full text-foreground">
      <AppHeader title="Opportunities" hideQuickCreate />
      <div className="p-6 max-w-[1400px] w-full mx-auto space-y-5">
        {applicationsError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm"
          >
            <span>
              Unable to check existing applications. Refresh this check before submitting a bid.
            </span>
            <Button size="sm" variant="outline" onClick={() => void loadAppliedWorkOrders()}>
              Retry check
            </Button>
          </div>
        )}
        {/* Top Title Bar */}
        <PageHeader
          className="rounded-xl border border-border"
          title="Marketplace Opportunities"
          subtitle="Available maintenance contracts on the MaintainPro marketplace. Apply to start service."
        />

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center gap-3 bg-card p-3 rounded-2xl border border-border shadow-sm">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search marketplace..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-[13px] rounded-xl border-border bg-background"
            />
          </div>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-9 min-w-[200px] rounded-xl border-border text-[13px] bg-card">
              <SelectValue placeholder="Category: Elevator & Pumps" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Category: All Categories</SelectItem>
              {categoryOptions.map((category) => (
                <SelectItem key={category} value={category.toLowerCase()}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="h-9 min-w-[190px] rounded-xl border-border text-[13px] bg-card">
              <SelectValue placeholder="Priority: High & Critical" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Priority: All</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Data Table */}
        <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  <th className="py-3.5 px-5">ID</th>
                  <th className="py-3.5 px-5">Organization</th>
                  <th className="py-3.5 px-5">Service Category</th>
                  <th className="py-3.5 px-5">Location &amp; Proximity</th>
                  <th className="py-3.5 px-5">Priority</th>
                  <th className="py-3.5 px-5">SLA Requirement</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-14 text-center">
                      <p className="text-sm font-semibold text-foreground">
                        No marketplace opportunities available
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Opportunities will appear here when your vendor has an active marketplace
                        relationship and eligible work is published.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-4 px-5 font-bold text-indigo-500">
                        {displayReference("WO", item.id)}
                      </td>
                      <td className="py-4 px-5 font-bold text-foreground">{item.organization}</td>
                      <td className="py-4 px-5">
                        <p className="font-bold text-foreground">
                          {displayLabel(item.serviceCategory)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{item.categoryDetail}</p>
                      </td>
                      <td className="py-4 px-5">
                        <span className="text-foreground">{item.locationProximity}</span>
                      </td>
                      <td className="py-4 px-5">
                        <PriorityBadge priority={item.priority} />
                      </td>
                      <td className="py-4 px-5 font-medium text-foreground">
                        {item.slaRequirement}
                      </td>
                      <td className="py-4 px-5">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-4 px-5 text-right">
                        {item.status === "open" ? (
                          <Button
                            disabled={applicationsLoading || Boolean(applicationsError)}
                            onClick={() => {
                              setSelectedOpp(item);
                              setBidAmount("");
                              setBidDuration("");
                              setBidNotes("");
                            }}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[12px] h-8 px-4 rounded-xl shadow-sm"
                          >
                            {applicationsWithoutQuotes.has(item.id) ? "Complete Bid" : "Apply Bid"}
                          </Button>
                        ) : (
                          <span className="text-[12px] text-muted-foreground font-medium">
                            Archived
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border px-5 py-3.5 text-[13px] text-muted-foreground">
            <div>
              Showing <span className="font-bold text-foreground">{filtered.length}</span>{" "}
              opportunities
            </div>
          </div>
        </div>
      </div>

      {/* Bid Modal */}
      <Dialog
        open={!!selectedOpp}
        onOpenChange={(open) => {
          if (!open && !isSubmittingBid) setSelectedOpp(null);
        }}
      >
        <DialogContent className="max-w-md bg-card border border-border rounded-2xl text-foreground">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-bold text-foreground">
              Submit Proposal Bid
            </DialogTitle>
            <p className="text-[12px] text-muted-foreground">
              Opportunity:{" "}
              {selectedOpp ? displayReference("WO", selectedOpp.id) : "No opportunity selected"} -{" "}
              {displayLabel(selectedOpp?.serviceCategory)}
            </p>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[12px] font-bold text-foreground">Bid Amount</Label>
                <Input
                  type="number"
                  value={bidAmount}
                  onChange={(e) => setBidAmount(e.target.value)}
                  className="h-9 rounded-xl border-border text-[13px] bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[12px] font-bold text-foreground">Duration (Days)</Label>
                <Input
                  type="number"
                  value={bidDuration}
                  onChange={(e) => setBidDuration(e.target.value)}
                  className="h-9 rounded-xl border-border text-[13px] bg-background"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-[12px] font-bold text-foreground">
                Proposal Notes &amp; Terms
              </Label>
              <Textarea
                placeholder="Include certification credentials, SLA response guarantee..."
                rows={3}
                value={bidNotes}
                onChange={(e) => setBidNotes(e.target.value)}
                className="rounded-xl border-border text-[13px] bg-background"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              disabled={isSubmittingBid}
              onClick={() => setSelectedOpp(null)}
              className="rounded-xl text-[13px]"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitBid}
              disabled={isSubmittingBid || applicationsLoading || Boolean(applicationsError)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[13px] font-bold"
            >
              {isSubmittingBid
                ? "Submitting..."
                : applicationsWithoutQuotes.has(selectedOpp?.id ?? "")
                  ? "Complete Bid"
                  : "Submit Bid"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
