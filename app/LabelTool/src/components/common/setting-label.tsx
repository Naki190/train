import { Label } from "@radix-ui/react-dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "../../hooks/use-toast";
import { useSettingStore } from "../store/setting-store";
import { v4 as uuidv4 } from 'uuid';
import { loadTagsToolLabel } from "../utils/function-annotion";
import { useRedToolStore } from "../store/redtool-store";
import { useBlueToolStore } from "../store/bluetool-store";
import { useGreenToolStore } from "../store/greentool-store";
import { useKeyStore } from "../store/key-store";
import { updateDatasetLabel } from "../services/dataset-service";
import { useAnnotationStore } from "../store/annotation-store";
import { fetchDataAnnotation } from "../services/annotion-service";
import { useSegStore } from "../store/seg-store";
const SettingLabel = ({ showSettings, setShowSettings }: { showSettings: boolean, setShowSettings: (show: boolean) => void }) => {
    const { toast } = useToast();
    const [currentLabel, setCurrentLabel] = useState("");
    const [currentColor, setCurrentColor] = useState("#000000");
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const { datasetId, datasetName, datasetType, datasetDescription, setDatasetName, datasetLabel } = useSettingStore();
    const [customLabel, setCustomLabel] = useState(datasetLabel);
    const { redtools, originalRedTools, setRedTools, setOriginalRedTools, setTags } = useRedToolStore();
    const { blueTool, originalBlueTools, setBlueTools, setOriginalBlueTools, setTagsBlueTools } = useBlueToolStore();
    const { greentools, setTagGreenTools, setGreenTools } = useGreenToolStore();
    const { setTagsSegTool } = useSegStore();
    const [checkDelete, setCheckDelete] = useState(false);
    const { setData } = useAnnotationStore();
    const { setKey } = useKeyStore();
    useEffect(() => {
        const label = datasetLabel.map((label: any) => ({
            label_name: label.name,
            label_color: label.color,
            label_id: label.id
        }))
        setCustomLabel(label)
    }, [datasetLabel])


    const handleAddLabel = () => {
        let checkLabel;
        if (editingIndex !== null) {
            checkLabel = customLabel.find(label => label.label_name === currentLabel && label.label_name !== customLabel[editingIndex].label_name);
        }
        else {
            checkLabel = customLabel.find(label => label.label_name === currentLabel);
        }
        if (editingIndex !== null && currentLabel !== "" && currentColor !== "" && !checkLabel) {
            const updatedLabels = customLabel.map((label, index) =>
                index === editingIndex
                    ? { label_name: currentLabel, label_color: currentColor, label_id: label.label_id }
                    : label
            );
            setCustomLabel(updatedLabels);
            setEditingIndex(null);
            toast({
                title: "Label updated successfully",
                description: "Label updated successfully",
                variant: "success",
            });
        } else if (currentLabel !== "" && currentColor !== "" && !checkLabel) {
            setCustomLabel([...customLabel, { label_name: currentLabel, label_color: currentColor, label_id: uuidv4() }]);
            toast({
                title: "Label added successfully",
                description: "Label added successfully",
                variant: "success",
            });
        }
        else {
            setEditingIndex(null);
            toast({
                title: "Label not submitted",
                description: "Label not submitted",
                variant: "destructive",
            });
        }
        setCurrentLabel("");
        setCurrentColor("#000000");
    };
    const handleSaveSettings = async () => {
        loadTagsToolLabel(
            datasetType,
            customLabel,
            greentools,
            setGreenTools,
            redtools,
            originalRedTools,
            blueTool,
            originalBlueTools,
            setRedTools,
            setOriginalRedTools,
            setBlueTools,
            setOriginalBlueTools,
            setTags,
            setTagsBlueTools,
            setTagGreenTools,
            setTagsSegTool
        )
        const label = customLabel.map((label: any) => ({
            id: label.label_id,
            name: label.label_name,
            color: label.label_color
        }))
        await updateDatasetLabel(datasetId, label)
        if (checkDelete) {
            setCheckDelete(false);
            const result = await fetchDataAnnotation(datasetId as string);
            setData(result as any[]);
        }
        toast({
            title: "Settings saved successfully",
            description: "Settings saved successfully",
            variant: "success",
        });

    }

    const handleChangeLabel = (e: any) => {
        if (e.target.value === "") {
            setEditingIndex(null);
        }
        setCurrentLabel(e.target.value)
    }
    const handleEdit = (id: string) => {
        const index = customLabel.findIndex(label => label.label_id === id);
        setEditingIndex(index);
        setCurrentLabel(customLabel[index].label_name);
        setCurrentColor(customLabel[index].label_color);

    };

    const handleDelete = (id: string) => {
        const updatedLabels = customLabel.filter((label) => label.label_id !== id);
        setCurrentLabel("")
        setCurrentColor("#000000")
        setEditingIndex(null)
        setCustomLabel(updatedLabels);
        setCheckDelete(true);
    };
    const handleClose = () => {
        setCurrentLabel("")
        setCurrentColor("#000000")
        setEditingIndex(null)
        setCustomLabel([])
        setShowSettings(false)
        setKey(true)
    }
    return (
        <Dialog open={showSettings} onOpenChange={handleClose}>
            <DialogContent className="w-full max-w-screen-md bg-white rounded-lg shadow-lg h-[90vh] max-h-[90vh] overflow-hidden">
                <DialogHeader className="border-b">
                    <DialogTitle className="text-3xl font-bold text-blue-500">Project Setting</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-4 pb-2">
                    <div className="space-y-2">
                        <Label className="text-l font-medium text-gray-700">Project Name</Label>
                        <Input
                            type="text"
                            disabled
                            value={datasetName}
                            placeholder="Dataset Name"
                            onChange={(e) => setDatasetName(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label className="text-l font-medium text-gray-700">Dataset Type</Label>
                        <Input
                            value={datasetType}
                            type="text"
                            disabled
                            placeholder="Dataset Type"
                            className="w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-md"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label className="text-l font-medium text-gray-700">Description</Label>
                        <Input
                            value={datasetDescription}
                            type="text"
                            disabled
                            placeholder="Description"
                            className="w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-md"
                        />
                    </div>

                    <div className="space-y-4">
                        <Label className="text-l font-medium text-gray-700">
                            {editingIndex !== null ? "Edit Label" : "Add Labels with Color"}
                        </Label>
                        <div className="flex items-center gap-4">
                            <Input
                                type="text"
                                placeholder="Enter Label"
                                value={currentLabel}
                                onChange={handleChangeLabel}
                                className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                            />
                            <Input
                                type="color"
                                value={currentColor}
                                onChange={(e) => setCurrentColor(e.target.value)}
                                className="w-16 h-10 p-1 border border-gray-300 rounded-md cursor-pointer"
                            />
                            <Button
                                onClick={handleAddLabel}
                                className="min-w-[100px] bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md transition-colors"
                            >
                                {editingIndex !== null ? "Update" : "Add"}
                            </Button>
                        </div>
                    </div>

                    {customLabel.length > 0 ? (
                        <div className="space-y-4">
                            <h3 className="text-lg font-semibold text-gray-800">Labels:</h3>
                            <ul className="space-y-3 h-[22vh] max-h-[22vh] overflow-y-auto pr-2">
                                {customLabel.map((label, index) => (
                                    <li
                                        onClick={() => handleEdit(label.label_id)}
                                        key={index}
                                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                                    >
                                        <div
                                            className="flex items-center gap-3"
                                        >
                                            <span
                                                className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                                                style={{
                                                    backgroundColor: label.label_color,
                                                }}
                                            ></span>
                                            <span className="text-gray-700 hover:text-blue-500 cursor-pointer">
                                                {label.label_name}
                                            </span>
                                        </div>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDelete(label.label_id);
                                            }}
                                            className="text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full p-2 transition-colors"
                                        >
                                            <Trash2 className="w-5 h-5" />
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center h-[22vh] max-h-[22vh]">
                            <p className="text-gray-500">No labels added</p>
                        </div>
                    )}

                    <Button
                        onClick={handleSaveSettings}
                        className="w-full bg-green-500 hover:bg-green-600 text-white py-2 rounded-md transition-colors mt-4"
                    >
                        Save Changes
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
export default SettingLabel;