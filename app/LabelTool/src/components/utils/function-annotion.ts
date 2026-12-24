import Swal from "sweetalert2";
import { updateDatasetAnnotation } from "../services/annotion-service";
import { reverseScaledToOriginal } from "./function-polygon";
import { v4 as uuidv4 } from "uuid";
import {
    reverseScaleToOriginalRect,
    reverseScaledToOriginalWidthHeight,
} from "./function-rect";
import { reverseGetOriginalCoordinatesForMask } from "./function-seg";
import { useAnnotationStore } from "../store/annotation-store";

export const setAnnotationTags = (
    annotations: any,
    annotationsOriginal: any,
    setAnnotations: any,
    setAnnotationsOriginal: any,
    setTags: any,
    customLabel: any
) => {
    const tagss = customLabel.map((label: any) => ({
        id: label.label_id,
        name: label.label_name,
        color: label.label_color,
    }));
    setTags(tagss);
    if (annotations?.length > 0) {
        const annotationss = annotations.map((annotation: any) => ({
            ...annotation,
            tag: tagss.find((tag: any) => tag.id === annotation.tag?.id),
        }));
        const originalAnnotationss = annotationsOriginal.map(
            (annotation: any) => ({
                ...annotation,
                tag: tagss.find((tag: any) => tag.id === annotation.tag?.id),
            })
        );
        setAnnotations(annotationss);
        setAnnotationsOriginal(originalAnnotationss);
    }
};

export const loadTagsToolLabel = (
    datasetType: string,
    customLabel: any,
    greenTool: any,
    setGreenTool: any,
    redtools: any,
    originalRedTools: any,
    blueTool: any,
    originalBlueTools: any,
    setRedTools: any,
    setOriginalRedTools: any,
    setBlueTools: any,
    setOriginalBlueTools: any,
    setTags: any,
    setTagsBlueTools: any,
    setTagGreenTools: any,
    setTagsSegTool: any
) => {
    if (datasetType === "seg") {
        setAnnotationTags(
            redtools,
            originalRedTools,
            setRedTools,
            setOriginalRedTools,
            setTags,
            customLabel
        );
    } else if (datasetType === "blue") {
        setAnnotationTags(
            blueTool,
            originalBlueTools,
            setBlueTools,
            setOriginalBlueTools,
            setTagsBlueTools,
            customLabel
        );
    } else if (datasetType === "green") {
        const tagss = customLabel.map((label: any) => ({
            id: label.label_id,
            name: label.label_name,
            color: label.label_color,
        }));
        setTagGreenTools(tagss);
        
        
        const greennew = greenTool.map((item: any) => ({
            ...item,
            tag: tagss.find((tag: any) => tag.id === item.tag?.id),
        }));
        setGreenTool(greennew);
    }
    
    if (datasetType === "red") {
        const tagss = customLabel.map((label: any) => ({
            id: label.label_id,
            name: label.label_name,
            color: label.label_color,
        }));
        setTagsSegTool(tagss);
    }
};
export const getAnnotationItem = (dataPage: any, annotation_id: string) => {
    const dataItem = dataPage.find(
        (item: any) => item.annotation_id === String(annotation_id)
    );
    if (dataItem) {
        return dataItem;
    }
    return [];
};

export const getAnnotationToType = (
    datasetType: string,
    setStatusSaveRedTool: any,
    setStatusSaveBlueTool: any,
    setStatusSaveGreenTool: any,
    setStatusSaveSegTool: any,
    redtools: any,
    originalRedTools: any,
    blueTool: any,
    originalBlueTools: any,
    greentools: any,
    originalMasks: any,
    masks: any
) => {
    if (datasetType === "seg") {
        setStatusSaveRedTool(true);
        return [originalRedTools, redtools];
    } else if (datasetType === "blue") {
        setStatusSaveBlueTool(true);
        return [originalBlueTools, blueTool];
    } else if (datasetType === "green") {
        setStatusSaveGreenTool(true);
        return [greentools, greentools];
    } else if (datasetType === "red") {
        setStatusSaveSegTool(true);
        return [originalMasks, masks];
    }
};
export const reverseScaledToRedTool = (
    dataPoint: any,
    imageProps: any,
    imageOriginalRedTool: any
) => {
    const data_point = dataPoint.map((point: any) =>
        reverseScaledToOriginal(
            point.x,
            point.y,
            imageOriginalRedTool,
            imageProps
        )
    );
    return data_point;
};

