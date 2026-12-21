function toggleContainer(containerId, iconId) {
  const container = document.getElementById(containerId);
  const header = document.getElementById(iconId);
  const icon = header.querySelector(".fas");

  if (!container || !icon) return;

  const isHidden = container.style.display === "none";
  container.style.display = isHidden ? "block" : "none";
  icon.classList.toggle("fa-chevron-down", !isHidden);
  icon.classList.toggle("fa-chevron-up", isHidden);
}

function openContainer(tool_type) {
  const container = document.getElementById(
    `augmentationContainer${tool_type}`
  );
  const header = document.getElementById(
    `toggleAugmentationHeader${tool_type}`
  );
  const icon = header.querySelector(".fas");

  if (!container || !icon) return;

  container.style.display = "block";
  icon.classList.remove("fa-chevron-down");
  icon.classList.add("fa-chevron-up");
}

function closeContainer(tab_name) {
  const tool_type_map = {
    "green-tool": "Green",
    "blue-tool": "Blue",
    "seg-tool": "Seg",
    "red-tool": "Red",
  };
  const tool_type = tool_type_map[tab_name];
  const container = document.getElementById(
    `augmentationContainer${tool_type}`
  );
  const header = document.getElementById(
    `toggleAugmentationHeader${tool_type}`
  );
  const icon = header.querySelector(".fas");

  if (!container || !icon) return;

  container.style.display = "none";
  icon.classList.remove("fa-chevron-up");
  icon.classList.add("fa-chevron-down");
}

function createProgressBar(cell, formatterParams) {
  const status_training = cell.getRow().getData().status;
  var progress = Math.floor(cell.getValue() * 100);
  if (progress === 0) {
    progress = 1;
  }
  const barColor = status_training ? "#34eb9e" : "#f08484";
  return `<div class="progress-bar-container">
                <div class="progress-bar" style="width: ${progress}%; background-color: ${barColor}"></div>
                <span class="progress-text">${progress}%</span>
            </div>`;
}

function InitProjectNameSelect(tool_type) {
  const projectNameSelect = document.getElementById(
    `project_name-${tool_type}`
  );
  projectNameSelect.innerHTML = "";
  GetProjectName().then((project_names) => {
    project_names.forEach((project_name) => {
      const option = document.createElement("option");
      option.value = project_name;
      option.text = project_name;
      projectNameSelect.appendChild(option);
    });
    document.getElementById(`project_name-${tool_type}`).selectedIndex = -1;
  });
}

async function InitDatasetNameSelect(currentTab) {
  const datasetNameSelect = document.getElementById(`dataset_id-${currentTab}`);
  const testDatasetNameSelect = document.getElementById(
    `test_dataset_id-${currentTab}`
  );
  datasetNameSelect.innerHTML = "";
  testDatasetNameSelect.innerHTML = "";
  const project_name = document.getElementById(
    `project_name-${currentTab}`
  ).value;
  if (currentTab === "green-tool") {
    tool_type = "green";
  } else if (currentTab === "blue-tool") {
    tool_type = "blue";
  } else if (currentTab === "seg-tool") {
    tool_type = "seg";
  } else if (currentTab === "red-tool") {
    tool_type = "red";
  }
  let dataset_names = await GetDatasetName(project_name, tool_type);
  if (tool_type === "red") {
    let seg_dataset_names = await GetDatasetName(project_name, "seg");
    dataset_names = dataset_names.concat(seg_dataset_names);
  }
  dataset_names.forEach((dataset_name) => {
    const option1 = document.createElement("option");
    const option2 = document.createElement("option");
    option1.value = dataset_name;
    option1.text = dataset_name;
    option2.value = dataset_name;
    option2.text = dataset_name;
    datasetNameSelect.appendChild(option1);
    testDatasetNameSelect.appendChild(option2);
  });
}

