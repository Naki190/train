import { create } from "zustand";
import { Tag } from "./annotation-store";
// Type Definitions
interface Point {
    x: number;
    y: number;
}

interface RedTool {
    id: string | undefined;
    points: Point[];
    tag: Tag;
}

interface ImageSize {
    width: number;
    height: number;
}
interface CopyRedTool {
    polygon: RedTool;
    originalRedTool: RedTool;
}
interface HistoryState {
    redtools: RedTool[];
    originalRedTools: RedTool[];
    action: string;
    timestamp: number;
}
interface ImageProps {
    width: number;
    height: number;
    x: number;
    y: number;
}
// Zustand Store State Interface
interface RedToolStoreState {
    // State Variables
    redtools: RedTool[];
    originalRedTools: RedTool[];
    newRedToolPoints: Point[];
    isCircleVisible: boolean;
    imageRedTool: ImageProps;
    listSelectedRedToolIndex: Set<number>;
    selectedRedToolIndex: number | null;
    isPasteRedTool: RedTool[];
    selectedTagIndex: number | null;
    tags: Tag[];
    copyRedToolState: CopyRedTool[];
    statusMoveRedTool: boolean;
    handleStrlKey: boolean;
    statusRedTool: boolean;
    statusSaveRedTool: boolean;
    dataKeepRedTool: RedTool[];
    // State Updater Methods
    setRedTools: (redtools: RedTool[]) => void;
    setOriginalRedTools: (originalRedTools: RedTool[]) => void;
    setNewRedToolPoints: (newRedToolPoints: Point[]) => void;
    setIsCircleVisible: (isCircleVisible: boolean) => void;
    setImageRedTool: (imageRedTool: ImageProps) => void;
    setListSelectedRedToolIndex: (
        listSelectedRedToolIndex: Set<number>
    ) => void;
    setSelectedRedToolIndex: (selectedRedToolIndex: number | null) => void;
    setIsPasteRedTool: (isPasteRedTool: RedTool[]) => void;
    setSelectedTagIndex: (selectedTagIndex: number | null) => void;
    setTags: (tags: Tag[]) => void;
    setCopyRedToolState: (copyRedToolState: CopyRedTool[]) => void;
    setStatusMoveRedTool: (statusMoveRedTool: boolean) => void;
    setHandleStrlKey: (handleStrlKey: boolean) => void;
    setStatusRedTool: (statusRedTool: boolean) => void;
    setStatusSaveRedTool: (statusSaveRedTool: boolean) => void;
    setDataKeepRedTool: (dataRedTool: RedTool[]) => void;
}

// Zustand Store Implementation
export const useRedToolStore = create<RedToolStoreState>()((set) => ({
    // Initial State
    redtools: [],
    originalRedTools: [],
    newRedToolPoints: [],
    isCircleVisible: false,
    imageRedTool: { width: 0, height: 0, x: 0, y: 0 },
    listSelectedRedToolIndex: new Set(),
    selectedRedToolIndex: null,
    isPasteRedTool: [],
    selectedTagIndex: null,
    tags: [],
    copyRedToolState: [],
    statusMoveRedTool: false,
    handleStrlKey: false,
    statusRedTool: false,
    statusSaveRedTool: false,
    dataKeepRedTool: [],
    // Setter Methods
    setRedTools: (redtools) => set({ redtools }),
    setOriginalRedTools: (originalRedTools) => set({ originalRedTools }),
    setNewRedToolPoints: (newRedToolPoints) => set({ newRedToolPoints }),
    setIsCircleVisible: (isCircleVisible) => set({ isCircleVisible }),
    setImageRedTool: (imageRedTool) => set({ imageRedTool }),
    setListSelectedRedToolIndex: (listSelectedRedToolIndex) =>
        set({ listSelectedRedToolIndex }),
    setSelectedRedToolIndex: (selectedRedToolIndex) =>
        set({ selectedRedToolIndex }),
    setIsPasteRedTool: (isPasteRedTool) => set({ isPasteRedTool }),
    setSelectedTagIndex: (selectedTagIndex) => set({ selectedTagIndex }),
    setTags: (tags) => set({ tags }),
    setCopyRedToolState: (copyRedToolState) => set({ copyRedToolState }),
    setStatusMoveRedTool: (statusMoveRedTool) => set({ statusMoveRedTool }),
    setHandleStrlKey: (handleStrlKey) => set({ handleStrlKey }),
    setStatusRedTool: (statusRedTool) => set({ statusRedTool }),
    setStatusSaveRedTool: (statusSaveRedTool) => set({ statusSaveRedTool }),
    setDataKeepRedTool: (dataKeepRedTool) => set({ dataKeepRedTool }),
}));

// Export Types for Reuse
export type {
    RedTool,
    Tag,
    Point,
    ImageSize,
    CopyRedTool,
    HistoryState,
    ImageProps,
};