export const setAnnotationToTool = (
    datasetType: string,
    dataAnnotation: any,
    tags: any,
    imageSize: any,
    imageOriginalRedTool: any,
    imageOriginalBlueTool: any,
    imageOriginalSegTool: any,
    tagsBlueTools: any,
    setRedTools: any,
    setOriginalRedTools: any,
    setBlueTools: any,
    setOriginalBlueTools: any,
    tagsSegTool: any,
    setMasks: any,
    setOriginalMasks: any
) => {
    console.log(tags);
    const tag =
        datasetType === "seg"
            ? tagsSegTool
            : datasetType === "blue"
            ? tagsBlueTools
            : datasetType === "red"
            ? tagsSegTool
            : "";
    if (datasetType === "seg") {
        if (dataAnnotation !== null && dataAnnotation.length > 0) {
            const data_original_red = dataAnnotation.map((item: any) => {
                const id_red = uuidv4();
                return {
                    tag: tag.find((t: any) => t.id === item.label_id),
                    id: id_red,
                    points: item.data.points,
                    key: item.key,
                };
            });
            const data_red = data_original_red.map((item: any) => {
                return {
                    tag: item.tag,
                    id: item.id,
                    points: reverseScaledToRedTool(
                        item.points,
                        imageSize,
                        imageOriginalRedTool
                    ),
                    key: item.key,
                };
            });
            setOriginalRedTools(data_original_red);
            setRedTools(data_red);
        } else {
            setRedTools([]);
            setOriginalRedTools([]);
        }
    } else if (datasetType === "blue") {
        if (dataAnnotation !== null && dataAnnotation.length > 0) {
            const data_blue_original = dataAnnotation.map((item: any) => {
                const id_blue = uuidv4();
                return {
                    tag: tag.find((t: any) => t.id === item.label_id),
                    id: id_blue,
                    x: item.data.x,
                    y: item.data.y,
                    width: item.data.width,
                    height: item.data.height,
                    key: item.key,
                };
            });
            const data_blue = data_blue_original.map((item: any) => {
                return {
                    tag: item.tag,
                    id: item.id,
                    x: reverseScaleToOriginalRect(
                        item.x,
                        item.y,
                        imageOriginalBlueTool,
                        imageSize
                    ).x,
                    y: reverseScaleToOriginalRect(
                        item.x,
                        item.y,
                        imageOriginalBlueTool,
                        imageSize
                    ).y,
                    width: reverseScaledToOriginalWidthHeight(
                        item.width,
                        item.height,
                        imageOriginalBlueTool,
                        imageSize
                    ).width,
                    height: reverseScaledToOriginalWidthHeight(
                        item.width,
                        item.height,
                        imageOriginalBlueTool,
                        imageSize
                    ).height,
                    key: item.key,
                };
            });

            setOriginalBlueTools(data_blue_original);
            setBlueTools(data_blue);
        } else {
            setBlueTools([]);
            setOriginalBlueTools([]);
        }
    }
    else if (datasetType === "red") {
        if (dataAnnotation.mask !== null && dataAnnotation.mask.length > 0) {
            const data_seg_original = dataAnnotation.mask
            const data_seg = data_seg_original.map((item: any) => {
                return {
                    ...item,
                    id: uuidv4(),
                   x: reverseGetOriginalCoordinatesForMask(item.x, item.y, item.width, item.height, imageOriginalSegTool, imageSize).x,
                   y: reverseGetOriginalCoordinatesForMask(item.x, item.y, item.width, item.height, imageOriginalSegTool, imageSize).y,
                   width: reverseGetOriginalCoordinatesForMask(item.x, item.y, item.width, item.height, imageOriginalSegTool, imageSize).width,
                   height: reverseGetOriginalCoordinatesForMask(item.x, item.y, item.width, item.height, imageOriginalSegTool, imageSize).height,
                };
            });
            setMasks(data_seg);
            setOriginalMasks(data_seg_original);
        } else {
            setMasks([]);
            setOriginalMasks([]);
        }
    }
};
export const setAnnotationToType = (
    datasetType: string,
    dataAnnotation: any,
    tags: any,
    tagsBlueTools: any,
    tagsSegTool: any,
    tagGreenTools: any,
    setRedTools: any,
    setOriginalRedTools: any,
    setBlueTools: any,
    setOriginalBlueTools: any,
    setGreenTools: any,
    setMasks: any,
    setOriginalMasks: any
) => {
    const tag =
        datasetType === "seg"
            ? tags
            : datasetType === "blue"
            ? tagsBlueTools
            : datasetType === "red"
            ? tagsSegTool
            : tagGreenTools;
    if (datasetType === "seg") {
        let check_annotation_data = true;
        if (dataAnnotation && dataAnnotation!==null) {
            check_annotation_data = JSON.stringify(dataAnnotation).length > 10;
        }
        if (
            dataAnnotation !== null &&
            dataAnnotation.length > 0 &&
            check_annotation_data
        ) {
            const data_red = dataAnnotation.map((item: any) => {
                return {
                    tag: tag.find((t: any) => t.id === item.label_id),
                    id: item.data.id !== undefined ? item.data.id : uuidv4(),
                    points: item.data.points,
                    key: item.key || uuidv4(),
                };
            });

            setOriginalRedTools(data_red);
        } else {
            setRedTools([]);
            setOriginalRedTools([]);
        }
    } else if (datasetType === "blue") {
        let check_annotation_data = true;
        if (dataAnnotation) {
            check_annotation_data = JSON.stringify(dataAnnotation).length > 10;
        }
        if (
            dataAnnotation !== null &&
            dataAnnotation.length > 0 &&
            check_annotation_data
        ) {
            const data_blue = dataAnnotation.map((item: any) => {
                return {
                    tag: tag.find((t: any) => t.id === item.label_id),
                    id: item.data.id !== undefined ? item.data.id : uuidv4(),
                    x: item.data.x,
                    y: item.data.y,
                    width: item.data.width,
                    height: item.data.height,
                    key: item.key,
                };
            });

            setOriginalBlueTools(data_blue);
        } else {
            setBlueTools([]);
            setOriginalBlueTools([]);
        }
    } else if (datasetType === "green") {
        // find tag
        if (dataAnnotation !== null && dataAnnotation.length > 0) {
         
            const data_green = dataAnnotation.map(
                (item: any, index: number) => {
                    return {
                        tag: tag.find((t: any) => t.id === item.label_id),
                        key: index,
                    };
                }
            );
            setGreenTools(data_green);
        } else {
            setGreenTools([]);
        }
    } else if (datasetType === "red") {
        let check_annotation_data = true;
        if (dataAnnotation) {
            check_annotation_data = JSON.stringify(dataAnnotation).length > 10;
        }
        if (
            dataAnnotation !== null &&
            dataAnnotation.length > 0 &&
            check_annotation_data
        ) {
            setOriginalMasks(dataAnnotation[0].data.mask);
        } else {
            setMasks([]);
            setOriginalMasks([]);
        }
    }
};