async function InitPretrainedModelSelect(currentTab) {
  const pretrainedModelSelect = document.getElementById(
    `pretrained_model-${currentTab}`
  );
  pretrainedModelSelect.innerHTML = "";
  let tool_type = "";
  let model_name = "";
  if (currentTab === "green-tool") {
    tool_type = "Green Tool";
  } else if (currentTab === "blue-tool") {
    tool_type = "Blue Tool";
  } else if (currentTab === "seg-tool") {
    tool_type = "Seg Tool";
  } else if (currentTab === "red-tool") {
    tool_type = "Red Tool";
  }
  model_name = document.getElementById(`model_name-${currentTab}`).value;
  let response = await fetch(`/ai_training/get_pretrained_model`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      training_type: tool_type,
      model_name: model_name,
    }),
  });
  const data = await response.json();
  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.text = "Default";
  pretrainedModelSelect.appendChild(defaultOption);
  for (let i = 0; i < data.data.length; i++) {
    const option = document.createElement("option");
    option.value = data.data[i];
    option.text = data.data[i];
    pretrainedModelSelect.appendChild(option);
  }
  pretrainedModelSelect.selectedIndex = 0;
}

function search_status_table(keyword) {
  const filteredData = table
    .getData()
    .filter(
      (status) =>
        status.training_name.toLowerCase().includes(keyword) ||
        status.project_name.toLowerCase().includes(keyword) ||
        status.training_type.toLowerCase().includes(keyword) ||
        status.dataset_name.toLowerCase().includes(keyword) ||
        status.test_dataset_name.toLowerCase().includes(keyword)
    );
  table.replaceData(filteredData);
}

function updateSplitRatiosGreenTool(changedSlider) {
  const trainSlider = document.getElementById("split_ratio_train-green-tool");
  const validateSlider = document.getElementById(
    "split_ratio_validate-green-tool"
  );
  const trainOutput = document.getElementById(
    "split_ratio_train_output-green-tool"
  );
  const validateOutput = document.getElementById(
    "split_ratio_validate_output-green-tool"
  );

  if (changedSlider !== "train") {
    trainSlider.value = (1 - parseFloat(validateSlider.value)).toFixed(2);
  }
  if (changedSlider !== "validate") {
    validateSlider.value = (1 - parseFloat(trainSlider.value)).toFixed(2);
  }

  trainOutput.value = trainSlider.value;
  validateOutput.value = validateSlider.value;

  setDefaultSlider(trainSlider, "#8cc268");
  setDefaultSlider(validateSlider, "#8cc268");
}

async function GetProjectName() {
  const project_names = [];
  const response = await fetch("/project_manager/projects/project_names");
  const data = await response.json();
  if (data.status) {
    data.data.project_names.forEach((project) => {
      project_names.push(project);
    });
  }
  return project_names;
}

