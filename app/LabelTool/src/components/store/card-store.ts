import { create } from "zustand";

interface DataStoreState {
    dataId: string | undefined;
    dataName: string | undefined;
    dataDescription: string | undefined;
    projectName: string | undefined;
    dataType: string | undefined;
    dataImage: string | undefined;
    dataCreatedAt: Date | undefined;
    dataColor: string | undefined;
}
interface CardStoreActions {
    dataDetails: DataStoreState[];
    dataSets: DataStoreState[];
    showDetailDataset: boolean;
    isDrawerVisible: boolean;
    setIsDrawerVisible: (isDrawerVisible: boolean) => void;
    setShowDetailDataset: (showDetailDataset: boolean) => void;
    setDataDetails: (dataDetails: DataStoreState[]) => void;
    setDataSets: (dataSets: DataStoreState[]) => void;
}
export const useCardStore = create<CardStoreActions>()((set) => ({
    dataDetails: [],
    dataSets: [],
    showDetailDataset: false,
    isDrawerVisible: false,
    setIsDrawerVisible: (isDrawerVisible: boolean) => set({ isDrawerVisible }),
    setShowDetailDataset: (showDetailDataset: boolean) =>
        set({ showDetailDataset }),
    setDataDetails: (dataDetails: DataStoreState[]) => set({ dataDetails }),
    setDataSets: (dataSets: DataStoreState[]) => set({ dataSets }),
}));
export type { DataStoreState };
