import { useParams } from "react-router-dom";
import { LabelAnnotationLayoutLeft } from "./layout-left";
import { useEffect, useState, useCallback } from "react";
import { Atom } from "react-loading-indicators";
import AnnotationLayoutMain from "./layout-main";
import AnnotationLayoutRight from "./layout-right";
import { useAnnotationStore } from "../../store/annotation-store";
import { useRedToolStore } from "../../store/redtool-store";
import { useBlueToolStore } from "../../store/bluetool-store";
import { useGreenToolStore } from "../../store/greentool-store";
import { fetchDataAnnotationDetail, tool_annotate } from "../../services/annotion-service";
import { fetchDataDataset } from "../../services/dataset-service";
import { loadTagsToolLabel, getAnnotationItem, getAnnotationToType, AlertSaveAnnotation, saveAnnotation, ClearAnnotation, setAnnotationToType, checkAnnotation, setAnnotationToTool } from "../../utils/function-annotion";
import { useMainStore } from "../../store/main-store";
import { useKeyStore } from "../../store/key-store";
import { useCardStore } from "../../store/card-store";
import { useSegStore } from "../../store/seg-store";


export default function LabelAnnotation() {
    const { keepAnnotation, annotionDetail, imageSize, data, autoSave, dataKeepAnnotation, setDataKeepAnnotation, setClearAnnotation, setClearAnnotationItem } = useAnnotationStore();
    const { originalRedTools, imageRedTool, redtools, tags, setRedTools, setOriginalRedTools, setStatusSaveRedTool, setTags, setDataKeepRedTool } = useRedToolStore();
    const { originalBlueTools, blueTool, imageBlueTool, tagsBlueTools, setBlueTools, setOriginalBlueTools, setSelectedIds, setStatusSaveBlueTool, setTagsBlueTools, setDataKeepBlueTool } = useBlueToolStore();
    const { greentools, tagGreenTools, setGreenTools, setStatusSaveGreenTool, setTagGreenTools } = useGreenToolStore();
    const [loading, setLoading] = useState(true);
    const { masks, originalMasks, setStatusSaveSegTool, setMasks, setOriginalMasks } = useSegStore();
    const { setTagsSegTool, tagsSegTool, imageSegTool } = useSegStore();
    const { setTypeDataset, setCheckNewLabel, dataPage, toolName } = useMainStore();
    const { datasetId, annotationId } = useParams();
    const [dataset, setDataset] = useState<any>(null);
    const { key, setKey } = useKeyStore();
    const { setDataDetails } = useCardStore();
    const [keyAnnotation] = useState(true);
    const { setAnnotionDetail, autoCreateAnnotation, setLoadingState, setSpaceKey } = useAnnotationStore();
    const { handleKeyDownBool, setHandleKeyDownBool } = useMainStore();
    const resetAnnotation = () => {
        setBlueTools([]);
        setOriginalBlueTools([]);
        setSelectedIds([]);
        setRedTools([]);
        setOriginalRedTools([]);
        setGreenTools([]);
    }
    useEffect(() => {
        fetchDataDataset(datasetId as string).then((dataset) => {
            setDataset(dataset);
            setTypeDataset(dataset.data.dataset_type);
        });
    }, [datasetId]);
    const loadDataAnnotation = async () => {
        const current_dataItem = await fetchDataAnnotationDetail(annotationId as string, datasetId as string);
        // resetAnnotation();
        setAnnotionDetail(current_dataItem as any);
        const dataDetailss = dataset?.data;
        setDataDetails(dataDetailss);
        setSpaceKey(false);
    }
    useEffect(() => {
        loadDataAnnotation();
    }, [annotationId, dataset]);
    useEffect(() => {
        setLoading(false);
        setClearAnnotation(false);
        setClearAnnotationItem(false);
        if (!keepAnnotation) {
            setAnnotationToType(
                dataset?.data.dataset_type,
                annotionDetail.annotations,
                tags,
                tagsBlueTools,
                tagsSegTool,
                tagGreenTools,
                setRedTools,
                setOriginalRedTools,
                setBlueTools,
                setOriginalBlueTools,
                setGreenTools,
                setMasks,
                setOriginalMasks
            );
        }
    }, [annotionDetail, keepAnnotation]);
    const saveDataKeepAnnotation = () => {
        if (keepAnnotation && annotionDetail.is_annotated
            && Object.keys(annotionDetail.annotations).length > 0
            && Object.keys(annotionDetail.annotations[0]).length > 0
        ) {
            setDataKeepAnnotation(annotionDetail);
        }

    }
    const saveAnnotationToTool = () => {
        if (!dataKeepAnnotation.annotations || Object.keys(dataKeepAnnotation.annotations).length === 0) {
            return;
        }
        if (!dataKeepAnnotation.annotations[0] || Object.keys(dataKeepAnnotation.annotations[0]).length === 0) {
            return;
        }
        let check_annotation_data = true;
        if (dataKeepAnnotation.annotations) {
            check_annotation_data = JSON.stringify(dataKeepAnnotation.annotations).length > 10;
        }
        if (annotionDetail.is_annotated && dataset?.data.dataset_type !== "green" && check_annotation_data) {
            setAnnotationToTool(
                dataset?.data.dataset_type,
                dataKeepAnnotation.annotations,
                tags,
                imageSize,
                imageRedTool,
                imageBlueTool,
                imageSegTool,
                tagsBlueTools,
                setRedTools,
                setOriginalRedTools,
                setBlueTools,
                setOriginalBlueTools,
                tagsSegTool,
                setMasks,
                setOriginalMasks,
            );

        }
    }
    const handleKeySpace = async () => {
        if (toolName != "No Tool") {
            setLoadingState(true);
            const annotation = await tool_annotate(toolName as string, datasetId as string, annotationId as string);
            setAnnotationToType(
                dataset?.data.dataset_type,
                annotation,
                tags,
                tagsBlueTools,
                tagsSegTool,
                tagGreenTools,
                setRedTools,
                setOriginalRedTools,
                setBlueTools,
                setOriginalBlueTools,
                setGreenTools,
                setMasks,
                setOriginalMasks
            );

            setLoadingState(false);
            if (dataset?.data.dataset_type === "blue" || dataset?.data.dataset_type === "seg" || dataset?.data.dataset_type === "red") {
                setAnnotationToTool(
                    dataset?.data.dataset_type,
                    annotation,
                    tags,
                    imageSize,
                    imageRedTool,
                    imageBlueTool,
                    imageSegTool,
                    tagsBlueTools,
                    setRedTools,
                    setOriginalRedTools,
                    setBlueTools,
                    setOriginalBlueTools,
                    tagsSegTool,
                    setMasks,
                    setOriginalMasks,
                );
            }

        }
    }
    //handle save
    const handleSave = useCallback((timer: number) => {
        if (!dataset) return;
        const current_dataItem = annotionDetail;
        const item_annotated = getAnnotationItem(dataPage as any, annotationId as string);
        const dataAnnotation = getAnnotationToType(
            dataset.data.dataset_type,
            setStatusSaveRedTool,
            setStatusSaveBlueTool,
            setStatusSaveGreenTool,
            setStatusSaveSegTool,
            redtools,
            originalRedTools,
            blueTool,
            originalBlueTools,
            greentools,
            originalMasks,
            masks
        );

        if (keepAnnotation && !current_dataItem.is_annotated) {
            current_dataItem.annotations = dataKeepAnnotation.annotations;
        }
        if (!autoSave && dataAnnotation) {
            const annotationBegin = current_dataItem.annotations;
            if (checkAnnotation(annotationBegin, dataAnnotation, dataset.data.dataset_type) || (keepAnnotation && !annotionDetail.is_annotated)) {
                setCheckNewLabel(false);
                setKey(false);
                AlertSaveAnnotation(
                    dataset.data.dataset_id,
                    item_annotated,
                    dataset.data.dataset_type,
                    current_dataItem,
                    dataAnnotation,
                    keyAnnotation,
                    setCheckNewLabel,
                    setAnnotionDetail,
                    setKey,
                    setDataKeepAnnotation,
                    timer,
                );
            }
        }
        else if (autoSave && dataAnnotation) {
            const annotationBegin = current_dataItem.annotations;
            if (checkAnnotation(annotationBegin, dataAnnotation, dataset.data.dataset_type) || (keepAnnotation && !annotionDetail.is_annotated)) {
                saveAnnotation(
                    setAnnotionDetail,
                    current_dataItem,
                    dataAnnotation,
                    item_annotated,
                    dataset.data.dataset_id,
                    dataset.data.dataset_type,
                    keyAnnotation,
                    setDataKeepAnnotation
                );
            }
        }
        setCheckNewLabel(true);
    }, [
        dataset,
        annotionDetail,
        dataPage,
        annotationId,
        redtools,
        originalRedTools,
        blueTool,
        originalBlueTools,
        greentools,
        originalMasks,
        masks,
        keepAnnotation,
        dataKeepAnnotation,
        autoSave,
        keyAnnotation,
        setCheckNewLabel,
        setKey,
        setAnnotionDetail,
        setDataKeepAnnotation,
        setStatusSaveRedTool,
        setStatusSaveBlueTool,
        setStatusSaveGreenTool,
        setStatusSaveSegTool
    ]);

    const handleCreateAnnotation = useCallback(() => {
        if (!dataset) return;
        const item_annotated = getAnnotationItem(dataPage as any, annotationId as string);
        if (!item_annotated.is_annotated) {
            saveAnnotation(
                setAnnotionDetail,
                annotionDetail,
                [],
                item_annotated,
                dataset.data.dataset_id,
                dataset.data.dataset_type,
                keyAnnotation,
                setDataKeepAnnotation
            );
        }
    }, [dataset, dataPage, annotationId, annotionDetail, keyAnnotation, setAnnotionDetail, setDataKeepAnnotation]);
    useEffect(() => {
        const handleKeyUp = (e: KeyboardEvent) => {
            if ((e.key === "d" || e.key === "ArrowDown") && key) {
                setHandleKeyDownBool([]);
                setSelectedIds([]);
                setHandleKeyDownBool([...handleKeyDownBool, 'down']);
                handleSave(100);
                if (autoCreateAnnotation) {
                    handleCreateAnnotation();
                }
                if (keepAnnotation) {
                    saveDataKeepAnnotation();
                    saveAnnotationToTool();
                }

            }
            if ((e.key === "a" || e.key === "ArrowUp") && key) {
                setHandleKeyDownBool([]);
                setSelectedIds([]);
                setHandleKeyDownBool([...handleKeyDownBool, 'up']);
                handleSave(100);
                if (autoCreateAnnotation) {
                    handleCreateAnnotation();
                }
                if (keepAnnotation) {
                    saveDataKeepAnnotation();
                    saveAnnotationToTool();

                }

            }
            if (e.key === "0" && dataset.data.dataset_type !== "green") {
                handleCreateAnnotation();
            }
            //key space
            if (e.key === " ") {
                setSpaceKey(true);
                handleKeySpace();
            }
            if (e.ctrlKey && e.key === "Enter") {
                handleSave(200);

            }
        };
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keyup', handleKeyUp);
        };

    }, [
        data,
        annotationId,
        datasetId,
        greentools,
        imageRedTool,
        originalRedTools,
        masks,
        redtools,
        originalBlueTools,
        blueTool,
        autoSave,
        key,
        annotionDetail,
        autoCreateAnnotation,
        toolName,
        originalMasks,
        dataset,
        handleSave,
        handleCreateAnnotation
    ]);


    useEffect(() => {
        saveDataKeepAnnotation();
    }, [keepAnnotation]);
    // TODO: Refactor this useEffect to use a custom hook for the logic KeepAnnotation
    useEffect(() => {
        if (!dataset) return;
        if (dataset.data.dataset_type === "blue" && blueTool.length > 0) {
            setDataKeepBlueTool(blueTool)
        }
        else if (dataset.data.dataset_type === "seg" && redtools.length > 0) {
            setDataKeepRedTool(redtools)
        }
        // else if(dataset.data.dataset_type === "red" && masks.length > 0){
        //     setDataKeepSegTool(masks)
        // }
    }, [blueTool, redtools, masks]);
    const handleClear = () => {
        ClearAnnotation(setClearAnnotation, resetAnnotation);
    }
    useEffect(() => {
        if (!dataset) return;
        if (dataset.data.dataset_type === "green"
            && tagGreenTools.length === 0
            || dataset.data.dataset_type === "seg"
            && tags.length === 0
            || dataset.data.dataset_type === "blue"
            && tagsBlueTools.length === 0
            || dataset.data.dataset_type === "red"
            && tagsSegTool.length === 0) {
            loadTagsToolLabel(
                dataset.data.dataset_type,
                dataset.data.dataset_label,
                greentools,
                setGreenTools,
                redtools,
                originalRedTools,
                blueTool,
                originalBlueTools,
                setRedTools,
                setOriginalRedTools,
                setBlueTools,
                setOriginalBlueTools,
                setTags,
                setTagsBlueTools,
                setTagGreenTools,
                setTagsSegTool
            );
        }
    }, [dataset]);
    if (loading) {
        return (
            <div className="flex justify-center items-center h-screen absolute top-0 left-0 w-full bg-opacity-60 bg-slate-100">
                <Atom color="#32cd32" size="medium" />
            </div>
        );
    }

    return (
        <div className="fixed top-[53px] left-0 right-0 bottom-0 flex w-full overflow-hidden outline-none border-t border-r border-b border-gray-300 dark:border-gray-700 bg-white dark:bg-slate-900" tabIndex={0}>
            <LabelAnnotationLayoutLeft
                idDetail={annotationId}
                handleSave={() => handleSave(100)}
            />
            <div className="flex-1 min-w-0 h-full flex flex-col items-center relative overflow-hidden">
                <AnnotationLayoutMain
                    handleSave={() => handleSave(100)}
                />
            </div>
            <AnnotationLayoutRight
                handleClear={() => handleClear()}
            />
        </div>
    );
}