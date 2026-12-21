const tabLinks = document.querySelectorAll(".tab-link");
const contents = document.querySelectorAll(".tab-content");
const activeTab = document.querySelector(".tab-link.active");
var current_training_name = "";
var accuracy_chart = null;
var loss_chart = null;
var enable_update_status = false;

var training_table = new Tabulator("#statusTable", {
  layout: "fitColumns",
  height: "100%",
  responsiveLayout: "hide",
  resizableColumnFit: false,
  dataAligned: true,
  dataCentered: true,
  resizableColumns: false,
  initialSort: [{ column: "created_at", dir: "desc" }],
  columns: [
    {
      title: "Training",
      field: "training_name",
      hozAlign: "center",
      resizable: false,
    },
    {
      title: "Project",
      field: "project_name",
      hozAlign: "center",
      resizable: false,
    },
    {
      title: "Type",
      field: "training_type",
      hozAlign: "center",
      resizable: false,
      formatter: function(cell) {
        return "";
      }
    },
    {
      title: "Dataset",
      field: "dataset_name",
      hozAlign: "center",
      resizable: false,
    },
    {
      title: "Test",
      field: "test_dataset_name",
      hozAlign: "center",
      resizable: false,
    },

    {
      title: "Progress",
      field: "progress",
      formatter: createProgressBar,
      width: 300,
      hozAlign: "center",
      resizable: false,
    },
    {
      title: "Accuracy",
      field: "best_accuracy",
      width: 100,
      hozAlign: "center",
      resizable: false,
    },
    {
      title: "Done",
      field: "finished",
      formatter: "tickCross",
      hozAlign: "center",
      resizable: false,
      width: 80,
    },
    {
      title: "Created",
      field: "created_at",
      width: 200,
      hozAlign: "center",
      dir: "desc",
      resizable: false,
      formatter: function(cell) {
        const date = new Date(cell.getValue())
        return date.toLocaleString()
      }
    },
    {
      title: "Action",
      field: "action",
      formatter: createActionButtons,
      width: 100,
      hozAlign: "center",
      resizable: false,
    },
  ],
  rowFormatter: function (row) {
    var cell = row.getCell("training_type");
    if (row.getData().training_type === "Green Tool") {
      cell.getElement().style.backgroundColor = "#34eb9e";
    } else if (row.getData().training_type === "Blue Tool") {
      cell.getElement().style.backgroundColor = "#34ebcd";
    } else if (row.getData().training_type === "Seg Tool") {
      cell.getElement().style.backgroundColor = "#FFA500";
    } else if (row.getData().training_type === "Red Tool") {
      cell.getElement().style.backgroundColor = "#FF0000";
    }
  },
});
training_table.on("cellClick", function (e, cell) {
  const training_name = cell.getRow().getData().training_name;
  const detail_btn = document.getElementById(training_name);
  const column_clicked = cell.getField();
  if (column_clicked !== "action" && detail_btn) {
    current_training_name = training_name;
    create_chart();
    update_chart(training_name);
    detail_btn.click();
  }
});

