import type { ApiGetResponse, ApiSchemas } from "@/lib/api/types";

/** One row of a board's security audit log, as kiki-api sends it (`GET /v1/boards/:boardId/audit-logs`). */
export type SecurityAuditLogRecord = ApiSchemas["AuditHistoryEntry"];
export type AuditHistoryPage = ApiGetResponse<"/v1/boards/{boardId}/audit-logs">;
export type AuditCatalogEntry = ApiGetResponse<"/v1/audit-events">["events"][number];
export type AuditCategory = SecurityAuditLogRecord["category"];
export type AuditSeverity = SecurityAuditLogRecord["severity"];
