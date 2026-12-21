"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Button } from "../../ui/button";
import { ArrowUpDown, MoreHorizontal } from "lucide-react";
import { Checkbox } from "../../ui/checkbox";
import {
    Dialog,
    DialogTrigger,
    DialogTitle,
    DialogContent,
    DialogHeader,
} from "../../ui/dialog";

export type LabelAnnotation = {
    annotation_id: string;
    url_image: string;
    created_at: Date;
    last_update: Date;
};

export const columns: ColumnDef<LabelAnnotation>[] = [
    {
        id: "select",
        header: ({ table }) => (
            <Checkbox
                className="text-center"
                checked={
                    table.getIsAllPageRowsSelected() ||
                    (table.getIsSomePageRowsSelected() && "indeterminate")
                }
                onCheckedChange={(value) =>
                    table.toggleAllPageRowsSelected(!!value)
                }
                aria-label="Select all in current page"
            />
        ),
        cell: ({ row }) => (
            <Checkbox
                className="text-center"
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Select row"
            />
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "annotation_id",
        header: ({ column }) => (
            <div className="text-center">
                <Button
                    variant="ghost"
                    onClick={() =>
                        column.toggleSorting(column.getIsSorted() === "asc")
                    }
                >
                    ID
                    <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
            </div>
        ),
        cell: ({ getValue }) => {
            const id = getValue() as string;
            return <div className="text-center">{id}</div>;
        },
    },
    {
        accessorKey: "created_at",
        header: ({ column }) => (
            <div className="text-center">
                <Button
                    variant="ghost"
                    onClick={() =>
                        column.toggleSorting(column.getIsSorted() === "asc")
                    }
                >
                    Created At
                    <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
            </div>
        ),
        cell: ({ getValue }) => {
            const created_at = getValue() as string;
            const date = new Date(created_at);
            return <div className="text-center">{date.toLocaleString()}</div>;
        },
    },
    {
        accessorKey: "last_update",
        header: ({ column }) => (
            <div className="text-center">
                <Button
                    variant="ghost"
                    onClick={() =>
                        column.toggleSorting(column.getIsSorted() === "asc")
                    }
                >
                    Last Update
                    <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
            </div>
        ),
        cell: ({ getValue }) => {
            const last_update = getValue() as string;
            if (last_update) {
                const date = new Date(last_update);
                return <div className="text-center">{date.toLocaleString()}</div>;
            } else {
                return <div className="text-center"></div>;
            }
        },
    },

    {
        accessorKey: "url_image",
        header: () => <div className="text-center">Image</div>,
        cell: ({ getValue }) => {
            const imageUrl = getValue() as string; // Get the image URL from the row data
            return (
                <img
                    src={imageUrl}
                    alt="annotation"
                    className="w-16 h-16 object-cover rounded mx-auto cursor-pointer" // Adjust styles as needed
                />
            );
        },
    },
    {
        id: "actions",
        header: () => (
            <div className="text-center text-sm font-medium">Annotation Data</div>
        ),
        cell: ({ row }) => {
            const LabelAnnotation = row.original;
            const json = JSON.stringify(LabelAnnotation, null, 2);
            return (
                <div className="flex justify-center">
                    <Dialog>
                        <DialogTrigger>
                            <MoreHorizontal className="h-4 w-4" />
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                            <DialogHeader>
                                <DialogTitle className="text-xl font-semibold mb-4">
                                    <span>Label Annotation Details</span>
                                    <span className="ml-2">🚀</span>
                                </DialogTitle>
                                <div className="mt-4">
                                    <div className="bg-gray-50 p-4 rounded-lg shadow-inner overflow-auto max-h-[60vh]">
                                        <pre className="text-sm whitespace-pre-wrap break-words font-mono text-gray-700">
                                            {json}
                                        </pre>
                                    </div>
                                </div>
                            </DialogHeader>
                        </DialogContent>
                    </Dialog>
                </div>
            );
        },
    },
];