document
  .getElementById("GreenRegisterForm")
  .addEventListener("submit", function (event) {
    event.preventDefault();
    const training_name = document.getElementById(
      "training_name-green-tool"
    ).value;
    const project_name = document.getElementById(
      "project_name-green-tool"
    ).value;
    const description = document.getElementById(
      "training_description-green-tool"
    ).value;
    const dataset_name = document.getElementById("dataset_id-green-tool").value;
    const test_dataset_name = document.getElementById(
      "test_dataset_id-green-tool"
    ).value;
    const model_name = document.getElementById("model_name-green-tool").value;
    const num_epochs = document.getElementById("num_epochs-green-tool").value;
    const batch_size = document.getElementById("batch_size-green-tool").value;
    const optimizer_name = document.getElementById(
      "optimizer_name-green-tool"
    ).value;
    const test_threshold = document.getElementById(
      "test_threshold-green-tool"
    ).value;
    const pretrained_model = document.getElementById(
      "pretrained_model-green-tool"
    ).value;

    const augmentation = {
      Flip: parseFloat(document.getElementById("Flip-green-tool").value),
      Blur: parseFloat(document.getElementById("Blur-green-tool").value),
      GaussNoise: parseFloat(
        document.getElementById("GaussNoise-green-tool").value
      ),
      Defocus: parseFloat(document.getElementById("Defocus-green-tool").value),
      MotionBlur: parseFloat(
        document.getElementById("MotionBlur-green-tool").value
      ),
      Brightness: parseFloat(
        document.getElementById("Brightness-green-tool").value
      ),
      BrightnessContrast: parseFloat(
        document.getElementById("BrightnessContrast-green-tool").value
      ),
      Downscale: parseFloat(
        document.getElementById("Downscale-green-tool").value
      ),
      Rotate: parseFloat(document.getElementById("Rotate-green-tool").value),
    };

    const train_ratio = parseFloat(
      document.getElementById("split_ratio_train-green-tool").value
    );
    const validate_ratio = parseFloat(
      document.getElementById("split_ratio_validate-green-tool").value
    );

    const split_ratio = [train_ratio, validate_ratio];
    const data = {
      training_name,
      project_name,
      description,
      dataset_name,
      test_dataset_name,
      model_name,
      pretrained_model,
      num_epochs: parseInt(num_epochs),
      batch_size: parseInt(batch_size),
      optimizer_name,
      test_threshold: parseFloat(test_threshold),
      augmentation,
      split_ratio,
    };

    const overlay = document.getElementById("overlay2");
    overlay.style.display = "flex";

    fetch("/ai_training/green_register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    })
      .then((response) => response.json())
      .then((data) => {
        overlay.style.display = "none";
        if (data.status) {
          tabLinks[4].click();
          Swal.fire({
            title: "Success",
            text: "Green Training added successfully",
            type: "success",
            showConfirmButton: false,
            timer: 1500,
          });
          document.getElementById("GreenRegisterForm").reset();
        } else {
          Swal.fire({
            title: "Error",
            text: data.message || (Array.isArray(data) ? data[1] : "Failed to start training"),
            type: "error",
            showConfirmButton: true,
          });
        }
      })
      .catch((error) => {
        overlay.style.display = "none";
        Swal.fire({
          title: "Error",
          text: error.message,
          type: "error",
          showConfirmButton: true,
        });
      });
  });
document
  .getElementById("BlueRegisterForm")
  .addEventListener("submit", function (event) {
    event.preventDefault();
    const training_name = document.getElementById(
      "training_name-blue-tool"
    ).value;
    const project_name = document.getElementById(
      "project_name-blue-tool"
    ).value;
    const description = document.getElementById(
      "training_description-blue-tool"
    ).value;
    const dataset_name = document.getElementById("dataset_id-blue-tool").value;
    const test_dataset_name = document.getElementById(
      "test_dataset_id-blue-tool"
    ).value;
    const model_name = document.getElementById("model_name-blue-tool").value;
    const num_epochs = document.getElementById("num_epochs-blue-tool").value;
    const batch_size = document.getElementById("batch_size-blue-tool").value;
    const image_size = document.getElementById("image_size-blue-tool").value;
    const test_threshold = document.getElementById(
      "test_threshold-blue-tool"
    ).value;
    const pretrained_model = document.getElementById(
      "pretrained_model-blue-tool"
    ).value;
    const augmentation = {
      degree: parseFloat(document.getElementById("Degree-blue-tool").value),
      shear: parseFloat(document.getElementById("Shear-blue-tool").value),
      translate: parseFloat(
        document.getElementById("Translate-blue-tool").value
      ),
      flip: parseFloat(document.getElementById("Flip-blue-tool").value),
      mixup: parseFloat(document.getElementById("Mixup-blue-tool").value),
      mosaic: parseFloat(document.getElementById("Mosaic-blue-tool").value),
    };
    const data = {
      training_name,
      project_name,
      description,
      dataset_name,
      test_dataset_name,
      model_name,
      pretrained_model,
      num_epochs: parseInt(num_epochs),
      batch_size: parseInt(batch_size),
      image_size: parseInt(image_size),
      test_threshold: parseFloat(test_threshold),
      augmentation,
    };
    const overlay = document.getElementById("overlay2");
    overlay.style.display = "flex";
    fetch("/ai_training/blue_register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    })
      .then((response) => response.json())
      .then((data) => {
        overlay.style.display = "none";
        if (data.status) {
          tabLinks[4].click();
          Swal.fire({
            title: "Success",
            text: "Blue Training added successfully",
            type: "success",
            showConfirmButton: false,
            timer: 1500,
          });
          document.getElementById("BlueRegisterForm").reset();
        } else {
          Swal.fire({
            title: "Error",
            text: data.message || (Array.isArray(data) ? data[1] : "Failed to start training"),
            type: "error",
            showConfirmButton: true,
          });
        }
      })
      .catch((error) => {
        overlay.style.display = "none";
        Swal.fire({
          title: "Error",
          text: error.message,
          type: "error",
          showConfirmButton: true,
        });
      });
  });
document
  .getElementById("RedRegisterForm")
  .addEventListener("submit", function (event) {
    event.preventDefault();
    const training_name = document.getElementById(
      "training_name-red-tool"
    ).value;
    const project_name = document.getElementById("project_name-red-tool").value;
    const description = document.getElementById(
      "training_description-red-tool"
    ).value;
    const dataset_name = document.getElementById("dataset_id-red-tool").value;
    const test_dataset_name = document.getElementById(
      "test_dataset_id-red-tool"
    ).value;
    const model_name = document.getElementById("model_name-red-tool").value;
    const num_epochs = document.getElementById("num_epochs-red-tool").value;
    const batch_size = document.getElementById("batch_size-red-tool").value;
    const image_size = document.getElementById("image_size-red-tool").value;
    const test_threshold = document.getElementById(
      "test_threshold-red-tool"
    ).value;
    const pretrained_model = document.getElementById(
      "pretrained_model-red-tool"
    ).value;
    const augmentation = {
      flip: parseFloat(document.getElementById("Flip-red-tool").value),
      shift_rotate: parseFloat(
        document.getElementById("ShiftRotate-red-tool").value
      ),
      perspective: parseFloat(
        document.getElementById("Perspective-red-tool").value
      ),
      blur: parseFloat(document.getElementById("Blur-red-tool").value),
      gauss_noise: parseFloat(
        document.getElementById("GaussNoise-red-tool").value
      ),
      brightness_contrast: parseFloat(
        document.getElementById("BrightnessContrast-red-tool").value
      ),
    };
    const data = {
      training_name,
      project_name,
      description,
      dataset_name,
      test_dataset_name,
      model_name,
      num_epochs: parseInt(num_epochs),
      batch_size: parseInt(batch_size),
      image_size: parseInt(image_size),
      test_threshold: parseFloat(test_threshold),
      pretrained_model,
      augmentation,
    };
    const overlay = document.getElementById("overlay2");
    overlay.style.display = "flex";
    fetch("/ai_training/red_register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    })
      .then((response) => response.json())
      .then((data) => {
        overlay.style.display = "none";
        if (data.status) {
          tabLinks[4].click();
          Swal.fire({
            title: "Success",
            text: "Red Training added successfully",
            type: "success",
            showConfirmButton: false,
            timer: 1500,
          });
          document.getElementById("RedRegisterForm").reset();
        } else {
          Swal.fire({
            title: "Error",
            text: data.message || (Array.isArray(data) ? data[1] : "Failed to start training"),
            type: "error",
            showConfirmButton: true,
          });
        }
      })
      .catch((error) => {
        overlay.style.display = "none";
        Swal.fire({
          title: "Error",
          text: error.message,
          type: "error",
          showConfirmButton: true,
        });
      });
  });

document
  .getElementById("SegRegisterForm")
  .addEventListener("submit", function (event) {
    event.preventDefault();
    const training_name = document.getElementById(
      "training_name-seg-tool"
    ).value;
    const project_name = document.getElementById("project_name-seg-tool").value;
    const description = document.getElementById(
      "training_description-seg-tool"
    ).value;
    const dataset_name = document.getElementById("dataset_id-seg-tool").value;
    const test_dataset_name = document.getElementById(
      "test_dataset_id-seg-tool"
    ).value;
    const model_name = document.getElementById("model_name-seg-tool").value;
    const num_epochs = document.getElementById("num_epochs-seg-tool").value;
    const batch_size = document.getElementById("batch_size-seg-tool").value;
    const image_size = document.getElementById("image_size-seg-tool").value;
    const test_threshold = document.getElementById(
      "test_threshold-seg-tool"
    ).value;
    const pretrained_model = document.getElementById(
      "pretrained_model-seg-tool"
    ).value;
    const augmentation = {
      flip: parseFloat(document.getElementById("Flip-seg-tool").value),
      shift_rotate: parseFloat(
        document.getElementById("ShiftRotate-seg-tool").value
      ),
      perspective: parseFloat(
        document.getElementById("Perspective-seg-tool").value
      ),
      blur: parseFloat(document.getElementById("Blur-seg-tool").value),
      gauss_noise: parseFloat(
        document.getElementById("GaussNoise-seg-tool").value
      ),
      brightness_contrast: parseFloat(
        document.getElementById("BrightnessContrast-seg-tool").value
      ),
    };
    const data = {
      training_name,
      project_name,
      description,
      dataset_name,
      test_dataset_name,
      model_name,
      num_epochs: parseInt(num_epochs),
      batch_size: parseInt(batch_size),
      image_size: parseInt(image_size),
      test_threshold: parseFloat(test_threshold),
      pretrained_model,
      augmentation,
    };
    const overlay = document.getElementById("overlay2");
    overlay.style.display = "flex";
    fetch("/ai_training/seg_register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    })
      .then((response) => response.json())
      .then((data) => {
        overlay.style.display = "none";
        if (data.status) {
          tabLinks[4].click();
          Swal.fire({
            title: "Success",
            text: "Seg Training added successfully",
            type: "success",
            showConfirmButton: false,
            timer: 1500,
          });
          document.getElementById("SegRegisterForm").reset();
        } else {
          Swal.fire({
            title: "Error",
            text: data.message || (Array.isArray(data) ? data[1] : "Failed to start training"),
            type: "error",
            showConfirmButton: true,
          });
        }
      })
      .catch((error) => {
        overlay.style.display = "none";
        Swal.fire({
          title: "Error",
          text: error.message,
          type: "error",
          showConfirmButton: true,
        });
      });
  });

function createActionButtons(cell, formatterParams) {
  const status_training = cell.getRow().getData().status;
  const created_tool = cell.getRow().getData().created_tool;
  const finished = cell.getRow().getData().finished;
  const training_name = cell.getRow().getData().training_name;

  var detailButton = `<button id="${training_name}" class="btn btn-info" data-toggle="modal" data-target=".training-manager-modal" onclick="viewDetail('${training_name}', ${created_tool}, ${finished})" style="display:none;">Detail</button>`;
  var deleteButton = `<button class="btn btn-danger" style="width:70px" onclick="deleteTraining('${
    cell.getRow().getData().training_name
  }')">Delete</button>`;
  var stopButton = `<button class="btn btn-danger" style="width:70px" onclick="stopTraining('${
    cell.getRow().getData().training_name
  }')">Stop</button>`;

  const outputButtons = [];
  if (status_training) {
    outputButtons.push(stopButton);
  } else {
    outputButtons.push(deleteButton);
  }
  outputButtons.push(detailButton);

  return `<div>${outputButtons.join(" ")}</div>`;
}

function stopTraining(trainingName) {
  Swal.fire({
    title: "Are you sure?",
    text: "Do you want to stop this training?",
    icon: "warning",
    type: "warning",
    showCancelButton: true,
    confirmButtonColor: "#3085d6",
    cancelButtonColor: "#d33",
    confirmButtonText: "Yes, stop it!",
  }).then((result) => {
    if (result) {
      fetch("/ai_training/stop_training", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ training_name: trainingName }),
      })
        .then((response) => response.json())
        .then((data) => {
          if (data.status) {
            Swal.fire({
              title: "Success",
              text: "Training stopped successfully",
              type: "success",
              showConfirmButton: true,
              timer: 1500,
            });
            updateStatusTable();
          } else {
            Swal.fire({
              title: "Error",
              text: data.message,
              type: "error",
              showConfirmButton: true,
            });
          }
        });
    }
  });
}

function createTool(trainingName) {
  fetch("/tool_manager/register_tool", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ training_name: trainingName }),
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.status) {
        document.getElementById("close-training-manager").click();
        Swal.fire({
          title: "Success",
          text: "Tool created successfully",
          type: "success",
          showConfirmButton: false,
          timer: 1500,
        });
        updateStatusTable();
      } else {
        Swal.fire({
          title: "Error",
          text: data.message,
          type: "error",
          showConfirmButton: true,
        });
      }
    })
    .catch((error) => {
      Swal.fire({
        title: "Error",
        text: error.message,
        type: "error",
        showConfirmButton: true,
      });
    });
}

