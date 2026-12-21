import { create } from "zustand";
// Type Definitions
import { Tag } from "./annotation-store";
interface BlueTool {
    id: string | undefined;
    x: number;
    y: number;
    width: number;
    height: number;
    key: number;
    tag: Tag | undefined;
}
interface ImageBlueTool {
    width: number;
    height: number;
    x: number;
    y: number;
}
interface BlueToolStoreState {
    blueTool: BlueTool[];
    originalBlueTools: BlueTool[];
    imageBlueTool: ImageBlueTool;
    selectedTag: number | undefined;
    tagsBlueTools: Tag[];
    isDrawing: boolean;
    isDrawingMode: boolean;
    startPos: { x: number; y: number };
    zoom: number;
    selectedIds: number[];
    stageRef: React.RefObject<any>;
    transformerRef: React.RefObject<any>;
    indexBlueTool: number;
    edit: boolean;
    isCopying: BlueTool[] | undefined;
    isCopyingOriginal: BlueTool[] | undefined;
    statusBlueTool: boolean;
    statusSaveBlueTool: boolean;
    dataKeepBlueTool: BlueTool[];
    setBlueTools: (blueTool: BlueTool[]) => void;
    setOriginalBlueTools: (blueTool: BlueTool[]) => void;
    setImageBlueTool: (imageBlueTool: ImageBlueTool) => void;
    setTagsBlueTools: (tags: Tag[]) => void;
    setSelectedTag: (selectedTag: number | undefined) => void;
    setIsDrawing: (isDrawing: boolean) => void;
    setIsDrawingMode: (isDrawingMode: boolean) => void;
    setStartPos: (startPos: { x: number; y: number }) => void;
    setZoom: (zoom: number) => void;
    setSelectedIds: (selectedIds: number[]) => void;
    setStageRef: (stageRef: React.RefObject<any>) => void;
    setTransformerRef: (transformerRef: React.RefObject<any>) => void;
    setIndexBlueTool: (indexBlueTool: number) => void;
    setEdit: (edit: boolean) => void;
    setIsCopying: (isCopying: BlueTool[] | undefined) => void;
    setIsCopyingOriginal: (isCopyingOriginal: BlueTool[] | undefined) => void;
    setStatusBlueTool: (statusBlueTool: boolean) => void;
    setStatusSaveBlueTool: (statusSaveBlueTool: boolean) => void;
    setDataKeepBlueTool: (dataKeepBlueTool: BlueTool[]) => void;
}

export const useBlueToolStore = create<BlueToolStoreState>()((set) => ({
    blueTool: [],
    originalBlueTools: [],
    imageBlueTool: { width: 0, height: 0, x: 0, y: 0 },
    tagsBlueTools: [],
    selectedTag: undefined,
    isDrawing: false,
    isDrawingMode: true,
    startPos: { x: 0, y: 0 },
    zoom: 1,
    selectedIds: [],
    stageRef: { current: null },
    transformerRef: { current: null },
    indexBlueTool: 0,
    edit: false,
    isCopying: undefined,
    isCopyingOriginal: undefined,
    statusBlueTool: false,
    statusSaveBlueTool: false,
    dataKeepBlueTool: [],
    setBlueTools: (blueTool) => set({ blueTool }),
    setOriginalBlueTools: (blueTool) => set({ originalBlueTools: blueTool }),
    setImageBlueTool: (imageBlueTool) => set({ imageBlueTool }),
    setTagsBlueTools: (tags) => set({ tagsBlueTools: tags }),
    setSelectedTag: (selectedTag) => set({ selectedTag }),
    setIsDrawing: (isDrawing) => set({ isDrawing }),
    setIsDrawingMode: (isDrawingMode) => set({ isDrawingMode }),
    setStartPos: (startPos) => set({ startPos }),
    setZoom: (zoom) => set({ zoom }),
    setSelectedIds: (selectedIds) => set({ selectedIds }),
    setStageRef: (stageRef) => set({ stageRef }),
    setTransformerRef: (transformerRef) => set({ transformerRef }),
    setIndexBlueTool: (indexBlueTool) => set({ indexBlueTool }),
    setEdit: (edit) => set({ edit }),
    setIsCopying: (isCopying) => set({ isCopying }),
    setIsCopyingOriginal: (isCopyingOriginal) => set({ isCopyingOriginal }),
    setStatusBlueTool: (statusBlueTool) => set({ statusBlueTool }),
    setStatusSaveBlueTool: (statusSaveBlueTool) => set({ statusSaveBlueTool }),
    setDataKeepBlueTool: (dataKeepBlueTool) => set({ dataKeepBlueTool }),
}));
export type { BlueTool, Tag };
