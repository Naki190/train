import { useNavigate, useParams } from "react-router-dom";
import { LabelAnnotation, columns } from "./columns";
import { DataTable } from "./data-table";
import { useEffect, useState } from "react";
import { Atom } from "react-loading-indicators";
import { useAnnotationStore, DataStoreState } from "../../store/annotation-store";
import { fetchDataAnnotation, uploadImages, uploadZipImages } from "../../services/annotion-service";
import { v4 as uuidv4 } from 'uuid';
export default function Annotation() {
  const { datasetId } = useParams();
  const { loadingAnnotation, setLoadingAnnotation } = useAnnotationStore();
  const navigate = useNavigate();
  const { setData, data, setDataNotAnnotated } = useAnnotationStore();
  const [progress, setProgress] = useState(0);
  const CheckAnnotated = (data: DataStoreState[]) => {
    const annotated = data.filter((item) => !item.is_annotated);
    return annotated
  }
  useEffect(() => {
    const fetchData = async () => {
      setTimeout(async () => {
        setLoadingAnnotation(true);
        const result = await fetchDataAnnotation(datasetId as string);
        setData(result as any[]);
        setDataNotAnnotated(CheckAnnotated(result as any[]));
        setLoadingAnnotation(false);
      }, 500);
    };
    fetchData();
  }, []);


  const handleLoadTagsToolLabel = async () => {
    setLoadingAnnotation(true);
  }
  const handleRowClick = (row: LabelAnnotation) => {
    navigate(`/label_tool/dataset/${datasetId}/${row.annotation_id}`);
    handleLoadTagsToolLabel();
  };

  const handleUpload = async (uploadData: { files: File[] }) => {
    const newDatas: DataStoreState[] = [];
    if (uploadData.files.some(file => file.name.endsWith('.zip'))) {
      await uploadZipImages(datasetId as string, uploadData.files, setProgress);
    } else {
      await uploadImages(datasetId as string, uploadData.files, setProgress);
      uploadData.files.forEach((file) => {
        const newData: DataStoreState = {
          annotation_id: uuidv4(),
          url_image: URL.createObjectURL(file),
          created_at: new Date(),
          last_update: new Date(),
          is_annotated: false,
          annotations: [],
          annotation_original: [],
        };
        newDatas.push(newData);
      });
      const newDataNotAnnotated = CheckAnnotated([...data, ...newDatas]);
      setData([...data, ...newDatas]);
      setDataNotAnnotated(newDataNotAnnotated);
    }
    window.location.reload();
  };
  return (
    <div className="px-4 mx-auto py-2">
      <DataTable
        columns={columns}
        onRowClick={handleRowClick}
        onUpload={handleUpload}
      />
      {loadingAnnotation && (
        <div className="flex justify-center items-center h-screen absolute top-0 left-0 w-full bg-opacity-60 bg-slate-100">
          <div className="z-1000">
            <Atom color="#32cd32" size="medium" text={`${progress}%`} textColor="" />
          </div>
        </div>
      )}
    </div>
  );
}