async function GetDatasetName(project_name, tool_type) {
  const dataset_names = [];
  if (project_name === "") {
    return dataset_names;
  }
  const response = await fetch(
    `/datasets/projects/${project_name}/dataset_names/type/${tool_type}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    }
  );
  const data = await response.json();
  if (data.status) {
    data.data.dataset_names.forEach((dataset_name) => {
      dataset_names.push(dataset_name);
    });
  }
  return dataset_names;
}

async function init_selection(label_tool_type, project_name) {
  const project_name_select = document.getElementById(
    `project_name-${label_tool_type}`
  );
  for (let i = 0; i < project_name_select.options.length; i++) {
    if (project_name_select.options[i].text === project_name) {
      project_name_select.selectedIndex = i;
      break;
    }
  }
  await InitPretrainedModelSelect(label_tool_type);
  await InitDatasetNameSelect(label_tool_type);
}

function create_training_green_form(data) {
  openContainer("Green");
  const { training, dataset, model, test } = data.training_config;
  const { augmentation } = dataset;
  const label_tool_type = "green-tool";

  const elements = {
    training_name: training.training_name,
    project_name: training.project_name,
    training_description: training.description,
    num_epochs: training.num_epochs,
    batch_size: training.batch_size,
    optimizer_name: training.optimizer_name,
    dataset_id: dataset.dataset_id,
    test_dataset_id: dataset.test_dataset_id,
    model_name: model.model_name,
    pretrained_model: training.pretrained_model,
    test_threshold: test.test_threshold,
  };

  const sliders = {
    split_ratio_train: training.split_ratio[0],
    split_ratio_validate: training.split_ratio[1],
    Flip: augmentation.Flip,
    Blur: augmentation.Blur,
    GaussNoise: augmentation.GaussNoise,
    Defocus: augmentation.Defocus,
    MotionBlur: augmentation.MotionBlur,
    Brightness: augmentation.Brightness,
    BrightnessContrast: augmentation.BrightnessContrast,
    Downscale: augmentation.Downscale,
    Rotate: augmentation.Rotate,
  };

  tabLinks[0].click();
  setTimeout(async () => {
    await init_selection(label_tool_type, elements.project_name);

    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(`${id}-${label_tool_type}`);
      if (element.tagName === "SELECT") {
        Array.from(element.options).some((option, index) => {
          if (option.text === value) {
            element.selectedIndex = index;
            return true;
          }
        });
      } else {
        element.value = value;
      }
    });

    Object.entries(sliders).forEach(([id, value]) => {
      const slider = document.getElementById(`${id}-${label_tool_type}`);
      const output = document.getElementById(`${id}_output-${label_tool_type}`);
      if (slider && output) {
        slider.value = value;
        output.innerHTML = value;
        setDefaultSlider(slider, "#8cc268");
      }
    });
  }, 100);
}

async function create_training_blue_form(data) {
  openContainer("Blue");
  const { training, dataset, model } = data.training_config;
  const { augmentation } = dataset;
  const label_tool_type = "blue-tool";
  const elements = {
    training_name: training.training_name,
    project_name: training.project_name,
    training_description: training.description,
    num_epochs: training.num_epochs,
    batch_size: training.batch_size,
    dataset_id: dataset.dataset_id,
    test_dataset_id: dataset.test_dataset_id,
    model_name: model.model_name,
    test_threshold: training.test_threshold,
    pretrained_model: training.pretrained_model,
  };
  const sliders = {
    Degree: augmentation.degree,
    Shear: augmentation.shear,
    Translate: augmentation.translate,
    Mixup: augmentation.mixup,
    Mosaic: augmentation.mosaic,
    Flip: augmentation.flip,
  };

  tabLinks[1].click();
  setTimeout(async () => {
    await init_selection(label_tool_type, elements.project_name);

    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(`${id}-${label_tool_type}`);
      if (element.tagName === "SELECT") {
        Array.from(element.options).some((option, index) => {
          if (option.text === value) {
            element.selectedIndex = index;
            return true;
          }
        });
      } else {
        element.value = value;
      }
    });

    Object.entries(sliders).forEach(([id, value]) => {
      const slider = document.getElementById(`${id}-${label_tool_type}`);
      const output = document.getElementById(`${id}_output-${label_tool_type}`);
      if (slider && output) {
        slider.value = value;
        output.innerHTML = value;
        setDefaultSlider(slider, "#3498db");
      }
    });
  }, 100);
}

function create_training_red_form(data) {
  openContainer("Red");
  const { training, dataset, model } = data.training_config;
  const { augmentation } = dataset;
  const label_tool_type = "red-tool";
  const elements = {
    training_name: training.training_name,
    project_name: training.project_name,
    training_description: training.description,
    num_epochs: training.num_epochs,
    batch_size: training.batch_size,
    dataset_id: dataset.dataset_id,
    test_dataset_id: dataset.test_dataset_id,
    model_name: model.model_name,
    test_threshold: training.test_threshold,
    image_size: model.model_size,
    pretrained_model: training.pretrained_model,
  };
  const sliders = {
    Flip: augmentation.flip,
    ShiftRotate: augmentation.shift_rotate,
    Perspective: augmentation.perspective,
    Blur: augmentation.blur,
    GaussNoise: augmentation.gauss_noise,
    BrightnessContrast: augmentation.brightness_contrast,
  };

  tabLinks[2].click();
  setTimeout(async () => {
    await init_selection(label_tool_type, elements.project_name);

    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(`${id}-${label_tool_type}`);
      if (element.tagName === "SELECT") {
        Array.from(element.options).some((option, index) => {
          if (option.text === value) {
            element.selectedIndex = index;
            return true;
          }
        });
      } else {
        element.value = value;
      }
    });

    Object.entries(sliders).forEach(([id, value]) => {
      const slider = document.getElementById(`${id}-${label_tool_type}`);
      const output = document.getElementById(`${id}_output-${label_tool_type}`);
      if (slider && output) {
        slider.value = value;
        output.innerHTML = value;
        setDefaultSlider(slider, "#ff0000");
      }
    });

    const testThresholdSlider = document.getElementById(
      `test_threshold-${label_tool_type}`
    );
    if (testThresholdSlider) {
      setDefaultSlider(testThresholdSlider, "#ff0000");
    }
  }, 100);
}

function create_training_seg_form(data) {
  openContainer("Seg");
  const { training, dataset, model } = data.training_config;
  const { augmentation } = dataset;
  const label_tool_type = "seg-tool";
  const elements = {
    training_name: training.training_name,
    project_name: training.project_name,
    training_description: training.description,
    num_epochs: training.num_epochs,
    batch_size: training.batch_size,
    dataset_id: dataset.dataset_id,
    test_dataset_id: dataset.test_dataset_id,
    model_name: model.model_name,
    test_threshold: training.test_threshold,
    image_size: model.model_size,
    pretrained_model: training.pretrained_model,
  };
  const sliders = {
    Flip: augmentation.flip,
    ShiftRotate: augmentation.shift_rotate,
    Perspective: augmentation.perspective,
    Blur: augmentation.blur,
    GaussNoise: augmentation.gauss_noise,
    BrightnessContrast: augmentation.brightness_contrast,
  };

  tabLinks[3].click();
  setTimeout(async () => {
    await init_selection(label_tool_type, elements.project_name);

    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(`${id}-${label_tool_type}`);
      if (element.tagName === "SELECT") {
        Array.from(element.options).some((option, index) => {
          if (option.text === value) {
            element.selectedIndex = index;
            return true;
          }
        });
      } else {
        element.value = value;
      }
    });

    Object.entries(sliders).forEach(([id, value]) => {
      const slider = document.getElementById(`${id}-${label_tool_type}`);
      const output = document.getElementById(`${id}_output-${label_tool_type}`);
      if (slider && output) {
        slider.value = value;
        output.innerHTML = value;
        setDefaultSlider(slider, "#e7662a");
      }
    });

    const testThresholdSlider = document.getElementById(
      `test_threshold-${label_tool_type}`
    );
    if (testThresholdSlider) {
      setDefaultSlider(testThresholdSlider, "#e7662a");
    }
  }, 100);
}

function setDefaultSlider(slider, color) {
  if (!slider) return;

  const { min, max, value } = slider;
  const percentage = ((value - min) / (max - min)) * 100;
  slider.style.background = `linear-gradient(to right, ${color} 0%, ${color} ${percentage}%, #fff ${percentage}%, #fff 100%)`;
}

function initializeSliders(className, color) {
  const sliders = document.getElementsByClassName(className);
  Array.from(sliders).forEach((slider) => {
    setDefaultSlider(slider, color);
    slider.addEventListener("input", function () {
      setDefaultSlider(this, color);
    });
  });
}

function setDefaultSliders() {
  initializeSliders("green-slider", "#8cc268");
  initializeSliders("blue-slider", "#3498db");
  initializeSliders("seg-slider", "#e7662a");
  initializeSliders("red-slider", "#e7662a");
}

function create_chart_options(chart_name) {
  return {
    chart: {
      height: 550,
      type: "area",
      zoom: {
        enabled: false,
      },
    },
    tooltip: {
      y: {
        formatter: function (val) {
          return val ? val.toFixed(6) : 0;
        },
      },
    },
    dataLabels: {
      enabled: false,
    },
    stroke: {
      curve: "straight",
    },
    series: [
      {
        name: "train",
        data: [],
      },
      {
        name: "val",
        data: [],
      },
    ],
    title: {
      text: chart_name,
      align: "left",
      style: {
        fontSize: "14px",
      },
    },
    xaxis: {
      axisBorder: { show: true },
      axisTicks: { show: true },
    },
    yaxis: {
      tickAmount: 10,
      labels: {
        style: { color: "#8e8da4" },
        offsetY: -7,
        show: true,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      max: chart_name === "accuracy" ? 1 : undefined,
      min: 0,
      show: true,
    },
    fill: {
      opacity: 0.5,
    },

    grid: {
      yaxis: { lines: { offsetX: -30 } },
      padding: { left: 20 },
    },
  };
}
document.addEventListener("DOMContentLoaded", function () {
  const augmentationHeaders = {
    toggleAugmentationHeaderGreen: "augmentationContainerGreen",
    toggleAugmentationHeaderBlue: "augmentationContainerBlue",
    toggleAugmentationHeaderSeg: "augmentationContainerSeg",
    toggleAugmentationHeaderRed: "augmentationContainerRed",
  };

  Object.entries(augmentationHeaders).forEach(([headerId, containerId]) => {
    const header = document.getElementById(headerId);
    if (header) {
      header.addEventListener("click", () => {
        toggleContainer(containerId, headerId);
      });
    }
  });

  setDefaultSliders();
});
