import { create } from "zustand";
import { Tag } from "./annotation-store";

export interface Mask {
  x: number;
  y: number;
  width: number;
  height: number;
  id: string;
  strokeId?: string;
  mode: 'draw' | 'erase';
  tag: Tag;
}

export type SegToolMode = 'None' | 'draw' | 'erase' | 'wand';

interface SegStore {
  selectedTag: number;
  selectedMaskId: string | null;
  masks: Mask[];
  originalMasks: Mask[];
  history: Mask[][];
  historyStep: number;
  canDraw: boolean;
  imageSegTool: {
    width: number;
    height: number;
    x: number;
    y: number;
  };
  zoom: number;
  stagePos: {
    x: number;
    y: number;
  };
  maskSize: number;
  stabilizerEnabled: boolean;
  showSettings: boolean;
  tagsSegTool: Tag[];
  mode: SegToolMode;
  statusSaveSegTool: boolean;
  setSelectedTag: (selectedTag: number) => void;
  setSelectedMaskId: (selectedMaskId: string | null) => void;
  setMasks: (masks: Mask[]) => void;
  setOriginalMasks: (originalMasks: Mask[]) => void;
  setHistory: (history: Mask[][]) => void;
  setHistoryStep: (historyStep: number) => void;
  setCanDraw: (canDraw: boolean) => void;
  setImageSegTool: (imageSegTool: { width: number; height: number; x: number; y: number }) => void;
  setZoom: (zoom: number) => void;
  setStagePos: (stagePos: { x: number; y: number }) => void;
  setMaskSize: (maskSize: number) => void;
  setStabilizerEnabled: (stabilizerEnabled: boolean) => void;
  setShowSettings: (showSettings: boolean) => void;
  setMode: (mode: SegToolMode) => void;
  setTagsSegTool: (tags: Tag[]) => void;
  setStatusSaveSegTool: (statusSaveSegTool: boolean) => void;
}

export const useSegStore = create<SegStore>()((set) => ({
  selectedTag: 0,
  selectedMaskId: null,
  masks: [],
  originalMasks: [],
  history: [],
  historyStep: 0,
  canDraw: false,
  imageSegTool: {
    width: 0,
    height: 0,
    x: 0,
    y: 0
  },
  zoom: 1,
  stagePos: {
    x: 0,
    y: 0
  },
  maskSize: 10,
  stabilizerEnabled: true,
  showSettings: false,
  tagsSegTool: [],
  mode: 'None',
  statusSaveSegTool: false,
  setSelectedTag: (selectedTag) => set({ selectedTag }),
  setSelectedMaskId: (selectedMaskId) => set({ selectedMaskId }),
  setMasks: (masks) => set({ masks }),
  setOriginalMasks: (originalMasks) => set({ originalMasks }),
  setHistory: (history) => set({ history }),
  setHistoryStep: (historyStep) => set({ historyStep }),
  setCanDraw: (canDraw) => set({ canDraw }),
  setImageSegTool: (imageSegTool) => set({ imageSegTool }),
  setZoom: (zoom) => set({ zoom }),
  setStagePos: (stagePos) => set({ stagePos }),
  setMaskSize: (maskSize) => set({ maskSize }),
  setStabilizerEnabled: (stabilizerEnabled) => set({ stabilizerEnabled }),
  setShowSettings: (showSettings) => set({ showSettings }),
  setMode: (mode) => set({ mode }),
  setTagsSegTool: (tags) => set({ tagsSegTool: tags }),
  setStatusSaveSegTool: (statusSaveSegTool) => set({ statusSaveSegTool })
}));
