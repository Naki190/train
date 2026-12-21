import React, { useEffect, useState } from 'react';
import { Label } from "../ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Checkbox } from "../ui/checkbox";
import { Textarea } from "../ui/textarea";
import { createProject, loadProjectNames } from '../services/dataset-service';
import Swal from 'sweetalert2';
import { Atom } from 'react-loading-indicators';
import { DataStoreState, useCardStore } from '../store/card-store';
import Api from '../../hooks/api';
import { useSettingStore } from '../store/setting-store';
export default function CreateDataset({
    showCreateDataset,
    setShowCreateDataset
}: {
    showCreateDataset: boolean;
    setShowCreateDataset: (showCreateDataset: boolean) => void;
}) {
    const [projectNames, setProjectNames] = useState([]);
    const { setIsDrawerVisible } = useCardStore();
    const [progress, setProgress] = useState(0);
    const { setDataSets } = useCardStore();
    const [isLoading, setIsLoading] = useState(false);
    const { choiceProject, choiceToolsName } = useSettingStore();
    const [formData, setFormData] = useState({
        datasetName: '',
        projectName: '',
        projectImage: null,
        datasetFile: null,
        datasetType: '',
        completeAllTasks: false,
        description: ''
    });

    const [errors, setErrors] = useState({
        datasetName: '',
        projectName: '',
        projectImage: '',
        description: '',
        datasetType: ''
    });

    const handleChange = (field: string, value: any) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
        if (errors[field as keyof typeof errors]) {
            setErrors(prev => ({
                ...prev,
                [field]: ''
            }));
        }
    };
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, field: string) => {
        const file = e.target.files?.[0];
        if (file) {
            setFormData(prev => ({
                ...prev,
                [field]: file
            }));
            setErrors(prev => ({
                ...prev,
                [field]: ''
            }));
        }
    };
    const validateForm = () => {
        const newErrors = {
            datasetName: '',
            projectName: '',
            projectImage: '',
            description: '',
            datasetType: ''
        };

        if (!formData.datasetName.trim()) {
            newErrors.datasetName = 'Dataset name is required';
        }

        if (!formData.projectName) {
            newErrors.projectName = 'Project name is required';
        }

        if (!formData.datasetType) {
            newErrors.datasetType = 'Dataset type is required';
        }

        setErrors(newErrors);
        return !Object.values(newErrors).some(error => error !== '');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (validateForm()) {
            setIsLoading(true);
            const projectData = {
                project_name: formData.projectName,
                dataset_image: formData.projectImage,
                dataset_type: formData.datasetType,
                complete_all_tasks: formData.completeAllTasks,
                dataset_name: formData.datasetName,
                dataset_file: formData.datasetFile,
                dataset_description: formData.description
            };
            try {
                const response = await createProject(projectData, setProgress);
                if (response.code === 200) {
                    Swal.fire({
                        title: 'Success',
                        text: 'Project created successfully',
                        icon: 'success',
                        showConfirmButton: false,
                        timer: 1000
                    });
                    setIsLoading(false);
                    setShowCreateDataset(false);
                    setIsDrawerVisible(true);
                }
                else {
                    Swal.fire({
                        title: 'Error',
                        text: 'Failed to create project',
                        icon: 'error',
                        showConfirmButton: false,
                        timer: 1000
                    });
                    setIsLoading(false);
                }

            } catch (error) {
                console.error('Error:', error);
                Swal.fire({
                    title: 'Error',
                    text: 'Failed to create project',
                    icon: 'error',
                    showConfirmButton: false,
                    timer: 1000
                });
                setIsLoading(false);
            }
        }
    };
    useEffect(() => {
        setFormData({
            datasetName: '',
            projectName: '',
            projectImage: null,
            datasetFile: null,
            datasetType: '',
            completeAllTasks: false,
            description: ''
        });
        setErrors({
            datasetName: '',
            projectName: '',
            projectImage: '',
            description: '',
            datasetType: ''
        });
    }, [showCreateDataset]);

    useEffect(() => {
        loadProjectNames().then((res) => {
            if (res.data.project_names.length > 0) {
                setProjectNames(res.data.project_names);
            }
        });
    }, []);
    useEffect(() => {
        const fetchData = async () => {
            setDataSets([]);
            const colors = {
                red: "bg-red-300",
                blue: "bg-blue-300",
                green: "bg-green-300",
                seg: "bg-orange-300"
            };
            const newDataActions: DataStoreState[] = [];
            const api = new Api();
            const convert_dataset_type = (dataset_type: string) => {
                switch (dataset_type) {
                    case "seg":
                        return "RedTool";
                    case "blue":
                        return "BlueTool";
                    case "green":
                        return "GreenTool";
                    case "red":
                        return "SegTool";
                    default:
                        return "AllTools";
                }
            };
            const result = await api.getDatasets();
            for (const dataset of result.data) {
                if (
                    (choiceProject === dataset.project_name &&
                        convert_dataset_type(dataset.dataset_type) === choiceToolsName) ||
                    ((choiceProject === "All Projects" || choiceProject === "") &&
                        convert_dataset_type(dataset.dataset_type) === choiceToolsName) ||
                    (choiceProject === dataset.project_name &&
                        (choiceToolsName === "All Tools" || choiceToolsName === "")) ||
                    ((choiceProject === "All Projects" || choiceProject === "") && (choiceToolsName === "All Tools" || choiceToolsName === ""))
                ) {
                    const newData: DataStoreState = {
                        dataId: dataset.dataset_id,
                        dataName: dataset.dataset_name,
                        projectName: dataset.project_name,
                        dataDescription: dataset.dataset_description,
                        dataType: dataset.dataset_type,
                        dataImage: api.api_url + dataset.dataset_image_path,
                        dataCreatedAt: dataset.created_at,
                        dataColor: colors[dataset.dataset_type as keyof typeof colors],
                    };
                    newDataActions.push(newData);
                }
            }
            setDataSets(newDataActions);
        };
        fetchData();
    }, [showCreateDataset]);

    return (
        <Dialog
            open={showCreateDataset}
            onOpenChange={setShowCreateDataset}
        >
            <DialogContent className="w-full max-w-screen-2xl bg-white dark:bg-gray-800 rounded-lg shadow-lg max-h-screen-lg overflow-hidden">
                <DialogHeader className="border-b dark:border-gray-700 p-6">
                    <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                        Create Dataset
                    </DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="flex flex-col gap-6 overflow-y-auto p-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                            <Label className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                Dataset Name*
                            </Label>
                            <Input
                                type="text"
                                placeholder="Enter dataset name"
                                className={`w-full transition-all duration-200 ease-in-out focus:ring-2 focus:ring-blue-500 ${errors.datasetName ? 'border-red-500' : ''
                                    }`}
                                value={formData.datasetName}
                                onChange={(e) => handleChange('datasetName', e.target.value)}
                            />
                            {errors.datasetName && (
                                <p className="text-red-500 text-xs mt-1">{errors.datasetName}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                Project Name*
                            </Label>
                            <Select value={formData.projectName} onValueChange={(value: any) => handleChange('projectName', value)}>
                                <SelectTrigger className={`w-full transition-all duration-200 ease-in-out hover:border-blue-400 ${errors.projectName ? 'border-red-500' : ''
                                    }`}>
                                    <SelectValue placeholder="Select Project Name" />
                                </SelectTrigger>
                                <SelectContent>
                                    {projectNames.map((projectName: string, index: number) => (
                                        <SelectItem key={index} value={projectName}>{projectName}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.projectName && (
                                <p className="text-red-500 text-xs mt-1">{errors.projectName}</p>
                            )}
                            <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                                Choose the type of project to process
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                Project Image
                            </Label>
                            <Input
                                id="datasetImage"
                                type="file"
                                accept=".png, .jpg, .jpeg"
                                className={`w-full cursor-pointer py-0 px-0 file:mr-4 file:py-2 file:px-4 file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 ${errors.projectImage ? 'border-red-500' : ''
                                    }`}
                                onChange={(e) => handleFileChange(e, 'projectImage')}
                            />
                            {errors.projectImage && (
                                <p className="text-red-500 text-xs mt-1">{errors.projectImage}</p>
                            )}
                            <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                                Upload a PNG, JPG, or JPEG file
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                            <Label className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                File Upload
                            </Label>
                            <Input
                                id="datasetFile"
                                type="file"
                                accept=".zip"
                                className="w-full cursor-pointer py-0 px-0 file:mr-4 file:py-2 file:px-4 file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                onChange={(e) => handleFileChange(e, 'datasetFile')}
                            />
                            <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                                Upload a ZIP file containing your dataset
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                Dataset Type*
                            </Label>
                            <Select value={formData.datasetType} onValueChange={(value: any) => handleChange('datasetType', value)}>
                                <SelectTrigger className={`w-full transition-all duration-200 ease-in-out hover:border-blue-400 ${errors.datasetType ? 'border-red-500' : ''
                                    }`}>
                                    <SelectValue placeholder="Select Dataset Type" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="raw">Raw Dataset</SelectItem>
                                    <SelectItem value="green">Green Dataset</SelectItem>
                                    <SelectItem value="blue">Blue Dataset</SelectItem>
                                    <SelectItem value="seg">Seg Dataset</SelectItem>
                                    <SelectItem value="red">Red Dataset</SelectItem>
                                </SelectContent>
                            </Select>
                            {errors.datasetType && (
                                <p className="text-red-500 text-xs mt-1">{errors.datasetType}</p>
                            )}
                            <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                                Choose the type of dataset to process
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                Label Dataset
                            </Label>
                            <div className="flex items-center space-x-2 p-2 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200">
                                <Checkbox
                                    id="completeAllTasks"
                                    className="text-blue-500"
                                    checked={formData.completeAllTasks}
                                    onCheckedChange={(checked) => handleChange('completeAllTasks', checked)}
                                />
                                <label
                                    htmlFor="completeAllTasks"
                                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                                >
                                    Complete All Tasks
                                </label>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                                Enable to process all tasks automatically
                            </p>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label className="text-sm font-medium text-gray-700 dark:text-gray-200">
                            Dataset Description
                        </Label>
                        <Textarea
                            id="datasetDescription"
                            placeholder="Describe your dataset..."
                            className={`min-h-[100px] transition-all duration-200 ease-in-out focus:ring-2 focus:ring-blue-500 ${errors.description ? 'border-red-500' : ''
                                }`}
                            value={formData.description}
                            onChange={(e) => handleChange('description', e.target.value)}
                        />
                        {errors.description && (
                            <p className="text-red-500 text-xs mt-1">{errors.description}</p>
                        )}
                    </div>

                    <Button
                        type="submit"
                        className="w-full md:w-auto md:self-end bg-blue-600 hover:bg-blue-700 text-white transform transition-all duration-200 ease-in-out hover:scale-105 active:scale-95 shadow-md hover:shadow-lg rounded-md px-6 py-2"
                    >
                        Register Dataset
                    </Button>
                </form>
            </DialogContent>
            {(progress > 0 && progress < 100) && (
                <div className="flex justify-center items-center h-screen z-9999 absolute top-0 left-0 w-full bg-opacity-60 bg-slate-100">
                    <div className="flex flex-col justify-center items-center">
                        <Atom color="#32cd32" size="medium" text={`${progress}%`} textColor="#32cd32" />
                    </div>
                </div>
            )}
            {isLoading && (
                <div className="flex justify-center items-center h-screen z-9999 absolute top-0 left-0 w-full bg-opacity-60 bg-slate-100">
                    <div className="flex flex-col justify-center items-center">
                        <Atom color="#32cd32" size="medium" text={`${progress}%`} textColor="#32cd32" />
                    </div>
                </div>
            )}
        </Dialog>
    );
}