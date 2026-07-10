import { ApprovalModal } from "../permissions/ApprovalModal";
import type { PendingApproval } from "../../permissions/permissionTypes";

export function ToolApprovalModal({
  approval,
  isSaving,
  onApprove,
  onReject,
}: {
  approval: PendingApproval;
  isSaving: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <ApprovalModal
      approval={approval}
      isSaving={isSaving}
      onApprove={onApprove}
      onReject={onReject}
    />
  );
}