export const checkAnnotation = (
    annotationBegin: any[],
    dataAnnotation: any[],
    datasetType: string
): boolean => {
    let check_annotation_data = true;
    let hasAnnotations = false;
    if (annotationBegin) {
        check_annotation_data = JSON.stringify(annotationBegin).length > 10;
    }
    if (check_annotation_data) {
        hasAnnotations = annotationBegin?.length > 0;
    }
    const hasDataAnnotations = dataAnnotation[0]?.length > 0;

    if (!hasAnnotations && hasDataAnnotations) return true;
    if (hasAnnotations && !hasDataAnnotations) return true;
    
    if (hasAnnotations && hasDataAnnotations) {
        if (datasetType === "green") {
            return annotationBegin.some(
                (item: any) => item.label_id !== dataAnnotation[0][0].tag.id
            );
        }
        if (datasetType === "red") {
            const prevMasks = annotationBegin[0]?.data?.mask || [];
            const nextMasks = dataAnnotation[0] || [];
            if (prevMasks.length !== nextMasks.length) return true;
            return prevMasks.some(
                (m: any, i: number) =>
                    m?.id !== nextMasks[i]?.id ||
                    m?.strokeId !== nextMasks[i]?.strokeId ||
                    m?.tag?.id !== nextMasks[i]?.tag?.id
            );
        }
        if (annotationBegin.length !== dataAnnotation[0].length) {
            return true;
        }
        return annotationBegin.some(
            (item: any, index: number) =>
                item.data.id !== dataAnnotation[0][index]?.id
        );
    }

    return false;
};

