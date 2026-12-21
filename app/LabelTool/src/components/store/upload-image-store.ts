import { create } from "zustand";

interface UploadImageStore {
    dataFull: File[];
    setDataFull: (data: File[]) => void;
}
export const useUploadImageStore = create<UploadImageStore>()((set) => ({
    dataFull: [],
    setDataFull: (data) => set({ dataFull: data }),
}));
