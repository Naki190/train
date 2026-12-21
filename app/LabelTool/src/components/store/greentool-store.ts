import { create } from "zustand";
import { Tag } from "./annotation-store";
import { ImageSize } from "./redtool-store";
interface GreenTool {
    tag: Tag;
    key: number;
}

interface GreenToolStore {
    greentools: GreenTool[];
    tagGreenTools: Tag[];
    imageSize: ImageSize;
    statusGreenTool: boolean;
    statusSaveGreenTool: boolean;
    setGreenTools: (greentools: GreenTool[]) => void;
    setTagGreenTools: (tagGreenTools: Tag[]) => void;
    setImageSize: (imageSize: ImageSize) => void;
    setStatusGreenTool: (statusGreenTool: boolean) => void;
    setStatusSaveGreenTool: (statusSaveGreenTool: boolean) => void;
}

export const useGreenToolStore = create<GreenToolStore>()((set) => ({
    greentools: [],
    tagGreenTools: [],
    imageSize: { width: 0, height: 0 },
    statusGreenTool: false,
    statusSaveGreenTool: false,
    setGreenTools: (greentools) => set({ greentools }),
    setTagGreenTools: (tagGreenTools) => set({ tagGreenTools }),
    setImageSize: (imageSize) => set({ imageSize }),
    setStatusGreenTool: (statusGreenTool) => set({ statusGreenTool }),
    setStatusSaveGreenTool: (statusSaveGreenTool) =>
        set({ statusSaveGreenTool }),
}));
