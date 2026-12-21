import { create } from "zustand";

interface SettingStoreState {
    datasetId: string;
    datasetName: string;
    datasetType: string;
    datasetDescription: string;
    datasetLabel: any[];
    choiceProject: string;
    choiceToolsName: string;
    checkEvenFilter: string;
    checkAnnotated: boolean;
    toolName: string;
    checkApplied: boolean;
    filters: { field: string; operator: string; value: string ,condition: string}[];
    setDatasetId: (datasetId: string) => void;
    setDatasetName: (datasetName: string) => void;
    setDatasetType: (datasetType: string) => void;
    setDatasetDescription: (datasetDescription: string) => void;
    setDatasetLabel: (datasetLabel: any[]) => void;
    setChoiceProject: (choiceProject: string) => void;
    setChoiceToolsName: (choiceToolsName: string) => void;
    setCheckEvenFilter: (checkEvenFilter: string) => void;
    setCheckAnnotated: (checkAnnotated: boolean) => void;
    setToolName: (toolName: string) => void;
    setFilters: (filters: any[]) => void;
    setCheckApplied: (checkApplied: boolean) => void;
}

export const useSettingStore = create<SettingStoreState>()((set) => ({
    datasetName: "",
    datasetType: "",
    datasetDescription: "",
    datasetLabel: [],
    datasetId: "",
    choiceProject: "",
    choiceToolsName: "",
    checkEvenFilter: "",
    checkAnnotated: false,
    toolName: "",
    checkApplied: false,
    filters: [{ field: '', operator: '', value: '', condition: '' }],
    setDatasetId: (datasetId) => set({ datasetId }),
    setDatasetName: (datasetName) => set({ datasetName }),
    setDatasetType: (datasetType) => set({ datasetType }),
    setDatasetDescription: (datasetDescription) => set({ datasetDescription }),
    setDatasetLabel: (datasetLabel) => set({ datasetLabel }),
    setChoiceProject: (choiceProject) => set({ choiceProject }),
    setChoiceToolsName: (choiceToolsName) => set({ choiceToolsName }),
    setCheckEvenFilter: (checkEvenFilter) => set({ checkEvenFilter }),
    setCheckAnnotated: (checkAnnotated) => set({ checkAnnotated }),
    setToolName: (toolName) => set({ toolName }),
    setFilters: (filters) => set({ filters }),
    setCheckApplied: (checkApplied) => set({ checkApplied }),
}));
