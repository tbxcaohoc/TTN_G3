import React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import StatusDot, { STATUS_CONFIG } from "./StatusDot";

function HighlightMatch({ text, query }) {
  if (!query || !query.trim()) return text;
  const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = String(text).split(regex);
  return parts.map((part, idx) =>
    part.toLowerCase() === query.trim().toLowerCase() ? (
      <mark key={idx} className="bg-[#FEF08A] text-[#1F2937] rounded px-0.5">
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export default function TreeNode({
  node,
  query,
  isSelected,
  isFocused,
  onClick,
  onHoverStart,
  onHoverEnd,
  style,
}) {
  const focusRing = isFocused ? "ring-1 ring-inset ring-[var(--qems-accent)]/50" : "";

  if (node.type === "standard") {
    return (
      <div style={style} className="px-1.5 flex items-center" role="treeitem" aria-expanded={node.isOpen}>
        <button
          type="button"
          tabIndex={-1}
          onClick={() => onClick(node)}
          title={`${node.code}: ${node.name}`}
          className={`w-full h-9 flex items-center gap-1.5 px-2 rounded-lg text-left hover:bg-[var(--qems-bg-hover)] transition-colors ${focusRing}`}
        >
          {node.isOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--qems-text-muted)] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--qems-text-muted)] shrink-0" />
          )}
          <span className="text-xs font-semibold text-[var(--qems-text-primary)] truncate flex-1">
            <HighlightMatch text={`${node.code}: ${node.name}`} query={query} />
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--qems-text-muted)] bg-[var(--qems-bg-subtle)] border border-[var(--qems-border)] rounded px-1.5 py-0.5 shrink-0">
            {node.evidenceCount}
          </span>
        </button>
      </div>
    );
  }

  if (node.type === "criterion") {
    return (
      <div style={style} className="pl-4 pr-1.5 flex items-center" role="treeitem" aria-expanded={node.isOpen}>
        <button
          type="button"
          tabIndex={-1}
          onClick={() => onClick(node)}
          title={`Tiêu chí ${node.code}: ${node.name}`}
          className={`w-full h-8 flex items-center gap-1.5 px-2 rounded-md text-left hover:bg-[var(--qems-bg-hover)] border-l border-[var(--qems-border)] transition-colors ${focusRing}`}
        >
          {node.isOpen ? (
            <ChevronDown className="w-3 h-3 text-[var(--qems-text-faint)] shrink-0" />
          ) : (
            <ChevronRight className="w-3 h-3 text-[var(--qems-text-faint)] shrink-0" />
          )}
          <span className="text-xs font-medium text-[var(--qems-text-secondary)] truncate flex-1">
            <HighlightMatch text={`Tiêu chí ${node.code}`} query={query} />
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--qems-text-muted)] shrink-0">
            {node.evidenceCount}
          </span>
        </button>
      </div>
    );
  }

  const statusMeta = STATUS_CONFIG[node.status] || STATUS_CONFIG.EMPTY;
  const nativeTitle = `${node.code} — ${node.title}\nPhụ trách: ${node.assignee_name}\nTrạng thái: ${statusMeta.label}`;

  return (
    <div style={style} className="pl-7 pr-1.5 flex items-center" role="treeitem" aria-selected={isSelected}>
      <button
        type="button"
        tabIndex={-1}
        onClick={() => onClick(node)}
        onMouseEnter={(e) => onHoverStart?.(node, e.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => onHoverEnd?.()}
        title={nativeTitle}
        className={`w-full h-10 flex items-center gap-2 px-2.5 rounded-r-lg text-left border-l-2 transition-colors ${
          isSelected
            ? "bg-[var(--qems-accent-soft)] border-l-[var(--qems-accent)] text-[var(--qems-accent)]"
            : "border-l-transparent hover:bg-[var(--qems-bg-hover)] text-[var(--qems-text-primary)]"
        } ${focusRing}`}
      >
        <StatusDot status={node.status} />
        <span className="min-w-0 flex-1">
          <span
            className={`block font-mono text-xs font-semibold leading-tight truncate ${
              isSelected ? "text-[var(--qems-accent)]" : "text-[var(--qems-text-primary)]"
            }`}
          >
            <HighlightMatch text={node.code} query={query} />
          </span>
          <span className="block text-[11px] text-[var(--qems-text-muted)] truncate leading-tight mt-0.5">
            <HighlightMatch text={node.title} query={query} />
          </span>
        </span>
      </button>
    </div>
  );
}
