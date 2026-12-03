import Badge from "components/Badge/Badge";

import Button from "components/Button/Button";

import Card from "components/Card/Card";

import EmptyState from "components/EmptyState/EmptyState";

import Field from "components/Field/Field";

import Icon from "components/Icon/Icon";

import Input from "components/Input/Input";

import Select from "components/Select/Select";

import TextArea from "components/TextArea/TextArea";

import type { DetailsProps } from "features/Details/Details.d";

import FolderContents from "features/Details/FolderContents";

import styles from "features/Details/Details.module.css";

import { runApplicationAction, showApplicationNotice } from "runtime/feedback-controller";

import { FilePreview, MetadataBadge } from "features/Details/DetailsContent";
import { useDetailsModel } from "features/Details/useDetailsModel";

/** Renders Details from its typed model and shared component contracts.
 * @param props Consumer-owned values, callbacks and accessibility configuration.
 * @returns The existing semantic component layout with localized presentation.
 */
export default function Details(props: DetailsProps): React.ReactElement {
  const {
    onConnectWorkspace,
    onLoadSampleProject,
    t,
    iconTheme,
    customIconMap,
    treeData,
    actions,
    snapshot,
    editing,
    setEditing,
    saving,
    draft,
    setDraft,
    preview,
    node,
    children,
    startEditing,
    save,
  } = useDetailsModel(props);

  if (!snapshot.hasWorkspace || !treeData) {
    return (
      <section
        className={styles.pane}
        id="detail-pane-container"
        aria-label={t("ui.workspace.details")}
      >
        <div id="empty-state-card" className={styles.empty}>
          <EmptyState
            title={t("ui.no.directory.workspace.loaded")}
            description={t(
              "ui.connect.a.local.directory.disk.or.load.the.sample.project.to.start.visualizing",
            )}
            actions={
              <>
                <Button
                  startIcon={<Icon name="folder" />}
                  variant="primary"
                  onClick={onConnectWorkspace}
                >
                  {t("ui.connect.workspace.disk")}
                </Button>
                <Button startIcon={<Icon name="zap" />} onClick={onLoadSampleProject}>
                  {t("ui.load.sample.project")}
                </Button>
              </>
            }
          />
        </div>
      </section>
    );
  }

  if (!node) {
    return (
      <section
        className={styles.pane}
        id="detail-pane-container"
        aria-label={t("ui.workspace.details")}
      >
        <EmptyState
          title={t("ui.select.a.workspace.item")}
          description={t("ui.choose.a.file.or.folder.from.the.tree.to.inspect.its.details")}
        />
      </section>
    );
  }

  return (
    <section
      className={styles.pane}
      id="detail-pane-container"
      aria-label={t("ui.details.for.value", { p0: node.name })}
    >
      <Card
        animation="fade"
        as="article"
        tone="subtle"
        className={styles.card}
        id="main-detail-card"
      >
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            {editing ? (
              <Input
                value={draft.name}
                aria-label={t("ui.node.name")}
                onChange={
                  /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                    event,
                  ) => {
                    const value = event.currentTarget.value;
                    setDraft(
                      /** Computes the next Draft state from ({ ...current, name: value }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                        current,
                      ) => ({ ...current, name: value }),
                    );
                  }
                }
              />
            ) : (
              <h2>{node.name}</h2>
            )}
          </div>
          <div className={styles.headerActions}>
            <Button
              variant="default"
              startIcon={<Icon name={editing ? "lock" : "edit"} />}
              onClick={
                /** Runs the onClick event/render callback; produces editing ? setEditing(false) : startEditing(). No arguments. Returns: void; effect only. */ () =>
                  editing ? setEditing(false) : startEditing()
              }
            >
              {editing ? t("ui.lock.controls") : t("ui.edit.details")}
            </Button>
            {editing ? (
              <Button
                variant="primary"
                loading={saving}
                disabled={!draft.name.trim()}
                onClick={
                  /** Runs the onClick event/render callback; delegates to save. No arguments. Returns: void; effect only. */ () => {
                    void save();
                  }
                }
              >
                {t("ui.save.changes")}
              </Button>
            ) : null}
          </div>
        </div>

        <div className={styles.pathRow}>
          <div className={styles.path}>{node.path}</div>
          <div className={styles.pathActions}>
            <Button
              startIcon={<Icon name="list" />}
              size="compact"
              variant="default"
              onClick={
                /** Runs the onClick event/render callback; delegates to actions?.copySelectedPath. No arguments. Returns: void; effect only. */ () => {
                  void actions?.copySelectedPath();
                }
              }
            >
              {t("ui.copy.path")}
            </Button>
            {node.type === "file" && snapshot.hasDisk ? (
              <Button
                startIcon={<Icon name="download" />}
                size="compact"
                variant="default"
                onClick={
                  /** Runs the onClick event/render callback; delegates to runApplicationAction. No arguments. Returns: void; effect only. */ () => {
                    void runApplicationAction(
                      "File could not be downloaded",
                      /** Runs the runApplicationAction callback; produces actions?.downloadSelectedFile(). No arguments. Returns: void | Promise<void>. */ () =>
                        actions?.downloadSelectedFile(),
                    );
                  }
                }
              >
                {t("ui.download.file")}
              </Button>
            ) : null}
            {node.type === "folder" ? (
              <Button
                startIcon={<Icon name="focus" />}
                size="compact"
                variant="default"
                onClick={
                  /** Runs the onClick event/render callback; produces actions?.focusSelectedFolder(). No arguments. Returns: void; effect only. */ () =>
                    actions?.focusSelectedFolder()
                }
              >
                {t("ui.focus.folder")}
              </Button>
            ) : null}
          </div>
        </div>

        <div className={styles.fields}>
          {editing ? (
            <Field labelBehavior="caption" label={t("ui.architectural.layer")}>
              {
                /** Runs the local callback; produces <Select width="content" {...controlProps} options={snapshot.layers} value={draft.layer || null} aria-label="Architectural Layer" onValueChange={(value) => setD…. Inputs: props. Returns: Element. */ ({
                  controlProps,
                }) => (
                  <Select
                    width="content"
                    {...controlProps}
                    options={snapshot.layers}
                    value={draft.layer || null}
                    aria-label={t("ui.architectural.layer")}
                    onValueChange={
                      /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                        value,
                      ) =>
                        setDraft(
                          /** Computes the next Draft state from ({ ...current, layer: value ?? "" }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                            current,
                          ) => ({ ...current, layer: value ?? "" }),
                        )
                    }
                  />
                )
              }
            </Field>
          ) : (
            <div
              className={styles.metadataField}
              role="group"
              aria-label={t("ui.architectural.layer")}
            >
              <span className={styles.sectionLabel}>{t("ui.architectural.layer")}</span>
              <div className={styles.badgeRow}>
                <MetadataBadge value={node.layer} options={snapshot.layers} />
              </div>
            </div>
          )}
          {editing ? (
            <Field labelBehavior="caption" label={t("ui.content.tags")}>
              {
                /** Runs the local callback; produces <Select<string> width="content" mode="multiple" {...controlProps} options={snapshot.contentTags} value={draft.contentTags} aria-label="Content Tags" onValueCha…. Inputs: props. Returns: Element. */ ({
                  controlProps,
                }) => (
                  <Select<string>
                    width="content"
                    mode="multiple"
                    {...controlProps}
                    options={snapshot.contentTags}
                    value={draft.contentTags}
                    aria-label={t("ui.content.tags")}
                    onValueChange={
                      /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                        value,
                      ) =>
                        setDraft(
                          /** Computes the next Draft state from ({ ...current, contentTags: value }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                            current,
                          ) => ({ ...current, contentTags: value }),
                        )
                    }
                  />
                )
              }
            </Field>
          ) : (
            <div className={styles.metadataField} role="group" aria-label={t("ui.content.tags")}>
              <span className={styles.sectionLabel}>{t("ui.content.tags")}</span>
              <div className={styles.badgeRow}>
                {node.contentTags?.length ? (
                  node.contentTags.map(
                    /** Runs the node.contentTags.map; produces <MetadataBadge key={tag} value={tag} options={snapshot.contentTags} />. Inputs: tag. Returns: Element. */ (
                      tag,
                    ) => <MetadataBadge key={tag} value={tag} options={snapshot.contentTags} />,
                  )
                ) : (
                  <Badge tone="muted" size="compact">
                    {t("ui.no.content.tags")}
                  </Badge>
                )}
              </div>
            </div>
          )}
          <Field
            labelBehavior="caption"
            label={t("ui.description.context")}
            description={snapshot.descriptionWarning}
          >
            {
              /** Runs the local callback; produces <TextArea id={controlId} rows={3} value={editing ? draft.description : node.description ?? ""} disabled={!editing} aria-describedby={describedBy} placeholder="…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <TextArea
                  {...controlProps}
                  rows={3}
                  value={editing ? draft.description : (node.description ?? "")}
                  disabled={!editing}
                  placeholder={t("ui.enter.purpose.or.usage.notes")}
                  onChange={
                    /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => {
                      const value = event.currentTarget.value;
                      setDraft(
                        /** Computes the next Draft state from ({ ...current, description: value }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                          current,
                        ) => ({ ...current, description: value }),
                      );
                    }
                  }
                />
              )
            }
          </Field>
          <Field
            labelBehavior="caption"
            label={t("ui.architectural.purpose")}
            description={snapshot.purposeWarning}
          >
            {
              /** Runs the local callback; produces <Input id={controlId} value={editing ? draft.purpose : node.purpose ?? ""} disabled={!editing} placeholder="Core functionality e…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Input
                  {...controlProps}
                  value={editing ? draft.purpose : (node.purpose ?? "")}
                  disabled={!editing}
                  placeholder={t("ui.core.functionality.explanation")}
                  onChange={
                    /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => {
                      const value = event.currentTarget.value;
                      setDraft(
                        /** Computes the next Draft state from ({ ...current, purpose: value }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                          current,
                        ) => ({ ...current, purpose: value }),
                      );
                    }
                  }
                />
              )
            }
          </Field>
        </div>

        <div className={styles.destructiveActions}>
          <Button
            variant="danger"
            startIcon={<Icon name="trash" size={16} />}
            disabled={snapshot.isRoot}
            onClick={
              /** Runs the onClick event/render callback; delegates to Promise.resolve().then(() => actions?.deleteSelected()).catch, Promise.resolve().then, Promise.resolve. No arguments. Returns: void; effect only. */ () => {
                void Promise.resolve()
                  .then(
                    /** Runs the promise then continuation; produces actions?.deleteSelected(). No arguments. Returns: void | Promise<void>. */ () =>
                      actions?.deleteSelected(),
                  )
                  .catch(
                    /** Runs the promise catch continuation; produces showApplicationNotice({ title: "Item could not be deleted", message: reason instanceof Error ? reason.message : String(reason) }). Inputs: reason. Returns: void; effect only. */ (
                      reason: unknown,
                    ) =>
                      showApplicationNotice({
                        title: t("ui.item.could.not.be.deleted"),
                        message: reason instanceof Error ? reason.message : String(reason),
                      }),
                  );
              }
            }
          >
            {t("ui.delete.item")}
          </Button>
        </div>

        {preview.kind !== "none" ? (
          <div className={styles.previewGroup}>
            <h3>{t("ui.local.file.preview")}</h3>
            <FilePreview preview={preview} />
          </div>
        ) : null}
      </Card>

      {node.type === "folder" ? (
        <Card
          animation="fade"
          as="article"
          tone="subtle"
          className={styles.card}
          id="contents-card"
        >
          <div className={styles.contentsHeader}>
            <h3>{t("ui.folder.directory.contents")}</h3>
            <Button
              size="compact"
              variant="default"
              onClick={
                /** Runs the onClick event/render callback; produces actions?.openAddNode(). No arguments. Returns: void; effect only. */ () =>
                  actions?.openAddNode()
              }
            >
              {t("ui.add.sub.item")}
            </Button>
          </div>
          {children.length ? (
            <FolderContents
              key={node.path}
              items={children}
              iconTheme={iconTheme}
              customIconMap={customIconMap}
              layerOptions={snapshot.layers}
              onSelect={
                /** Runs the onSelect event/render callback; produces actions?.selectNode(path). Inputs: path. Returns: void; effect only. */ (
                  path,
                ) => actions?.selectNode(path)
              }
            />
          ) : (
            <EmptyState
              title={t("ui.this.folder.is.empty")}
              description={t("ui.add.a.file.or.folder.to.begin.structuring.this.directory")}
              actions={
                <Button
                  size="compact"
                  variant="primary"
                  onClick={
                    /** Runs the onClick event/render callback; produces actions?.openAddNode(). No arguments. Returns: void; effect only. */ () =>
                      actions?.openAddNode()
                  }
                >
                  {t("ui.add.sub.item.66111d")}
                </Button>
              }
            />
          )}
        </Card>
      ) : null}
    </section>
  );
}

export type { DetailsProps } from "features/Details/Details.d";
