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

// export const convertAnnotationToData = (
//     dataAnnotation: any,
//     tag: any
// ): any => {
//     const annotation_data = dataAnnotation.map((item: any) => {
//         return { label_id: item.tag.id, data: {} };
//     });
//     const new_annotation = {
//         dataset_id: datasetID,
//         annotation_id: dataItem.annotation_id,
//         annotation_data: annotation_data,
//     };
// };
