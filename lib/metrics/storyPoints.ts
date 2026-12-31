import type { ApiGetResponse } from "@/lib/api/types";

/** The shapes of the board metrics kiki-api computes (`GET /v1/boards/:boardId/metrics` and `/state-history`). */
export type GroupByInterval = "day" | "week" | "month";
export type AllocationPolicy = "primary" | "split";

export type BoardMetricsSummary = ApiGetResponse<"/v1/boards/{boardId}/metrics">;
export type MetricsTotals = BoardMetricsSummary["totals"];
export type UserAchievedPointsEntry = BoardMetricsSummary["achievedByUser"][number];
export type VelocityTrendsResult = BoardMetricsSummary["velocity"];
export type VelocityTrendBucket = VelocityTrendsResult["buckets"][number];
export type CycleAndLeadTimeResult = BoardMetricsSummary["cycleAndLeadTime"];
export type DurationSummary = CycleAndLeadTimeResult["leadTime"];
export type ListDwellStats = CycleAndLeadTimeResult["dwellByList"][number];
export type WorkInProgressList = CycleAndLeadTimeResult["workInProgress"]["lists"][number];
export type Burndown = BoardMetricsSummary["burndown"];
export type ListStageEntry = BoardMetricsSummary["listStages"][number];

export type MetricsDrilldownPage = ApiGetResponse<"/v1/boards/{boardId}/metrics/tickets">;
export type DrilldownMetric = MetricsDrilldownPage["metric"];
export type DrilldownTicket = MetricsDrilldownPage["tickets"][number];

export type TransitionHistoryPage = ApiGetResponse<"/v1/boards/{boardId}/state-history">;
export type StateTransitionHistoryEntry = TransitionHistoryPage["transitions"][number];
export type TransitionKind = StateTransitionHistoryEntry["kind"];
export type ChangeSource = NonNullable<StateTransitionHistoryEntry["source"]>;
