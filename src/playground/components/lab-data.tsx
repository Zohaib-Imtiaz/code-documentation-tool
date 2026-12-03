import ActivityLog from "components/ActivityLog/ActivityLog";
import Badge from "components/Badge/Badge";
import Breadcrumb from "components/Breadcrumb/Breadcrumb";
import Icon from "components/Icon/Icon";
import ResizablePane from "components/ResizablePane/ResizablePane";
import TaskProgress from "components/TaskProgress/TaskProgress";
import Tree from "components/Tree/Tree";
import TreeItem from "components/TreeItem/TreeItem";
import type { BackgroundTask, TaskStatus } from "core/BackgroundTasks/worker-pool.d";
import {
  choice,
  enumValue,
  exampleCode,
  feedbackAnimations,
  flag,
  numberControl,
  propCode,
  textControl,
} from "playground/components/lab-helpers";
import type { LabEntry } from "playground/components/lab.d";

const feedback = choice("animation", feedbackAnimations);
const treeItems = [
  {
    id: "src",
    label: "src",
    value: "src",
    children: [
      { id: "Button", label: "Button.tsx", value: "Button" },
      { id: "Select", label: "Select.tsx", value: "Select" },
    ],
  },
  { id: "docs", label: "README.md", value: "docs" },
];
const logEntries = [
  { timestamp: "2026-10-06T10:00:00Z", userId: "reviewer", text: "Added file src/Button.tsx" },
  {
    timestamp: "2026-10-06T10:01:00Z",
    userId: "reviewer",
    text: "Updated documentation README.md",
  },
  { timestamp: "2026-10-06T10:02:00Z", userId: "reviewer", text: "Removed node obsolete.ts" },
];

