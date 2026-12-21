import { useEffect, useState } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbList,
} from "../components/ui/breadcrumb";
import { Button } from "../components/ui/button";
import { useLocation } from "react-router-dom";
import SettingLabel from "../components/common/setting-label";
import { useAnnotationStore } from "../components/store/annotation-store";
import SettingAnnotation from "../components/common/setting-annotion";
import { useSettingStore } from "../components/store/setting-store";
import {
  fetchDataDataset,
  fetchDataLabel,
} from "../components/services/dataset-service";
import { SettingsIcon, SquarePenIcon } from "lucide-react";
import { useKeyStore } from "../components/store/key-store";
import DetailDatasetPopup from "../components/common/detail-dataset";
import { useCardStore } from "../components/store/card-store";
import Tippy from "@tippyjs/react";
import CreateDataset from "../components/common/create-dataset";
import ModeDrawerHome from "../components/common/mode-drawer-home";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Label } from "../components/ui/label";
import Api from "../hooks/api";
import { Input } from "../components/ui/input";

const api = new Api();
export function Layout() {
  const pathname = useLocation();
  const {
    setDatasetName,
    setDatasetType,
    setDatasetDescription,
    setDatasetLabel,
    setDatasetId,
    setChoiceProject,
    setChoiceToolsName,
    setCheckEvenFilter,
  } = useSettingStore();
  const [showSettings, setShowSettings] = useState(false);
  const [showCreateDataset, setShowCreateDataset] = useState(false);
  const { setKey } = useKeyStore();
  const isHomePage =
    pathname.pathname === "/" || pathname.pathname === "/label_tool";
  const styleTop = isHomePage ? "mb-2" : "";
  const { showSettingsAnnotation, setShowSettingsAnnotation } =
    useAnnotationStore();
  const { showDetailDataset, setShowDetailDataset } = useCardStore();
  const breadcrumbItems = pathname.pathname.split("/").filter(Boolean);
  const breadcrumbItem = (item: string, index: number) => (
    <>
      <BreadcrumbSeparator key={`separator-${index}`} />
      <BreadcrumbItem key={index}>
        {breadcrumbItems.length >= 2 ? (
          <BreadcrumbLink
            className="capitalize"
            href={`/${breadcrumbItems.slice(0, index + 3).join("/")}`}
          >
            {item}
          </BreadcrumbLink>
        ) : null}
      </BreadcrumbItem>
    </>
  );
  const [listProjectName, setListProjectName] = useState<string[]>([]);
  const [listToolsName, setListToolsName] = useState<string[]>([]);

  const handleLoadProject = async () => {
    const projects = await api.loadProjects();
    const listProjectName = projects.data.projects.map((project: any) => project.project_name);
    listProjectName.unshift("All Projects");
    setListProjectName(listProjectName);

  }
  const handleLoadTools = () => {
    setListToolsName(["All Tools", "GreenTool", "BlueTool", "RedTool", "SegTool"]);
  }
  useEffect(() => {
    handleLoadProject();
    handleLoadTools();
  }, []);

  const handleShowSettings = async () => {
    const datasetId = pathname.pathname.split("/")[3];
    const dataset = await fetchDataDataset(datasetId);
    const datasetLabel = await fetchDataLabel(datasetId);
    setDatasetName(dataset?.data?.dataset_name || " ");
    setDatasetType(dataset?.data?.dataset_type || " ");
    setDatasetLabel(datasetLabel || []);
    setDatasetDescription(dataset?.data?.dataset_description || " ");
    setDatasetId(datasetId);
    setShowSettings(true);
    setKey(false);
  };
  const handleCreateDataset = () => {
    setShowCreateDataset(true);
  };
  const handleSelectProject = (project: string) => {
    setChoiceProject(project);
  }
  const handleSelectTools = (tools: string) => {
    setChoiceToolsName(tools);
  }
  const handleFilterTools = (toolsName: string) => {
    setCheckEvenFilter(toolsName);
  }
  return (
    <Breadcrumb className="border-b pl-4 pr-4 pt-1 pb-1">
      <BreadcrumbList className={styleTop}>
        <BreadcrumbLink href="/label_tool">
          <img
            src="/assets/images/ims_logo.png"
            alt="Home"
            className="w-20 h-8"
          />
        </BreadcrumbLink>
        {breadcrumbItems.length > 0 && breadcrumbItem(breadcrumbItems[1], 0)}
        <ModeDrawerHome />

        {!isHomePage ? (
          <>
            <Tippy content="Settings">
              <Button
                className="ml-auto text-sm hidden sm:block"
                onClick={handleShowSettings}
              >
                <SettingsIcon className="w-4 h-4" />
              </Button>
            </Tippy>
            <SettingLabel
              showSettings={showSettings}
              setShowSettings={setShowSettings}
            />
            <SettingAnnotation
              showSettingsAnnotation={showSettingsAnnotation}
              setShowSettingsAnnotation={setShowSettingsAnnotation}
            />
          </>
        ) : (
          <>
            <div className="flex row items-center">
              <Label className="mr-2 hidden sm:block " htmlFor="project">
                Project
              </Label>
              <Select onValueChange={handleSelectProject}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Choose a project" />
                </SelectTrigger>
                <SelectContent>
                  {listProjectName.map((project, index) => (
                    <SelectItem key={index} value={project}>
                      {project}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex row items-center">
              <Label className="mr-2 hidden sm:block " htmlFor="theme">
                Tools
              </Label>
              <Select onValueChange={handleSelectTools}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Choose a tool" />
                </SelectTrigger>
                <SelectContent>
                  {listToolsName.map((tool, index) => (
                    <SelectItem key={index} value={tool}>
                      {tool}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex row items-center max-w-lg">
              <Label className="mr-2 hidden sm:block                                                                                                                                                                                                                                                                                                                                                                     " htmlFor="theme" >
                Search
              </Label>
              <Input onChange={(e) => handleFilterTools(e.target.value)} type='text' placeholder="Search Tool Name...." className="max-w-sm mr-2" />
            </div>
            <Tippy content="Create Dataset">
              <Button
                className="ml-auto text-sm hidden sm:block"
                onClick={handleCreateDataset}
              >
                <SquarePenIcon className="w-4 h-4" />
              </Button>
            </Tippy>
            <DetailDatasetPopup
              showDetailDataset={showDetailDataset}
              setShowDetailDataset={setShowDetailDataset}
            />
            <CreateDataset
              showCreateDataset={showCreateDataset}
              setShowCreateDataset={setShowCreateDataset}
            />

          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
