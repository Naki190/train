import { ImageFilterMode } from "../store/annotation-store";

export const convertAnnotationToTool = (
    dataAnnotation: any,
    tag: any,
    setLabelStatus: any
): any => {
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
        annotationData.forEach((label: any, index: number) => {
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
            setLabelStatus((prevStatus: any) => ({
                ...prevStatus,
                [index]: "move-up",
            }));
        });
    }
    return labelObjects;
};

/**
 * Extracts all distinct defect label IDs present on an annotated image item.
 * Handles both standard annotations (ann.label_id) and multi-label RedTool masks
 * where individual strokes inside ann.data.mask may carry different tag.id values.
 */
export const getImageLabelIds = (item: any): Set<string> => {
    const ids = new Set<string>();
    if (!item || !item.is_annotated || !item.annotations) {
        return ids;
    }
    const list = Array.isArray(item.annotations)
        ? item.annotations
        : Object.values(item.annotations);

    for (const ann of list) {
        if (!ann || typeof ann !== "object") continue;
        const maskList = ann?.data?.mask;
        if (Array.isArray(maskList) && maskList.length > 0) {
            let foundFromMask = false;
            for (const m of maskList) {
                if (m && m.tag && m.tag.id !== undefined && m.tag.id !== null && m.tag.id !== "") {
                    ids.add(String(m.tag.id));
                    foundFromMask = true;
                }
            }
            if (!foundFromMask && ann.label_id !== undefined && ann.label_id !== null && ann.label_id !== "") {
                ids.add(String(ann.label_id));
            }
        } else if (ann.label_id !== undefined && ann.label_id !== null && ann.label_id !== "") {
            ids.add(String(ann.label_id));
        }
    }
    return ids;
};

/**
 * Returns true if the image has been marked as annotated with 0 defect labels (OK / key "0").
 */
export const isOkLabeledImage = (item: any): boolean => {
    if (!item || !item.is_annotated) return false;
    return getImageLabelIds(item).size === 0;
};

/**
 * Checks whether an image item matches the currently selected right-panel filter.
 */
export const matchesImageFilter = (item: any, filter: ImageFilterMode): boolean => {
    if (!item) return false;
    switch (filter.type) {
        case "all":
            return true;
        case "labeled":
            return Boolean(item.is_annotated);
        case "unlabeled":
            return !item.is_annotated;
        case "ok":
            return isOkLabeledImage(item);
        case "label":
            return Boolean(item.is_annotated) && getImageLabelIds(item).has(String(filter.labelId));
        default:
            return true;
    }
};

export interface DatasetLabelStats {
    total: number;
    labeled: number;
    unlabeled: number;
    ok: number;
    byLabelId: Record<string, number>;
}

/**
 * Computes image counts across the entire dataset in a single pass.
 */
export const computeDatasetLabelStats = (data: any[]): DatasetLabelStats => {
    const stats: DatasetLabelStats = {
        total: 0,
        labeled: 0,
        unlabeled: 0,
        ok: 0,
        byLabelId: {},
    };
    if (!Array.isArray(data)) return stats;

    stats.total = data.length;
    for (const item of data) {
        if (!item) continue;
        if (!item.is_annotated) {
            stats.unlabeled += 1;
            continue;
        }
        stats.labeled += 1;
        const labelIds = getImageLabelIds(item);
        if (labelIds.size === 0) {
            stats.ok += 1;
        } else {
            labelIds.forEach((lid) => {
                stats.byLabelId[lid] = (stats.byLabelId[lid] || 0) + 1;
            });
        }
    }
    return stats;
};