export const dataEntries: readonly LabEntry[] = [
  {
    name: "ActivityLog",
    controls: [
      choice("variant", ["preview", "full"]),
      numberControl("limit", 5, 1, 20),
      flag("empty"),
      feedback,
    ],
    /** Builds the reusable themed activity area from deterministic fixture data. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
          variant: enumValue<"preview" | "full">(v, "variant"),
          limit: Number(v.limit),
          label: "Configured activity log",
          animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
        },
        entries = v.empty ? [] : logEntries;
      return {
        preview: <ActivityLog {...props} entries={entries} />,
        code: exampleCode(
          "ActivityLog",
          "components/ActivityLog/ActivityLog",
          `<ActivityLog ${propCode(props)} entries={entries} />`,
          {
            imports: [
              'import type { ActivityLogEntry } from "components/ActivityLog/ActivityLog.d";',
            ],
            setup: [`const entries: ActivityLogEntry[] = ${JSON.stringify(entries)};`],
          },
        ),
      };
    },
  },
  {
    name: "Breadcrumb",
    controls: [textControl("root", "workspace"), textControl("current", "components"), feedback],
    /** Builds navigable ancestor and current-item semantics. Inputs: values and logger. Returns: preview and code. */
    build: ({ values: v, log }) => {
      const props = {
        label: "Configured breadcrumb",
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: (
          <Breadcrumb
            {...props}
            items={[
              {
                id: "root",
                label: String(v.root),
                /** Logs a fixture ancestor selection. Returns: void. */ onSelect: () =>
                  log("Selected ancestor"),
              },
              { id: "current", label: String(v.current), current: true },
            ]}
          />
        ),
        code: exampleCode(
          "Breadcrumb",
          "components/Breadcrumb/Breadcrumb",
          `<Breadcrumb ${propCode(props)} items={[{ id: "root", label: ${JSON.stringify(v.root)}, onSelect: () => console.info("Selected ancestor") }, { id: "current", label: ${JSON.stringify(v.current)}, current: true }]} />`,
        ),
      };
    },
  },
  {
    name: "Tree",
    controls: [
      choice("selectedId", ["src", "Button", "Select", "docs"]),
      flag("expanded", true),
      flag("icons", true),
      flag("metadata", true),
      feedback,
    ],
    /** Builds a controlled tree with persistent focus and optional icon/metadata slots. Inputs: values, updater and logger. Returns: preview and code. */
    build: ({ values: v, change, log }) => {
      const props = {
        label: "Configured tree",
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      const iconCode = v.icons
          ? ' renderIcon={({ item }) => <Icon name={item.children?.length ? "folder" : "file"} />}'
          : "",
        metaCode = v.metadata ? ' renderMeta={() => <Badge tone="muted">UI</Badge>}' : "";
      return {
        preview: (
          <Tree
            {...props}
            items={treeItems}
            selectedId={String(v.selectedId)}
            expandedIds={new Set(v.expanded ? ["src"] : [])}
            onSelectedIdChange={
              /** Updates the selected row without changing expansion. Inputs: id. Returns: void. */ (
                id,
              ) => {
                change("selectedId", id);
                log(`Tree ${id}`);
              }
            }
            onExpandedIdsChange={
              /** Mirrors the only fixture branch's expansion state. Inputs: ids. Returns: void. */ (
                ids,
              ) => change("expanded", ids.has("src"))
            }
            renderIcon={
              v.icons
                ? /** Renders decorative branch/file icons in the shared slot. Inputs: row state. Returns: SVG icon. */ ({
                    item,
                  }) => <Icon name={item.children?.length ? "folder" : "file"} />
                : undefined
            }
            renderMeta={
              v.metadata
                ? /** Renders an independent architectural badge for every row. Returns: badge. */ () => (
                    <Badge tone="muted">UI</Badge>
                  )
                : undefined
            }
          />
        ),
        code: exampleCode(
          "Tree",
          "components/Tree/Tree",
          `<Tree ${propCode(props)} items={items} selectedId={selectedId} onSelectedIdChange={setSelectedId} expandedIds={expandedIds} onExpandedIdsChange={setExpandedIds}${iconCode}${metaCode} />`,
          {
            imports: [
              'import { useState } from "react";',
              ...(v.icons ? ['import Icon from "components/Icon/Icon";'] : []),
              ...(v.metadata ? ['import Badge from "components/Badge/Badge";'] : []),
            ],
            setup: [
              `const items = ${JSON.stringify(treeItems)};`,
              `const [selectedId, setSelectedId] = useState<string | null>(${JSON.stringify(v.selectedId)});`,
              `const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set(${JSON.stringify(v.expanded ? ["src"] : [])}));`,
            ],
          },
        ),
      };
    },
  },
  {
    name: "TreeItem",
    controls: [
      textControl("label", "Button.tsx"),
      flag("selected"),
      flag("focused"),
      flag("disabled"),
      choice("density", ["compact", "default"], "default"),
      numberControl("level", 1, 1, 5),
      feedback,
    ],
    /** Builds the presentational row inside its required semantic tree owner. Inputs: values and logger. Returns: preview and code. */
    build: ({ values: v, log }) => {
      const props = {
        id: "configured-row",
        label: String(v.label),
        level: Number(v.level),
        position: 1,
        setSize: 1,
        selected: Boolean(v.selected),
        focused: Boolean(v.focused),
        disabled: Boolean(v.disabled),
        density: enumValue<"compact" | "default">(v, "density"),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: (
          <div role="tree" aria-label="Row presentation fixture">
            <TreeItem
              {...props}
              onSelect={
                /** Logs the presentation fixture without claiming standalone keyboard navigation. Returns: void. */ () =>
                  log("Row selected")
              }
            >
              {String(v.label)}
            </TreeItem>
          </div>
        ),
        code: exampleCode(
          "TreeItem",
          "components/TreeItem/TreeItem",
          `<div role="tree" aria-label="Row presentation fixture"><TreeItem ${propCode(props)} onSelect={() => console.info("Row selected")}>{${JSON.stringify(v.label)}}</TreeItem></div>`,
        ),
      };
    },
  },
  {
    name: "ResizablePane",
    controls: [
      numberControl("defaultSize", 240, 160, 420),
      numberControl("minSize", 160, 100, 240),
      numberControl("maxSize", 420, 260, 560),
      feedback,
    ],
    /** Builds a resize fixture without persisting its width into application preferences. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        defaultSize: Number(v.defaultSize),
        minSize: Number(v.minSize),
        maxSize: Number(v.maxSize),
        handleLabel: "Resize configured explorer",
        "aria-label": "Configured explorer",
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: (
          <div style={{ display: "flex", minHeight: 180, width: "100%", overflow: "auto" }}>
            <ResizablePane key={`${v.defaultSize}-${v.minSize}-${v.maxSize}`} {...props}>
              Explorer content
            </ResizablePane>
            <div>Remaining layout</div>
          </div>
        ),
        code: exampleCode(
          "ResizablePane",
          "components/ResizablePane/ResizablePane",
          `<div style={{ display: "flex", minHeight: 180 }}><ResizablePane ${propCode(props)}>Explorer content</ResizablePane><div>Remaining layout</div></div>`,
        ),
      };
    },
  },
  {
    name: "TaskProgress",
    controls: [
      choice("status", ["running", "queued", "completed", "cancelled", "error"]),
      choice("backend", ["worker", "fallback"]),
      numberControl("completed", 62, 0, 100),
      flag("knownTotal", true),
      choice("size", ["default", "compact"]),
      feedback,
    ],
    /** Builds task feedback from a deterministic status record; no worker is launched by changing props. Inputs: values and logger. Returns: preview and code. */
    build: ({ values: v, log }) => {
      const props = {
        size: enumValue<"default" | "compact">(v, "size"),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      const task: BackgroundTask = {
        id: "fixture-task",
        title: "Building worktree",
        revision: "fixture",
        status: enumValue<TaskStatus>(v, "status"),
        backend: enumValue<"worker" | "fallback">(v, "backend"),
        progress: {
          phase: "Indexing workspace",
          completed: Number(v.completed),
          total: v.knownTotal ? 100 : undefined,
        },
        startedAt: 0,
        message: v.status === "error" ? "Fixture processing failed. Try again." : undefined,
      };
      return {
        preview: (
          <TaskProgress
            {...props}
            task={task}
            onCancel={/** Logs fixture cancellation. Returns: void. */ () => log("Task cancelled")}
            onDismiss={
              /** Logs dismissal without mutating background tasks. Returns: void. */ () =>
                log("Task dismissed")
            }
          />
        ),
        code: exampleCode(
          "TaskProgress",
          "components/TaskProgress/TaskProgress",
          `<TaskProgress ${propCode(props)} task={task} onCancel={() => console.info("Task cancelled")} onDismiss={() => console.info("Task dismissed")} />`,
          {
            imports: ['import type { BackgroundTask } from "core/BackgroundTasks/worker-pool.d";'],
            setup: [`const task: BackgroundTask = ${JSON.stringify(task)};`],
          },
        ),
      };
    },
  },
];
