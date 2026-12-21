import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import Highcharts from "highcharts";
import HighchartsReact from "highcharts-react-official";
import { useCardStore } from "../store/card-store";
import { Button } from "../ui/button";
import { Combine, Download, ListCheck } from "lucide-react";
import Tippy from "@tippyjs/react";
import "tippy.js/dist/tippy.css";
import { Atom } from "react-loading-indicators";
import {
  downloadDataset,
  fetchDataDatasetDetail,
  getMergeDatasets,
  mergeDataset,
} from "../services/dataset-service";
import { useEffect, useMemo, useRef, useState } from "react";
import { DownloadDataset } from "../utils/function-detail-dataset";
import Swal from "sweetalert2";
const DetailDatasetPopup = ({
  showDetailDataset,
  setShowDetailDataset,
}: {
  showDetailDataset: boolean;
  setShowDetailDataset: (show: boolean) => void;
}) => {
  const { dataDetails, setDataDetails } = useCardStore();
  const [dataChart, setDataChart] = useState<any[]>([]);
  const [dataChartColumn, setDataChartColumn] = useState<any[]>([]);
  const [dataInformation, setDataInformation] = useState<any>();
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingDownload, setLoadingDownload] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [showList, setShowList] = useState(false);
  const [mergeDatasets, setMergeDatasets] = useState<any[]>([]);
  const handleClose = () => {
    setShowDetailDataset(false);
    setDataDetails([]);
    setMergeDatasets([]);
    setShowList(false);
  };
  const loadDataDatasetDetail = async () => {
    if (dataDetails && dataDetails.length > 0 && dataDetails[0]?.dataName) {
      setLoading(true);
      try {
        const datasetDetail = await fetchDataDatasetDetail(
          dataDetails[0]?.dataName
        );
        if (dataDetails[0]?.dataId) {
          const mergeDatasets = await getMergeDatasets(dataDetails[0]?.dataId);
          setMergeDatasets(mergeDatasets);
        }
        setDataInformation(datasetDetail);
        if (datasetDetail) {
          const newDataChart = [
            {
              name: "Dataset Labeled",
              y: datasetDetail.finished_dataset,
            },
            {
              name: "Dataset Not Labeled",
              y: datasetDetail.total_dataset - datasetDetail.finished_dataset,
            },
          ];
          const newDataChartColumn = datasetDetail.classes.map((item: any) => {
            return {
              name: item,
              y: datasetDetail.annotation_by_class[item],
            };
          });
          setDataChart(newDataChart);
          setDataChartColumn(newDataChartColumn);
        }
      } catch (error) {
        console.error("Error fetching dataset detail:", error);
      } finally {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (showDetailDataset) {
      loadDataDatasetDetail();
    }
  }, [showDetailDataset, dataDetails]);
  useEffect(() => {}, [dataDetails]);

  const chartOptions = useMemo(
    () => ({
      chart: {
        type: "pie",
      },
      title: {
        text: "Data Label Overview",
      },
      accessibility: {
        enabled: true,
        announceNewData: {
          enabled: true,
        },
        point: {
          valueSuffix: "%",
        },
        description: "Data Label Overview",
        keyboardNavigation: {
          enabled: true,
        },
      },
      plotOptions: {
        pie: {
          allowPointSelect: true,
          cursor: "pointer",
          dataLabels: {
            enabled: true,
            format: "{point.name}: {point.percentage:.1f}%",
            style: {
              fontSize: "12px",
              fontWeight: "bold",
            },
          },
          showInLegend: true,
        },
      },
      tooltip: {
        pointFormat: "{series.name}: <b>{point.y}</b>",
      },
      series: [
        {
          name: "Label",
          type: "pie",
          colorByPoint: true,
          data: dataChart,
        } as Highcharts.SeriesPieOptions,
      ],
      credits: {
        enabled: false,
      },
    }),
    [dataChart]
  );

  const chartColumnOptions = useMemo(
    () => ({
      chart: {
        type: "column",
      },
      title: {
        text: "Data Class Overview",
      },
      xAxis: {
        type: "category",
      },
      yAxis: {
        min: 0,
        title: {
          text: "Values",
        },
      },
      accessibility: {
        announceNewData: {
          enabled: true,
        },
      },
      legend: {
        enabled: false,
      },
      plotOptions: {
        column: {
          borderWidth: 0,
          cursor: "pointer",
          dataLabels: {
            enabled: true,
            format: "{point.y}",
            style: {
              fontSize: "14px",
              fontWeight: "bold",
              color: "#fff",
            },
          },
          pointPadding: 0.2,
          groupPadding: 0.1,
        },
      },
      series: [
        {
          name: "Dataset Labeled",
          colorByPoint: true,
          data: dataChartColumn,
          type: "column",
        },
      ],
      credits: {
        enabled: false,
      },
    }),
    [dataChartColumn]
  );

  const handleShowMergeDataset = () => {
    setShowList(!showList);
  };

  const handleMergeDataset = async (dataset: any) => {
    const sourceDatasetId = dataDetails[0]?.dataId;
    const targetDatasetId = dataset.dataset_id;
    if (sourceDatasetId && targetDatasetId) {
      const status = await mergeDataset(sourceDatasetId, targetDatasetId);
      if (status) {
        Swal.fire({
          title: "Success",
          text: "Dataset merged successfully",
          icon: "success",
          timer: 1000,
          showConfirmButton: false,
        });
      } else {
        Swal.fire({
          title: "Error",
          text: "Failed to merge dataset",
          icon: "error",
          timer: 1000,
          showConfirmButton: false,
        });
      }
    }
  };

  const handleDownloadDataset = async () => {
    setLoadingDownload(true);
    if (dataDetails && dataDetails.length > 0 && dataDetails[0]?.dataName) {
      setProgress(0);
      const response = await downloadDataset(
        dataDetails[0]?.dataName,
        setProgress
      );
      if (response) {
        DownloadDataset(response, dataDetails[0]?.dataName, setLoadingDownload);
      }
    }
  };
  // useEffect(() => {
  //   if (progress > 0 && progress < 100) {
  //   }
  // }, [progress]);

  return (
    <Dialog open={showDetailDataset} onOpenChange={handleClose}>
      <DialogContent className="w-full max-w-screen-md bg-white rounded-lg shadow-lg h-[95vh] max-h-[95vh] overflow-hidden">
        <DialogHeader className="border-b">
          <DialogTitle className="text-3xl font-bold text-blue-500 pb-2 pt-2 pr-4">
            <div className="flex items-center justify-between">
              <span className="text-blue-500">
                {dataDetails &&
                  dataDetails.length > 0 &&
                  dataDetails[0]?.dataName}
              </span>

              <div className="flex items-end">
                <Tippy
                  content="List Dataset"
                  placement="bottom"
                  trigger="mouseenter"
                >
                  {/* < click show list dataset /> */}
                  <Button
                    className="ml-2"
                    variant="outline"
                    size="icon"
                    onClick={handleShowMergeDataset}
                  >
                    <ListCheck />
                  </Button>
                </Tippy>
                {showList && (
                  <div
                    ref={dropdownRef}
                    className="fixed top-[7%] right-[10%] overflow-y-scroll max-h-56 mt-2 w-36 bg-white border border-gray-200 rounded-lg shadow-lg z-10"
                  >
                    <ul>
                      {mergeDatasets?.length > 0 ? (
                        mergeDatasets.map((dataset: any) => (
                          <Tippy
                            content={`${dataset.dataset_name}`}
                            arrow={false}
                            placement="left"
                            trigger="mouseenter"
                          >
                            <li
                            key={dataset.dataset_id}
                            className="flex items-left justify-start px-2 overflow-hidden py-2 hover:bg-gray-100 cursor-pointer"
                            onClick={() => {
                              setShowList(false);
                              handleMergeDataset(dataset);
                            }}
                          >
                            <span className="w-2/3 text-left text-sm truncate text-black font-normal">
                              {dataset.dataset_name}
                            </span>
                            <div className="w-1/3 flex items-center justify-center">
                              <Combine className="w-4 h-4" />
                            </div>
                          </li>
                          </Tippy>
                        ))
                      ) : (
                        <li></li>
                      )}
                    </ul>
                  </div>
                )}
                <Tippy
                  content="Download Dataset"
                  placement="bottom"
                  trigger="mouseenter"
                >
                  <Button
                    onClick={handleDownloadDataset}
                    className="bg-blue-500 hover:bg-blue-600 hover:text-white text-white ml-2"
                    variant="outline"
                    size="icon"
                  >
                    <Download />
                  </Button>
                </Tippy>
              </div>
            </div>
          </DialogTitle>
        </DialogHeader>
        {loadingDownload && (
          <div className="flex justify-center items-center h-screen z-9999 absolute top-0 left-0 w-full bg-opacity-60 bg-slate-100">
            <div className="flex flex-col justify-center items-center">
              <Atom
                color="#32cd32"
                size="medium"
                text={`${progress}%`}
                textColor="#32cd32"
              />
            </div>
          </div>
        )}
        <div className="flex flex-col gap-4 overflow-y-auto">
          {loading ? (
            <div>Loading...</div> // Show loading text or spinner while data is loading
          ) : (
            <>
              <HighchartsReact highcharts={Highcharts} options={chartOptions} />
              <HighchartsReact
                highcharts={Highcharts}
                options={chartColumnOptions}
              />
            </>
          )}
        </div>
        <div className="flex flex-col mb-2 overflow-y-auto">
          {/* data information */}
          <h2 className="text-2xl font-bold">Data Information</h2>
          <div className="flex flex-row gap-2">
            <span className="font-bold">Dataset Type: </span>{" "}
            <span className="font-normal">{dataInformation?.dataset_type}</span>
            <span className="font-bold">Dataset Class: </span>{" "}
            <span className="font-normal">
              {dataInformation?.classes.join(", ")}
            </span>
            <span className="font-bold">Dataset Description: </span>{" "}
            <span className="font-normal">
              {dataInformation?.dataset_information}
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DetailDatasetPopup;
