"use client";

import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  SortingState,
  ColumnFiltersState,
  VisibilityState,
  getFilteredRowModel,
} from "@tanstack/react-table";
import * as React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../ui/table";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import {
  DeleteIcon,
  FileStack,
  SparklesIcon,
  Trash2Icon,
  UploadIcon,
  Tags,
  Bookmark,
  RefreshCcw,
  CheckSquare,
  XSquare,
} from "lucide-react";
import Swal from "sweetalert2";
import { useAnnotationStore } from "../../store/annotation-store";
import InfiniteScrollImageUpload from "../../common/upload-image";
import {
  removeAnnotations,
  clearAnnotationsData,
  getToolsByDataset,
  tool_annotate_all,
  annotate_label_id_all,
} from "../../services/annotion-service";
import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import Tippy from "@tippyjs/react";
import { useSettingStore } from "../../store/setting-store";
import { fetchDataDataset } from "../../services/dataset-service";
import ModeFilterAdvanced from "../../common/mode-filter-advanced";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  onRowClick: (row: TData) => void;
  onUpload: (uploadData: { files: File[] }) => void;
}

export function DataTable<TData, TValue>({
  columns,
  onRowClick,
  onUpload,
}: DataTableProps<TData, TValue>) {
  const { data, setData, dataNotAnnotated } = useAnnotationStore();
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  );

  const [dataLoadTable, setDataLoadTable] = useState<TData[]>([]);
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(0);
  const { datasetId } = useParams();
  const { setShowUploadImage, showUploadImage, setLoadingAnnotation } =
    useAnnotationStore();
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});
  const [spacePressTimeout, setSpacePressTimeout] = useState<NodeJS.Timeout | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [annotationTools, setAnnotationTools] = useState<
    { id: number; name: string }[]
  >([]);
  const { classNameList, setClassNameList } = useAnnotationStore();
  const { checkAnnotated } = useSettingStore();
  const { toolName, filters, setToolName, checkApplied } = useSettingStore();
  useEffect(() => {
    if (checkAnnotated) {

      setLoadingAnnotation(true);
      setDataLoadTable(dataNotAnnotated as TData[]);
      setTimeout(() => {
        setLoadingAnnotation(false);
      }, 500);
    }
    else if (filters.length > 0 || !checkAnnotated) {
      if (toolName == "green") {
        var selectedId = 0;
        if (filters[0].field != "") {
          setLoadingAnnotation(true);
          const arrSelectedId: number[] = [];
          filters.forEach(filter => {
            const selectedId = classNameList.find(item => item.label_name === filter?.field)?.id || 0;
            if (!arrSelectedId.includes(selectedId)) {
              arrSelectedId.push(selectedId);
            }
          })
          const dataFilter = [];
          for (const id of arrSelectedId) {
            dataFilter.push(...data.filter(item => item.annotations?.some(annotation => annotation.label_id === id)));
          }
          setDataLoadTable(dataFilter as TData[]);
        }
        else if (data) {
          data?.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          const dataFilter = selectedId === 0
            ? data
            : data.filter(item => item.annotations?.some(annotation => annotation.label_id === selectedId));
          setDataLoadTable(dataFilter as TData[]);
        }
      }
      else {
        data?.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setDataLoadTable(data as TData[]);
      }
      setTimeout(() => {
        setLoadingAnnotation(false);
      }, 1000);
    }
    else {
      //check data sort asc
      data?.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setDataLoadTable(data as TData[]);
    }
  }, [data, dataNotAnnotated, checkAnnotated, checkApplied]);
  const table = useReactTable({
    data: dataLoadTable as TData[],
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
      pagination: { pageIndex: currentPage, pageSize },
    },
    initialState: {
      pagination: {
        pageSize: 10,
        pageIndex: 0,
      },
    },
    manualPagination: false,
  });

  // Update page size when it changes
  useEffect(() => {
    table.setPageSize(pageSize);
  }, [pageSize, table]);
  
  // Update local state when table pagination changes
  useEffect(() => {
    setCurrentPage(table.getState().pagination.pageIndex);
  }, [table.getState().pagination.pageIndex]);
  
  // Ensure current page is valid after data changes
  useEffect(() => {
    const totalPages = table.getPageCount();
    if (currentPage >= totalPages && totalPages > 0) {
      // Current page is invalid, adjust to last available page
      const newPage = totalPages - 1;
      setCurrentPage(newPage);
      table.setPageIndex(newPage);
      console.log("Adjusted to valid page", newPage + 1, "Total pages:", totalPages);
    }
  }, [dataLoadTable, table.getPageCount(), currentPage, table]);

  const deleteSelectedRows = () => {
    Swal.fire({
      title: "Are you sure?",
      text: "You delete all selected data",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
    }).then((result) => {
      if (result.isConfirmed) {
        const selectedRowIds = table
          .getSelectedRowModel()
          .rows.map((row) => row.original as { annotation_id: string });
        if (selectedRowIds.length > 0) {
          const newData = data.filter(
            (item) =>
              !selectedRowIds
                .map((id) => id.annotation_id)
                .includes(String(item.annotation_id))
          );
          setData(newData);
          table.resetRowSelection();
          
          // Check if current page will become invalid
          const estimatedNewPageCount = Math.ceil(newData.length / pageSize);
          if (currentPage >= estimatedNewPageCount && estimatedNewPageCount > 0) {
            const newPage = estimatedNewPageCount - 1;
            setCurrentPage(newPage);
            table.setPageIndex(newPage);
            console.log("Page adjusted after deletion", newPage + 1, "Estimated pages:", estimatedNewPageCount);
          }
          
          removeAnnotations(
            datasetId as string,
            selectedRowIds.map((id) => id.annotation_id)
          );
          Swal.fire("Success", "Row deleted successfully", "success");
        } else {
          Swal.fire("Error", "No row selected", "error");
        }
      }
    });
  };
  const handleDeleteAnnotation = async () => {
    Swal.fire({
      title: "Are you sure?",
      text: "You delete all annotation",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
    }).then(async (result) => {
      if (result.isConfirmed) {
        const selectedRowIds = table
          .getSelectedRowModel()
          .rows.map((row) => row.original as { annotation_id: string });
        const response = await clearAnnotationsData(
          datasetId as string,
          selectedRowIds.map((id) => id.annotation_id)
        );
        if (response.status) {
          const newData = data.map((item) => {
            if (
              selectedRowIds
                .map((id) => id.annotation_id)
                .includes(String(item.annotation_id))
            ) {
              return { ...item, is_annotated: false };
            }
            return item;
          });
          setData(newData);
          Swal.fire("Success", "Annotation deleted successfully", "success");
        } else {
          Swal.fire("Error", "Failed to delete annotation", "error");
        }
      }
    });
  };
  const loadTools = async () => {
    const tools = await getToolsByDataset(datasetId as string);
    setAnnotationTools([]);
    if (tools) {
      for (const tool of tools) {
        setAnnotationTools((prevTools) => [
          ...prevTools,
          { id: tool.id, name: tool.name },
        ]);
      }

    }
  };
  const loadLabels = async () => {
    const label_s = [{ label_name: "All ClassName", id: 0, tool_name: "" }];
    const dataset = await fetchDataDataset(datasetId as string);
    if (!dataset) return;
    setToolName(dataset.data.dataset_type);
    for (const label of dataset.data.dataset_label) {
      label_s.push({ label_name: label.label_name, id: label.label_id, tool_name: label.dataset_type });
    }
    setClassNameList(label_s);
  }
  useEffect(() => {
    loadLabels();
    loadTools();
  }, []);

  const handleUpload = () => {
    setShowUploadImage(true);
  };

  const handleCreateAnnotationTool = async (toolName: string) => {
    if (toolName !== "No Tool") {
      Swal.fire({
        title: "Are you sure?",
        text: `You create all annotation tool ${toolName}`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
      }).then(async (result) => {
        if (result.isConfirmed) {
          const selectedRowIds = table
            .getSelectedRowModel()
            .rows.map((row) => row.original as { annotation_id: string });
          if (selectedRowIds.length > 0) {
            setLoadingAnnotation(true);
            await tool_annotate_all(
              toolName,
              datasetId as string,
              selectedRowIds.map((id) => id.annotation_id)
            );
            setLoadingAnnotation(false);
            window.location.reload();
          } else {
            Swal.fire({
              title: "Error",
              text: "Please select a row",
              icon: "error",
              showConfirmButton: false,
              timer: 1000,
            });
          }
        }
      });
    } else {
      Swal.fire({
        title: "Error",
        text: "Please select a tool",
        icon: "error",
        showConfirmButton: false,
        timer: 1000,
      });
    }
  };
  const handleCreateClassName = (labelid: string, className: string) => {
    Swal.fire({
      title: "Are you sure?",
      text: `You create all annotation with ${className}`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
    }).then(async (result) => {
      if (result.isConfirmed) {

        const selectedRowIds = table
          .getSelectedRowModel()
          .rows.map((row) => row.original as { annotation_id: string });
        if (selectedRowIds.length > 0) {
          setLoadingAnnotation(true);
          await annotate_label_id_all(
            datasetId as string,
            labelid,
            selectedRowIds.map((id) => id.annotation_id)
          );
          setLoadingAnnotation(false);
          window.location.reload();
        }
        else {
          Swal.fire({
            title: "Error",
            text: "Please select a row",
            icon: "error",
            showConfirmButton: false,
            timer: 1000,
          });
        }

      }
      else {
        Swal.fire({
          title: "Error",
          text: "Please select class name",
          icon: "error",
          showConfirmButton: false,
          timer: 1000,
        });
      }
    });
  }
  const handleRefresh = () => {
    window.location.reload();
  }

  // Add keyboard event handler for Space key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if space key is pressed and not in an input field
      if (e.code === 'Space' && e.target instanceof HTMLElement && 
          e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
        e.preventDefault();
        
        if (spacePressed) {
          // Second space press - clear selection
          table.resetRowSelection();
          setSpacePressed(false);
          if (spacePressTimeout) {
            clearTimeout(spacePressTimeout);
            setSpacePressTimeout(null);
          }
        } else {
          // First space press - select all in current page
          table.toggleAllPageRowsSelected(true);
          setSpacePressed(true);
          
          // Set timeout to reset space pressed state after 500ms
          const timeoutId = setTimeout(() => {
            setSpacePressed(false);
            setSpacePressTimeout(null);
          }, 500);
          
          setSpacePressTimeout(timeoutId);
        }
      }
      
      // Add ESC key to clear selection
      if (e.code === 'Escape') {
        e.preventDefault();
        table.resetRowSelection();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (spacePressTimeout) {
        clearTimeout(spacePressTimeout);
      }
    };
  }, [table, spacePressed, spacePressTimeout]);

  // Add keyboard event handler for pagination
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only apply keyboard shortcuts when not in input/textarea
      if (e.target instanceof HTMLElement && 
          e.target.tagName !== 'INPUT' && 
          e.target.tagName !== 'TEXTAREA') {
        
        // Right arrow key for next page
        if (e.key === 'ArrowRight' && table.getCanNextPage()) {
          e.preventDefault();
          table.nextPage();
          console.log("Next page triggered via keyboard", table.getState().pagination.pageIndex);
        }
        
        // Left arrow key for previous page
        if (e.key === 'ArrowLeft' && table.getCanPreviousPage()) {
          e.preventDefault();
          table.previousPage();
          console.log("Previous page triggered via keyboard", table.getState().pagination.pageIndex);
        }
        
        // Home key for first page
        if (e.key === 'Home') {
          e.preventDefault();
          table.setPageIndex(0);
        }
        
        // End key for last page
        if (e.key === 'End') {
          e.preventDefault();
          table.setPageIndex(table.getPageCount() - 1);
        }
        
        // Number keys 1-9 for direct page navigation (when not in an input)
        const pageNum = parseInt(e.key);
        if (!isNaN(pageNum) && pageNum > 0 && pageNum <= Math.min(9, table.getPageCount())) {
          table.setPageIndex(pageNum - 1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [table]);
  
  // Ensure buttons trigger page changes properly
  const goToNextPage = () => {
    if (table.getCanNextPage()) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
      table.setPageIndex(nextPage);
      console.log("Next page triggered via button", nextPage, "Total pages:", table.getPageCount());
    }
  };
  
  const goToPreviousPage = () => {
    if (table.getCanPreviousPage()) {
      const prevPage = currentPage - 1;
      setCurrentPage(prevPage);
      table.setPageIndex(prevPage);
      console.log("Previous page triggered via button", prevPage, "Total pages:", table.getPageCount());
    }
  };
  
  const goToFirstPage = () => {
    setCurrentPage(0);
    table.setPageIndex(0);
    console.log("First page triggered", "Total pages:", table.getPageCount());
  };
  
  const goToLastPage = () => {
    const lastPage = Math.max(0, table.getPageCount() - 1);
    setCurrentPage(lastPage);
    table.setPageIndex(lastPage);
    console.log("Last page triggered", lastPage + 1, "Total pages:", table.getPageCount());
  };

  // Function to handle direct page input
  const handleGoToPage = (e: React.KeyboardEvent<HTMLInputElement> | React.FocusEvent<HTMLInputElement>) => {
    if ('key' in e) {
      // Only trigger on Enter key
      if (e.key !== 'Enter') return;
    }
    
    const inputElement = e.target as HTMLInputElement;
    const pageNumber = parseInt(inputElement.value);
    
    if (!isNaN(pageNumber) && pageNumber > 0 && pageNumber <= table.getPageCount()) {
      // Page numbers start from 1 in UI but 0 in code
      const pageIndex = pageNumber - 1;
      setCurrentPage(pageIndex);
      table.setPageIndex(pageIndex);
      console.log("Go to page triggered", pageIndex + 1, "Total pages:", table.getPageCount());
    } else {
      // Reset to current page if invalid
      inputElement.value = (currentPage + 1).toString();
      console.log("Invalid page number, resetting to", currentPage + 1);
    }
  };

  return (
    <div>
      <div className="flex items-center py-4">
        <div className=" flex items-center gap-2 mr-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                {table.getFilteredSelectedRowModel().rows.length > 0
                  ? `${table.getFilteredSelectedRowModel().rows.length
                  } selected`
                  : "Actions"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={deleteSelectedRows}>
                <Trash2Icon className="w-4 h-4 mr-2 text-red-500" />
                Delete
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDeleteAnnotation}>
                <DeleteIcon className="w-4 h-4 mr-2 text-slate-500" />
                Delete Annotation
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="cursor-pointer">
                  <FileStack className="w-4 h-4 mr-2 text-slate-500" />
                  Create All Annotation Tool
                </DropdownMenuSubTrigger>

                <DropdownMenuSubContent>
                  {annotationTools.map((tool) => (
                    <DropdownMenuItem
                      key={tool.id}
                      onClick={() => handleCreateAnnotationTool(tool.name)}
                    >
                      <SparklesIcon className="w-4 h-4 mr-2 text-slate-500" />
                      {tool.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              {toolName == "green" && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer">
                    <Tags className="w-4 h-4 mr-2 text-slate-500" />
                    Create All Annotation ClassName
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {classNameList.map((dataset) => (
                      dataset.label_name !== "All ClassName" &&
                      <DropdownMenuItem
                        key={dataset.id}
                        onClick={() => handleCreateClassName(dataset.id as any, dataset.label_name)}
                      >
                        <Bookmark className="w-4 h-4 mr-2 text-slate-500" />
                        {dataset.label_name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}

            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <Input
          placeholder="Filter columns..."
          value={
            (table.getColumn("annotation_id")?.getFilterValue() as string) ?? ""
          }
          onChange={(event) => {
            table
              .getColumn("annotation_id")
              ?.setFilterValue(event.target.value);
          }}
          className="max-w-sm mr-2"
        />
        
        <div className="flex items-center gap-2 ml-3">
          <Button
            variant="outline"
            className="rounded-md"
            onClick={handleUpload}
          >
            <UploadIcon className="w-4 h-4" />
          </Button>
          <InfiniteScrollImageUpload
            showUploadImage={showUploadImage}
            setShowUploadImage={setShowUploadImage}
            onUpload={onUpload}
          />
        </div>
        <div className="flex p-0 items-center ml-3">
          <Tippy
            content="Refresh Filter "
            placement="bottom"
            trigger="mouseenter"
          >
            <Button
              variant="outline"
              className="rounded-md"
              onClick={handleRefresh}
            >
              <RefreshCcw className="w-4 h-4" />
            </Button>
          </Tippy>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="ml-auto">
              Columns
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {table
              .getAllColumns()
              .filter((column) => column.getCanHide())
              .map((column) => {
                return (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    className="capitalize"
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) =>
                      column.toggleVisibility(!!value)
                    }
                  >
                    {column.id}
                  </DropdownMenuCheckboxItem>
                );
              })}
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="flex items-right gap-2 ml-4">
          <ModeFilterAdvanced />
        </div>
      </div>

      {/* Combined row for selection buttons and page size selector */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Tippy content="Select All in Current Filter" placement="bottom" trigger="mouseenter">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                table.toggleAllRowsSelected(false);
                table.getFilteredRowModel().rows.forEach(row => row.toggleSelected(true));
              }}
              className="h-8 w-8"
            >
              <CheckSquare className="h-4 w-4" />
            </Button>
          </Tippy>
          
          <Tippy content="Clear Selection" placement="bottom" trigger="mouseenter">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => table.resetRowSelection()}
              className="h-8 w-8"
            >
              <XSquare className="h-4 w-4" />
            </Button>
          </Tippy>
          
          <div className="ml-4 text-sm text-gray-500">
            Press <kbd className="px-2 py-1 bg-gray-100 rounded border border-gray-300 font-mono text-xs">Space</kbd> once to select all in current page
            | Press twice quickly to clear selection
            | <kbd className="px-2 py-1 bg-gray-100 rounded border border-gray-300 font-mono text-xs">Esc</kbd> to clear selection
          </div>
        </div>
        
        {/* Page size selector aligned to the right */}
        <div className="flex items-center bg-gray-50 px-2 py-1 rounded-md border border-gray-100 shadow-sm">
          <span className="text-xs text-gray-500 mr-2">Page Size:</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(parseInt(e.target.value))}
            className="bg-transparent text-gray-600 text-xs font-medium border-none outline-none focus:ring-0"
          >
            <option value="10">10</option>
            <option value="20">20</option>
            <option value="30">30</option>
            <option value="40">40</option>
            <option value="50">50</option>
            <option value="60">60</option>
            <option value="70">70</option>
            <option value="80">80</option>
            <option value="90">90</option>
            <option value="100">100</option>
          </select>
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  className="cursor-pointer"
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) =>
                    cell.column.id != "actions" &&
                      cell.column.id != "select" ? (
                      <TableCell
                        key={cell.id}
                        onClick={() =>
                          onRowClick && onRowClick(row.original as TData)
                        }
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ) : (
                      <TableCell key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    )
                  )}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        
        {/* Debug pagination information */}
        <div className="p-2 text-xs text-gray-500 border-t border-gray-100 bg-gray-50">
          <div>Page data: {table.getRowModel().rows.length} rows on page {currentPage + 1}</div>
          <div>Total: {table.getFilteredRowModel().rows.length} rows / {table.getPageCount()} pages</div>
        </div>
      </div>
      <div className="flex items-center justify-end space-x-2 py-4 ">
        <div className="flex-1 text-sm text-muted-foreground cursor-pointer">
          {table.getFilteredSelectedRowModel().rows.length} of{" "}
          {table.getFilteredRowModel().rows.length} row(s) selected.
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={goToFirstPage}
            disabled={!table.getCanPreviousPage()}
            className="hidden sm:flex items-center gap-1"
          >
            <span className="sr-only">First page</span>
            <span>«</span>
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={goToPreviousPage}
            disabled={!table.getCanPreviousPage()}
            className="flex items-center gap-1"
          >
            <span>‹</span>
            <span className="hidden sm:inline">Previous</span>
          </Button>
          
          {table.getPageCount() > 0 && (
            <div className="flex items-center text-sm text-muted-foreground">
              <span className="font-medium px-1.5 py-0.5 rounded-md bg-gray-50 border border-gray-100">
                {table.getState().pagination.pageIndex + 1}
              </span>
              <span className="mx-1">of</span>
              <span className="font-medium">{table.getPageCount()}</span>
            </div>
          )}
          
          <Button
            variant="outline"
            size="sm"
            onClick={goToNextPage}
            disabled={!table.getCanNextPage()}
            className="flex items-center gap-1"
            title="Next page (→)"
          >
            <span className="hidden sm:inline">Next</span>
            <span>›</span>
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={goToLastPage}
            disabled={!table.getCanNextPage()}
            className="hidden sm:flex items-center gap-1"
          >
            <span className="sr-only">Last page</span>
            <span>»</span>
          </Button>
          
          <div className="hidden md:flex items-center gap-1">
            <span className="text-sm text-muted-foreground">Go to page:</span>
            <Input
              type="number"
              defaultValue={currentPage + 1}
              
              onKeyDown={handleGoToPage}
              onBlur={handleGoToPage}
              className="w-16 h-8"
              min={1}
              max={table.getPageCount()}
              title="Press Enter to navigate to page"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
