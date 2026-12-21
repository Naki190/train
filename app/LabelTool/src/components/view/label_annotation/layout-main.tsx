import { Atom } from "react-loading-indicators";
// import RedToolWithEditablePoints from "../tool_label/poligon";
import FreeDraw from "../tool_label/segtool";
import BlueToolTool from "../tool_label/rectange";
import { useEffect, useRef, useState } from "react";
import { useMainStore } from "../../store/main-store";
import { useAnnotationStore } from "../../store/annotation-store";
import { loadImage } from "../../utils/load-image";
import { ListCheck, Save, Settings2, Trash } from "lucide-react";
import GreenToolTool from "../tool_label/greentool";
import { useCardStore } from "../../store/card-store";
import Swal from "sweetalert2";
import { useParams } from "react-router-dom";
import { getToolsByDataset, removeAnnotation } from "../../services/annotion-service";
import { useNavigate } from "react-router-dom";
import Tippy from "@tippyjs/react";
import RedToolWithEditablePoints from "../tool_label/poligon";
interface AnnotationLayoutMainProps {
    handleSave: () => void;
}
import { v4 as uuidv4 } from 'uuid';
export default function AnnotationLayoutMain({ handleSave }: AnnotationLayoutMainProps) {
    const [showList, setShowList] = useState(false);
    const dropdownRef = useRef<HTMLDivElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const { setContainerSize } = useMainStore();
    const { annotionDetail, loadingState, setLoadingState, setShowSettingsAnnotation, setImageSize } = useAnnotationStore();
    const { dataDetails } = useCardStore();
    const { typeDataset, dataPage, setDataPage, setNextAnnotationId, setToolName } = useMainStore();
    const { datasetId } = useParams();
    const { data, setData } = useAnnotationStore();
    const navigate = useNavigate();
    const [dataList, setDataList] = useState([
        { id: 1, name: "No Tool", checked: true },
    ]);
    useEffect(() => {
        if (containerRef.current) {
            const { offsetWidth, offsetHeight } = containerRef.current;
            setContainerSize({ width: offsetWidth, height: offsetHeight });
        }
        const fetchDataAll = () => {
            try {
                const fetchImageSize = async () => {
                    if (annotionDetail?.url_image) {
                        const { width, height } = await loadImage(annotionDetail.url_image);
                        setImageSize({ width, height });
                    }
                };
                fetchImageSize();
            } catch (error) {
                console.error("Error fetching label annotation data:", error);
            } finally {
                setLoadingState(false);
            }
        };
        fetchDataAll();
    }, [dataDetails]);
    useEffect(() => {
        if (dataList.find((item) => item.checked)) {
            setToolName(dataList.find((item) => item.checked)?.name || "");
        }
    }, [dataList]);
    if (loadingState) {
        return (
            <div className="flex justify-center items-center h-screen absolute top-0 left-0 w-full bg-opacity-60 bg-slate-100">
                <Atom color="#32cd32" size="medium" />
            </div>
        );
    }
    const handleSettings = () => {
        setShowSettingsAnnotation(true);
    }
    const handleDelete = () => {
        Swal.fire({
            title: "Question",
            text: "Do you want to delete annotation?",
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const response = await removeAnnotation(datasetId as string, String(annotionDetail.annotation_id));
                    const newData = data.filter((item) => item.annotation_id !== annotionDetail.annotation_id);
                    const index = dataPage.findIndex((item) => item.annotation_id === annotionDetail.annotation_id);
                    const newDataPage = dataPage.filter((item) => item.annotation_id !== annotionDetail.annotation_id);
                    let nextAnnotationId: any;
                    if (index === newDataPage.length) {
                        nextAnnotationId = newDataPage[index - 1]?.annotation_id;
                    } else {
                        nextAnnotationId = newDataPage[index]?.annotation_id;
                    }

                    if (response.status) {
                        setData(newData);
                        setDataPage(newDataPage);
                        setNextAnnotationId(nextAnnotationId);
                        navigate(`/label_tool/dataset/${datasetId}/${nextAnnotationId}`);
                        Swal.fire({
                            title: "Success",
                            text: "Annotation deleted successfully",
                            icon: "success",
                            timer: 1000,
                        });

                    } else {
                        Swal.fire({
                            title: "Error",
                            text: "Annotation deleted failed",
                            icon: "error",
                            timer: 1000,
                        });
                    }
                } catch (error) {
                    console.error("Error deleting annotation:", error);
                    Swal.fire({
                        title: "Error",
                        text: "Annotation deleted failed",
                        icon: "error",
                        timer: 1500,
                    });
                }
            }
        })
    }


    const handleModelAI = async () => {
        setShowList(!showList);
        if (!showList) {
            const newData = [
                { id: 1, name: "No Tool", checked: true },
            ];
            const tools = await getToolsByDataset(datasetId as string);
            if (tools) {
                for (const tool of tools) {
                    newData.push({ id: tool.id, name: tool.name, checked: false });
                }
            }
            //fake new data
            // for (let i = 0; i < 100; i++) {
            //     newData.push({ id: i, name: `Item ${i}`, checked: false });
            // }
            setDataList(newData);
        }
    };
    const handleCheck = (id: number) => {
        const newData = dataList.map((item: any) => ({ ...item, checked: item.id === id }));
        setDataList(newData);
        setShowList(!showList);
    }
    //get polygon from inside RedToolWithEditablePoints
    return (
        <div className="grow w-[calc(100%)] p-2 flex flex-col items-center relative outline-none">
            {/* Scrollable Content Container */}
            <div className="flex justify-center items-center dark:scrollbar-thin dark:scrollbar-track-transparent dark:scrollbar-thumb-gray-900" style={{ width: "100%", height: "85%" }}>
                {annotionDetail.url_image && (
                    <div ref={containerRef} className="w-full h-full">
                        {typeDataset === "seg" ? (
                            <RedToolWithEditablePoints imageUrl={annotionDetail.url_image} />
                        ) : typeDataset === "blue" ? (
                            <BlueToolTool imageUrl={annotionDetail.url_image} />
                        ) : typeDataset === "red" ? (
                            <FreeDraw imageUrl={annotionDetail.url_image} />
                        ) : (
                            <GreenToolTool imageUrl={annotionDetail.url_image} />
                        )}
                    </div>
                )}
            </div>
            {/* Footer */}

            <div className="py-2 px-4 bg-gray-100 dark:bg-slate-900 border-t flex items-center justify-between fixed bottom-0 w-[calc(100%-2*18.5%)]">
                <div className="flex items-left justify-left">
                    <button
                        onClick={handleModelAI}
                        className="flex items-center w-32 cursor-pointer rounded-md p-2 bg-gray-400 text-white hover:bg-gray-500 "
                    >
                        <div className="w-1/3 flex items-center justify-center">
                            <ListCheck className="w-5 h-5" />
                        </div>
                        <span className="w-2/3 text-left text-sm truncate font-normal">
                            {dataList.find((item) => item.checked)?.name}
                        </span>
                    </button>
                    {showList && (
                        <div
                            ref={dropdownRef}
                            className="fixed overflow-y-scroll  left-[21.7%] top-[82.3%] mt-2 max-h-[10%] min-h-[11%] w-36 bg-white border border-gray-200 rounded-lg shadow-lg z-10"
                        >
                            <ul className="w-full" >
                                {dataList.map((item) => (
                                    <Tippy
                                        key={uuidv4()}
                                        content={`${item.name}`}
                                        arrow={false}
                                        placement="left"
                                        trigger="mouseenter"
                                    >
                                        <li
                                            key={item.id}
                                            onClick={() => handleCheck(item.id)}
                                            className="flex items-left justify-start px-2 overflow-hidden py-2 hover:bg-gray-100 cursor-pointer"
                                        >
                                            <span className=" text-left text-sm truncate text-black font-normal">
                                                {item.name}
                                            </span>
                                        </li>
                                    </Tippy>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
                <div className="flex items-center justify-end space-x-2 ">
                    {/* icon save */}
                    <button onClick={handleSettings} className="px-4 py-1 bg-gray-400 text-white rounded hover:bg-gray-500">
                        <Settings2 className="cursor-pointer" />
                    </button>
                    {/*remove and hover show tooltip*/}
                    <button onClick={handleDelete} className="px-12 py-1 bg-red-400 text-white rounded hover:bg-red-500">
                        <Trash className="cursor-pointer" />
                    </button>
                    {/*clear*/}
                    {/*save*/}
                    <button onClick={handleSave} className="px-12 py-1 bg-green-400 text-white rounded hover:bg-green-500">
                        <Save className="cursor-pointer" />
                    </button>
                </div>
            </div>

        </div >


    );
}