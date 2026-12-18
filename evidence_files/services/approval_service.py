from dataclasses import dataclass
from typing import Any, Optional
from uuid import UUID

from django.core.exceptions import ObjectDoesNotExist, ValidationError
from django.db import transaction

from evidence_files.constants import (
    ApprovalAction,
    AuditAction,
    EvidenceVersionStatus,
)
from evidence_files.models import (
    ApprovalEvent,
    EvidenceCurrentVersion,
    EvidenceLink,
    EvidenceRequirement,
    EvidenceVersion,
)
from evidence_files.repositories.evidence_repo import EvidenceRepository
from evidence_files.services.audit_service import AuditService
from evidence_files.services.auth_client import SubsystemAPermissionService


class ApprovalConflictError(Exception):
    """Phát sinh khi phiên bản đã SUBMITTED/APPROVED không thể lặp lại thao tác (HTTP 409)."""


@dataclass(frozen=True)
class ApprovalActionResult:
    approval_event: ApprovalEvent
    version: EvidenceVersion
    current_pointer: Optional[EvidenceCurrentVersion] = None
    superseded_version_ids: tuple[UUID, ...] = ()


def submit_for_approval(
    version_id: UUID,
    user: Any,
    *,
    comment: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> ApprovalActionResult:
    """
    A. Gửi phê duyệt phiên bản minh chứng:
    - Chỉ cho phép khi version.status == 'DRAFT' ("Đang soạn").
    - Đã SUBMITTED hoặc APPROVED → raise ApprovalConflictError (HTTP 409).
    - Tạo approval_event action='SUBMIT', chuyển version.status='SUBMITTED'.
    - KHÔNG thay đổi evidence_current_version.
    """
    with transaction.atomic():
        version = (
            EvidenceVersion.objects.select_for_update()
            .select_related("evidence")
            .filter(id=version_id)
            .first()
        )
        if version is None:
            raise ObjectDoesNotExist("Không tìm thấy phiên bản minh chứng.")

        EvidenceRepository.lock_evidence_for_update(version.evidence_id)
        actor = SubsystemAPermissionService.assert_can_submit_evidence(user, version.evidence)

        if version.status in {EvidenceVersionStatus.SUBMITTED, EvidenceVersionStatus.APPROVED}:
            raise ApprovalConflictError(
                f"Phiên bản v{version.version_no} đang ở trạng thái '{version.status}', không thể gửi duyệt lại."
            )

        if version.status != EvidenceVersionStatus.DRAFT:
            raise ValidationError(
                f"Chỉ được gửi duyệt phiên bản ở trạng thái DRAFT (Đang soạn), hiện tại: '{version.status}'."
            )

        # Phân hệ B: requirement mandatory → bắt buộc có ít nhất 1 evidence_link is_primary=True hợp lệ
        mandatory_req = (
            EvidenceRequirement.objects.filter(
                id=version.evidence.requirement_id, is_mandatory=True
            ).first()
            if version.evidence.requirement_id
            else None
        )
        has_mandatory_linked_req = EvidenceLink.objects.filter(
            evidence_id=version.evidence_id,
            evidence_requirement__is_mandatory=True,
        ).exists()
        if mandatory_req is not None or has_mandatory_linked_req:
            valid_req_ids = EvidenceRequirement.objects.values_list("id", flat=True)
            primary_links = EvidenceLink.objects.filter(
                evidence_id=version.evidence_id,
                is_primary=True,
                evidence_requirement_id__in=valid_req_ids,
            )
            if mandatory_req is not None:
                primary_links = primary_links.filter(evidence_requirement_id=mandatory_req.id)
            if not primary_links.exists():
                raise ValidationError(
                    "Yêu cầu minh chứng bắt buộc (mandatory) phải có ít nhất một evidence_link với is_primary=True trước khi gửi phê duyệt."
                )

        old_status = version.status
        version.status = EvidenceVersionStatus.SUBMITTED
        version.save(update_fields=["status", "updated_at"])

        event = ApprovalEvent.objects.create(
            entity_type="evidence_version",
            entity_id=version.id,
            action=ApprovalAction.SUBMIT,
            from_status=old_status,
            to_status=EvidenceVersionStatus.SUBMITTED,
            actor=actor,
            comment=(comment or "").strip() or None,
            new_values={
                "evidence_id": str(version.evidence_id),
                "evidence_code": version.evidence.code,
                "version_id": str(version.id),
                "version_no": version.version_no,
                "language_code": version.language_code,
            },
        )

        AuditService.log(
            actor=actor,
            action=AuditAction.APPROVAL_SUBMIT,
            table_name="evidence_version",
            record_id=version.id,
            old_values={"status": old_status},
            new_values={
                "status": version.status,
                "approval_event_id": event.id,
                "action": ApprovalAction.SUBMIT,
            },
            ip_address=ip_address,
        )

        return ApprovalActionResult(approval_event=event, version=version)


def approve_evidence(
    approval_event_id: UUID,
    user: Any,
    *,
    comment: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> ApprovalActionResult:
    """
    B. Phê duyệt minh chứng từ approval_event SUBMIT:
    - Kiểm tra quyền phê duyệt qua phân hệ A (SubsystemAPermissionService).
    - Đã APPROVED → raise ApprovalConflictError (HTTP 409).
    - Trong transaction.atomic():
      + Ghi approval_event action='APPROVE'.
      + Chuyển mọi phiên bản APPROVED cũ hơn (cùng evidence_id + language_code) sang 'SUPERSEDED'
        (lựa chọn: luôn chuyển SUPERSEDED các bản APPROVED cũ cùng ngôn ngữ để bảo đảm duy nhất
         1 bản hiệu lực trên mỗi cặp (evidence_id, language_code)).
      + Chuyển version.status='APPROVED'.
      + Cập nhật evidence_current_version(evidence_id, language_code) trỏ tới version này.
    """
    with transaction.atomic():
        submit_event = (
            ApprovalEvent.objects.select_for_update()
            .filter(id=approval_event_id)
            .first()
        )
        if submit_event is None:
            raise ObjectDoesNotExist("Không tìm thấy approval_event.")

        if submit_event.entity_type != "evidence_version" or submit_event.action != ApprovalAction.SUBMIT:
            raise ValidationError("approval_event không phải yêu cầu gửi duyệt phiên bản (SUBMIT).")

        version = (
            EvidenceVersion.objects.select_for_update()
            .select_related("evidence")
            .filter(id=submit_event.entity_id)
            .first()
        )
        if version is None:
            raise ObjectDoesNotExist("Không tìm thấy phiên bản minh chứng gắn với approval_event.")

        evidence = EvidenceRepository.lock_evidence_for_update(version.evidence_id)
        actor = SubsystemAPermissionService.assert_can_approve_evidence(user, evidence)

        if version.status == EvidenceVersionStatus.APPROVED:
            raise ApprovalConflictError(
                f"Phiên bản v{version.version_no} đã được phê duyệt (APPROVED)."
            )

        if version.status != EvidenceVersionStatus.SUBMITTED:
            raise ValidationError(
                f"Chỉ được phê duyệt phiên bản ở trạng thái SUBMITTED, hiện tại: '{version.status}'."
            )

        # Lựa chọn chuẩn QEMS: chuyển toàn bộ bản APPROVED cũ cùng (evidence, language_code) sang SUPERSEDED
        older_approved_qs = (
            EvidenceVersion.objects.select_for_update()
            .filter(
                evidence_id=evidence.id,
                language_code=version.language_code,
                status=EvidenceVersionStatus.APPROVED,
            )
            .exclude(id=version.id)
        )
        superseded_ids = tuple(older_approved_qs.values_list("id", flat=True))
        if superseded_ids:
            older_approved_qs.update(status=EvidenceVersionStatus.SUPERSEDED)

        old_status = version.status
        version.status = EvidenceVersionStatus.APPROVED
        version.save(update_fields=["status", "updated_at"])

        prev_pointer = EvidenceCurrentVersion.objects.filter(
            evidence=evidence, language_code=version.language_code
        ).first()
        prev_current_version_id = prev_pointer.current_version_id if prev_pointer else None

        # Phân hệ C/H: chỉ cập nhật evidence_current_version; KHÔNG tự tạo evidence_placement/xếp hộp (thuộc phân hệ H)
        current_pointer, _ = EvidenceCurrentVersion.objects.update_or_create(
            evidence=evidence,
            language_code=version.language_code,
            defaults={
                "current_version": version,
                "updated_by": actor,
            },
        )

        approve_event = ApprovalEvent.objects.create(
            entity_type="evidence_version",
            entity_id=version.id,
            action=ApprovalAction.APPROVE,
            from_status=old_status,
            to_status=EvidenceVersionStatus.APPROVED,
            actor=actor,
            comment=(comment or "").strip() or None,
            new_values={
                "submit_event_id": str(submit_event.id),
                "evidence_id": str(evidence.id),
                "evidence_code": evidence.code,
                "version_id": str(version.id),
                "version_no": version.version_no,
                "language_code": version.language_code,
                "superseded_version_ids": [str(vid) for vid in superseded_ids],
            },
        )

        AuditService.log(
            actor=actor,
            action=AuditAction.APPROVAL_APPROVE,
            table_name="evidence_version",
            record_id=version.id,
            old_values={
                "status": old_status,
                "current_version_id": prev_current_version_id,
            },
            new_values={
                "status": version.status,
                "approval_event_id": approve_event.id,
                "current_version_id": current_pointer.current_version_id,
                "superseded_version_ids": list(superseded_ids),
            },
            ip_address=ip_address,
        )

        return ApprovalActionResult(
            approval_event=approve_event,
            version=version,
            current_pointer=current_pointer,
            superseded_version_ids=superseded_ids,
        )


def replace_evidence(
    old_version_id: UUID,
    new_version_id: UUID,
    user: Any,
    *,
    expected_evidence_id: Optional[UUID] = None,
    reason: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> ApprovalActionResult:
    """
    C. Thay thế phiên bản minh chứng:
    - Bắt buộc old_version và new_version cùng evidence_id.
    - Kiểm tra quyền phê duyệt qua phân hệ A.
    - KHÔNG xóa old_version (chuyển sang SUPERSEDED); kích hoạt new_version sang APPROVED
      và cập nhật evidence_current_version.
    - Ghi approval_event action='REPLACE' kèm old/new trong new_values.
    """
    if old_version_id == new_version_id:
        raise ValidationError("old_version_id và new_version_id không được trùng nhau.")

    with transaction.atomic():
        old_ver = (
            EvidenceVersion.objects.select_related("evidence")
            .filter(id=old_version_id)
            .first()
        )
        new_ver = (
            EvidenceVersion.objects.select_related("evidence")
            .filter(id=new_version_id)
            .first()
        )
        if old_ver is None or new_ver is None:
            raise ObjectDoesNotExist("Không tìm thấy old_version hoặc new_version.")

        if old_ver.evidence_id != new_ver.evidence_id:
            raise ValidationError("new_version phải thuộc cùng evidence_id với old_version.")

        if expected_evidence_id is not None and old_ver.evidence_id != expected_evidence_id:
            raise ValidationError("Phiên bản không thuộc evidence_id được chỉ định trong URL.")

        evidence = EvidenceRepository.lock_evidence_for_update(old_ver.evidence_id)
        actor = SubsystemAPermissionService.assert_can_replace_evidence(user, evidence)

        # Khóa 2 bản ghi phiên bản theo thứ tự ID để tránh deadlock
        ordered_ids = sorted([old_version_id, new_version_id], key=str)
        locked = {
            v.id: v
            for v in EvidenceVersion.objects.select_for_update().filter(id__in=ordered_ids)
        }
        old_ver = locked[old_version_id]
        new_ver = locked[new_version_id]

        old_prev_status = old_ver.status
        new_prev_status = new_ver.status

        # KHÔNG xóa old_version — giữ nguyên bản ghi và chuyển trạng thái SUPERSEDED
        old_ver.status = EvidenceVersionStatus.SUPERSEDED
        old_ver.save(update_fields=["status", "updated_at"])

        new_ver.status = EvidenceVersionStatus.APPROVED
        new_ver.save(update_fields=["status", "updated_at"])

        # Phân hệ C/H: chỉ cập nhật evidence_current_version; KHÔNG tự tạo evidence_placement (phân hệ H đảm nhiệm)
        current_pointer, _ = EvidenceCurrentVersion.objects.update_or_create(
            evidence=evidence,
            language_code=new_ver.language_code,
            defaults={
                "current_version": new_ver,
                "updated_by": actor,
            },
        )

        replace_event = ApprovalEvent.objects.create(
            entity_type="evidence",
            entity_id=evidence.id,
            action=ApprovalAction.REPLACE,
            from_status=old_prev_status,
            to_status=EvidenceVersionStatus.APPROVED,
            actor=actor,
            comment=(reason or "").strip() or None,
            new_values={
                "evidence_id": str(evidence.id),
                "evidence_code": evidence.code,
                "old_version_id": str(old_ver.id),
                "old_version_no": old_ver.version_no,
                "new_version_id": str(new_ver.id),
                "new_version_no": new_ver.version_no,
                "language_code": new_ver.language_code,
            },
        )

        AuditService.log(
            actor=actor,
            action=AuditAction.APPROVAL_REPLACE,
            table_name="evidence_version",
            record_id=new_ver.id,
            old_values={
                "old_version_id": old_ver.id,
                "old_status": old_prev_status,
                "new_prev_status": new_prev_status,
            },
            new_values={
                "old_version_id": old_ver.id,
                "old_status": old_ver.status,
                "new_version_id": new_ver.id,
                "new_status": new_ver.status,
                "approval_event_id": replace_event.id,
                "current_version_id": current_pointer.current_version_id,
            },
            ip_address=ip_address,
        )

        return ApprovalActionResult(
            approval_event=replace_event,
            version=new_ver,
            current_pointer=current_pointer,
            superseded_version_ids=(old_ver.id,),
        )


def reject_evidence(
    approval_event_id: UUID,
    user: Any,
    reason: str,
    *,
    ip_address: Optional[str] = None,
) -> ApprovalActionResult:
    """
    D. Từ chối phiên bản minh chứng:
    - Bắt buộc có lý do (reason không rỗng).
    - Kiểm tra quyền phê duyệt qua phân hệ A.
    - Ghi approval_event action='REJECT', chuyển version.status='REJECTED'.
    - KHÔNG đổi evidence_current_version.
    - Người soạn có thể gọi restore_version (Prompt 4.5) để tạo DRAFT mới và gửi duyệt lại.
    """
    clean_reason = (reason or "").strip()
    if not clean_reason:
        raise ValidationError("Bắt buộc phải cung cấp lý do từ chối (reason).")

    with transaction.atomic():
        submit_event = (
            ApprovalEvent.objects.select_for_update()
            .filter(id=approval_event_id)
            .first()
        )
        if submit_event is None:
            raise ObjectDoesNotExist("Không tìm thấy approval_event.")

        if submit_event.entity_type != "evidence_version" or submit_event.action != ApprovalAction.SUBMIT:
            raise ValidationError("approval_event không phải yêu cầu gửi duyệt phiên bản (SUBMIT).")

        version = (
            EvidenceVersion.objects.select_for_update()
            .select_related("evidence")
            .filter(id=submit_event.entity_id)
            .first()
        )
        if version is None:
            raise ObjectDoesNotExist("Không tìm thấy phiên bản minh chứng gắn với approval_event.")

        evidence = EvidenceRepository.lock_evidence_for_update(version.evidence_id)
        actor = SubsystemAPermissionService.assert_can_reject_evidence(user, evidence)

        if version.status == EvidenceVersionStatus.APPROVED:
            raise ApprovalConflictError(
                f"Phiên bản v{version.version_no} đã được phê duyệt, không thể từ chối."
            )

        if version.status != EvidenceVersionStatus.SUBMITTED:
            raise ValidationError(
                f"Chỉ được từ chối phiên bản ở trạng thái SUBMITTED, hiện tại: '{version.status}'."
            )

        old_status = version.status
        version.status = EvidenceVersionStatus.REJECTED
        version.save(update_fields=["status", "updated_at"])

        reject_event = ApprovalEvent.objects.create(
            entity_type="evidence_version",
            entity_id=version.id,
            action=ApprovalAction.REJECT,
            from_status=old_status,
            to_status=EvidenceVersionStatus.REJECTED,
            actor=actor,
            comment=clean_reason,
            new_values={
                "submit_event_id": str(submit_event.id),
                "evidence_id": str(evidence.id),
                "evidence_code": evidence.code,
                "version_id": str(version.id),
                "version_no": version.version_no,
                "reason": clean_reason,
            },
        )

        AuditService.log(
            actor=actor,
            action=AuditAction.APPROVAL_REJECT,
            table_name="evidence_version",
            record_id=version.id,
            old_values={"status": old_status},
            new_values={
                "status": version.status,
                "approval_event_id": reject_event.id,
                "reason": clean_reason,
            },
            ip_address=ip_address,
        )

        return ApprovalActionResult(approval_event=reject_event, version=version)
