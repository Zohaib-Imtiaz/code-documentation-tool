import type { FeedbackAnimation } from "animations/motion.d";
import type { ReactNode } from "react";

export interface TreeItemData<T> {
  id: string;
  label: string;
  value: T;
  children?: readonly TreeItemData<T>[];
  disabled?: boolean;
}

export interface TreeItemRenderState<T> {
  item: TreeItemData<T>;
  focused: boolean;
  selected: boolean;
  expanded: boolean;
  level: number;
}

export interface TreeProps<T> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  items: readonly TreeItemData<T>[];
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelectedIdChange?: (id: string) => void;
  expandedIds?: ReadonlySet<string>;
  defaultExpandedIds?: ReadonlySet<string>;
  onExpandedIdsChange?: (ids: ReadonlySet<string>) => void;
  renderItem?: (state: TreeItemRenderState<T>) => ReactNode;
  renderIcon?: (state: TreeItemRenderState<T>) => ReactNode;
  renderMeta?: (state: TreeItemRenderState<T>) => ReactNode;
  label: string;
  className?: string;
}

export interface FlatItem<T> {
  item: TreeItemData<T>;
  level: number;
  parentId: string | null;
  hasChildren: boolean;
  expanded: boolean;
  position: number;
  setSize: number;
}