function createTraining(trainingName) {
  fetch("/ai_training/get_training_config", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ training_name: trainingName }),
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.status) {
        const training_type = data.training_config.training.training_type;
        document.getElementById("close-training-manager").click();
        if (training_type === "Green Tool") {
          create_training_green_form(data);
        } else if (training_type === "Blue Tool") {
          create_training_blue_form(data);
        } else if (training_type === "Seg Tool") {
          create_training_seg_form(data);
        } else if (training_type === "Red Tool") {
          create_training_red_form(data);
        }
      } else {
        Swal.fire({
          title: "Error",
          text: data.message,
          type: "error",
          showConfirmButton: true,
        });
      }
    });
}

function deleteTraining(trainingName) {
  Swal.fire({
    title: "Are you sure?",
    text: "Do you want to delete this training?",
    icon: "warning",
    type: "warning",
    showCancelButton: true,
    confirmButtonColor: "#3085d6",
    cancelButtonColor: "#d33",
    confirmButtonText: "Yes, delete it!",
  }).then((result) => {
    if (result.value) {
      fetch("/ai_training/delete_training", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ training_name: trainingName }),
      })
        .then((response) => response.json())
        .then((data) => {
          if (data.status) {
            Swal.fire({
              title: "Success",
              text: "Training deleted successfully",
              type: "success",
              showConfirmButton: false,
              timer: 1500,
            });
            updateStatusTable();
          } else {
            Swal.fire({
              title: "Error",
              text: data.message,
              type: "error",
              showConfirmButton: false,
            });
          }
        });
    }
  });
}