export const AlertSaveAnnotation = (
    datasetID: string,
    item_annotated: any,
    datasetType: string,
    dataItem: any,
    dataAnnotation: any,
    keyAnnotation: boolean,
    setCheckNewLabel: any,
    setAnnotionDetail: any,
    setKey: any,
    setDataKeepAnnotation: any,
    timer: number
) => {
    Swal.fire({
        title: "Question",
        text: "Do you want to save annotation?",
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
    }).then((result) => {
        if (result.isConfirmed) {
            Swal.fire({
                title: "Success",
                text: "Annotation saved successfully",
                icon: "success",
                showConfirmButton: false,
                timer: timer,
            });
            setCheckNewLabel(true);
            setKey(true);
            saveAnnotation(
                setAnnotionDetail,
                dataItem,
                dataAnnotation,
                item_annotated,
                datasetID,
                datasetType,
                keyAnnotation,
                setDataKeepAnnotation
            );
        } else {
            setCheckNewLabel(true);
            setKey(true);
        }
    });
};

export const updateAnnotation = (
    datasetID: string,
    dataItem: any,
    annotation_data: any,
    setAnnotionDetail: any,
    isAnnotated?: boolean
) => {
    const nextAnnotated =
        typeof isAnnotated === "boolean"
            ? isAnnotated
            : Boolean(dataItem?.is_annotated || (Array.isArray(annotation_data) && annotation_data.length > 0));
    const new_annotation = {
        dataset_id: datasetID,
        annotation_id: dataItem.annotation_id,
        annotation_data: annotation_data,
    };
    setAnnotionDetail({
        ...dataItem,
        is_annotated: nextAnnotated,
        annotations: annotation_data,
    });
    const store = useAnnotationStore.getState();
    if (Array.isArray(store.data) && store.data.length > 0) {
        const targetId = String(dataItem.annotation_id);
        let changed = false;
        const nextData = store.data.map((entry: any) => {
            if (String(entry.annotation_id) === targetId) {
                changed = true;
                return {
                    ...entry,
                    is_annotated: nextAnnotated,
                    annotations: annotation_data,
                };
            }
            return entry;
        });
        if (changed) {
            store.setData(nextData);
        }
    }
    updateDatasetAnnotation(new_annotation);
};
export const saveAnnotation = (
    setAnnotionDetail: any,
    dataItem: any,
    dataAnnotation: any,
    item_annotated: any,
    datasetID: string,
    datasetType: string,
    keyAnnotation: boolean,
    setDataKeepAnnotation: any
) => {
    if (dataItem && datasetType === "seg") {
        dataItem.annotations = dataAnnotation?.[0];
        let annotation_data: any[] = [];
        if (dataAnnotation?.[0] && dataAnnotation?.[0].length > 0) {
            const data_convert = dataAnnotation?.[0].map((item: any) => {
                return {
                    label_id: item.tag.id,
                    data: { id: item.id, points: item.points },
                };
            });
            if (item_annotated) item_annotated.is_annotated = true;
            annotation_data = data_convert;
        } else if (keyAnnotation) {
            annotation_data = [{}];
            if (item_annotated) item_annotated.is_annotated = true;
        } else {
            annotation_data = [];
        }
        const nextAnnotated = Boolean((dataAnnotation?.[0] && dataAnnotation?.[0].length > 0) || keyAnnotation);
        updateAnnotation(
            datasetID,
            dataItem,
            annotation_data,
            setAnnotionDetail,
            nextAnnotated
        );
    } else if (datasetType === "blue") {
        dataItem.annotations = dataAnnotation?.[0];
        let annotation_data: any[] = [];
        if (dataAnnotation?.[0] && dataAnnotation?.[0].length > 0) {
            const values_new = dataAnnotation?.[0].map((item: any) => {
                return {
                    label_id: item.tag.id,
                    data: {
                        id: item.id,
                        x: item.x,
                        y: item.y,
                        width: item.width,
                        height: item.height,
                    },
                };
            });
            annotation_data = values_new;
            if (item_annotated) item_annotated.is_annotated = true;
        } else if (keyAnnotation) {
            annotation_data = [{}];
            if (item_annotated) item_annotated.is_annotated = true;
        } else {
            annotation_data = [];
        }
        const nextAnnotated = Boolean((dataAnnotation?.[0] && dataAnnotation?.[0].length > 0) || keyAnnotation);
        updateAnnotation(
            datasetID,
            dataItem,
            annotation_data,
            setAnnotionDetail,
            nextAnnotated
        );
    } else if (datasetType === "red") {
        dataItem.annotations = dataAnnotation?.[0];
        let annotation_data: any[] = [];
        if (dataAnnotation?.[0] && dataAnnotation?.[0].length > 0) {
            const values_new = {
                label_id: dataAnnotation?.[0][0].tag.id,
                data: {
                    id: uuidv4(),
                    mask: dataAnnotation?.[0]
                },
            }
            annotation_data = [values_new];
            if (item_annotated) item_annotated.is_annotated = true;
        } else if (keyAnnotation) {
            annotation_data = [];
            if (item_annotated) item_annotated.is_annotated = true;
        } else {
            annotation_data = [];
        }
        const nextAnnotated = Boolean((dataAnnotation?.[0] && dataAnnotation?.[0].length > 0) || keyAnnotation);
        updateAnnotation(
            datasetID,
            dataItem,
            annotation_data,
            setAnnotionDetail,
            nextAnnotated
        );
    } else {
        dataItem.annotations = dataAnnotation?.[0];
        let annotation_data: any[] = [];
        if (dataAnnotation?.[0].length > 0) {
            const values_new = dataAnnotation?.[0].map((item: any) => {
                return item.tag.id;
            });
            annotation_data = [{ label_id: values_new[0], data: {} }];
            if (item_annotated) item_annotated.is_annotated = true;
        } else {
            if (item_annotated) item_annotated.is_annotated = false;
            annotation_data = [];
        }
        const nextAnnotated = Boolean(dataAnnotation?.[0] && dataAnnotation?.[0].length > 0);
        updateAnnotation(
            datasetID,
            dataItem,
            annotation_data,
            setAnnotionDetail,
            nextAnnotated
        );
    }
    if (!keyAnnotation) {
        const data_keep_annotation = dataItem.annotations.map((item: any) => {
            return {
                ...item,
                id: uuidv4(),
            };
        });
        setDataKeepAnnotation(data_keep_annotation);
    }
};

export const ClearAnnotation = (
    setClearAnnotation: any,
    resetAnnotation: any
) => {
    setClearAnnotation(true);
    resetAnnotation();
};

export const convertAnnotationToToolData = (dataAnnotation: any, tag: any) => {
    const labelObjects: any[] = [];
    let check_annotation_data = true;
    if (dataAnnotation.annotations) {
        check_annotation_data =
            JSON.stringify(dataAnnotation.annotations).length > 10;
    }
    const annotationData =
        dataAnnotation.is_annotated && check_annotation_data
            ? Object.values(dataAnnotation.annotations)
            : [];
    if (annotationData.length > 0) {
        annotationData.forEach((label: any) => {
            const currentTag = tag.find((t: any) => t.id === label.label_id);
            labelObjects.push({
                tag: currentTag,
                id: label.data.id,
                points: label.data.points,
                x: label.data.x,
                y: label.data.y,
                width: label.data.width,
                height: label.data.height,
                key: Math.floor(Math.random() * 10000000000),
            });
        });
    }
    return labelObjects;
};
