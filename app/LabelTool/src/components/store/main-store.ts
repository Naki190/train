import { create } from "zustand";
interface MainStoreState {
    containerSize: { width: number; height: number };
    typeDataset: any;
    checkNewLabel: boolean;
    dataPage: any[];
    labelObject: any[];
    handleKeyDownBool: any[];
    nextAnnotationId: any;
    toolName: string;
    setLabelObject: (labelObject: any[]) => void;
    setDataPage: (dataPage: any[]) => void;
    setCheckNewLabel: (checkNewLabel: boolean) => void;
    setContainerSize: (containerSize: {
        width: number;
        height: number;
    }) => void;
    setTypeDataset: (typeDataset: any) => void;
    setHandleKeyDownBool: (handleKeyDownBool: any[]) => void;
    setNextAnnotationId: (nextAnnotationId: any) => void;
    setToolName: (toolName: string) => void;
}

export const useMainStore = create<MainStoreState>()((set) => ({
    containerSize: { width: 0, height: 0 },
    typeDataset: null,
    checkNewLabel: true,
    dataPage: [],
    labelObject: [],
    handleKeyDownBool: [],
    nextAnnotationId: null,
    toolName: "",
    setLabelObject: (labelObject) => set({ labelObject }),
    setDataPage: (dataPage) => set({ dataPage }),
    setCheckNewLabel: (checkNewLabel) => set({ checkNewLabel }),
    setContainerSize: (containerSize) => set({ containerSize }),
    setTypeDataset: (typeDataset) => set({ typeDataset }),
    setHandleKeyDownBool: (handleKeyDownBool) => set({ handleKeyDownBool }),
    setNextAnnotationId: (nextAnnotationId) => set({ nextAnnotationId }),
    setToolName: (toolName) => set({ toolName }),
}));
