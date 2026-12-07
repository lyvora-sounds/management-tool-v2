import type { VisibilityPolicy } from "./types";

export type VisibilityViewer = {
  userId: string | null;
  /** True when the viewer is the calendar owner. */
  isOwner: boolean;
  /** Organization ids the viewer belongs to (empty if anonymous). */
  organizationIds: string[];
  /** True when the request carries a valid share token for this calendar. */
  viaShareToken: boolean;
};

export type ClientVisibilityPolicy = VisibilityPolicy | "organization";

export type VisibilityRuleSubjectSet = {
  visibility: ClientVisibilityPolicy;
  organizationId: string | null;
  allowUserIds: string[];
  blockUserIds: string[];
};

/**
 * Server-enforced rules mirrored for UX (disable book / hide slots).
 * Blocklist always wins. Link visibility only allows the share-token path
 * unless the viewer is also on the allowlist.
 */
export function canViewAvailability(
  settings: VisibilityRuleSubjectSet,
  viewer: VisibilityViewer,
): boolean {
  if (viewer.isOwner) return true;
  if (viewer.userId && settings.blockUserIds.includes(viewer.userId)) return false;

  switch (settings.visibility) {
    case "private":
      return false;
    case "org":
    case "organization": {
      if (!settings.organizationId) return false;
      return viewer.organizationIds.includes(settings.organizationId);
    }
    case "link":
      if (viewer.viaShareToken) return true;
      return Boolean(viewer.userId && settings.allowUserIds.includes(viewer.userId));
    case "allowlist":
      return Boolean(viewer.userId && settings.allowUserIds.includes(viewer.userId));
    default:
      return false;
  }
}

export function visibilityLabelKey(
  visibility: ClientVisibilityPolicy,
):
  | "visibilityPrivate"
  | "visibilityOrganization"
  | "visibilityLink"
  | "visibilityAllowlist" {
  switch (visibility) {
    case "org":
    case "organization":
      return "visibilityOrganization";
    case "link":
      return "visibilityLink";
    case "allowlist":
      return "visibilityAllowlist";
    default:
      return "visibilityPrivate";
  }
}
