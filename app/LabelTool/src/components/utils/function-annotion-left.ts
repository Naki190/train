import { fetchDataAnnotation } from "../services/annotion-service";

export const loadPageForId = async (
    id: string,
    data: any[],
    itemsPerPage: number,
    datasetId: string,
    setVisibleData: (data: any[]) => void,
    setPage: (page: number) => void,
    setCurrentPage: (page: number) => void,
    setData: (data: any[]) => void
) => {
    if (!Array.isArray(data) || data.length === 0) {
        console.warn("No data available to load.");
    }
    
    let dataAnnotation = data;
    
    if (data.length === 0) {
        const result = await fetchDataAnnotation(datasetId as string);
        setData(result as any[]);
        dataAnnotation = result as any[];
    } else {
        dataAnnotation = data;
    }
    // Find the index of the item with the given id
    const itemIndex = dataAnnotation.findIndex(
        (item) => String(item.annotation_id) === String(id)
    );
    if (itemIndex === -1) {
        console.warn(`Item with id "${id}" not found in data.`);
        return;
    }
    // Calculate the page number for this id
    const targetPage = Math.ceil((itemIndex + 1) / itemsPerPage);
    setCurrentPage(targetPage);
    // Set the page and load the corresponding items
    setPage(targetPage);
    const startIndex = (targetPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const newItems = dataAnnotation.slice(startIndex, endIndex);
    setVisibleData(newItems);
};
export const loadMoreDatatop = (
    currentPage: number,
    itemsPerPage: number,
    data: any[],
    setVisibleData: (data: any[] | ((prev: any[]) => any[])) => void,
    setCurrentPage: (page: number | ((prev: number) => number)) => void,
    setIsLoading: (isLoading: boolean) => void
) => {
    // if (isLoading) return; // Prevent loading if already loading or no more data
    setIsLoading(true);
    try {
        const startIndex = (currentPage - 1) * itemsPerPage - itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        if (startIndex >= 0 && currentPage > 0) {
            setCurrentPage((prev: number) => prev - 1);
            const newItems = data.slice(startIndex, endIndex);
            setVisibleData((prevItems: any[]) => [...newItems, ...prevItems]);
        }
    } catch (error) {
        console.error("Error loading more data from the top:", error);
    } finally {
        setTimeout(() => {
            setIsLoading(false);
        }, 500);
    }
};

// Load more data from the bottom (next page)
export const loadMoreDatabottom = (
    isLoading: boolean,
    currentPage: number,
    itemsPerPage: number,
    data: any[],
    page: number,
    setVisibleData: (data: any[] | ((prev: any[]) => any[])) => void,
    setPage: (page: number | ((prev: number) => number)) => void,
    setIsLoading: (isLoading: boolean) => void
) => {
    if (isLoading) return; // Prevent loading if already loading or no more data
    setIsLoading(true);
    try {
        const startIndex = itemsPerPage * page;
        const newItems = data.slice(startIndex, startIndex + itemsPerPage);
        // Check if we've reached the end of the data
        const maxPage = Math.ceil(data.length / itemsPerPage);
        if (newItems.length < itemsPerPage && currentPage <= maxPage) {
            setIsLoading(false);
        } else {
            setPage((page) => page + 1);
            setVisibleData((prevItems) => [...prevItems, ...newItems]);
        }
        // Increment the page number
    } catch (error) {
        console.error("Error loading more data from the bottom:", error);
    } finally {
        setTimeout(() => {
            setIsLoading(false);
        }, 500);
    }
};

export const scrollToElement = (ids: string, retryCount: number) => {
    const element = document.getElementById(`item-${ids}`);
    if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (retryCount > 0) {
        setTimeout(() => scrollToElement(ids, retryCount - 1), 100);
    } else {
        console.warn(`Element with id "item-${ids}" not found after retries.`);
    }
};
