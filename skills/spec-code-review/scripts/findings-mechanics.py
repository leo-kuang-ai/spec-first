#!/usr/bin/env python3
"""Apply deterministic validation, exact dedup, confidence gates, and numbering."""

from __future__ import annotations

import hashlib
import json
import re
import sys
from collections import Counter
from typing import Any


SEVERITIES = ("P0", "P1", "P2", "P3")
CONFIDENCES = (0, 25, 50, 75, 100)
AUTOFIX_CLASSES = ("gated_auto", "manual", "advisory")
OWNERS = ("downstream-resolver", "human", "release")
PROTECTED_SUBJECTS = (
    "memory-safety", "concurrency", "data-loss", "authorization-authentication",
    "injection", "public-contract", "secrets-exposure", "cryptography",
)
REQUIRED_TOP = {
    "reviewer": str,
    "findings": list,
    "residual_risks": list,
    "testing_gaps": list,
}
REQUIRED_FINDING = {
    "title": str,
    "severity": str,
    "file": str,
    "line": int,
    "confidence": int,
    "autofix_class": str,
    "owner": str,
    "requires_verification": bool,
    "pre_existing": bool,
}


def valid_return(value: Any) -> bool:
    return isinstance(value, dict) and all(
        isinstance(value.get(key), expected) for key, expected in REQUIRED_TOP.items()
    ) and nonempty_string(value["reviewer"]) and all(
        nonempty_string(item) for key in ("residual_risks", "testing_gaps") for item in value[key]
    )