function create_status_table_search_event() {
  let check_backspace = false;
  document
    .getElementById("search_input_training")
    .addEventListener("keydown", function (event) {
      if (event.key === "Backspace") {
        check_backspace = true;
      }
    });
  
  document
    .getElementById("search_input_training")
    .addEventListener("input", function (event) {
      const keyword = event.target.value.toLowerCase();
      if (keyword === "" || check_backspace) {
        updateStatusTable();
        check_backspace = false;
      } else {
        search_status_table(keyword);
      }
    });
  // Add event listener for project filter change
  document.getElementById("project_filter").addEventListener("change", function() {
    updateStatusTable();
  });
}
//load project name
function loadProjectName() {
  fetch("/ai_training/training_status")
    .then((response) => response.json())
    .then((data) => {
      const project_name = data.training_statuses.map(status => status.project_name);
      const unique_project_name = [...new Set(project_name)];
      const project_filter = document.getElementById("project_filter");
      project_filter.innerHTML = "";
      project_filter.innerHTML += `<option value="">All Projects</option>`;
      unique_project_name.forEach((project) => {
        project_filter.innerHTML += `<option value="${project}">${project}</option>`;
      });
    });
}
function updateStatusTable() {
  const scroll_top = window.scrollY;
  fetch("/ai_training/training_status")
    .then((response) => response.json())
    .then((data) => {
      const keyword = document
        .getElementById("search_input_training")
        .value.toLowerCase();
       //filter data by project name
       const selectedProject = document.getElementById("project_filter").value;
       var projectFilteredData = data.training_statuses;
       if (selectedProject !== "") {
         projectFilteredData = data.training_statuses.filter(status => status.project_name === selectedProject);
       }
      const filteredData = projectFilteredData.filter(
        (status) =>
          status.training_name.toLowerCase().includes(keyword) ||
          status.project_name.toLowerCase().includes(keyword) ||
          status.training_type.toLowerCase().includes(keyword) ||
          status.dataset_name.toLowerCase().includes(keyword) ||
          status.test_dataset_name.toLowerCase().includes(keyword)
      );
     
      training_table.replaceData(filteredData);
      // training_table.replaceData(filteredData);
      window.scrollTo(0, scroll_top);
    })
    .catch((error) => console.error("Error fetching status:", error));
}

