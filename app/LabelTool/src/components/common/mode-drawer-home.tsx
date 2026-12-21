import { Activity, ArrowDown, ArrowUp, ArrowUpDown, CircleOff, Trash2, X } from "lucide-react";
import { Button } from "../ui/button";
import { useState, useMemo, useEffect } from "react";
import { deleteTask, cancelTask, getTasks } from "../services/task-service";
import Swal from "sweetalert2";
import Tippy from "@tippyjs/react";
import { useCardStore } from "../store/card-store";

interface TableRow {
    id: string;
    task_type: string;
    from_dataset: string;
    to_dataset: string;
    task_process: number;
    task_message: string;
    created_at: string;
    task_status: string;
}

interface SortConfig {
    key: string;
    direction: "asc" | "desc";
}

const ModeDrawerHome = () => {
    const { isDrawerVisible, setIsDrawerVisible } = useCardStore();
    const [sortConfig, setSortConfig] = useState<SortConfig>({ key: "", direction: "asc" });
    const [tableData, setTableData] = useState<TableRow[]>();
    const [selectedRowId, setSelectedRowId] = useState<string | null>(null); // Track the selected row
    useEffect(() => {
        const interval = setInterval(() => {
            getTasks().then(
                (tasks) => {
                    if (tasks.data.tasks) {
                        const tasksData = tasks.data.tasks.map((task: any) => ({
                            id: task.task_id,
                            task_type: task.task_type,
                            from_dataset: task.from_dataset,
                            to_dataset: task.to_dataset,
                            task_process: task.task_progress,
                            task_message: task.task_message,
                            created_at: task.created_at,
                            task_status: task.task_status,
                        }));
                        setTableData(tasksData);

                    }
                })
        }, 1000);
        return () => clearInterval(interval);
    }, []);
    const handleModeDrawer = () => {
        setSortConfig({ key: "created_at", direction: "desc" })
        setIsDrawerVisible(!isDrawerVisible);
    };

    const sortTable = (key: string) => {

        let direction: "asc" | "desc" = "asc";
        if (sortConfig.key === key && sortConfig.direction === "asc") {
            direction = "desc";
        }
        setSortConfig({ key, direction });
    };

    const sortedTableData = useMemo(() => {
        if (!tableData) return [];
        const sortedData = [...tableData];
        if (sortConfig.key) {
            sortedData.sort((a, b) => {
                if (a[sortConfig.key as keyof TableRow] < b[sortConfig.key as keyof TableRow]) return sortConfig.direction === "asc" ? -1 : 1;
                if (a[sortConfig.key as keyof TableRow] > b[sortConfig.key as keyof TableRow]) return sortConfig.direction === "asc" ? 1 : -1;
                return 0;
            });
        }
        return sortedData;
    }, [tableData, sortConfig]);

    const handleRowClick = (id: string) => {
        setSelectedRowId(id === selectedRowId ? null : id); // Toggle selection
    };

    return (
        <>
            <div className="fixed right-20 mr-2">
                <Tippy content="Task Management">
                    <Button variant="outline" onClick={handleModeDrawer} size="icon" className="hover:shadow-lg transition-all duration-200">
                        <Activity />
                    </Button>
                </Tippy>
            </div>
            {isDrawerVisible && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-40" onClick={() => setIsDrawerVisible(false)} />
            )}
            <div
                className={`fixed bottom-0 left-0 w-full bg-white shadow-lg rounded-t-lg p-6 transform ${isDrawerVisible ? "translate-y-0" : "translate-y-full"
                    } transition-transform duration-300 z-50`}
            >
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-semibold text-gray-800">Task Management</h2>
                    <button
                        className="text-gray-500 hover:text-gray-800 text-xl"
                        onClick={() => setIsDrawerVisible(false)}
                    >
                        <X />
                    </button>
                </div>
                <p className="text-sm text-gray-600 mb-4">
                    Select your preferred task below or add a new one.
                </p>
                <div className="mt-4 overflow-y-auto max-h-64 border border-gray-200 rounded-lg">
                    <table className="min-w-full border-collapse border border-gray-200 shadow-md rounded-lg">
                        <thead>
                            <tr className="bg-gray-100">
                                <TableHeader label="Task Type" sortKey="task_type" sortConfig={sortConfig} onClick={sortTable} />
                                <TableHeader label="From Dataset" sortKey="from_dataset" sortConfig={sortConfig} onClick={sortTable} />
                                <TableHeader label="To Dataset" sortKey="to_dataset" sortConfig={sortConfig} onClick={sortTable} />
                                <TableHeader label="Task Process" sortKey="task_process" sortConfig={sortConfig} onClick={sortTable} />
                                <TableHeader label="Task Message" sortKey="task_message" sortConfig={sortConfig} onClick={sortTable} />
                                <TableHeader label="Created At" sortKey="created_at" sortConfig={sortConfig} onClick={sortTable} />
                                <th className="text-left px-6 py-3 border-b border-gray-300 text-gray-700 font-semibold">
                                    Action
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {sortedTableData.map((row, index) => (
                                <TableRow
                                    key={row.id}
                                    row={row}
                                    index={index}
                                    isSelected={row.id === String(selectedRowId)} // Pass the selected state
                                    onClick={() => handleRowClick(row.id)} // Handle row click
                                />
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    );
};
const TableHeader = ({ label, sortKey, sortConfig, onClick }: { label: string; sortKey: string; sortConfig: SortConfig; onClick: (key: string) => void }) => {
    const isActive = sortConfig.key === sortKey;
    const direction = isActive ? sortConfig.direction : null;
    return (
        <th
            className="text-left px-6 py-3 border-b border-gray-300 text-gray-700 font-semibold cursor-pointer hover:bg-gray-200"
            onClick={() => onClick(sortKey)}
        >
            <div className="flex items-center gap-2">
                {label}
                {isActive ? (direction === "asc" ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />) : <ArrowUpDown className="w-4 h-4" />}
            </div>
        </th>
    );
};
const TableRow = ({ row, index, isSelected, onClick }: { row: TableRow; index: number; isSelected: boolean; onClick: () => void }) => {
    const handleTaskAction = (id: string, task_status: string) => {
        if (task_status === "Processing") {
            cancelTask(id);
        } else {
            Swal.fire({
                title: "Are you sure?",
                text: "You are about to delete this task",
                icon: "warning",
                showCancelButton: true,
                confirmButtonText: "Delete",
                cancelButtonText: "Cancel",
            }).then((result) => {
                if (result.isConfirmed) {
                    deleteTask(id);
                }
            });
        }
    }
    return (
        <tr
            className={`${index % 2 === 0 ? "bg-white" : "bg-gray-50"
                } hover:bg-gray-100 cursor-pointer transition-all duration-200 ${isSelected ? "!bg-blue-50" : ""}`} // Override background for selected row
            onClick={onClick} // Handle row click
        >
            <td className="px-6 py-3 border-b border-gray-200 text-gray-600">{row.task_type}</td>
            <td className="px-6 py-3 border-b border-gray-200 text-gray-600">{row.from_dataset}</td>
            <td className="px-6 py-3 border-b border-gray-200 text-gray-600">{row.to_dataset}</td>
            <td className="px-6 py-3 border-b border-gray-200 text-gray-600 w-1/4">
                <div className="flex items-center gap-2">
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                        <div
                            className={`bg-blue-600 h-2.5 rounded-full ${row.task_status === "Processing" ? "bg-green-400" : "bg-blue-600"}`}
                            style={{ width: `${row.task_process}%` }} // Set the width based on task_process
                        ></div>
                    </div>
                    <span className={`text-sm text-gray-600 ${row.task_status === "Failed" ? "text-red-600" : "text-gray-600"}`} >{row.task_process}%</span> {/* Display percentage */}
                </div>
            </td>
            <td className="px-6 py-3 border-b border-gray-200 text-gray-600">{row.task_message}</td>
            <td className="px-6 py-3 border-b border-gray-200 text-gray-600">{row.created_at}</td>
            <td className="px-6 py-3 border-b border-gray-200 text-gray-600">
                <Button variant="outline" size="icon" onClick={() => handleTaskAction(row.id, row.task_status)} className="rounded-full hover:bg-red-200 hover:text-red-600 transition-all duration-200">
                    {row.task_status === "Processing" ? <CircleOff /> : <Trash2 />}
                </Button>
            </td>
        </tr>
    );
};

export default ModeDrawerHome;