def nonempty_string(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def valid_finding(value: Any) -> bool:
    if not isinstance(value, dict):
        return False
    if not all(isinstance(value.get(key), expected) for key, expected in REQUIRED_FINDING.items()):
        return False
    if type(value["confidence"]) is not int:
        return False
    if not nonempty_string(value["title"]) or not nonempty_string(value["file"]):
        return False
    if "settled_conflict" in value and type(value["settled_conflict"]) is not bool:
        return False
    for key in ("evidence", "reviewers", "independent_reviewers"):
        if key in value and (not isinstance(value[key], list) or
                             any(not nonempty_string(item) for item in value[key]) or
                             (key == "evidence" and not value[key])):
            return False
    if "suggested_fix" in value and value["suggested_fix"] is not None and not nonempty_string(value["suggested_fix"]):
        return False
    if "why_it_matters" in value and not nonempty_string(value["why_it_matters"]):
        return False
    if "validation_status" in value and (
        value["validation_status"] not in ("confirmed", "rejected", "unresolved")
        or not nonempty_string(value.get("validation_reason"))
        or "protected_subject" not in value
    ):
        return False
    if value.get("protected_subject") is not None and value["protected_subject"] not in PROTECTED_SUBJECTS:
        return False
    if "conflicting_subjects" in value:
        subjects = value["conflicting_subjects"]
        if (not isinstance(subjects, list) or any(s not in PROTECTED_SUBJECTS for s in subjects)
                or len(set(subjects)) < 2):
            return False
    if "first_evidence" in value and not nonempty_string(value["first_evidence"]):
        return False
    line = value["line"]
    line_valid = type(line) is int and line > 0
    return (
        value["severity"] in SEVERITIES
        and value["confidence"] in CONFIDENCES
        and value["autofix_class"] in AUTOFIX_CLASSES
        and value["owner"] in OWNERS
        and line_valid
    )


def fingerprint(finding: dict[str, Any]) -> tuple[str, str, str]:
    return (
        finding["file"],
        str(finding["line"]).strip(),
        " ".join(finding["title"].lower().split()),
    )


def independent_reviewer(name: str, source: dict[str, Any]) -> bool:
    if name in ("fast-pass", "inline-fallback") or source.get("independence_verified") is False:
        return False
    if cross_model_peer(name):
        return source.get("independence_verified") is True
    return True


def cross_model_peer(name: str) -> bool:
    return name.startswith("adversarial-")


def promote(confidence: int) -> int:
    return {50: 75, 75: 100, 100: 100}.get(confidence, confidence)


def merge_group(group: list[tuple[dict[str, Any], str, tuple[str, ...]]]) -> dict[str, Any]:
    # 先以贡献者名降序打破完全相同的平局，再稳定排序，避免异步返回顺序改变主张摘要。
    group.sort(key=lambda item: item[1], reverse=True)
    group.sort(key=lambda item: (SEVERITIES.index(item[0]["severity"]), -item[0]["confidence"],
                                 item[0].get("first_evidence", ""), item[0]["title"].strip(),
                                 json.dumps(item[0], sort_keys=True)))
    merged = dict(group[0][0])
    # 保持第一条引文与主张一致。仅有紧凑返回时仍须恢复完整明细。
    if any(item.get("evidence") for item, _, _ in group):
        merged["evidence"] = list(dict.fromkeys(
            quote for item, _, _ in group for quote in item.get("evidence", [item.get("first_evidence")]) if quote
        ))
    impacts = dict.fromkeys(item["why_it_matters"] for item, _, _ in group if item.get("why_it_matters"))
    if impacts:
        merged["why_it_matters"] = "\n".join(impacts)
    # A current-diff classification wins a disagreement so an exact duplicate
    # cannot disappear merely because the pre-existing reviewer arrived first.
    merged["pre_existing"] = all(item[0]["pre_existing"] for item in group)
    reviewer_names: list[str] = []
    independent: set[str] = set()
    for finding, reviewer, independent_names in group:
        supplied = finding.get("reviewers")
        names = supplied if reviewer == "synthesis" and supplied else [reviewer]
        for name in names:
            if isinstance(name, str) and name not in reviewer_names:
                reviewer_names.append(name)
        independent.update(independent_names)

        if AUTOFIX_CLASSES.index(finding["autofix_class"]) > AUTOFIX_CLASSES.index(merged["autofix_class"]):
            merged["autofix_class"] = finding["autofix_class"]
        if OWNERS.index(finding["owner"]) > OWNERS.index(merged["owner"]):
            merged["owner"] = finding["owner"]
        merged["requires_verification"] = (
            merged["requires_verification"] or finding["requires_verification"]
        )
        if not nonempty_string(merged.get("first_evidence")) and nonempty_string(
            finding.get("first_evidence")
        ):
            merged["first_evidence"] = finding["first_evidence"]
        if not merged.get("suggested_fix") and finding.get("suggested_fix"):
            merged["suggested_fix"] = finding["suggested_fix"]
        if not merged.get("settled_conflict") and finding.get("settled_conflict"):
            merged["settled_conflict"] = finding["settled_conflict"]

    confidence = max(item[0]["confidence"] for item in group)
    has_first_evidence = nonempty_string(merged.get("first_evidence"))
    if confidence >= 75 and not has_first_evidence:
        confidence = 50
    # The consensus retention of the same model persona is recorded as a contribution; automatic promotion also requires a verified cross-model peer.
    if (len(independent) >= 2 and has_first_evidence
            and any(cross_model_peer(n) for n in independent)
            and any(reviewer != "synthesis" for _, reviewer, _ in group)):
        confidence = promote(confidence)
    merged["confidence"] = confidence
    merged["reviewers"] = reviewer_names
    merged["independent_reviewers"] = [
        reviewer for reviewer in reviewer_names if reviewer in independent
    ]
    # 同一指纹的矛盾回执必须重新核实，不能按到达顺序选取。
    states = {(item.get("validation_status"), item.get("protected_subject")) for item, _, _ in group}
    subjects = {subject for _, subject in states if subject}
    for item, _, _ in group:
        subjects.update(item.get("conflicting_subjects", []))
    if len(states) > 1 or len(subjects) > 1:
        labels = sorted(subjects)
        if len(labels) > 1:
            merged["conflicting_subjects"] = labels
        merged.update(validation_status="unresolved", protected_subject=labels[0] if len(labels) == 1 else None,
                      validation_reason="validation-conflict: " + ", ".join(labels or ["status"]),
                      owner="human", autofix_class="advisory")
    return merged


def order(finding: dict[str, Any]) -> tuple:
    return (SEVERITIES.index(finding["severity"]), -finding["confidence"],
            finding["file"].lower(), finding["file"], finding["line"], finding["title"].lower())


def claim_hashes(report: dict) -> dict[int, str]:
    scope = report.get("scope")
    if (not nonempty_string(report.get("run_id")) or not isinstance(scope, dict)
            or not nonempty_string(scope.get("base")) or "head_sha" not in scope
            or not isinstance(scope.get("diff_sha256"), str)
            or not re.fullmatch(r"sha256:[0-9a-f]{64}", scope["diff_sha256"])
            or not isinstance(report.get("findings"), list)):
        raise ValueError("missing review identity, diff or findings")
    hashes = {}
    for item in report["findings"]:
        if not isinstance(item, dict):
            raise ValueError("invalid finding")
        number = item.get("#")
        if type(number) is not int or number < 1 or number in hashes:
            raise ValueError("missing or duplicate finding number")
        # 只绑定被核验的主张。验证结论由收集到的独立结果或直接核验提供。
        claim = {key: value for key, value in item.items()
                 if key not in ("validation_status", "validation_reason", "protected_subject")}
        if nonempty_string(claim.get("evidence")) and report.get("status") == "degraded":
            # 旧版降级报告的单条证据仅供回显，不能授予修复资格。
            claim = {**claim, "evidence": [claim["evidence"]]}
        if (not valid_finding(claim) or claim["pre_existing"] or not claim.get("reviewers")
                or not claim.get("evidence") or not claim.get("why_it_matters")
                or not claim.get("first_evidence") or claim["confidence"] < (50 if claim["severity"] == "P0" else 75)):
            raise ValueError(f"incomplete primary finding #{number}")
        identity = [report["run_id"], scope, claim, item.get("protected_subject")]
        hashes[number] = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
    return hashes


def bound_dispatches(payload: dict, hashes: dict, coverage: dict) -> dict | None:
    """对账实际派发清单。身份真实性和证据充分性由审查主责方核对。"""
    launches = payload.get("dispatches", [])
    counts = coverage.get("validation")
    count = counts.get("dispatched") if isinstance(counts, dict) else None
    if type(count) is not int or not isinstance(launches, list) or count != len(launches):
        return None
    jobs, workers, bound = set(), set(), {}
    for row in launches:
        if not isinstance(row, dict):
            return None
        number, job, worker = row.get("finding_number"), row.get("job_id"), row.get("validator")
        if (type(number) is not int or number not in hashes or number in bound
                or not nonempty_string(job) or job != job.strip() or job in jobs
                or not nonempty_string(worker) or worker != worker.strip() or worker in workers):
            return None
        jobs.add(job)
        workers.add(worker)
        bound[number] = row
    return bound


def has_counterevidence(proof: Any) -> bool:
    if not isinstance(proof, dict) or not nonempty_string(proof.get("ref")):
        return False
    kind = proof.get("kind")
    if kind == "source":
        path, _, line = proof["ref"].rpartition(":")
        return nonempty_string(path) and bool(re.fullmatch(r"[1-9][0-9]*", line))
    if kind == "commit":
        return bool(re.fullmatch(r"[0-9a-f]{40}|[0-9a-f]{64}", proof["ref"]))
    if kind == "guarantee":
        return nonempty_string(proof.get("version")) and nonempty_string(proof.get("configuration"))
    return kind == "test" and all(nonempty_string(proof.get(key)) for key in
                                  ("revision", "runtime", "configuration", "trigger", "assertion", "observed"))


def validation_result(item: dict, records: list, digest: str, dispatch: dict | None) -> dict:
    subject = item.get("protected_subject")

    def pending(reason: str) -> dict:
        return {"validation_status": "unresolved", "validation_reason": reason,
                "protected_subject": subject if subject in PROTECTED_SUBJECTS else None}

    if item.get("conflicting_subjects"):
        return pending("validation-conflict: " + ", ".join(item["conflicting_subjects"]))
    if not records:
        return pending("missing-validation")
    if len(records) != 1:
        return pending("conflicting-validation")
    record = records[0]
    if record.get("claim_sha256") != digest:
        return pending("stale-validation")
    if not isinstance(item["evidence"], list) or (subject is not None and subject not in PROTECTED_SUBJECTS):
        return pending("invalid-review-detail")
    validator = record.get("validator")
    if (not nonempty_string(validator) or validator != validator.strip()
            or validator in (name.strip() for name in item["reviewers"])
            or validator in ("inline-fallback", "fast-pass", "synthesis")):
        return pending("invalid-validator")
    if ("protected_subject" not in record or (subject and record["protected_subject"] != subject)
            or "validated" in record):
        return pending("invalid-validation")
    if validator == "direct":
        if (dispatch or "job_id" in record or record.get("mechanical") is not True or item["severity"] not in ("P2", "P3")
                or item["confidence"] != 100 or record["protected_subject"] is not None
                or record.get("status") != "confirmed"):
            return pending("direct-verification-ineligible")
    elif (not dispatch or dispatch.get("outcome") != "completed" or dispatch.get("claim_sha256") != digest
          or dispatch["validator"] != validator or dispatch["job_id"] != record.get("job_id")):
        return pending("independent-validation-unavailable")
    if (record.get("status") == "rejected" and record["protected_subject"]
            and not has_counterevidence(record.get("counterevidence"))):
        subject = record["protected_subject"]
        return pending("missing-counterevidence")
    decision = {"validation_status": record.get("status"), "validation_reason": record.get("reason"),
                "protected_subject": record["protected_subject"]}
    return decision if valid_finding({**item, **decision}) else pending("invalid-validation")


def prune_groups(groups: list, grouping: str, known: set, remaining: set) -> list:
    if not isinstance(groups, list) or grouping not in ("off", "auto", "always"):
        raise ValueError("invalid triage groups")
    kept = []
    seen = set()
    minimum = 1 if grouping == "always" else 2
    for group in groups:
        numbers = group.get("findings") if isinstance(group, dict) else None
        if (not isinstance(numbers, list) or any(type(n) is not int or n not in known for n in numbers)
                or len(set(numbers)) != len(numbers) or seen.intersection(numbers)):
            raise ValueError("unknown or repeated group reference")
        seen.update(numbers)
        group["findings"] = [n for n in numbers if n in remaining]
        if grouping != "off" and len(group["findings"]) >= minimum:
            kept.append(group)
    return kept


def passed_checks(evidence: dict) -> set[str]:
    commands = evidence.get("checks")
    if (evidence.get("status") != "recorded" or evidence.get("closeout_verdict") != "verified"
            or not nonempty_string(evidence.get("run_summary_ref")) or not isinstance(commands, list)):
        return set()
    ids = set()
    for check in commands:
        # 摘要回显只有 id、状态及原因。若同时提供原始执行字段，两者须一致。
        if (not isinstance(check, dict) or not nonempty_string(check.get("id")) or check["id"] in ids
                or check.get("status") != "passed" or check.get("ran", True) is not True
                or type(check.get("exit_code", 0)) is not int or check.get("exit_code", 0) != 0):
            return set()
        ids.add(check["id"])
    return ids


def verify_applied(post: Any, report: dict, applied: list, hashes: dict) -> None:
    if (not isinstance(post, dict) or not isinstance(post.get("diff_sha256"), str)
            or not re.fullmatch(r"sha256:[0-9a-f]{64}", post["diff_sha256"])
            or post["diff_sha256"] == report["scope"]["diff_sha256"] or not isinstance(post.get("rechecked"), list)):
        raise ValueError("missing or unchanged post-fix scope")
    evidence = report["coverage"].get("verification_evidence")
    passed = passed_checks(evidence) if isinstance(evidence, dict) else set()
    remaining = set(applied)
    for row in post["rechecked"]:
        number = row.get("finding_number") if isinstance(row, dict) else None
        if (type(number) is not int or number not in remaining or row.get("claim_sha256") != hashes[number]
                or not isinstance(row.get("check_ids"), list) or not row["check_ids"]
                or any(not nonempty_string(key) or key not in passed for key in row["check_ids"])):
            raise ValueError("unverified post-fix finding or check")
        remaining.remove(number)
    if remaining:
        raise ValueError("missing post-fix recheck")


def unique_paths(paths: Any) -> bool:
    return (isinstance(paths, list) and all(nonempty_string(p) for p in paths)
            and len(set(paths)) == len(paths))


def task_paths_match(task: dict, changed: Any) -> bool:
    delta = task.get("task_delta_files")
    owned = task.get("task_owned_untracked_files")
    if not isinstance(delta, list) or not unique_paths(owned) or not unique_paths(changed):
        return False
    # 按路径清单或完整上下文记录核对范围。重命名同时带旧路径和新路径。
    paths = []
    added = set()
    for entry in delta:
        if isinstance(entry, dict):
            kind = entry.get("change_kind")
            path = entry.get("path")
            if kind not in ("modified", "added", "deleted", "renamed") or not nonempty_string(path):
                return False
            paths.append(path)
            if kind == "added":
                added.add(path)
            old_path = entry.get("old_path")
            if kind == "renamed":
                paths.append(old_path)
            elif old_path is not None:
                return False
        else:
            paths.append(entry)
    return unique_paths(paths) and set(paths) == set(changed) and set(owned).issubset(added)


def scope_consistent(scope: dict, coverage: dict) -> bool:
    task = coverage.get("task_scope")
    if scope.get("target") != "task":
        return task is None and scope.get("target") in ("worktree", "index", "commits")
    digest = scope.get("task_pack_digest")
    return (isinstance(task, dict) and nonempty_string(scope.get("task_id")) and task.get("task_id") == scope["task_id"]
            and nonempty_string(digest) and bool(re.fullmatch(r"sha256:[0-9a-f]{64}", digest))
            and task.get("expected_task_pack_digest") == task.get("observed_task_pack_digest") == digest
            and task.get("task_diff_isolation") in ("exact-file", "cumulative-file", "mixed")
            and task_paths_match(task, scope.get("changed_files")))


def coverage_complete(scope: dict, coverage: dict) -> bool:
    if coverage.get("scenario_capability") not in ("full", "bounded") or coverage.get("required_gaps") != []:
        return False
    task = coverage.get("task_scope")
    if coverage.get("required_gate_eligible", True) is not True or (task and task.get("required_gate_eligible") is not True):
        return False
    expected, reviewed = scope.get("changed_files"), coverage.get("reviewed_files")
    if not unique_paths(expected) or not unique_paths(reviewed):
        return False
    if type(scope.get("files_changed")) is not int or len(expected) != scope["files_changed"] or set(expected) != set(reviewed):
        return False
    checks = coverage.get("behavior_checks")
    if type(coverage.get("high_risk")) is not bool or not isinstance(checks, list) or (coverage["high_risk"] and not checks):
        return False
    for check in checks:
        if (not isinstance(check, dict) or check.get("status") != "checked" or
                not all(nonempty_string(check.get(k)) for k in ("invariant", "trigger", "consumer", "evidence"))):
            return False
    evidence = coverage.get("verification_evidence")
    if not isinstance(evidence, dict):
        return False
    commands = evidence.get("checks", [])
    if evidence.get("status") == "not-produced":
        return (evidence.get("closeout_verdict") == "not-run" and commands == []
                and evidence.get("run_summary_ref") is None)
    return bool(passed_checks(evidence))


def finalize(payload: dict) -> dict:
    report = payload.get("report")
    if not isinstance(report, dict) or report.get("status") not in ("complete", "degraded"):
        raise ValueError("expected a completed or degraded review")
    hashes = claim_hashes(report)
    coverage = report.get("coverage")
    reviewers = report.get("reviewers")
    if (not isinstance(coverage, dict) or not isinstance(reviewers, list) or not reviewers
            or any(not nonempty_string(name) for name in reviewers)):
        raise ValueError("missing coverage or reviewers")
    inline = "inline-fallback" in reviewers or bool(coverage.get("dispatch_reason_code"))
    scope_ok = scope_consistent(report["scope"], coverage)
    # 历史报告允许重新核实无任务归属的直接机械事实，保留旧的只读队列投影。
    legacy_direct = "target" not in report["scope"] and coverage.get("task_scope") is None
    policy = report.get("mutation_policy")
    if policy not in ("report-only", "apply-fixes") or (report.get("mode") == "agent" and policy != "report-only"):
        raise ValueError("invalid mutation policy")
    if policy == "apply-fixes" and (not scope_ok or report.get("mode") != "default" or report["status"] != "complete"
                                    or report["scope"].get("target") != "worktree"):
        raise ValueError("apply requires a complete default-mode working tree review")
    if inline and (report["status"] != "degraded" or policy != "report-only"):
        raise ValueError("inline fallback must be degraded and read-only")
    if report["status"] == "degraded":
        report["verdict"] = "Not ready"
        if "required_gate_eligible" in coverage:
            coverage["required_gate_eligible"] = False
        if isinstance(coverage.get("task_scope"), dict):
            coverage["task_scope"]["required_gate_eligible"] = False

    records = payload.get("validations", [])
    if not isinstance(records, list):
        raise ValueError("invalid validation records")
    by_number = {n: [] for n in hashes}
    for record in records:
        number = record.get("finding_number") if isinstance(record, dict) else None
        if type(number) is not int or number not in hashes:
            raise ValueError("unknown validation target")
        by_number[number].append(record)

    validation = coverage.get("validation")
    dispatches = bound_dispatches(payload, hashes, coverage)
    dispatch_mismatch = dispatches is None or bool(dispatches and (inline or coverage.get("validator") == "not-run"))
    if dispatch_mismatch:
        report["verdict"] = "Not ready"
        coverage["validation_gap"] = "dispatch-mismatch"
        dispatches = {}
    retained = []
    eligible = {}
    rejected = []
    for item in report["findings"]:
        number = item["#"]
        dispatch = None if "inline-fallback" in item["reviewers"] else dispatches.get(number)
        # 派发清单无法对账时，不能把已派发项降为直接核验。旧无目标报告仅可回显。
        answers = by_number[number]
        if dispatch_mismatch and (not legacy_direct or payload.get("dispatches")):
            answers = []
        decision = validation_result(item, answers, hashes[number], dispatch)
        item.update(decision)
        if decision["validation_status"] == "rejected":
            rejected.append({"#": number, "reason": decision["validation_reason"]})
            continue
        if decision["validation_status"] == "unresolved":
            item.update(autofix_class="advisory", owner="human")
            if item["severity"] in ("P0", "P1") or item["protected_subject"] or item.get("conflicting_subjects"):
                report["verdict"] = "Not ready"
        elif ((scope_ok or (legacy_direct and by_number[number][0].get("validator") == "direct"))
              and report["scope"].get("target") != "index" and item["owner"] == "downstream-resolver"
              and item["autofix_class"] in ("manual", "gated_auto")):
            if item["autofix_class"] == "gated_auto" and not item.get("suggested_fix"):
                item["autofix_class"] = "manual"
            eligible[number] = item
        retained.append(item)

    applied = payload.get("applied_numbers", [])
    if (not isinstance(applied, list) or any(type(n) is not int for n in applied)
            or len(set(applied)) != len(applied) or not set(applied).issubset(eligible)
            or (applied and (policy != "apply-fixes" or report["status"] != "complete"))):
        raise ValueError("unverified, unauthorized or unknown applied finding")
    if applied:
        verify_applied(payload.get("post_fix"), report, applied, hashes)
    queue = [item for n, item in eligible.items() if n not in applied]
    # JSON 中的 true 和 1 必须区分，Python 的容器相等判断会混同两者。
    if ("actionable_findings" in report
            and json.dumps(report["actionable_findings"], sort_keys=True) != json.dumps(queue, sort_keys=True)):
        raise ValueError("actionable_findings differs from validated findings")
    remaining = {item["#"] for item in retained} - set(applied)
    groups = prune_groups(report.get("triage_groups", []), payload.get("grouping", "auto"), set(hashes), remaining)
    open_items = [item for item in retained if item["#"] in remaining]
    if not scope_ok or not coverage_complete(report["scope"], coverage):
        report["verdict"] = "Not ready"
    if (report.get("verdict") not in ("Ready to merge", "Ready with fixes", "Not ready")
            or any(item["severity"] in ("P0", "P1") for item in open_items)):
        report["verdict"] = "Not ready"
    if report["verdict"] == "Not ready":
        coverage["required_gate_eligible"] = False
        if isinstance(coverage.get("task_scope"), dict):
            coverage["task_scope"]["required_gate_eligible"] = False
    elif report["verdict"] == "Ready to merge" and any(item["severity"] == "P2" and
            item["validation_status"] == "confirmed" for item in open_items):
        report["verdict"] = "Ready with fixes"
    if rejected:
        coverage["rejections"] = rejected
    if isinstance(validation, dict):
        counts = Counter(item["validation_status"] for item in retained)
        validation.update(confirmed=counts["confirmed"], rejected=len(rejected), unresolved=counts["unresolved"])
    report.update(findings=retained, actionable_findings=queue, triage_groups=groups)
    return report


def main() -> int:
    try:
        # stdin 是 shell 管道递进来的 UTF-8 JSON。不固定编码时，Windows 原生 PowerShell 下 Python 会按系统
        # 代码页解码：含中文的主张要么解码失败，要么 claim 哈希悄悄变化。坏字节直接失败，不做替换。
        # utf-8-sig 只比 utf-8 多忽略流开头的一个 BOM：PowerShell 的 $OutputEncoding = [System.Text.Encoding]::UTF8
        # 会在管道开头带上它，而它不是数据。
        sys.stdin.reconfigure(encoding="utf-8-sig", errors="strict")
        payload = json.load(sys.stdin)
        if sys.argv[1:]:
            if not isinstance(payload, dict):
                raise ValueError("expected a review object")
            if sys.argv[1:] == ["--claims"]:
                print(json.dumps([{"finding_number": n, "claim_sha256": digest}
                                  for n, digest in claim_hashes(payload).items()]))
            elif sys.argv[1:] == ["--finalize"]:
                print(json.dumps(finalize(payload), sort_keys=True))
            else:
                raise ValueError("expected --claims or --finalize")
            return 0
    except (ValueError, OSError) as error:
        print(json.dumps({"status": "failed", "reason": str(error)}))
        return 2

    if not isinstance(payload, list):
        print(json.dumps({"status": "failed", "reason": "expected an array of reviewer returns"}))
        return 2

    malformed_returns = 0
    malformed_findings = 0
    first_evidence_backfilled = 0
    grouped: dict[
        tuple[str, str, str], list[tuple[dict[str, Any], str, tuple[str, ...]]]
    ] = {}
    residual_risks: list[Any] = []
    testing_gaps: list[Any] = []

    for source in payload:
        if not valid_return(source):
            malformed_returns += 1
            continue
        reviewer = source["reviewer"]
        residual_risks.extend(source["residual_risks"])
        testing_gaps.extend(source["testing_gaps"])
        for finding in source["findings"]:
            backfilled = False
            if isinstance(finding, dict):
                finding = dict(finding)
                evidence = finding.get("evidence")
                if (
                    finding.get("confidence") in (50, 75, 100)
                    and ("first_evidence" not in finding or isinstance(finding["first_evidence"], str))
                    and not nonempty_string(finding.get("first_evidence"))
                    and isinstance(evidence, list)
                    and evidence
                    and nonempty_string(evidence[0])
                ):
                    finding["first_evidence"] = evidence[0]
                    backfilled = True
            if not valid_finding(finding):
                malformed_findings += 1
                continue
            first_evidence_backfilled += int(backfilled)
            if reviewer == "fast-pass":
                finding["confidence"] = min(finding["confidence"], 50)
            independent_names: tuple[str, ...]
            if reviewer == "synthesis":
                supplied_reviewers = finding.get("reviewers")
                supplied_independent = finding.get("independent_reviewers")
                reviewer_set = (
                    {name for name in supplied_reviewers if isinstance(name, str)}
                    if isinstance(supplied_reviewers, list)
                    else set()
                )
                independent_list = (
                    supplied_independent if isinstance(supplied_independent, list) else []
                )
                independent_names = tuple(
                    name
                    for name in independent_list
                    if isinstance(name, str) and name in reviewer_set
                )
            elif independent_reviewer(reviewer, source):
                independent_names = (reviewer,)
            else:
                independent_names = ()
            grouped.setdefault(fingerprint(finding), []).append(
                (finding, reviewer, independent_names)
            )

    merged = [merge_group(group) for group in grouped.values()]
    suppressed: Counter[str] = Counter()
    suppressed_findings: list[dict[str, Any]] = []
    survivors: list[dict[str, Any]] = []
    pre_existing: list[dict[str, Any]] = []
    for finding in merged:
        if finding["pre_existing"]:
            pre_existing.append(finding)
            continue
        critical_exception = (finding["severity"] == "P0" and finding["confidence"] >= 50
                              and nonempty_string(finding.get("first_evidence")))
        if finding["confidence"] < 75 and not critical_exception:
            suppressed[str(finding["confidence"])] += 1
            suppressed_findings.append(finding)
            continue
        survivors.append(finding)

    suppressed_findings.sort(key=order)
    survivors.sort(key=order)
    for number, finding in enumerate(survivors, 1):
        finding["#"] = number

    print(
        json.dumps(
            {
                "status": "complete",
                "input_status": "invalid" if malformed_returns or malformed_findings else "valid",
                "findings": survivors,
                "suppressed_findings": suppressed_findings,
                "needs_evidence": [item for item in suppressed_findings if item["confidence"] == 50
                                   and (item["severity"] in ("P0", "P1") or item.get("protected_subject")
                                        or item.get("conflicting_subjects"))],
                "pre_existing_findings": pre_existing,
                "residual_risks": residual_risks,
                "testing_gaps": testing_gaps,
                "suppressed_by_confidence": dict(sorted(suppressed.items())),
                "malformed_returns": malformed_returns,
                "malformed_findings": malformed_findings,
                "first_evidence_backfilled": first_evidence_backfilled,
            },
            sort_keys=True,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
