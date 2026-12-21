import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosProgressEvent,
  AxiosResponse,
} from "axios";
export default class Api {
  public api_url = (import.meta.env.VITE_API_URL || "");
  private api: AxiosInstance;
  constructor() {
    this.api = axios.create({
      baseURL: this.api_url,
      headers: { accept: "application/json" },
    });
  }

  async request(options: AxiosRequestConfig) {
    try {
      const response = await this.api.request(options);
      return response.data;
    } catch (error) {
      console.error("API Request Error:", error);
      throw error;
    }
  }
  /* Annotation */
  async getAnnotations(datasetId: string) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/${datasetId}/annotations`,
    };
    const response = await this.request(options);
    return { data: response.data.annotations };
  }
  async getDetailAnnotation(datasetId: string, annotationId: string) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/${datasetId}/annotations/${annotationId}`,
    };
    const response = await this.request(options);
    return response.data.annotation;
  }
  async updateAnnotation(annotation: any) {
    const options: AxiosRequestConfig = {
      method: "PUT",
      url: `/datasets/${annotation.dataset_id}/annotations/${annotation.annotation_id}`,
      data: {
        annotation_data: annotation.annotation_data,
      },
    };
    return this.request(options);
  }

  async clearAnnotationsData(datasetId: string, listAnnotationId: string[]) {
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/datasets/${datasetId}/annotations/clear_data`,
      data: {
        annotation_ids: listAnnotationId,
      },
    };
    return this.request(options);
  }
  async removeAnnotations(datasetId: string, listAnnotationId: string[]) {
    const options: AxiosRequestConfig = {
      method: "DELETE",
      url: `/datasets/${datasetId}/annotations`,
      data: {
        annotation_ids: listAnnotationId,
      },
    };
    return this.request(options);
  }
  async removeAnnotation(datasetId: string, annotationId: string) {
    const options: AxiosRequestConfig = {
      method: "DELETE",
      url: `/datasets/${datasetId}/annotations/${annotationId}`,
    };
    return this.request(options);
  }
  async getToolsByDataset(datasetId: string) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/${datasetId}/tools`,
    };
    const response = await this.request(options);
    return { data: response.data.tools };
  }
  async getDatasets() {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: "/datasets",
    };
    const response = await this.request(options);
    return { data: response.data.datasets };
  }
  async getDataset(datasetId: string) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/${datasetId}`,
    };
    const response = await this.request(options);
    return { data: response.data.dataset };
  }
  async getDatasetDetail(datasetName: string) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/${datasetName}/detail`,
    };
    const response = await this.request(options);
    return response.data.dataset;
  }
  async removeDataset(datasetId: string) {
    const options: AxiosRequestConfig = {
      method: "DELETE",
      url: `/datasets/${datasetId}`,
    };
    const response = await this.request(options);
    return response;
  }
  async getDatasetName(projectName: string) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/projects/${projectName}/dataset_names`,
      headers: {
        "Content-Type": "application/json",
      },
    };
    const response = await this.request(options);
    return response.data;
  }
  async getMergeDatasets(datasetId: string) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/${datasetId}/merge_datasets`,
    };
    const response = await this.request(options);
    return response.data.datasets;
  }
  async mergeDataset(sourceDatasetId: string, targetDatasetId: string) {
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/datasets/${sourceDatasetId}/merge_datasets/${targetDatasetId}`,
    };
    const response = await this.request(options);
    return response.status;
  }

  async updateDatasetLabel(
    datasetId: string,
    datasetLabels: {
      label_id?: string;
      label_color: string;
      label_name: string;
    }[]
  ) {
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/datasets/${datasetId}/labels`,
      data: {
        dataset_labels: datasetLabels,
      },
    };

    try {
      const response = await this.request(options);
      return response.data;
    } catch (error: any) {
      console.error(
        "Error updating dataset labels:",
        error.response?.data || error.message
      );
      throw error;
    }
  }
  async getDatasetLabel(datasetId: string) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/${datasetId}/labels`,
    };
    const response = await this.request(options);
    return { data: response.data.labels };
  }

  async uploadZipDataset(datasetId: string, zipFiles: File[], setProgress: (progress: number) => void) {
    const formData = new FormData();
    zipFiles.forEach((zipFile) => {
      formData.append("zip_files", zipFile);
    });
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/datasets/${datasetId}/annotations/upload_image_zip`,
      headers: {
        "Content-Type": "multipart/form-data",
      },
      data: formData,
      onUploadProgress: (progressEvent) => {
        if (progressEvent) {
          const total = progressEvent.total || 1;
          const progress = Math.round((progressEvent.loaded / total) * 100);
          setProgress(progress);
        }
      },
    };
    return this.request(options);
  }

  async uploadDataset(datasetId: string, images: File[], setProgress: (progress: number) => void) {
    const formData = new FormData();
    images.forEach((image) => {
      formData.append("images", image);
    });
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/datasets/${datasetId}/annotations/upload_images`,
      headers: {
        "Content-Type": "multipart/form-data",
      },
      data: formData,
      onUploadProgress: (progressEvent) => {
        if (progressEvent) {
          const total = progressEvent.total || 1;
          const progress = Math.round((progressEvent.loaded / total) * 100);
          setProgress(progress);
        }
      },
    };
    return this.request(options);
  }
  async downloadDataset(
    datasetName: string,
    setProgress: (progress: number) => void
  ): Promise<AxiosResponse<Blob>> {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/${datasetName}/download`,
      responseType: "blob",
      headers: {
        "Content-Type": "application/octet-stream",
      },
      onDownloadProgress: (progressEvent: AxiosProgressEvent) => {
        if (progressEvent) {
          const total = progressEvent.total || 1;
          const progress = Math.round((progressEvent.loaded / total) * 100);
          setProgress(progress);
        }
      },
    };

    try {
      const response = await this.api.request<Blob>(options);
      return response;
    } catch (error) {
      console.error("API Request Error:", error);
      throw error;
    }
  }
  /* Project */
  async createProject(
    projectData: any,
    setProgress: (progress: number) => void
  ) {
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/datasets`,
      data: projectData,
      headers: {
        "Content-Type": "multipart/form-data",
      },
      onUploadProgress: (progressEvent) => {
        if (progressEvent) {
          const progress = Math.round(
            (progressEvent.loaded / (progressEvent.total || 1)) * 100
          );
          setProgress(progress);
        }
      },
    };
    return this.request(options);
  }
  async loadProjectNames() {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/project_manager/projects/project_names`,
    };
    return this.request(options);
  }
  async loadProjects() {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/project_manager/projects`,
    };
    return this.request(options);
  }
  /* Task */
  async getTasks() {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/tasks`,
    };
    try {
      const response = await this.request(options);
      return response;
    } catch (error) {
      console.error("API Request Error:", error);
      throw error;
    }
  }
  async cancelTask(taskId: string) {
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/tasks/${taskId}/cancel`,
    };
    return this.request(options);
  }
  async deleteTask(taskId: string) {
    const options: AxiosRequestConfig = {
      method: "DELETE",
      url: `/tasks/${taskId}/remove`,
    };
    return this.request(options);
  }

  async tool_annotate(
    toolName: string,
    datasetId: string,
    annotationId: string
  ) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/tool_manager/annotate/${toolName}/${datasetId}/annotations/${annotationId}`,
    };
    const response = await this.request(options);
    return response.data.annotation;
  }
  async tool_annotate_all(
    toolName: string,
    datasetId: string,
    annotationIds: string[]
  ) {
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/tool_manager/annotate/${toolName}/${datasetId}/annotations`,
      data: {
        tool_name: toolName,
        dataset_id: datasetId,
        annotation_ids: annotationIds,
      },
    };
    return this.request(options);
  }
  async annotate_label_id_all(
    datasetId: string,
    labelId: string,
    annotationIds: string[]
  ) {
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/datasets/annotate/${datasetId}/annotations`,
      data: {
        dataset_id: datasetId,
        label_id: labelId,
        annotation_ids: annotationIds,
      },
    };
    return this.request(options);
  }

  /* Cognex-style Exclusion Mask APIs */
  async getExclusionMask(datasetId: string, annotationId: string) {
    const options: AxiosRequestConfig = {
      method: "GET",
      url: `/datasets/${datasetId}/mask/${annotationId}`,
    };
    return this.request(options);
  }
  async saveExclusionMask(datasetId: string, annotationId: string, maskBase64: string) {
    const options: AxiosRequestConfig = {
      method: "PUT",
      url: `/datasets/${datasetId}/mask/${annotationId}`,
      data: { mask_base64: maskBase64 },
    };
    return this.request(options);
  }
  async clearExclusionMask(datasetId: string, annotationId: string) {
    const options: AxiosRequestConfig = {
      method: "DELETE",
      url: `/datasets/${datasetId}/mask/${annotationId}`,
    };
    return this.request(options);
  }
  async applyExclusionMaskAll(datasetId: string, maskBase64: string) {
    const options: AxiosRequestConfig = {
      method: "POST",
      url: `/datasets/${datasetId}/mask/apply_all`,
      data: { mask_base64: maskBase64 },
    };
    return this.request(options);
  }
}
