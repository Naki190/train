import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "../../ui/card";
import { useNavigate } from "react-router-dom";
import { DataStoreState, useCardStore } from "../../store/card-store";
import { XIcon, ListCollapse } from "lucide-react";
import { removeDataset } from "../../services/dataset-service";
import Swal from "sweetalert2";

export function CardDetail({ data }: { data: DataStoreState }) {
    const navigate = useNavigate();
    const { setShowDetailDataset, setDataDetails } = useCardStore();
    const showpage = () => {
        navigate(`/label_tool/dataset/${data.dataId}`);
    };
    const { dataSets, setDataSets } = useCardStore();
    const handleDelete = async () => {
        Swal.fire({
            title: "Are you sure?",
            text: "Are you sure you want to delete this dataset?",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Yes, delete it!",
            cancelButtonText: "Cancel",
        }).then(async (result: any) => {
            if (result.isConfirmed) {
                if (data.dataId) {
                    try {
                        const response = await removeDataset(data.dataId);
                        if (!response.status) {
                            Swal.fire({
                                title: "Deleted!",
                                text: "Dataset has not been deleted.",
                                icon: "error",
                                timer: 1500,
                            });
                        } else {
                            const newDataSets = dataSets.filter((item: DataStoreState) => item.dataId !== data.dataId);
                            setDataSets(newDataSets);
                            Swal.fire({
                                title: "Deleted!",
                                text: "Dataset has been deleted.",
                                icon: "success",
                                showConfirmButton: false,
                                timer: 1500,
                            });
                        }
                    } catch (error) {
                        Swal.fire({
                            title: "Error!",
                            text: "Failed to delete dataset.",
                            icon: "error",
                            timer: 1500,
                        });
                    }
                }
            }
        });
    };
    const handleDetail = (data: DataStoreState) => {
        setShowDetailDataset(true);
        setDataDetails([data]);
    };
    return (
        <Card
            onClick={showpage}
            className={`${data.dataColor}  hover:shadow-lg transition-shadow duration-200 cursor-pointer`}
        >
            <CardHeader className="p-3 border-b-2">
                <div className="flex justify-center items-center relative">
                    <div
                        className="absolute transform -translate-y-1/2 left-2 top-1/2"
                        onClick={(e) => {
                            e.stopPropagation();
                            handleDetail(data);
                        }}
                    >
                        <ListCollapse className="w-5 h-5 cursor-pointer text-yellow-800 hover:text-yellow-600" />
                    </div>

                    <CardTitle className="inline-flex items-center rounded-md bg-yellow-0 px-2 py-1 text-xl font-large text-yellow-800 ring-1 ring-inset ring-yellow-600/20">
                        {data.dataName}
                    </CardTitle>
                    <div
                        className="absolute top-0 right-0"
                        onClick={(e) => {
                            e.stopPropagation();
                            handleDelete();
                        }}
                    >
                        <XIcon className="w-5 h-5 cursor-pointer text-red-500 hover:text-red-700" />
                    </div>
                </div>
            </CardHeader>

            <div className="grid grid-cols-2 gap-4 p-4">
                <div className="col-span-1 space-y-2">
                    <div>
                        <h3 className="font-bold text-gray-800 px-2 pb-1">Project</h3>
                        <CardDescription className="font-sm text-gray-600  pl-5">
                            {data.projectName}
                        </CardDescription>
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-800 px-2 pb-1">Description</h3>
                        <p className="text-sm text-gray-600 line-clamp-3 pl-5">
                            {data.dataDescription}
                        </p>
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-800 px-2 pb-1">Time</h3>
                        <p className="text-sm text-gray-600 line-clamp-3 pl-5">
                            {data.dataCreatedAt?.toLocaleString()}
                        </p>
                    </div>
                </div>
                <CardContent className="col-span-1 border-2 rounded-lg overflow-hidden p-0">
                    <img
                        src={data.dataImage}
                        className="w-full h-full object-fill rounded-md hover:scale-105 transition-transform duration-200"
                        alt={data.dataName}
                    />
                </CardContent>
            </div>
        </Card>
    );
}
