import Api from '../../hooks/api';
const api = new Api();

export async function fetchDataAnnotation(datasetId: string) {
  const data = await api.getAnnotations(datasetId);
  const api_url = api.api_url;
  const annotation_data = [];
  for (const annotation of data.data) {
    annotation_data.push({
      annotation_id: annotation.annotation_id,
      url_image: api_url + annotation.url_image,
      created_at: annotation.created_at,
      last_update: annotation.last_updated_at || undefined,
      is_annotated: annotation.is_annotated,
      annotations: annotation.annotation_data,
    });
  }
  return annotation_data;
}

export async function fetchDataAnnotationDetail(
    annotationId: string, datasetId: string) {
  const data = await api.getDetailAnnotation(
      datasetId as string, annotationId as string);

  const datasdetails = {
    annotation_id: data.annotation_id,
    url_image: api.api_url + data.url_image,
    created_at: data.created_at,
    last_update: data.last_updated_at,
    is_annotated: data.is_annotated,
    annotations: data.annotation_data,
  };
  return datasdetails;
}

export const uploadImages = async (datasetId: string, images: File[], setProgress: (progress: number) => void) => {
  await api.uploadDataset(datasetId, images, setProgress);
};

export const uploadZipImages = async (datasetId: string, zipFiles: File[], setProgress: (progress: number) => void) => {
  await api.uploadZipDataset(datasetId, zipFiles, setProgress);
};

export const updateDatasetAnnotation = async (annotation: any) => {
  await api.updateAnnotation(annotation);
};

export const removeAnnotations =
    async (datasetId: string, listAnnotationId: string[]) => {
  return await api.removeAnnotations(datasetId, listAnnotationId);
};
export const removeAnnotation =
    async (datasetId: string, annotationId: string) => {
  return await api.removeAnnotation(datasetId, annotationId);
};
export const clearAnnotationsData =
    async (datasetId: string, listAnnotationId: string[]) => {
  return await api.clearAnnotationsData(datasetId, listAnnotationId);
};

export const getToolsByDataset = async (datasetId: string) => {
  const data = (await api.getToolsByDataset(datasetId)).data;
  return data;
};

export const tool_annotate =
    async (toolName: string, datasetId: string, annotationId: string) => {
  return await api.tool_annotate(toolName, datasetId, annotationId);
};

export const tool_annotate_all =
    async (toolName: string, datasetId: string, annotationIds: string[]) => {
  return await api.tool_annotate_all(toolName, datasetId, annotationIds);
};
export const annotate_label_id_all =
    async (datasetId: string, labelId: string, annotationIds: string[]) => {
  return await api.annotate_label_id_all(datasetId, labelId, annotationIds);
}

export const getExclusionMask = async (datasetId: string, annotationId: string) => {
  return await api.getExclusionMask(datasetId, annotationId);
};

export const saveExclusionMask = async (
  datasetId: string,
  annotationId: string,
  maskBase64: string
) => {
  return await api.saveExclusionMask(datasetId, annotationId, maskBase64);
};

export const clearExclusionMask = async (datasetId: string, annotationId: string) => {
  return await api.clearExclusionMask(datasetId, annotationId);
};

export const applyExclusionMaskAll = async (datasetId: string, maskBase64: string) => {
  return await api.applyExclusionMaskAll(datasetId, maskBase64);
};
