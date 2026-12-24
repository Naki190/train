import { Tag } from "../../store/redtool-store";
import { useRedToolStore } from "../../store/redtool-store";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDashed,
  Eraser,
  Filter,
  Layers,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useBlueToolStore } from "../../store/bluetool-store";
import { useGreenToolStore } from "../../store/greentool-store";
import { useMainStore } from "../../store/main-store";
import { useParams } from "react-router-dom";
import { ImageFilterMode, useAnnotationStore } from "../../store/annotation-store";
import {
  computeDatasetLabelStats,
  convertAnnotationToTool,
} from "../../utils/function-annotion-right";
import { useSegStore } from "../../store/seg-store";

interface AnnotationLayoutRightProps {
  handleClear: () => void;
}
export default function AnnotationLayoutRight({
  handleClear
}: AnnotationLayoutRightProps) {
  const { typeDataset } = useMainStore();
  const {
    originalRedTools,
    redtools,
    tags,
    statusRedTool,
    listSelectedRedToolIndex,
    setSelectedTagIndex,
    setRedTools,
    setOriginalRedTools,
    setListSelectedRedToolIndex,
    setIsCircleVisible,
    setStatusMoveRedTool
  } = useRedToolStore();
  const {
    tagsBlueTools,
    originalBlueTools,
    blueTool,
    statusBlueTool,
    selectedIds,
    setSelectedTag,
    setIsDrawingMode,
    setBlueTools,
    setOriginalBlueTools,
    setSelectedIds
  } = useBlueToolStore();
  const {
    tagsSegTool,
    masks,
    originalMasks,
    setMasks,
    setOriginalMasks,
    setMode,
    setCanDraw,
    selectedMaskId,
    setSelectedMaskId,
    setSelectedTag: setSelectedSegTag
  } = useSegStore();

  // Group brush stamps by strokeId (with spatial fallback for legacy stamps without strokeId)
  // so 1 continuous stroke = 1 Annotation entry instead of 1 entry per pixel/stamp.
  const groupRedMasksByStroke = (maskItems: any[]) => {
    if (!Array.isArray(maskItems) || maskItems.length === 0) return [];
    const groups: any[] = [];
    const byStrokeId = new Map<string, any>();
    let legacyGroup: any = null;
    let legacyIdx = 0;

    for (const item of maskItems) {
      if (!item) continue;
      if (item.strokeId) {
        let existing = byStrokeId.get(item.strokeId);
        if (!existing) {
          existing = {
            id: item.strokeId,
            strokeId: item.strokeId,
            tag: item.tag,
            stampIds: [item.id],
            count: 1,
          };
          byStrokeId.set(item.strokeId, existing);
          groups.push(existing);
        } else {
          existing.stampIds.push(item.id);
          existing.count += 1;
        }
        legacyGroup = null;
      } else {
        const cx = (item.x || 0) + (item.width || 0) / 2;
        const cy = (item.y || 0) + (item.height || 0) / 2;
        const maxJump = Math.max(item.width || 10, item.height || 10) * 3;
        const sameTag =
          legacyGroup &&
          String(legacyGroup.tag?.id) === String(item.tag?.id);
        const closeEnough =
          legacyGroup &&
          Math.hypot(cx - legacyGroup._lastCx, cy - legacyGroup._lastCy) <= maxJump;

        if (sameTag && closeEnough) {
          legacyGroup.stampIds.push(item.id);
          legacyGroup.count += 1;
          legacyGroup._lastCx = cx;
          legacyGroup._lastCy = cy;
        } else {
          legacyIdx += 1;
          const legacyId = `legacy-stroke-${legacyIdx}-${item.id}`;
          legacyGroup = {
            id: legacyId,
            strokeId: legacyId,
            tag: item.tag,
            stampIds: [item.id],
            count: 1,
            _lastCx: cx,
            _lastCy: cy,
          };
          groups.push(legacyGroup);
        }
      }
    }
    return groups;
  };
  const {
    greentools,
    tagGreenTools,
    statusGreenTool,
    setStatusGreenTool,
    setGreenTools
  } = useGreenToolStore();
  const [labelStatus, setLabelStatus] = useState<{ [key: number]: string }>({});
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(true);
  const { labelObject, setLabelObject } = useMainStore();

  const { annotationId } = useParams();
  const {
    data,
    annotionDetail,
    clearAnnotation,
    clearAnnotationItem,
    setClearAnnotationItem,
    imageFilter,
    setImageFilter,
  } = useAnnotationStore();
  const tag =
    typeDataset === "seg"
      ? tags
      : typeDataset === "blue"
        ? tagsBlueTools
        : typeDataset === "red"
          ? tagsSegTool
          : tagGreenTools;

  const stats = useMemo(() => computeDatasetLabelStats(data), [data]);

  const handleTagClick = (index: number) => {
    if (typeDataset === "seg") {
      setSelectedTagIndex(index);
    } else if (typeDataset === "blue") {
      setSelectedTag(index);
      setIsDrawingMode(true);
    } else if (typeDataset === "red") {
      setSelectedSegTag(index);
      setMode("draw");
      setCanDraw(true);
    } else if (typeDataset === "green") {
      setGreenTools([
        {
          tag: tag[index],
          key: Math.floor(Math.random() * 10000000000)
        }
      ]);
      setStatusGreenTool(true);
    }
  };
  useEffect(() => {
    if (
      greentools.length > 0 ||
      originalBlueTools.length > 0 ||
      originalRedTools.length > 0 ||
      masks.length > 0 ||
      clearAnnotationItem
    ) {
      const labelObjects =
        typeDataset === "seg"
          ? originalRedTools
          : typeDataset === "blue"
            ? originalBlueTools
            : typeDataset === "red"
              ? groupRedMasksByStroke(masks)
              : greentools;
      labelObjects.forEach((_: any, index: number) => {
        setLabelStatus((prevStatus) => ({
          ...prevStatus,
          [index]: "move-up"
        }));
      });
      setLabelObject(labelObjects);
    }
    else if (clearAnnotation) {
      setLabelObject([]);
    } else {
      const dataItem = annotionDetail;
      const labelObjects = convertAnnotationToTool(
        dataItem,
        tag,
        setLabelStatus
      );
      setLabelObject(labelObjects);
    }
  }, [
    typeDataset,
    clearAnnotation,
    clearAnnotationItem,
    originalRedTools,
    originalBlueTools,
    greentools,
    statusGreenTool,
    statusBlueTool,
    statusRedTool,
    tag,
    annotationId,
    annotionDetail,
    masks,
  ]);

  const handleChangeRedToolOrder = (index: number, direction: string) => {
    setLabelStatus((prevStatus) => ({
      ...prevStatus,
      [index]: direction === "down" ? "move-down" : "move-up"
    }));
  };
  const handleDeleteRedTool = (label: any, index: number) => {
    if (
      typeDataset === "seg" &&
      listSelectedRedToolIndex.size > 0 &&
      listSelectedRedToolIndex.has(index)
    ) {
      const originalRedToolss = originalRedTools.filter(
        (item: any) => item.id !== label.id
      );
      const redTool = redtools.filter((item: any) => item.id !== label.id);
      setRedTools(redTool);
      setOriginalRedTools(originalRedToolss);
      setClearAnnotationItem(true);
    } else if (
      typeDataset === "blue" &&
      selectedIds.length > 0 &&
      selectedIds.includes(index)
    ) {
      const originalBlueToolss = originalBlueTools.filter(
        (item: any) => item.id !== label.id
      );
      const blueTools = blueTool.filter((item: any) => item.id !== label.id);
      setBlueTools(blueTools);
      setOriginalBlueTools(originalBlueToolss);
      setClearAnnotationItem(true);
      setSelectedIds([]);
    } else if (typeDataset === "red") {
      const stampIdSet = new Set<string>(label.stampIds || [label.id]);
      const matchStroke = (item: any) =>
        (label.strokeId && item.strokeId === label.strokeId) ||
        stampIdSet.has(item.id);
      const newMasks = masks.filter((item: any) => !matchStroke(item));
      const newOriginalMasks = originalMasks.filter((item: any) => !matchStroke(item));
      setMasks(newMasks);
      setOriginalMasks(newOriginalMasks);
      if (selectedMaskId === label.id) {
        setSelectedMaskId(null);
      }
      setClearAnnotationItem(true);
    }
  };
  const handleSelectLabel = (label: any) => {
    if (typeDataset === "seg") {
      const index = originalRedTools.findIndex(
        (item: any) => item.id === label.id
      );
      setListSelectedRedToolIndex(new Set([index]));
      setIsCircleVisible(true);
      setStatusMoveRedTool(true);
    } else if (typeDataset === "blue") {
      const index = originalBlueTools.findIndex(
        (item: any) => item.id === label.id
      );
      setSelectedIds([index]);
    } else if (typeDataset === "red") {
      setSelectedMaskId(label.id === selectedMaskId ? null : label.id);
    }
  };

  const getLabeledImagesCount = (tagId: number) => {
    return stats.byLabelId[String(tagId)] || 0;
  };

  const isFilterActive = (target: ImageFilterMode): boolean => {
    if (imageFilter.type !== target.type) return false;
    if (target.type === "label" && imageFilter.type === "label") {
      return String(imageFilter.labelId) === String(target.labelId);
    }
    return true;
  };

  const handleToggleFilter = (target: ImageFilterMode) => {
    if (target.type !== "all" && isFilterActive(target)) {
      setImageFilter({ type: "all" });
    } else {
      setImageFilter(target);
    }
  };

  const filterRowClass = (active: boolean) =>
    `flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
      active
        ? "bg-blue-100 text-blue-700 font-semibold border border-blue-300 dark:bg-blue-900/50 dark:text-blue-200 dark:border-blue-700"
        : "hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-200 border border-transparent"
    }`;

  return (
    <div className="shrink-0 w-[235px] xl:w-[255px] h-full border-l-2 border-r-2 border-gray-200 dark:border-gray-700 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
      {/* Section 1: Labels */}
      <div className="shrink-0 flex flex-col border-b">
        <div className="px-3 py-2 border-b bg-white dark:bg-slate-900">
          <h2 className="text-lg font-semibold font-size-11 text-green-500">
            Labels
          </h2>
        </div>
        <div className="flex flex-col gap-1.5 px-2 py-2 max-h-[26vh] overflow-y-auto">
          {tag?.map((tagItem: Tag, index: number) => (
            <div
              key={tagItem?.id ?? index}
              className="hover:bg-gray-100 hover:text-black dark:hover:bg-slate-800 dark:hover:text-white rounded-md py-1"
            >
              <div
                className="flex flex-row justify-between items-center px-2"
                style={{
                  cursor: tagItem ? "pointer" : "default"
                }}
                onClick={() => handleTagClick(index)}
              >
                <div className="flex items-center min-w-0">
                  <div
                    className="w-5 h-5 shrink-0 rounded-full flex justify-center items-center mr-2"
                    style={{ backgroundColor: tagItem?.color }}
                  ></div>
                  <div className="flex items-baseline gap-1 min-w-0">
                    <span className="truncate text-sm">{tagItem?.name}</span>
                    <span className="text-xs text-gray-400 shrink-0">
                      ({getLabeledImagesCount(tagItem.id)})
                    </span>
                  </div>
                </div>
                <div className="text-xs text-gray-500 shrink-0 ml-1">{index + 1}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Annotations (flex-1 with clean internal scroll so many annotations never break layout) */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="shrink-0 flex flex-row justify-between items-center px-3 py-2 border-b bg-white dark:bg-slate-900">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <h2 className="text-lg font-semibold font-size-11 text-blue-500 truncate">
              Annotations
            </h2>
            <span className="text-xs text-gray-400 shrink-0">
              ({labelObject?.length || 0})
            </span>
          </div>
          <Eraser
            onClick={handleClear}
            className="w-5 h-5 shrink-0 cursor-pointer transition-all duration-300 text-yellow-500 hover:text-yellow-700"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-1.5 flex flex-col gap-1 cursor-pointer">
          {labelObject?.length === 0 && (
            <div className="text-xs text-gray-400 text-center py-4 select-none">
              No annotations
            </div>
          )}
          {labelObject?.map((label: any, index: number) => (
            <div
              key={label?.id ? `${label.id}-${index}` : index}
              className={`rounded-md hover:bg-gray-100 hover:text-black dark:hover:bg-slate-800 dark:hover:text-white ${
                typeDataset === "red" && label?.id === selectedMaskId
                  ? "bg-blue-100 border-l-4 border-blue-500 dark:bg-blue-900/40"
                  : ""
              }`}
              onClick={() => handleSelectLabel(label)}
            >
              <div className="flex flex-row items-center justify-between gap-2 px-2 py-1.5 min-w-0">
                <div className="flex items-center min-w-0 flex-1">
                  <div
                    className="w-4 h-4 shrink-0 rounded-full mr-2"
                    style={{ backgroundColor: label?.tag?.color }}
                  ></div>
                  <div className="text-sm truncate">
                    {label?.tag?.name}
                    {typeDataset === "red" ? (
                      <span className="ml-1 text-xs text-gray-400">#{index + 1}</span>
                    ) : null}
                  </div>
                </div>
                {typeDataset === "seg" || typeDataset === "blue" || typeDataset === "red" ? (
                  <div className="shrink-0 flex flex-row items-center gap-1">
                    {typeDataset !== "red" ? (
                      <div className="p-1">
                        <ChevronDown
                          className="w-4 h-4 cursor-pointer transition-all duration-300"
                          style={{
                            display:
                              labelStatus[index] === "move-down" ? "none" : "block"
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleChangeRedToolOrder(index, "down");
                          }}
                        />
                        <ChevronUp
                          className="w-4 h-4 cursor-pointer transition-all duration-300"
                          style={{
                            display:
                              labelStatus[index] === "move-up" ? "none" : "block"
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleChangeRedToolOrder(index, "up");
                          }}
                        />
                      </div>
                    ) : null}
                    <div className="p-1 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-slate-700 rounded-md">
                      <Trash2
                        className={`w-4 h-4 cursor-pointer transition-all duration-300 ${
                          typeDataset === "seg" &&
                          listSelectedRedToolIndex.has(index)
                            ? "text-red-500 hover:text-red-700"
                            : typeDataset === "blue" &&
                              selectedIds.includes(index)
                              ? "text-red-500 hover:text-red-700"
                              : typeDataset === "red"
                                ? "text-red-500 hover:text-red-700"
                                : "text-gray-500"
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRedTool(label, index);
                        }}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Points with animations */}
              <div className="flex flex-col items-center">
                {typeDataset === "seg" ? (
                  label?.points?.map((point: any, pointIndex: number) => (
                    <div
                      key={pointIndex}
                      className="px-2 py-1 flex justify-center items-center text-xs"
                      style={{
                        animation:
                          labelStatus[index] === "move-up"
                            ? "move-up 0.5s ease-in-out"
                            : labelStatus[index] === "move-down"
                              ? "move-down 0.3s ease-in-out"
                              : "none",
                        display:
                          labelStatus[index] === "move-up" ? "none" : "block"
                      }}
                    >
                      <span className="mr-3">
                        x : {Number(point?.x).toFixed(2)}
                      </span>
                      <span>
                        y : {Number(point?.y).toFixed(2)}
                      </span>
                    </div>
                  ))
                ) : typeDataset === "blue" ? (
                  <div
                    key={index}
                    className="px-2 py-1 flex flex-col items-start text-xs"
                    style={{
                      animation:
                        labelStatus[index] === "move-up"
                          ? "move-up 0.5s ease-in-out"
                          : labelStatus[index] === "move-down"
                            ? "move-down 0.3s ease-in-out"
                            : "none",
                      display: labelStatus[index] === "move-up" ? "none" : "block"
                    }}
                  >
                    <div>
                      <span className="mr-3">x : {Number(label?.x).toFixed(2)}</span>
                      <span>y : {Number(label?.y).toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="mr-3">w : {Number(label?.width).toFixed(2)}</span>
                      <span>h : {Number(label?.height).toFixed(2)}</span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Collapsible Sample Filter Panel (toggle bar anchored at bottom, aligned horizontally with Save/Delete bar) */}
      <div className="shrink-0 border-t bg-white dark:bg-slate-900 flex flex-col">
        {isFilterOpen && (
          <div className="max-h-[36vh] overflow-y-auto p-2 flex flex-col gap-1 border-b">
            {/* All */}
            <div
              className={filterRowClass(isFilterActive({ type: "all" }))}
              onClick={() => handleToggleFilter({ type: "all" })}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">All</span>
              </div>
              <span className="px-1.5 py-0.5 rounded bg-gray-200/80 dark:bg-slate-700 text-[11px] font-medium shrink-0">
                {stats.total}
              </span>
            </div>

            {/* Labeled */}
            <div
              className={filterRowClass(isFilterActive({ type: "labeled" }))}
              onClick={() => handleToggleFilter({ type: "labeled" })}
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0" />
                <span className="truncate">Labeled</span>
              </div>
              <span className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300 text-[11px] font-medium shrink-0">
                {stats.labeled}
              </span>
            </div>

            {/* Unlabeled */}
            <div
              className={filterRowClass(isFilterActive({ type: "unlabeled" }))}
              onClick={() => handleToggleFilter({ type: "unlabeled" })}
            >
              <div className="flex items-center gap-2 min-w-0">
                <CircleDashed className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">Unlabeled</span>
              </div>
              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 text-[11px] font-medium shrink-0">
                {stats.unlabeled}
              </span>
            </div>

            {/* OK (0) */}
            <div
              className={filterRowClass(isFilterActive({ type: "ok" }))}
              onClick={() => handleToggleFilter({ type: "ok" })}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">OK (0)</span>
              </div>
              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 text-[11px] font-medium shrink-0">
                {stats.ok}
              </span>
            </div>

            {/* Per-defect label counts */}
            {tag && tag.length > 0 && (
              <div className="border-t my-1 pt-1 flex flex-col gap-1">
                {tag.map((tagItem: Tag, index: number) => {
                  const target: ImageFilterMode = {
                    type: "label",
                    labelId: tagItem.id,
                    labelName: tagItem.name,
                  };
                  const count = getLabeledImagesCount(tagItem.id);
                  return (
                    <div
                      key={tagItem?.id ?? index}
                      className={filterRowClass(isFilterActive(target))}
                      onClick={() => handleToggleFilter(target)}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/10"
                          style={{ backgroundColor: tagItem?.color }}
                        />
                        <span className="truncate">{tagItem?.name}</span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-gray-200/80 dark:bg-slate-700 text-[11px] font-medium shrink-0">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Bottom toggle bar: stays aligned with Save/Delete footer bar and sits below the floating Settings button */}
        <div
          className="h-[49px] px-3 bg-gray-100 dark:bg-slate-900 flex flex-row justify-between items-center cursor-pointer select-none hover:bg-gray-200/80 dark:hover:bg-slate-800 transition-colors"
          onClick={() => setIsFilterOpen((prev) => !prev)}
          title="Click to show/hide Sample Filter"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Filter className="w-4 h-4 text-orange-500 shrink-0" />
            <h2 className="text-sm font-semibold text-orange-500 truncate">
              Sample Filter
            </h2>
            {imageFilter.type !== "all" && (
              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0 text-gray-600 dark:text-gray-300">
            <span className="text-[11px] text-gray-500">
              {stats.labeled}/{stats.total}
            </span>
            {isFilterOpen ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
