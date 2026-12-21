import Swal from "sweetalert2";
const DownloadDataset = async (
    response: any,
    datasetName: string,
    setLoading: (loading: boolean) => void
) => {
    try {
        setLoading(true);
        if (!response) {
            Swal.fire({
                title: "Error",
                text: "Failed to download dataset",
                icon: "error",
                showConfirmButton: true,
            });
            throw new Error("Failed to download dataset");
        }
        const blob = new Blob([response.data], {
            type: "application/octet-stream",
        });

        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${datasetName}.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    } catch (error: any) {
        console.error("Error downloading dataset:", error);
        Swal.fire({
            title: "Error",
            text: error.message || "Failed to download dataset",
            icon: "error",
            showConfirmButton: true,
        });
    } finally {
        setLoading(false);
    }
};

export { DownloadDataset };
