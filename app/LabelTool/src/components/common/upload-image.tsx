import React, { useState, useCallback, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import Swal from "sweetalert2";

const IMAGES_PER_LOAD = 100;

type UploadTab = 'images' | 'zip';

const InfiniteScrollImageUpload = ({
    showUploadImage,
    setShowUploadImage,
    onUpload,
}: {
    showUploadImage: boolean;
    setShowUploadImage: (show: boolean) => void;
    onUpload: (uploadData: { files: File[] }) => void;
}) => {
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [visibleImages, setVisibleImages] = useState<File[]>([]);
    const [loadedImageCount, setLoadedImageCount] = useState(IMAGES_PER_LOAD);
    const [uploadingFiles, setUploadingFiles] = useState<Set<string>>(new Set());
    const [isDragging, setIsDragging] = useState(false);
    const [activeTab, setActiveTab] = useState<UploadTab>('images');
    const observerRef = useRef<IntersectionObserver | null>(null);
    const loadMoreTriggerRef = useRef<HTMLDivElement | null>(null);
    const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});

    // Handle file selection
    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = event.target.files;
        if (files) {
            if (activeTab === 'images') {
                processImageFiles(Array.from(files));
            } else {
                processZipFile(Array.from(files));
            }
        }
    };

    const processImageFiles = (files: File[]) => {
        const validFiles = files.filter(file => {
            const validTypes = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
            const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
            return validTypes.includes(fileExtension);
        });

        if (validFiles.length !== files.length) {
            Swal.fire({
                title: 'Invalid Files',
                text: 'Some files were skipped as they are not supported image formats.',
                icon: 'warning',
                timer: 2000,
                showConfirmButton: false,
            });
        }

        setSelectedFiles((prev) => [...prev, ...validFiles]);
        setVisibleImages((prev) => [...prev, ...validFiles.slice(0, IMAGES_PER_LOAD)]);
        setLoadedImageCount(IMAGES_PER_LOAD);

        validFiles.forEach((file) => {
            simulateUpload(file);
        });
    };

    const processZipFile = (files: File[]) => {
        const validFiles = files.filter(file => {
            return file.name.toLowerCase().endsWith('.zip');
        });

        if (validFiles.length !== files.length) {
            Swal.fire({
                title: 'Invalid Files',
                text: 'Some files were skipped as they are not ZIP files.',
                icon: 'warning',
                timer: 2000,
                showConfirmButton: false,
            });
        }

        setSelectedFiles((prev) => [...prev, ...validFiles]);
        setVisibleImages((prev) => [...prev, ...validFiles.slice(0, IMAGES_PER_LOAD)]);
        setLoadedImageCount(IMAGES_PER_LOAD);

        validFiles.forEach((file) => {
            simulateUpload(file);
        });
    };

    const simulateUpload = useCallback((file: File) => {
        let progress = 0;
        const startTime = Date.now();
        const simulationDuration = 10; // Total upload simulation time (ms)

        const interval = setInterval(() => {
            const elapsedTime = Date.now() - startTime;
            progress = Math.min(
                100,
                Math.floor((elapsedTime / simulationDuration) * 100)
            );

            setUploadProgress((prev) => ({
                ...prev,
                [file.name]: progress,
            }));

            if (progress >= 100) {
                clearInterval(interval);
            }
        }, 50); // More frequent updates for smoother progress

        return () => clearInterval(interval); // Return cleanup function
    }, []);

    const loadMoreImages = useCallback(() => {
        const nextBatch = selectedFiles.slice(
            loadedImageCount,
            loadedImageCount + IMAGES_PER_LOAD
        );
        setVisibleImages((prev) => [...prev, ...nextBatch]);
        setLoadedImageCount((prev) => prev + IMAGES_PER_LOAD);
    }, [selectedFiles, loadedImageCount]);

    // Intersection Observer setup for infinite scroll
    useEffect(() => {
        if (!loadMoreTriggerRef.current) return;
        const observer = new IntersectionObserver(
            (entries) => {
                const first = entries[0];
                if (first.isIntersecting && loadedImageCount < selectedFiles.length) {
                    loadMoreImages();
                }
            },
            { threshold: 0.1 }
        );
        observerRef.current = observer;
        if (loadMoreTriggerRef.current) {
            observer.observe(loadMoreTriggerRef.current);
        }
        return () => {
            if (observerRef.current) {
                observerRef.current.disconnect();
            }
        };
    }, [loadMoreImages, selectedFiles.length, loadedImageCount]);

    // Drag and drop handlers
    const handleDragEnter = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);

        const files = Array.from(e.dataTransfer.files);
        if (activeTab === 'images') {
            processImageFiles(files);
        } else {
            processZipFile(files);
        }
    };

    // Handle uploading images
    const handleUpload = useCallback(() => {
        if (selectedFiles.length === 0) {
            alert("Please select images to upload.");
            return;
        }
        // Mark all selected files as uploading
        const uploadingFilesSet = new Set<string>(selectedFiles.map((file) => file.name));

        setUploadingFiles(uploadingFilesSet);
        const uploadData = {
            files: selectedFiles as File[],
        }
        onUpload(uploadData);

        // Simulate upload delay and reset states
        setTimeout(() => {
            setSelectedFiles([]);
            setVisibleImages([]);
            setUploadProgress({});
            setLoadedImageCount(IMAGES_PER_LOAD);
            setShowUploadImage(false);
            setUploadingFiles(new Set());
            Swal.fire({
                title: 'Success',
                text: "Images uploaded successfully",
                icon: 'success',
                timer: 1000,
                showConfirmButton: false,
            })
        }, 20);
        //

    }, [selectedFiles, onUpload, setShowUploadImage]);

    return (
        <Dialog
            open={showUploadImage}
            onOpenChange={(open) => {
                if (!open) {
                    setShowUploadImage(false);
                    setSelectedFiles([]);
                    setVisibleImages([]);
                    setUploadProgress({});
                    setLoadedImageCount(IMAGES_PER_LOAD);
                }
            }}
        >
            <DialogContent className="w-full max-w-screen-md" >
                <DialogHeader>
                    <DialogTitle className="text-lg font-bold uppercase">
                        Upload Files
                    </DialogTitle>
                </DialogHeader>

                {/* Tabs */}
                <div className="flex border-b mb-4">
                    <button
                        className={`px-4 py-2 font-medium ${activeTab === 'images'
                            ? 'border-b-2 border-blue-500 text-blue-600'
                            : 'text-gray-500 hover:text-gray-700'
                            }`}
                        onClick={() => setActiveTab('images')}
                    >
                        Images
                    </button>
                    <button
                        className={`px-4 py-2 font-medium ${activeTab === 'zip'
                            ? 'border-b-2 border-blue-500 text-blue-600'
                            : 'text-gray-500 hover:text-gray-700'
                            }`}
                        onClick={() => setActiveTab('zip')}
                    >
                        ZIP File
                    </button>
                </div>

                {/* File Input with Drag and Drop */}
                <div
                    className={`flex flex-col items-center justify-center h-full p-6 border-2 border-dashed rounded-lg transition-colors ${isDragging
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-300 bg-gray-50'
                        }`}
                    onDragEnter={handleDragEnter}
                    onDragLeave={handleDragLeave}
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                >
                    <Input
                        type="file"
                        accept={activeTab === 'images' ? ".jpg,.jpeg,.png,.gif,.webp" : ".zip"}
                        multiple={true}
                        onChange={handleFileChange}
                        className="hidden"
                        id="file-input"
                    />
                    <label
                        htmlFor="file-input"
                        className="flex flex-col items-center justify-center cursor-pointer text-blue-500 hover:text-blue-600 transition text-sm"
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-10 w-10 text-blue-400 mb-2"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 4v16m8-8H4"
                            />
                        </svg>
                        <span className="font-medium">
                            {isDragging
                                ? 'Drop files here'
                                : activeTab === 'images'
                                    ? 'Click to select or drag and drop images'
                                    : 'Click to select or drag and drop ZIP files'}
                        </span>
                    </label>
                </div>

                {/* Empty State Description */}
                {selectedFiles.length <= 0 && (
                    <div className="flex flex-col items-center justify-center mt-4 text-center text-gray-600">
                        <p className="text-sm font-medium">
                            No files selected. Please choose {activeTab === 'images' ? 'images' : 'ZIP files'} to upload.
                        </p>
                        <p className="text-xs text-gray-500 mt-2">
                            {activeTab === 'images' ? (
                                <>
                                    Supported formats: <span className="font-semibold">.jpg, .jpeg, .png, .gif, .webp</span>
                                    <br />
                                    You can select multiple images at once and upload them in bulk.
                                </>
                            ) : (
                                <>
                                    Supported format: <span className="font-semibold">.zip</span>
                                    <br />
                                    You can select multiple ZIP files at once and upload them in bulk.
                                </>
                            )}
                        </p>
                    </div>
                )}
                {/* Infinite Scroll Trigger */}
                {
                    loadedImageCount < selectedFiles.length && (
                        <div ref={loadMoreTriggerRef} className="h-10 flex items-center justify-center">
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-blue-500 border-solid"></div>
                            <span className="ml-2 text-sm text-gray-500">Loading more images...</span>
                        </div>
                    )
                }
                {uploadingFiles.size > 0 && loadedImageCount < selectedFiles.length && (
                    <div className="absolute top-0 left-0 w-full h-full bg-black opacity-50 flex justify-center items-center rounded">
                        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-white"></div>
                    </div>
                )}
                {/* Image Preview Grid with Infinite Scroll */}
                {selectedFiles.length > 0 && (
                    <div className="space-y-4">
                        <div
                            className="grid grid-row gap-4 max-h-[600px] overflow-y-auto"
                            style={{ scrollbarWidth: "thin" }}
                        >
                            {visibleImages.map((file, index) => (
                                <div key={`${file.name}-${index}`} className="relative group">

                                    {/* Show loading spinner for uploading files */}

                                    {/* <button
                                        onClick={() => removeFile(file)}
                                        className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        ×
                                    </button> */}
                                    <div className="grid grid-cols-3 items-center justify-between mr-4 ml-2 mt-1">
                                        <div className="mr-2">
                                            <p className="text-xs truncate line-clamp-1">{file.name}</p>
                                        </div>
                                        <div className="col-span-2 w-full h-1 bg-gray-200 rounded overflow-hidden mr-4">
                                            <div
                                                className="h-full bg-blue-500"
                                                style={{ width: `${uploadProgress[file.name] || 0}%` }}
                                            ></div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Upload Button */}
                        <button
                            onClick={handleUpload}
                            className="w-full bg-blue-500 text-white py-2 rounded hover:bg-blue-600 transition"
                            disabled={selectedFiles.length === 0}
                        >
                            Upload {selectedFiles.length} File{selectedFiles.length !== 1 ? "s" : ""}
                        </button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
};

export default InfiniteScrollImageUpload;
