import { create } from "zustand";
interface Tag {
    id: number;
    name: string;
    color: string;
}

export type ImageFilterMode =
    | { type: "all" }
    | { type: "labeled" }
    | { type: "unlabeled" }
    | { type: "ok" }
    | { type: "label"; labelId: number; labelName: string };

interface DataStoreState {
    annotation_id: string;
    url_image: string;
    annotations: any[];
    annotation_original: any[] | null;
    created_at: Date;
    last_update: Date;
    is_annotated: boolean;
}
interface AnnotationStoreState {
    data: DataStoreState[];
    dataNotAnnotated: DataStoreState[];
    classNameList: { label_name: string; id: number }[];
    annotionDetail: DataStoreState;
    loadingState: boolean;
    loadingAnnotation: boolean;
    showSettingsAnnotation: boolean;
    showUploadImage: boolean;
    autoSave: boolean;
    keepAnnotation: boolean;
    dataKeepAnnotation: DataStoreState;
    spaceKey: boolean;
    autoCreateAnnotation: boolean;
    clearAnnotation: boolean;
    clearAnnotationItem: boolean;
    imageSize: { width: number; height: number };
    imageFilter: ImageFilterMode;
    setImageSize: (imageSize: { width: number; height: number }) => void;
    setImageFilter: (imageFilter: ImageFilterMode) => void;
    setData: (data: DataStoreState[]) => void;
    setDataNotAnnotated: (dataNotAnnotated: DataStoreState[]) => void;
    setClassNameList: (classNameList: { label_name: string; id: number, tool_name: string }[]) => void;
    setAnnotionDetail: (annotionDetail: DataStoreState) => void;
    setLoadingState: (loadingState: boolean) => void;
    setLoadingAnnotation: (loadingAnnotation: boolean) => void;
    setAutoSave: (autoSave: boolean) => void;
    setSpaceKey: (spaceKey: boolean) => void;
    setShowSettingsAnnotation: (showSettingsAnnotation: boolean) => void;
    setShowUploadImage: (showUploadImage: boolean) => void;
    setKeepAnnotation: (keepAnnotation: boolean) => void;
    setDataKeepAnnotation: (dataKeepAnnotation: DataStoreState) => void;
    setClearAnnotation: (clearAnnotation: boolean) => void;
    setClearAnnotationItem: (clearAnnotationItem: boolean) => void;
    setAutoCreateAnnotation: (autoCreateAnnotation: boolean) => void;
}

export const useAnnotationStore = create<AnnotationStoreState>()((set) => ({
    data: [],
    dataNotAnnotated: [],
    annotionDetail: {} as DataStoreState,
    classNameList: [],
    loadingAnnotation: true,
    loadingState: true,
    autoSave: false,
    keepAnnotation: false,
    dataKeepAnnotation: {} as DataStoreState,
    showSettingsAnnotation: false,
    showUploadImage: false,
    clearAnnotation: false,
    clearAnnotationItem: false,
    autoCreateAnnotation: false,
    imageSize: { width: 0, height: 0 },
    imageFilter: { type: "all" },
    spaceKey: false,
    setData: (data) => set({ data }),
    setDataNotAnnotated: (dataNotAnnotated) => set({ dataNotAnnotated }),
    setAnnotionDetail: (annotionDetail) => set({ annotionDetail }),
    setClassNameList: (classNameList) => set({ classNameList }),
    setLoadingState: (loadingState) => set({ loadingState }),
    setLoadingAnnotation: (loadingAnnotation) => set({ loadingAnnotation }),
    setAutoSave: (autoSave) => set({ autoSave }),
    setKeepAnnotation: (keepAnnotation) => set({ keepAnnotation }),
    setShowSettingsAnnotation: (showSettingsAnnotation) =>
        set({ showSettingsAnnotation }),
    setShowUploadImage: (showUploadImage) => set({ showUploadImage }),
    setDataKeepAnnotation: (dataKeepAnnotation) => set({ dataKeepAnnotation }),
    setClearAnnotation: (clearAnnotation) => set({ clearAnnotation }),
    setClearAnnotationItem: (clearAnnotationItem) =>
        set({ clearAnnotationItem }),
    setAutoCreateAnnotation: (autoCreateAnnotation) =>
        set({ autoCreateAnnotation }),
    setImageSize: (imageSize) => set({ imageSize }),
    setImageFilter: (imageFilter) => set({ imageFilter }),
    setSpaceKey: (spaceKey) => set({ spaceKey }),
}));

export type { Tag, DataStoreState };
