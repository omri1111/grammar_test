'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  FolderTree,
  Minus,
  Search,
  X,
} from 'lucide-react';
import {
  FlattenedRulePath,
  GrammarTreeNode,
  flattenLeafPaths,
  getDescendantLeafIds,
  getGrammarTreeForLanguage,
} from '@/lib/grammar-trees';

interface GrammarTreeSelectorProps {
  learningLanguage: string;
  selectedLeafIds: string[];
  onChangeSelectedLeafIds: (ids: string[]) => void;
}

function collectBranchIds(nodes: GrammarTreeNode[]): string[] {
  const ids: string[] = [];
  const walk = (list: GrammarTreeNode[]) => {
    for (const node of list) {
      if (node.children && node.children.length > 0) {
        ids.push(node.id);
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return ids;
}

function buildDescendantMap(nodes: GrammarTreeNode[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const walk = (list: GrammarTreeNode[]) => {
    for (const node of list) {
      map.set(node.id, getDescendantLeafIds(node));
      if (node.children && node.children.length > 0) {
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return map;
}

function filterTree(nodes: GrammarTreeNode[], query: string): GrammarTreeNode[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return nodes;

  const result: GrammarTreeNode[] = [];
  for (const node of nodes) {
    const labelMatches =
      node.label.toLowerCase().includes(normalized) ||
      (node.nativeLabel ? node.nativeLabel.toLowerCase().includes(normalized) : false);

    if (labelMatches) {
      result.push(node);
      continue;
    }

    if (node.children && node.children.length > 0) {
      const filteredChildren = filterTree(node.children, normalized);
      if (filteredChildren.length > 0) {
        result.push({
          ...node,
          children: filteredChildren,
        });
      }
    }
  }
  return result;
}

interface TreeRowProps {
  node: GrammarTreeNode;
  depth: number;
  isFirstRoot: boolean;
  isSearching: boolean;
  expandedOverrides: Record<string, boolean>;
  onToggleExpand: (nodeId: string, currentlyExpanded: boolean) => void;
  descendantMap: Map<string, string[]>;
  selectedSet: Set<string>;
  onToggleNodeSelection: (nodeId: string) => void;
}

function TreeRow({
  node,
  depth,
  isFirstRoot,
  isSearching,
  expandedOverrides,
  onToggleExpand,
  descendantMap,
  selectedSet,
  onToggleNodeSelection,
}: TreeRowProps) {
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const leaves = descendantMap.get(node.id) ?? [node.id];

  let selectedCount = 0;
  for (const leafId of leaves) {
    if (selectedSet.has(leafId)) selectedCount += 1;
  }

  const isChecked = leaves.length > 0 && selectedCount === leaves.length;
  const isIndeterminate = selectedCount > 0 && selectedCount < leaves.length;

  const isExpanded = isSearching
    ? true
    : node.id in expandedOverrides
      ? expandedOverrides[node.id]
      : depth === 0 && isFirstRoot;

  return (
    <div role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined} aria-selected={isChecked}>
      <div
        className={`group flex items-center gap-2 rounded-lg px-1.5 py-1.5 transition-colors ${
          isChecked
            ? 'bg-sky-50/80 dark:bg-sky-950/35'
            : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
        }`}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggleExpand(node.id, isExpanded)}
            aria-label={isExpanded ? `Collapse ${node.label}` : `Expand ${node.label}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          >
            {isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        ) : (
          <span className="h-6 w-6 shrink-0" aria-hidden="true" />
        )}

        <button
          type="button"
          role="checkbox"
          aria-checked={isIndeterminate ? 'mixed' : isChecked}
          aria-label={`Select ${node.label}`}
          onClick={() => onToggleNodeSelection(node.id)}
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
            isChecked || isIndeterminate
              ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
              : 'border-slate-300 bg-white text-transparent hover:border-sky-500 dark:border-slate-600 dark:bg-slate-950 dark:hover:border-sky-400'
          }`}
        >
          {isChecked ? (
            <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
          ) : isIndeterminate ? (
            <Minus className="h-3 w-3 stroke-[3]" aria-hidden="true" />
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => {
            if (hasChildren) {
              onToggleExpand(node.id, isExpanded);
            } else {
              onToggleNodeSelection(node.id);
            }
          }}
          className="flex min-w-0 flex-1 items-baseline justify-between gap-2 text-left"
        >
          <span className="min-w-0 truncate text-sm">
            <span
              className={
                depth === 0
                  ? 'font-semibold text-slate-900 dark:text-slate-100'
                  : hasChildren
                    ? 'font-medium text-slate-800 dark:text-slate-200'
                    : 'text-slate-700 dark:text-slate-300'
              }
            >
              {node.label}
            </span>
            {node.nativeLabel && (
              <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                {node.nativeLabel}
              </span>
            )}
          </span>

          {hasChildren && (
            <span
              className={`shrink-0 font-mono text-[11px] tabular-nums ${
                selectedCount > 0
                  ? 'font-semibold text-sky-700 dark:text-sky-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {selectedCount > 0 ? `${selectedCount}/${leaves.length}` : `${leaves.length}`}
            </span>
          )}
        </button>
      </div>

      {hasChildren && isExpanded && node.children && (
        <div
          role="group"
          className="ml-4 border-l border-slate-200/80 pl-1.5 dark:border-slate-800"
        >
          {node.children.map((child) => (
            <TreeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              isFirstRoot={false}
              isSearching={isSearching}
              expandedOverrides={expandedOverrides}
              onToggleExpand={onToggleExpand}
              descendantMap={descendantMap}
              selectedSet={selectedSet}
              onToggleNodeSelection={onToggleNodeSelection}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function GrammarTreeSelector({
  learningLanguage,
  selectedLeafIds,
  onChangeSelectedLeafIds,
}: GrammarTreeSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedOverrides, setExpandedOverrides] = useState<Record<string, boolean>>({});
  const [showAllSelected, setShowAllSelected] = useState(false);

  const tree = useMemo(() => getGrammarTreeForLanguage(learningLanguage), [learningLanguage]);
  const descendantMap = useMemo(() => buildDescendantMap(tree), [tree]);
  const leafPathMap = useMemo(() => flattenLeafPaths(tree), [tree]);
  const allBranchIds = useMemo(() => collectBranchIds(tree), [tree]);

  const filteredTree = useMemo(() => filterTree(tree, searchQuery), [tree, searchQuery]);
  const selectedSet = useMemo(() => new Set(selectedLeafIds), [selectedLeafIds]);

  const selectedPathItems = useMemo(() => {
    const items: FlattenedRulePath[] = [];
    for (const id of selectedLeafIds) {
      const info = leafPathMap.get(id);
      if (info) items.push(info);
    }
    return items;
  }, [selectedLeafIds, leafPathMap]);

  const handleToggleExpand = (nodeId: string, currentlyExpanded: boolean) => {
    setExpandedOverrides((prev) => ({
      ...prev,
      [nodeId]: !currentlyExpanded,
    }));
  };

  const handleExpandAll = () => {
    const next: Record<string, boolean> = { ...expandedOverrides };
    for (const id of allBranchIds) {
      next[id] = true;
    }
    setExpandedOverrides(next);
  };

  const handleCollapseAll = () => {
    const next: Record<string, boolean> = { ...expandedOverrides };
    for (const id of allBranchIds) {
      next[id] = false;
    }
    setExpandedOverrides(next);
  };

  const handleToggleNodeSelection = (nodeId: string) => {
    const targetLeaves = descendantMap.get(nodeId) ?? [nodeId];
    const allSelected = targetLeaves.every((leafId) => selectedSet.has(leafId));

    if (allSelected) {
      const toRemove = new Set(targetLeaves);
      onChangeSelectedLeafIds(selectedLeafIds.filter((id) => !toRemove.has(id)));
    } else {
      const next = [...selectedLeafIds];
      for (const leafId of targetLeaves) {
        if (!selectedSet.has(leafId)) {
          next.push(leafId);
        }
      }
      onChangeSelectedLeafIds(next);
    }
  };

  const handleRemoveLeaf = (leafId: string) => {
    onChangeSelectedLeafIds(selectedLeafIds.filter((id) => id !== leafId));
  };

  const visibleSelectedItems = showAllSelected
    ? selectedPathItems
    : selectedPathItems.slice(0, 8);
  const hiddenCount = selectedPathItems.length - visibleSelectedItems.length;

  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderTree className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {learningLanguage} Grammar Tree
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {selectedPathItems.length} selected
          </span>
          <button
            type="button"
            onClick={handleExpandAll}
            className="font-medium text-slate-600 transition-colors hover:text-sky-700 whitespace-nowrap dark:text-slate-400 dark:hover:text-sky-400"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="font-medium text-slate-600 transition-colors hover:text-sky-700 whitespace-nowrap dark:text-slate-400 dark:hover:text-sky-400"
          >
            Collapse all
          </button>
          {selectedPathItems.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeSelectedLeafIds([])}
              className="font-medium text-red-600 transition-colors hover:text-red-700 whitespace-nowrap dark:text-red-400 dark:hover:text-red-300"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Expand any category to combine multiple rules or narrow down to specific genders, tenses,
        cases, or stems.
      </p>

      {/* Search Filter Input */}
      <div className="relative mt-3">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={`Filter ${learningLanguage} rules (e.g. masculine, future, genitive, pa'al)...`}
          aria-label={`Filter ${learningLanguage} grammar rules`}
          className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-8 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear rule filter"
            className="absolute top-1/2 right-2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Scrollable Recursive Tree Container */}
      <div
        role="tree"
        aria-label={`${learningLanguage} grammar curriculum tree`}
        className="mt-3 max-h-72 overflow-y-auto rounded-lg border border-slate-200/80 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900/80"
      >
        {filteredTree.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No grammar rules match &ldquo;{searchQuery}&rdquo;.
          </p>
        ) : (
          filteredTree.map((rootNode, idx) => (
            <TreeRow
              key={rootNode.id}
              node={rootNode}
              depth={0}
              isFirstRoot={idx === 0}
              isSearching={searchQuery.trim().length > 0}
              expandedOverrides={expandedOverrides}
              onToggleExpand={handleToggleExpand}
              descendantMap={descendantMap}
              selectedSet={selectedSet}
              onToggleNodeSelection={handleToggleNodeSelection}
            />
          ))
        )}
      </div>

      {/* Interactive Removable Selected Rules Bar */}
      {selectedPathItems.length > 0 && (
        <div className="mt-3 border-t border-slate-200/80 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleSelectedItems.map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.pathLabel}
                onClick={() => handleRemoveLeaf(item.id)}
                className="inline-flex max-w-full items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-medium text-sky-800 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-sky-800/80 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:border-red-800 dark:hover:bg-red-950/50 dark:hover:text-red-300"
              >
                <span className="truncate">{item.shortLabel}</span>
                <X className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
              </button>
            ))}

            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAllSelected(true)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-medium tabular-nums text-slate-600 transition-colors hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-sky-600 dark:hover:text-sky-400"
              >
                +{hiddenCount} more
              </button>
            )}

            {showAllSelected && selectedPathItems.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllSelected(false)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-sky-600 dark:hover:text-sky-400"
              >
                Show fewer
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
