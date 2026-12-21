import { CardDetail } from "./card-detail";
import { DataStoreState, useCardStore } from "../../store/card-store";
import { useEffect } from "react";
import Api from "../../../hooks/api";
import { useSettingStore } from "../../store/setting-store";
export function Card() {
  const { setDataSets, dataSets } = useCardStore();
  const { choiceProject, choiceToolsName, checkEvenFilter } = useSettingStore();
  useEffect(() => {
    const fetchData = async () => {
      setDataSets([]);
      const colors = {
        red: "bg-red-300",
        blue: "bg-blue-300",
        green: "bg-green-300",
        seg: "bg-orange-300",
      };
      const newDataActions: DataStoreState[] = [];
      const api = new Api();
      const convert_dataset_type = (dataset_type: string) => {
        switch (dataset_type) {
          case "seg":
            return "RedTool";
          case "blue":
            return "BlueTool";
          case "green":
            return "GreenTool";
          case "red":
            return "SegTool";
          default:
            return "AllTools";
        }
      };
      const result = await api.getDatasets();
      for (const dataset of result.data) {
        if (
          (choiceProject === dataset.project_name &&
            convert_dataset_type(dataset.dataset_type) === choiceToolsName) ||
          ((choiceProject === "All Projects" || choiceProject === "") &&
            convert_dataset_type(dataset.dataset_type) === choiceToolsName) ||
          (choiceProject === dataset.project_name &&
            (choiceToolsName === "All Tools" || choiceToolsName === "")) ||
          ((choiceProject === "All Projects" || choiceProject === "") && (choiceToolsName === "All Tools" || choiceToolsName === ""))
        ) {
          const newData: DataStoreState = {
            dataId: dataset.dataset_id,
            dataName: dataset.dataset_name,
            projectName: dataset.project_name,
            dataDescription: dataset.dataset_description,
            dataType: dataset.dataset_type,
            dataImage: api.api_url + dataset.dataset_image_path,
            dataCreatedAt: dataset.created_at,
            dataColor: colors[dataset.dataset_type as keyof typeof colors],
          };
          newDataActions.push(newData);
        }
      }
      setDataSets(newDataActions);
    };
    if (checkEvenFilter === "") fetchData();
    else {
      const datasets = dataSets.filter((item: DataStoreState) => item.dataName?.toLowerCase()?.includes(checkEvenFilter?.toLowerCase()));
      setDataSets(datasets);
    }
  }, [setDataSets, choiceProject, choiceToolsName, checkEvenFilter]);
  return (
    <div className="grid gap-8 grid-cols-4 xl:grid-cols-4 lg:grid-cols-2 sm:grid-cols-1 min-[320px]:grid-cols-1 m-4 ">
      {dataSets.map((detail) => (
        <CardDetail key={detail.dataId} data={detail} />
      ))}
    </div>
  );
}