function update_chart(training_name) {
  fetch("/ai_training/chart_data/" + training_name)
    .then((response) => response.json())
    .then((data) => {
      console.log(data);
      const epoch = data.chart_data.epoch;
      let data_accuracy_train = [];
      let data_accuracy_val = [];
      for (let i = 0; i < epoch.length; i++) {
        data_accuracy_train.push({
          x: epoch[i],
          y: data.chart_data.accuracy.train[i],
        });
      }
      for (let i = 0; i < epoch.length; i++) {
        data_accuracy_val.push({
          x: epoch[i],
          y: data.chart_data.accuracy.val[i],
        });
      }
      const data_accuracy = [];
      if (data_accuracy_train.length > 0) {
        data_accuracy.push({ name: "train", data: data_accuracy_train });
      }
      if (data_accuracy_val.length > 0) {
        data_accuracy.push({ name: "val", data: data_accuracy_val });
      }

      accuracy_chart.updateSeries(data_accuracy);

      let data_loss_train = [];
      let data_loss_val = [];
      for (let i = 0; i < data.chart_data.loss.train.length; i++) {
        data_loss_train.push({ x: i, y: data.chart_data.loss.train[i] });
      }
      for (let i = 0; i < data.chart_data.loss.val.length; i++) {
        data_loss_val.push({ x: i, y: data.chart_data.loss.val[i] });
      }
      let data_loss = [];
      if (data_loss_train.length > 0) {
        data_loss.push({ name: "train", data: data_loss_train });
      }
      if (data_loss_val.length > 0) {
        data_loss.push({ name: "val", data: data_loss_val });
      }
      loss_chart.updateSeries(data_loss);
    });
}

