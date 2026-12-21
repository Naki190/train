import Api from "../../hooks/api";
const api = new Api();

export const fetchDataDataset = async (datasetId: string) => {
  const dataset = await api.getDataset(datasetId);
  return dataset;
};

export const removeDataset = async (datasetId: string) => {
  return await api.removeDataset(datasetId);
};

export const updateDatasetLabel = async (
  datasetId: string,
  datasetLabel: any[]
) => {
  const baseLabels = [];
  for (const label of datasetLabel) {
    baseLabels.push({
      label_id: label.id,
      label_color: label.color,
      label_name: label.name,
    });
  }
  await api.updateDatasetLabel(datasetId, baseLabels);
};

export const fetchDataLabel = async (datasetId: string) => {
  const datasetLabel = await api.getDatasetLabel(datasetId);
  const newDatasetLabel = datasetLabel.data.map((label: any) => ({
    id: label.label_id,
    name: label.label_name,
    color: label.label_color,
  }));
  return newDatasetLabel;
};

export const fetchDataDatasetDetail = async (datasetName: string) => {
  const datasetDetail = await api.getDatasetDetail(datasetName);
  return datasetDetail;
};

export const downloadDataset = async (
  datasetName: string,
  onDownloadProgress: (progress: number) => void
) => {
  const datasetDownload = await api.downloadDataset(
    datasetName,
    onDownloadProgress
  );
  return datasetDownload;
};

export const loadProjectNames = async () => {
  const projectNames = await api.loadProjectNames();
  return projectNames;
};

export const createProject = async (
  projectData: any,
  setProgress: (progress: number) => void
) => {
  const project = await api.createProject(projectData, setProgress);
  return project;
};

export const getDatasetName = async (projectName: string) => {
  const datasetName = await api.getDatasetName(projectName);
  return datasetName;
};

export const getMergeDatasets = async (datasetId: string) => {
  const datasets = await api.getMergeDatasets(datasetId);
  return datasets;
};

export const mergeDataset = async (
  sourceDatasetId: string,
  targetDatasetId: string
) => {
  const status = await api.mergeDataset(sourceDatasetId, targetDatasetId);
  return status;
};
