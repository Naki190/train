import { Tag } from "../../store/redtool-store";
import { ScrollArea } from "../../ui/scroll-area";
import { useRedToolStore } from "../../store/redtool-store";
import { ChevronDown, ChevronUp, Eraser, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useBlueToolStore } from "../../store/bluetool-store";
import { useGreenToolStore } from "../../store/greentool-store";
import { useMainStore } from "../../store/main-store";
import { useParams } from "react-router-dom";
import { useAnnotationStore } from "../../store/annotation-store";
import { convertAnnotationToTool } from "../../utils/function-annotion-right";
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
  const { labelObject, setLabelObject } = useMainStore();

  const { annotationId } = useParams();
  const {
    data,
    annotionDetail,
    clearAnnotation,
    clearAnnotationItem,
    setClearAnnotationItem
  } = useAnnotationStore();
  const tag =
    typeDataset === "seg"
      ? tags
      : typeDataset === "blue"
        ? tagsBlueTools
        : typeDataset === "red"
          ? tagsSegTool
          : tagGreenTools;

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
    // else if (keepAnnotation && annotionDetail.annotations.length === 0) {
    //   const labelObjects = convertAnnotationToTool(
    //     dataKeepAnnotation,
    //     tag,
    //     setLabelStatus
    //   );
    //   setLabelObject(labelObjects);
    // }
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
    if (!data || !Array.isArray(data)) return 0;
    return data.filter((item: any) => {
      if (!item.is_annotated || !item.annotations) return false;
      const annotationsList = Object.values(item.annotations);
      return annotationsList.some((ann: any) => ann && String(ann.label_id) === String(tagId));
    }).length;
  };

  return (
    <ScrollArea className="flex-none w-1/6 h-screen border-l-2">
      <div className="p-2 border-b sticky top-0 z-10 ">
        <h2 className="text-lg font-semibold font-size-11 text-green-500">
          Labels
        </h2>
      </div>
      <div className="flex flex-col gap-2 p-2 mr-2">
        {tag?.map((tag: Tag, index: number) => (
          <div key={index} className="hover:bg-gray-100 hover:text-black">
            <div
              key={index}
              className="flex flex-row justify-between items-center ml-3 pr-3 mb-2"
              style={{
                cursor: tag ? "pointer" : "default"
              }}
              onClick={() => handleTagClick(index)}
            >
              <div className="flex items-center">
                <div
                  className="w-6 h-6 rounded-full flex justify-center items-center mr-2"
                  style={{ backgroundColor: tag?.color }}
                ></div>
                <div className="flex items-baseline gap-1">
                  <span>{tag?.name}</span>
                  <span className="text-xs text-gray-400">({getLabeledImagesCount(tag.id)})</span>
                </div>
              </div>
              <div className="text-sm text-gray-500">{index + 1}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-row justify-between items-center p-2 border-b sticky top-0 z-10">
        <h2 className="text-lg font-semibold font-size-11 text-blue-500">
          Annotations
        </h2>
        <Eraser
          onClick={handleClear}
          className="mr-4 w-5 h-5 cursor-pointer transition-all duration-300 text-yellow-500 hover:text-yellow-700"
        />
      </div>

      <div className="flex flex-col gap-2 overflow-y-auto h-[calc(100%-100px)] cursor-pointer">
        {
          labelObject?.map((label: any, index: number) => (
            <div
              key={index}
              className={`hover:bg-gray-100 hover:text-black ${
                typeDataset === "red" && label?.id === selectedMaskId
                  ? "bg-blue-100 border-l-4 border-blue-500"
                  : ""
              }`}
              onClick={() => handleSelectLabel(label)}
            >
              <div className="flex flex-row justify-center items-center ml-3">
                <div
                  className={`${typeDataset === "green" ? "w-6 h-6" : "w-8 h-6"
                    } rounded-full flex justify-center items-center mr-2`}
                  style={{ backgroundColor: label?.tag?.color }}
                ></div>
                <div className="basis-5/6 p-2">
                  {label?.tag?.name}
                  {typeDataset === "red" ? (
                    <span className="ml-1.5 text-xs text-gray-400">#{index + 1}</span>
                  ) : null}
                </div>
                {typeDataset === "seg" || typeDataset === "blue" || typeDataset === "red" ? (
                  <div className="basis-1/6 p-2 flex flex-row justify-center items-center">
                    {typeDataset !== "red" ? (
                      <div className="basis-1/6 p-2 ">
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
                    <div className=" basis-1/3 p-2 flex-row justify-center items-center mr-2 hover:bg-gray-200 rounded-md">
                      <Trash2
                        //hover show name
                        className={`w-4 h-4 cursor-pointer transition-all duration-300 
                                                ${typeDataset === "seg" &&
                            listSelectedRedToolIndex.has(
                              index
                            )
                            ? "text-red-500 hover:text-red-700"
                            : typeDataset === "blue" &&
                              selectedIds.includes(
                                index
                              )
                              ? "text-red-500 hover:text-red-700"
                              : typeDataset === "red"
                                ? "text-red-500 hover:text-red-700"
                                : "text-gray-500"

                          } `}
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
                      className="p-2 flex justify-center items-center"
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
                      <span className="mr-6 font-size-13 items-center">
                        x : {Number(point?.x).toFixed(2)}
                      </span>
                      <span className="mr-6 font-size-13 items-center">
                        y : {Number(point?.y).toFixed(2)}
                      </span>
                    </div>
                  ))
                ) : typeDataset === "blue" ? (
                  <div
                    key={index}
                    className="p-2 flex justify-start items-center"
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
                    <span className="mr-6 font-size-13 items-center">
                      x : {Number(label?.x).toFixed(2)}
                    </span>
                    <span className="mr-6 font-size-13 items-center">
                      y : {Number(label?.y).toFixed(2)}
                    </span>

                    <div className="flex flex-row justify-start">
                      <span className="mr-6 font-size-13 items-center">
                        w : {Number(label?.width).toFixed(2)}
                      </span>
                      <span className="mr-6 font-size-13 items-center">
                        h : {Number(label?.height).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
      </div>
    </ScrollArea>
  );
}