function create_chart() {
  let accuracy_chart_name = "accuracy";
  let loss_chart_name = "loss";
  let accuracy_options = create_chart_options(accuracy_chart_name);
  const accuracy_chart_container = document.getElementById(
    "chart-apex-accuracy"
  );

  if (!accuracy_chart_container) {
    accuracy_chart_container = document.createElement("div");
    accuracy_chart_container.id = "chart-apex-accuracy";
    document
      .getElementById("chart-apex-accuracy")
      .appendChild(accuracy_chart_container);
  }
  if (accuracy_chart) {
    accuracy_chart.destroy();
  }

  accuracy_chart = new ApexCharts(accuracy_chart_container, accuracy_options);
  accuracy_chart.render();
  let loss_options = create_chart_options(loss_chart_name);
  const loss_chart_container = document.getElementById("chart-apex-loss");
  if (!loss_chart_container) {
    loss_chart_container = document.createElement("div");
    loss_chart_container.id = "chart-apex-loss";
    document
      .getElementById("chart-apex-loss")
      .appendChild(loss_chart_container);
  }
  if (loss_chart) {
    loss_chart.destroy();
  }
  loss_chart = new ApexCharts(loss_chart_container, loss_options);
  loss_chart.render();
}

function update_value_chart() {
  const popup_training_manager = document.getElementById(
    "popup_training_manager"
  );
  if (popup_training_manager.classList.contains("show")) {
    update_chart(current_training_name);
  }
}

function get_log_training_url(training_name) {
  const xhr = new XMLHttpRequest();
  xhr.open("GET", "/ai_training/log_training/" + training_name, false);
  xhr.send();
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return data.log_training;
  }
  return "";
}
function get_training_config_url(training_name) {
  const xhr = new XMLHttpRequest();
  xhr.open("GET", "/ai_training/get_training_config/" + training_name, false);
  xhr.send();
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return data.training_config;
  }
  return "";
}

