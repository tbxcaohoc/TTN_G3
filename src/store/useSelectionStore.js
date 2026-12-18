import { create } from "zustand";

export const useSelectionStore = create((set) => ({
  selectedEvidenceId: "ev-1",
  setSelectedEvidenceId: (id) => set({ selectedEvidenceId: id }),

  expandedStandards: { "std-H-1": true, "std-H-2": true },
  expandedCriteria: { "crit-H-1-1": true, "crit-H-1-2": true },

  toggleStandard: (stdId) =>
    set((s) => ({
      expandedStandards: {
        ...s.expandedStandards,
        [stdId]: !s.expandedStandards[stdId],
      },
    })),

  setStandardExpanded: (stdId, open) =>
    set((s) => ({
      expandedStandards: { ...s.expandedStandards, [stdId]: open },
    })),

  toggleCriterion: (critId) =>
    set((s) => ({
      expandedCriteria: {
        ...s.expandedCriteria,
        [critId]: !s.expandedCriteria[critId],
      },
    })),

  setCriterionExpanded: (critId, open) =>
    set((s) => ({
      expandedCriteria: { ...s.expandedCriteria, [critId]: open },
    })),

  expandAll: (standardIds, criterionIds) =>
    set(() => {
      const nextStd = {};
      const nextCrit = {};
      standardIds.forEach((id) => {
        nextStd[id] = true;
      });
      criterionIds.forEach((id) => {
        nextCrit[id] = true;
      });
      return { expandedStandards: nextStd, expandedCriteria: nextCrit };
    }),

  collapseAll: () => set({ expandedStandards: {}, expandedCriteria: {} }),

  statusFilter: "ALL",
  setStatusFilter: (statusFilter) => set({ statusFilter }),

  searchInput: "",
  setSearchInput: (searchInput) => set({ searchInput }),
}));
