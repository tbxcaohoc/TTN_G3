import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { List } from "react-window";
import { fetchEvidenceTree } from "../../api/evidenceService";
import { useContextStore } from "../../store/useContextStore";
import { useQemsStore } from "../../store/useQemsStore";
import { useSelectionStore } from "../../store/useSelectionStore";
import { EmptyState, ErrorState, SkeletonRows } from "../common/ListStates";
import StatusDot from "./StatusDot";
import TreeNode from "./TreeNode";
import TreeSearch from "./TreeSearch";
import TreeToolbar from "./TreeToolbar";

const VIRTUALIZE_THRESHOLD = 300;
const ROW_HEIGHT = 42;

function VirtualTreeRow({ index, style, nodes, query, selectedId, focusedIndex, onNodeClick, onHoverStart, onHoverEnd }) {
  const node = nodes[index];
  if (!node) return null;
  return (
    <TreeNode
      node={node}
      query={query}
      isSelected={node.type === "evidence" && node.id === selectedId}
      isFocused={index === focusedIndex}
      onClick={onNodeClick}
      onHoverStart={onHoverStart}
      onHoverEnd={onHoverEnd}
      style={style}
    />
  );
}

export default function EvidenceTree({
  searchInputRef,
  collapsed = false,
  onToggle,
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const standardSetId = useContextStore((s) => s.standardSetId);
  const programId = useContextStore((s) => s.programId);
  const dataVersion = useQemsStore((s) => s.dataVersion);

  const selectedEvidenceId = useSelectionStore((s) => s.selectedEvidenceId);
  const setSelectedEvidenceId = useSelectionStore((s) => s.setSelectedEvidenceId);
  const expandedStandards = useSelectionStore((s) => s.expandedStandards);
  const expandedCriteria = useSelectionStore((s) => s.expandedCriteria);
  const toggleStandard = useSelectionStore((s) => s.toggleStandard);
  const setStandardExpanded = useSelectionStore((s) => s.setStandardExpanded);
  const toggleCriterion = useSelectionStore((s) => s.toggleCriterion);
  const setCriterionExpanded = useSelectionStore((s) => s.setCriterionExpanded);
  const expandAll = useSelectionStore((s) => s.expandAll);
  const collapseAll = useSelectionStore((s) => s.collapseAll);
  const statusFilter = useSelectionStore((s) => s.statusFilter);
  const setStatusFilter = useSelectionStore((s) => s.setStatusFilter);
  const searchInput = useSelectionStore((s) => s.searchInput);
  const setSearchInput = useSelectionStore((s) => s.setSearchInput);

  const [debouncedQuery, setDebouncedQuery] = useState(searchInput);
  const [treeData, setTreeData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [tooltip, setTooltip] = useState(null);
  const [listHeight, setListHeight] = useState(520);

  const scrollBoxRef = useRef(null);
  const virtualListRef = useRef(null);
  const rowRefs = useRef({});

  const loadTree = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchEvidenceTree({ standardSetId, programId });
      setTreeData(data);

      // Mở mặc định TC đầu tiên nếu bộ chuẩn vừa đổi chưa có nhánh nào mở
      const hasOpen = data.some((s) => expandedStandards[s.id]);
      if (!hasOpen && data.length > 0) {
        setStandardExpanded(data[0].id, true);
        if (data[0].criteria[0]) {
          setCriterionExpanded(data[0].criteria[0].id, true);
        }
      }

      const allIds = data.flatMap((s) =>
        s.criteria.flatMap((c) => c.evidences.map((e) => e.id))
      );
      if (allIds.length > 0 && !allIds.includes(selectedEvidenceId)) {
        setSelectedEvidenceId(allIds[0]);
      }
    } catch (err) {
      setError(err?.message || "Không thể tải cây minh chứng.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [standardSetId, programId, dataVersion]);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  // Theo dõi chiều cao vùng cuộn cho react-window
  useEffect(() => {
    const el = scrollBoxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver((entries) => {
      const h = Math.floor(entries[0]?.contentRect?.height || 520);
      if (h > 100) setListHeight(h);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [collapsed]);

  // Lọc cây theo từ khóa debounce 250ms & chip trạng thái, tính số badge tự động
  const filteredStandards = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const hasFilter = Boolean(q) || statusFilter !== "ALL";

    return treeData
      .map((std) => {
        const stdTextMatch =
          q &&
          (std.code.toLowerCase().includes(q) || std.name.toLowerCase().includes(q));

        const criteria = std.criteria
          .map((crit) => {
            const critTextMatch =
              q &&
              (crit.code.toLowerCase().includes(q) || crit.name.toLowerCase().includes(q));

            const evidences = crit.evidences.filter((ev) => {
              const statusOk = statusFilter === "ALL" || ev.status === statusFilter;
              if (!statusOk) return false;
              if (!q || stdTextMatch || critTextMatch) return true;
              return (
                ev.code.toLowerCase().includes(q) ||
                ev.title.toLowerCase().includes(q) ||
                (ev.assignee_name || ev.assigneeName || "").toLowerCase().includes(q)
              );
            });

            if (hasFilter && evidences.length === 0) return null;
            return {
              ...crit,
              evidences,
              evidenceCount: evidences.length,
            };
          })
          .filter(Boolean);

        const totalStdCount = criteria.reduce((sum, c) => sum + c.evidenceCount, 0);
        if (hasFilter && totalStdCount === 0) return null;

        return {
          ...std,
          criteria,
          evidenceCount: totalStdCount,
        };
      })
      .filter(Boolean);
  }, [treeData, debouncedQuery, statusFilter]);

  const totalEvidenceCount = useMemo(
    () => filteredStandards.reduce((sum, s) => sum + s.evidenceCount, 0),
    [filteredStandards]
  );

  const isAutoExpanding = Boolean(debouncedQuery.trim()) || statusFilter !== "ALL";

  // Phẳng hóa cây đang hiển thị để hỗ trợ bàn phím ↑↓←→/Enter và react-window
  const flatNodes = useMemo(() => {
    const rows = [];
    filteredStandards.forEach((std) => {
      const stdOpen = isAutoExpanding || Boolean(expandedStandards[std.id]);
      rows.push({
        key: `std:${std.id}`,
        type: "standard",
        id: std.id,
        parentKey: null,
        code: std.code,
        name: std.name,
        evidenceCount: std.evidenceCount,
        isOpen: stdOpen,
      });

      if (stdOpen) {
        std.criteria.forEach((crit) => {
          const critOpen = isAutoExpanding || Boolean(expandedCriteria[crit.id]);
          rows.push({
            key: `crit:${crit.id}`,
            type: "criterion",
            id: crit.id,
            parentKey: `std:${std.id}`,
            code: crit.code,
            name: crit.name,
            evidenceCount: crit.evidenceCount,
            isOpen: critOpen,
          });

          if (critOpen) {
            crit.evidences.forEach((ev) => {
              rows.push({
                key: `ev:${ev.id}`,
                type: "evidence",
                id: ev.id,
                parentKey: `crit:${crit.id}`,
                code: ev.code,
                title: ev.title,
                assignee_name: ev.assignee_name || ev.assigneeName || "Chưa phân công",
                status: ev.status,
              });
            });
          }
        });
      }
    });
    return rows;
  }, [filteredStandards, expandedStandards, expandedCriteria, isAutoExpanding]);

  useEffect(() => {
    if (focusedIndex >= flatNodes.length) {
      setFocusedIndex(Math.max(0, flatNodes.length - 1));
    }
  }, [flatNodes.length, focusedIndex]);

  const scrollIndexIntoView = useCallback(
    (idx) => {
      if (flatNodes.length > VIRTUALIZE_THRESHOLD) {
        virtualListRef.current?.scrollToRow({ index: idx, align: "smart" });
      } else {
        const el = rowRefs.current[idx];
        el?.scrollIntoView({ block: "nearest" });
      }
    },
    [flatNodes.length]
  );

  const handleSelectEvidence = useCallback(
    (evId) => {
      setSelectedEvidenceId(evId);
      if (
        location.pathname !== "/soan-thao-dich" &&
        location.pathname !== "/phe-duyet-log"
      ) {
        navigate("/soan-thao-dich");
      }
    },
    [setSelectedEvidenceId, location.pathname, navigate]
  );

  const handleNodeClick = useCallback(
    (node) => {
      const idx = flatNodes.findIndex((n) => n.key === node.key);
      if (idx >= 0) setFocusedIndex(idx);

      if (node.type === "standard") {
        toggleStandard(node.id);
      } else if (node.type === "criterion") {
        toggleCriterion(node.id);
      } else if (node.type === "evidence") {
        handleSelectEvidence(node.id);
      }
    },
    [flatNodes, toggleStandard, toggleCriterion, handleSelectEvidence]
  );

  const handleTreeKeyDown = (e) => {
    if (flatNodes.length === 0) return;
    const current = flatNodes[focusedIndex];
    if (!current) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = Math.min(flatNodes.length - 1, focusedIndex + 1);
      setFocusedIndex(next);
      scrollIndexIntoView(next);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = Math.max(0, focusedIndex - 1);
      setFocusedIndex(prev);
      scrollIndexIntoView(prev);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (current.type === "standard") {
        if (!current.isOpen) {
          setStandardExpanded(current.id, true);
        } else if (focusedIndex + 1 < flatNodes.length) {
          setFocusedIndex(focusedIndex + 1);
          scrollIndexIntoView(focusedIndex + 1);
        }
      } else if (current.type === "criterion") {
        if (!current.isOpen) {
          setCriterionExpanded(current.id, true);
        } else if (focusedIndex + 1 < flatNodes.length) {
          setFocusedIndex(focusedIndex + 1);
          scrollIndexIntoView(focusedIndex + 1);
        }
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (current.type === "standard" && current.isOpen) {
        setStandardExpanded(current.id, false);
      } else if (current.type === "criterion" && current.isOpen) {
        setCriterionExpanded(current.id, false);
      } else if (current.parentKey) {
        const parentIdx = flatNodes.findIndex((n) => n.key === current.parentKey);
        if (parentIdx >= 0) {
          setFocusedIndex(parentIdx);
          scrollIndexIntoView(parentIdx);
        }
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      handleNodeClick(current);
    }
  };

  const handleExpandAll = () => {
    const stdIds = treeData.map((s) => s.id);
    const critIds = treeData.flatMap((s) => s.criteria.map((c) => c.id));
    expandAll(stdIds, critIds);
  };

  const handleHoverStart = useCallback((node, rect) => {
    setTooltip({
      node,
      top: Math.min(window.innerHeight - 130, Math.max(64, rect.top)),
      left: rect.right + 10,
    });
  }, []);

  const handleHoverEnd = useCallback(() => {
    setTooltip(null);
  }, []);

  if (collapsed) {
    return (
      <aside className="w-11 shrink-0 bg-white border-r border-[#E5E9F0] flex flex-col items-center py-3">
        <button
          type="button"
          onClick={onToggle}
          title="Mở rộng Cây minh chứng"
          aria-label="Mở rộng Cây minh chứng"
          className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#2563EB] hover:bg-[#EAF1FF] transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <span
          className="mt-4 text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase select-none"
          style={{ writingMode: "vertical-rl" }}
        >
          Cây minh chứng
        </span>
      </aside>
    );
  }

  const useVirtual = flatNodes.length > VIRTUALIZE_THRESHOLD;

  return (
    <aside className="w-[260px] shrink-0 bg-white border-r border-[#E5E9F0] flex flex-col min-h-0 relative">
      {/* Header cố định khi cuộn */}
      <div className="sticky top-0 z-10 bg-white border-b border-[#E5E9F0] px-3 pt-3 pb-2.5 space-y-2.5">
        <TreeToolbar
          totalCount={totalEvidenceCount}
          onExpandAll={handleExpandAll}
          onCollapseAll={collapseAll}
          onToggleCollapse={onToggle}
        />
        <TreeSearch
          searchInputRef={searchInputRef}
          value={searchInput}
          onChange={setSearchInput}
          onDebouncedChange={setDebouncedQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
        />
      </div>

      {/* Thân cây có thanh cuộn mảnh riêng & điều hướng bàn phím */}
      <div
        ref={scrollBoxRef}
        tabIndex={0}
        role="tree"
        aria-label="Cây minh chứng theo tiêu chuẩn và tiêu chí"
        onKeyDown={handleTreeKeyDown}
        onScroll={() => tooltip && setTooltip(null)}
        className="flex-1 min-h-0 overflow-y-auto qems-scroll py-1.5 focus:outline-none"
      >
        {loading ? (
          <SkeletonRows rows={8} compact />
        ) : error ? (
          <ErrorState message={error} onRetry={loadTree} />
        ) : flatNodes.length === 0 ? (
          <EmptyState
            title="Không tìm thấy"
            description="Không có minh chứng nào khớp với từ khóa hoặc bộ lọc trạng thái hiện tại."
            actionLabel="Xóa bộ lọc"
            onAction={() => {
              setSearchInput("");
              setDebouncedQuery("");
              setStatusFilter("ALL");
            }}
          />
        ) : useVirtual ? (
          <List
            listRef={virtualListRef}
            rowComponent={VirtualTreeRow}
            rowCount={flatNodes.length}
            rowHeight={ROW_HEIGHT}
            defaultHeight={listHeight}
            className="qems-scroll"
            style={{ height: listHeight, width: "100%" }}
            rowProps={{
              nodes: flatNodes,
              query: debouncedQuery,
              selectedId: selectedEvidenceId,
              focusedIndex,
              onNodeClick: handleNodeClick,
              onHoverStart: handleHoverStart,
              onHoverEnd: handleHoverEnd,
            }}
          />
        ) : (
          <div>
            {flatNodes.map((node, index) => (
              <div
                key={node.key}
                ref={(el) => {
                  rowRefs.current[index] = el;
                }}
              >
                <TreeNode
                  node={node}
                  query={debouncedQuery}
                  isSelected={node.type === "evidence" && node.id === selectedEvidenceId}
                  isFocused={index === focusedIndex}
                  onClick={handleNodeClick}
                  onHoverStart={handleHoverStart}
                  onHoverEnd={handleHoverEnd}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tooltip chi tiết khi rê chuột vào Mã MC */}
      {tooltip && (
        <div
          style={{ top: tooltip.top, left: tooltip.left }}
          className="fixed z-50 w-72 pointer-events-none bg-white border border-[#E5E9F0] rounded-xl shadow-lg p-3 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold text-[#2563EB]">
              {tooltip.node.code}
            </span>
            <StatusDot status={tooltip.node.status} showLabel />
          </div>
          <p className="text-xs font-medium text-[#1F2937] leading-snug">
            {tooltip.node.title}
          </p>
          <p className="text-[11px] text-[#6B7280]">
            Phụ trách:{" "}
            <span className="font-medium text-[#374151]">
              {tooltip.node.assignee_name}
            </span>
          </p>
        </div>
      )}
    </aside>
  );
}