document.addEventListener("DOMContentLoaded", function () {
  loadProjectName();
  document
    .getElementById("training-config-button")
    .addEventListener("click", function () {
      $(".config-training-modal").modal("show");
      $(".training-manager-modal").modal("hide");
      $(".config-training-modal")
        .off("hidden.bs.modal")
        .on("hidden.bs.modal", function () {
          $(".training-manager-modal").modal("show");
        });

      document.getElementById("config-training-title").innerHTML =
        "Config Training: " + current_training_name;
      const contentEl = document.getElementById("config-training-content");
      contentEl.innerHTML = '<div style="padding: 15px; color: #888;">Loading configuration...</div>';

      fetch("/ai_training/get_training_config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ training_name: current_training_name }),
      })
        .then((response) => response.json())
        .then((res) => {
          const cfgObj = res.training_config || res.config;
          if (!res.status || !cfgObj) {
            const msg = res.message || "Config file not found";
            contentEl.innerHTML = `
              <div class="alert alert-warning" style="margin: 10px 0;">
                <strong>${msg}</strong><br/>
                <small>Training may not have initialized properly. Check <b>Training Log</b> for details.</small>
              </div>
            `;
            return;
          }
          const formatted = JSON.stringify(cfgObj, null, 2);
          const coloredData = formatted
            .replace(
              /("(\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"(\s*:)?)/g,
              (match) => {
                if (/:$/.test(match)) {
                  return `<span style="color: #9cdcfe;">${match}</span>`;
                }
                return `<span style="color: #ce9178;">${match}</span>`;
              }
            )
            .replace(
              /\b(true|false|null)\b/g,
              (match) => `<span style="color: #569cd6;">${match}</span>`
            )
            .replace(
              /\b-?\d+(\.\d+)?\b/g,
              (match) => `<span style="color: #b5cea8;">${match}</span>`
            );

          contentEl.innerHTML = `
          <pre style="
            background-color: #1e1e1e;
            color: #d4d4d4;
            padding: 15px;
            border-radius: 5px;
            font-family: monospace;
            max-height: 600px;
            overflow-y: auto;
          ">${coloredData}</pre>
        `;
        })
        .catch((error) => {
          console.error("Error fetching training config:", error);
          contentEl.innerHTML = `
            <div class="alert alert-danger" style="margin: 10px 0;">
              Error loading training config: ${error.message || error}
            </div>
          `;
        });
    });

  document
    .getElementById("log-training-button")
    .addEventListener("click", function () {
      document.getElementById("training-log-title").innerHTML =
        "Training Log: " + current_training_name;
      $(".training-log-modal").modal("show");
      $(".training-manager-modal").modal("hide");
      $(".training-log-modal")
        .off("hidden.bs.modal")
        .on("hidden.bs.modal", function () {
          $(".training-manager-modal").modal("show");
        });

      const filelog = get_log_training_url(current_training_name);
      if (filelog) {
        fetch(filelog)
          .then((response) => response.text())
          .then((data) => {
            data = data.replaceAll("\n", "<br>");
            data = data.replaceAll(
              "INFO",
              '<span style="color: #007acc;">INFO</span>'
            );
            data = data.replaceAll(
              "WARNING",
              '<span style="color: #ff8c00;">WARNING</span>'
            );
            data = data.replaceAll(
              "ERROR",
              '<span style="color: #ff4c4c;">ERROR</span>'
            );
            data = data.replaceAll(
              "DEBUG",
              '<span style="color: #3cb371;">DEBUG</span>'
            );
            data = data.replaceAll(
              "CRITICAL",
              '<span style="color: #ff0000; font-weight: bold;">CRITICAL</span>'
            );
            data = data.replaceAll(
              "Epoch",
              '<span style="color: #800080;">Epoch</span>'
            );
            data = data.replaceAll(
              "Step",
              '<span style="color: #800080;">Step</span>'
            );
            data = data.replaceAll(
              "Loss",
              '<span style="color: #ff4c4c;">Loss</span>'
            );
            data = data.replaceAll(
              "Accuracy",
              '<span style="color: #3cb371;">Accuracy</span>'
            );
            document.getElementById("training-log-content").innerHTML = `
          <div style="
            background-color: #1e1e1e;
            color: #d4d4d4;
            padding: 15px;
            border-radius: 5px;
            font-family: monospace;
            max-height: 600px;
            overflow-y: auto;
    
          ">
            ${data}
          </div>
        `;
          })
          .catch((error) => {
            console.error("Error fetching training log:", error);
          });
      }
    });

  setInterval(update_value_chart, 1000);
  tabLinks.forEach((tab) => {
    tab.addEventListener("click", function () {
      tabLinks.forEach((link) => link.classList.remove("active"));
      this.classList.add("active");
      const target = this.getAttribute("data-tab");
      contents.forEach((content) => {
        content.classList.remove("active");
        if (content.id === target) {
          content.classList.add("active");
        }
      });
      var tab_name = this.getAttribute("data-tab");
      if (
        tab_name === "green-tool" ||
        tab_name === "blue-tool" ||
        tab_name === "seg-tool" ||
        tab_name === "red-tool"
      ) {
        InitProjectNameSelect(tab_name);
        InitDatasetNameSelect(this.getAttribute("data-tab"));
        InitPretrainedModelSelect(this.getAttribute("data-tab"));
        closeContainer(tab_name);
      }
      if (tab_name === "training-status") {
        updateStatusTable();
        if (!enable_update_status) {
          enable_update_status = true;
          setInterval(updateStatusTable, 1000);
          create_status_table_search_event();
        }
      }
    });
  });
  tabLinks[0].click();
  ["green-tool", "blue-tool", "seg-tool", "red-tool"].forEach((toolType) => {
    document
      .getElementById(`project_name-${toolType}`)
      .addEventListener("change", function () {
        InitDatasetNameSelect(toolType);
      });

    document
      .getElementById(`model_name-${toolType}`)
      .addEventListener("change", function () {
        InitPretrainedModelSelect(toolType);
      });
  });
});
