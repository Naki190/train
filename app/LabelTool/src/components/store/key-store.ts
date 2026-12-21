import { create } from "zustand";

interface KeyStore {
    key: boolean;
    setKey: (key: boolean) => void;
}

export const useKeyStore = create<KeyStore>()((set) => ({
    key: true,
    setKey: (key) => set({ key }),
}));
