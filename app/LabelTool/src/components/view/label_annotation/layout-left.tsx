import { Search, Tag } from "lucide-react";
import { ScrollArea } from "@radix-ui/react-scroll-area";
import { useNavigate, useParams } from "react-router-dom";
import { useEffect, useRef, useState, useCallback } from "react";
import { useAnnotationStore } from "../../store/annotation-store";
import { useRedToolStore } from "../../store/redtool-store";
import { loadImage } from "../../utils/load-image";
import { useBlueToolStore } from "../../store/bluetool-store";
import { useGreenToolStore } from "../../store/greentool-store";
import { Input } from "../../ui/input";
import { useKeyStore } from "../../store/key-store";
import { useMainStore } from "../../store/main-store";
import { loadPageForId, loadMoreDatatop, loadMoreDatabottom, scrollToElement } from "../../utils/function-annotion-left";
import { Checkbox } from "../../ui/checkbox";
import "../../style/layout-left.css";
import { useSegStore } from "../../store/seg-store";
interface LabelAnnotationLayoutLeftProps {
    idDetail: string | undefined;
    handleSave: () => void;
}
export function LabelAnnotationLayoutLeft({
    idDetail,
    handleSave
}: LabelAnnotationLayoutLeftProps) {
    const [ids, setIds] = useState(idDetail);
    const navigate = useNavigate();
    const { setSelectedIds } = useBlueToolStore();
    const { data, keepAnnotation, setLoadingState, setData, setImageSize } = useAnnotationStore();
    const { originalRedTools, tags } = useRedToolStore();
    const { handleKeyDownBool, setHandleKeyDownBool, nextAnnotationId, setNextAnnotationId, typeDataset } = useMainStore();
    const { originalBlueTools, tagsBlueTools } = useBlueToolStore();
    const { masks, tagsSegTool } = useSegStore();
    const { greentools, tagGreenTools } = useGreenToolStore();
    const { checkNewLabel } = useMainStore();
    const scrollRef = useRef<HTMLDivElement>(null);
    const [visibleData, setVisibleData] = useState<any[]>([]);
    const [page, setPage] = useState(1);
    const [isLoading, setIsLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const { key, setKey } = useKeyStore();
    const [dataSearch, setDataSearch] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const { dataPage, setDataPage } = useMainStore();
    const itemsPerPage = 1000;
    const preloadThreshold = 0.8; // 80% of scroll height triggers next load
    const { datasetId } = useParams();
    const [checkPositionScroll, setCheckPositionScroll] = useState(false);
    const [checkAnnotated, setCheckAnnotated] = useState(false);
    const [annotatedData, setAnnotatedData] = useState<any[]>([]);
    // Advanced scroll event handler
    const handleScroll = () => {
        if (!scrollRef.current) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
        const scrollPosition = scrollTop + clientHeight;
        const scrollPercentage = scrollPosition / scrollHeight;
        setCheckPositionScroll(true);
        if (!isSearching) {
            if (scrollTop <= 100 && currentPage > 1) {
                setCheckPositionScroll(false);
                loadMoreDatatop(
                    currentPage,
                    itemsPerPage,
                    data,
                    setVisibleData,
                    setCurrentPage,
                    setIsLoading
                );
            }
            if (scrollPercentage >= preloadThreshold && !isLoading) {
                setCheckPositionScroll(false);
                loadMoreDatabottom(
                    isLoading,
                    currentPage,
                    itemsPerPage,
                    data,
                    page,
                    setVisibleData,
                    setPage,
                    setIsLoading);
            }
        }
    };

    // Initial data load
    useEffect(() => {
        if (!scrollRef.current) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
        const scrollPosition = scrollTop + clientHeight;
        const scrollPercentage = scrollPosition / scrollHeight;

        if (scrollPercentage === 1) {
            setVisibleData([]);
            loadPageForId(String(ids), data, itemsPerPage, datasetId as string, setVisibleData, setPage, setCurrentPage, setData);
        }
    }, []);
    //load data
    useEffect(() => {

        if (data.length > 0) {
            loadPageForId(String(ids), data, itemsPerPage, datasetId as string, setVisibleData, setPage, setCurrentPage, setData);
        }
    }, [data]);
    useEffect(() => {
        if (isSearching) {
            setDataPage(dataSearch);
        }
        else if (checkAnnotated) {
            setDataPage(annotatedData);
        }
        else {
            setDataPage(visibleData);
        }
    }, [dataSearch, visibleData, checkAnnotated, isSearching]);
    useEffect(() => {
        if (ids) {
            scrollToElement(ids, 20);
        }
    }, [ids]);
    // Scroll event listener
    useEffect(() => {
        const scrollContainer = scrollRef.current;
        if (!scrollContainer) return;
        scrollContainer.addEventListener('scroll', handleScroll);
        return () => {
            scrollContainer.removeEventListener('scroll', handleScroll);
        };

    }, [handleScroll, isLoading, checkPositionScroll, dataPage, isSearching]);
    const fetchDataAll = async (annotationId: string) => {
        try {
            const resultdata = data.find((item: any) => String(item.annotation_id) === String(annotationId));
            const image = resultdata?.url_image;
            const fetchImageSize = async () => {
                if (image) {
                    const { width, height } = await loadImage(image);
                    setImageSize({ width, height });
                    setLoadingState(false);
                }
            };
            fetchImageSize();
        } catch (error) {
            console.error("Error fetching label annotation data:", error);
        } finally {
            setLoadingState(false);
        }
    };
    // const debouncedFetchData = useCallback(debounce(fetchDataAll, 100), []);

    const handleClick = useCallback((annotationId: string, checkClick: boolean = false) => {
        setSelectedIds([]);
        setIds(annotationId);
        if (!checkClick) {
            handleSave();
        }
        if (key && checkNewLabel) {
            navigate(`/label_tool/dataset/${datasetId}/${annotationId}`);
            fetchDataAll(annotationId);
            setLoadingState(true);
            const element = document.getElementById(`item-${ids}`);
            if (element) {
                element.scrollIntoView({ behavior: "smooth", block: "center" });
            }
        }
    }, [key, checkNewLabel, keepAnnotation, navigate, setLoadingState, greentools, originalBlueTools, masks, originalRedTools]);
    const scrollToTop = () => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = 0;
        }
    };
    const scrollToBottom = () => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    };
    useEffect(() => {
        if (handleKeyDownBool.length > 0) {
            if (handleKeyDownBool[handleKeyDownBool.length - 1] === "down" && checkNewLabel && dataPage.length > 0) {
                const currentIndex = dataPage.findIndex(
                    (item: any) => String(item.annotation_id) === String(ids)
                );
                const nextIndex = (currentIndex + 1) % dataPage.length;
                if (nextIndex >= currentIndex) {
                    handleClick(dataPage[nextIndex].annotation_id, true);
                }
                setNextAnnotationId(null);
                setHandleKeyDownBool([]);
            } else if (handleKeyDownBool[handleKeyDownBool.length - 1] === "up" && checkNewLabel && dataPage.length > 0) {
                const currentIndex = dataPage.findIndex(
                    (item: any) => String(item.annotation_id) === String(ids)
                );
                const nextIndex = (currentIndex - 1 + dataPage.length) % dataPage.length;
                if (nextIndex <= currentIndex) {
                    handleClick(dataPage[nextIndex].annotation_id, true);
                }
                setNextAnnotationId(null);
                setHandleKeyDownBool([]);
            }
        }
    }, [handleKeyDownBool, checkNewLabel, dataPage]);
    const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
        const query = e.target.value.toLowerCase().trim();
        
        if (query === "") {
            setIsSearching(false);
            setDataSearch([]);
            if (!checkAnnotated) {
                loadPageForId(String(ids), data, itemsPerPage, datasetId as string, setVisibleData, setPage, setCurrentPage, setData);
            }
            return;
        }

        setIsSearching(true);
        const activeTags =
            typeDataset === "seg"
                ? tags
                : typeDataset === "blue"
                    ? tagsBlueTools
                    : typeDataset === "red"
                        ? tagsSegTool
                        : tagGreenTools;

        const matchingTagIds = activeTags
            .filter((t: any) => t && t.name && t.name.toLowerCase().includes(query))
            .map((t: any) => String(t.id));

        const hasMatchingLabel = (item: any) => {
            if (!item.annotations) return false;
            const annotationsList = Object.values(item.annotations);
            return annotationsList.some((ann: any) => ann && matchingTagIds.includes(String(ann.label_id)));
        };

        const targetData = !checkAnnotated ? data : annotatedData;

        const result = targetData.filter((item: any) => {
            const matchesName = item.annotation_id.toLowerCase().includes(query);
            const matchesLabel = hasMatchingLabel(item);
            return matchesName || matchesLabel;
        });

        setDataSearch(result as any[]);
    }
    const handleMouseEnter = () => {
        setKey(false);
    };
    const handleMouseLeave = () => {
        setKey(true);
    };

    const handleCheckAnnotated = () => {
        setCheckAnnotated(!checkAnnotated);
        const result = data.filter((item: any) => !item.is_annotated);
        setAnnotatedData(result as any[]);
    }

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.key === 'c') {
                const currentItem = dataPage.find((item: any) => String(item.annotation_id) === String(ids));
                if (currentItem?.annotation_id) {
                    navigator.clipboard.writeText(currentItem.annotation_id)
                        .then(() => {
                            console.log('Image name copied to clipboard');
                        })
                        .catch(err => {
                            console.error('Failed to copy image name:', err);
                        });
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [ids, dataPage]);

    return (
        <div
            className="flex flex-col h-screen  outline-none w-[calc(100%-7*10.67%)]"
            tabIndex={0}
        >
            {/* Scrollable Area */}
            <ScrollArea
                ref={scrollRef}
                className="h-full border-r-2 overflow-y-auto scrollbar-track-transparent scrollbar-thumb-blue-500 scrollable"
            >
                <div className="flex flex-col gap-4 p-2 border-b border-gray-300 sticky top-0 bg-white dark:bg-slate-800">
                    <div className="flex flex-row gap-2 justify-center items-center ">

                        <Search className="w-6 h-6 cursor-pointer" />
                        <Input
                            placeholder="Search"
                            className="w-full hover:cursor-pointer "
                            onChange={handleSearch}
                            onMouseEnter={handleMouseEnter}
                            onMouseLeave={handleMouseLeave}
                        />
                        <div className="flex flex-row gap-2 justify-center items-center border-2 border-gray-300 rounded-md p-2 cursor-pointer">
                            <Checkbox onClick={handleCheckAnnotated} />
                            <Tag className="w-4 h-4 cursor-pointer" />

                        </div>
                    </div>

                </div>
                <div className="p-2 flex flex-col gap-4">
                    {dataPage?.map((item: any) => (
                        <div
                            id={`item-${item.annotation_id}`}
                            key={'left-' + item.annotation_id}
                            className={`pl-2 flex flex-row rounded-md cursor-pointer border border-gray-200 hover:border-blue-500 ${(String(item.annotation_id) === String(ids) || String(item.annotation_id) === String(nextAnnotationId))
                                ? "border-2 border-red-500 dark:bg-slate-800 dark:border-blue-500"
                                : "hover:bg-slate-100 dark:hover:bg-slate-800"
                                } ${item.is_annotated ? "bg-green-200 border dark:bg-green-400" : ""}`}
                            onClick={() => handleClick(item.annotation_id)}
                        >
                            {/* <div className="flex justify-center items-center">
                                <Checkbox disabled checked={is_annotated(item.id)} />
                            </div> */}
                            <div className="basis-3/5 flex justify-center items-center overflow-hidden">
                                {/* <Checkbox disabled checked={is_annotated(item.annotation_id)} /> */}
                                <h1 className="text-sm text-center text-ellipsis overflow-hidden">{item.annotation_id}</h1>
                            </div>
                            <div className="basis-2/5 h-20 w-42 flex justify-end">
                                <div className="flex border-2 border-gray-300 rounded-md p-2 items-center justify-center">
                                    <img
                                        className="object-fill h-16 w-16"
                                        src={item.url_image}
                                        alt="menu-item"
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                {
                    dataPage.length === 0 && (
                        <div className="text-center p-4 text-gray-500">
                            No data found
                        </div>
                    )
                }
                {/* Loading indicator */}
                {isLoading && (
                    <div
                        className={`flex justify-center items-center p-4 sticky ${checkPositionScroll ? "bottom-0" : "top-0 z-1000"
                            } bg-white dark:bg-slate-800`}
                    >
                        {/* <Spinner /> */}
                        {/* <Atom className="w-4 h-4 animate-spin" /> */}
                    </div>
                )}
            </ScrollArea >
            {/* Scroll Control Buttons */}
            < div className={`justify-between p-2 bg-gray-200 ${dataPage.length > 0 ? "flex" : "hidden"}`} >
                <button
                    onClick={scrollToTop}
                    className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                    Scroll to Top
                </button>
                <button
                    onClick={scrollToBottom}
                    className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 hidden"
                >
                    Scroll to Bottom
                </button>
            </div >
        </div >
    );
}
