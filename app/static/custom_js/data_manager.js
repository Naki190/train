var table = new Tabulator("#datasetTable", {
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
      title: "Dataset Name",
      field: "dataset_name",
      hozAlign: "center",
      resizable: false,
      width: 300
    },
    {
      title: "Project Name",
      field: "project_name",
      hozAlign: "center",
      resizable: false,
      width: 300
    },
    {
      title: "Dataset Type",
      field: "dataset_type_name",
      hozAlign: "center",
      resizable: false
    },
    {
      title: "Dataset Description",
      field: "dataset_description",
      hozAlign: "center",
      resizable: false
    },
    {
      title: "Created At",
      field: "created_at",
      hozAlign: "center",
      resizable: false,
      width: 200
    },
    {
      title: "Action",
      field: "action",
      hozAlign: "center",
      resizable: false,
      formatter: createActionButtons,
      width: 150
    }
  ],
  rowFormatter: function (row) {
    var cell = row.getCell("dataset_type_name");
    row.getElement().addEventListener("mouseover", function () {
      let data_cell = row.getData().dataset_type_name;
      if (data_cell === "Green Dataset") {
        row.getElement().style.backgroundColor = "#8cc268";
        row.getElement().style.color = "#fff";
      }
      if (data_cell === "Blue Dataset") {
        row.getElement().style.backgroundColor = "#67b1f5";
        row.getElement().style.color = "#fff";
      }
      if (data_cell === "Red Dataset") {
        row.getElement().style.backgroundColor = "#f7695c";
        row.getElement().style.color = "#fff";
      }
    });
    row.getElement().addEventListener("mouseout", function () {
      let data_cell = row.getData().dataset_type_name;
      if (data_cell === "Green Dataset") {
        if (row.getPosition() % 2 === 1) {
          row.getElement().style.backgroundColor = "#fff";
        } else {
          row.getElement().style.backgroundColor = "#f0f0f0";
        }
        row.getElement().style.color = "#000";
      }
      if (data_cell === "Blue Dataset") {
        if (row.getPosition() % 2 === 1) {
          row.getElement().style.backgroundColor = "#fff";
        } else {
          row.getElement().style.backgroundColor = "#f0f0f0";
        }
        row.getElement().style.color = "#000";
      }
      if (data_cell === "Red Dataset") {
        if (row.getPosition() % 2 === 1) {
          row.getElement().style.backgroundColor = "#fff";
        } else {
          row.getElement().style.backgroundColor = "#f0f0f0";
        }
        row.getElement().style.color = "#000";
      }
    });
    if (row.getData().dataset_type_name === "Green Dataset") {
      cell.getElement().style.backgroundColor = "#8cc268";
    }

    if (row.getData().dataset_type_name === "Blue Dataset") {
      cell.getElement().style.background = "#67b1f5";
    }

    if (row.getData().dataset_type_name === "Red Dataset") {
      cell.getElement().style.backgroundColor = "#f7695c";
    }
  }
});

var task_table = new Tabulator("#task_table", {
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
      title: "Task Type",
      field: "task_type",
      hozAlign: "center",
      width: 150,
      resizable: false
    },
    {
      title: "From Dataset",
      field: "from_dataset",
      hozAlign: "center",
      resizable: false,
      width: 180
    },
    {
      title: "To Dataset",
      field: "to_dataset",
      hozAlign: "center",
      resizable: false,
      width: 180
    },
    {
      title: "Task Progress",
      field: "task_progress",
      hozAlign: "center",
      resizable: false,
      formatter: createProgressBar,
      width: 350
    },
    {
      title: "Task Message",
      field: "task_message",
      hozAlign: "center",
      resizable: false
    },
    {
      title: "Created At",
      field: "created_at",
      hozAlign: "center",
      resizable: false,
      width: 200
    },
    {
      title: "Action",
      field: "action",
      hozAlign: "center",
      resizable: false,
      formatter: createActionButtons2,
      width: 150
    }
  ]
});

const file_input = document.getElementById("datasetFile");
const file_label = document.getElementById("datasetFileLabel");
file_label.textContent = "Choose file...";
file_input.addEventListener("change", function () {
  if (this.files && this.files.length > 0) {
    const fileName = this.files[0].name;
    file_label.textContent = fileName;
  } else {
    file_label.textContent = "Choose file...";
  }
});

const project_image_input = document.getElementById("datasetImage");
const project_image_label = document.getElementById("datasetImageLabel");
project_image_input.addEventListener("change", function () {
  if (this.files && this.files.length > 0) {
    const fileName = this.files[0].name;
    project_image_label.textContent = fileName;
  } else {
    project_image_label.textContent = "Choose file...";
  }
});

function createActionButtons(cell, formatterParams) {
  const container = document.createElement("div");
  {
    const deleteButton = document.createElement("button");
    deleteButton.className = "btn btn-danger mr-2";
    deleteButton.innerHTML = "Delete";
    deleteButton.style.width = "70px";
    deleteButton.onclick = function () {
      RemoveDataset(cell.getRow().getData().dataset_id);
    };
    container.appendChild(deleteButton);
  }
  const detailButton = document.createElement("button");
  detailButton.className = "btn btn-primary ml-2";
  detailButton.innerHTML = "Detail";
  detailButton.style.display = "none";
  detailButton.id = cell.getRow().getData().dataset_name;
  detailButton.onclick = function () {
    DetailDataset(cell);
  };
  container.appendChild(detailButton);

  return container;
}

function createActionButtons2(cell, formatterParams) {
  const container = document.createElement("div");
  {
    const status = cell.getRow().getData().task_status;
    if (status === "Processing") {
      const cancelButton = document.createElement("button");
      cancelButton.className = "btn btn-danger mr-2";
      cancelButton.innerHTML = "Cancel";
      cancelButton.style.width = "70px";
      cancelButton.onclick = function () {
        CancelTask(cell.getRow().getData().task_id);
      };
      container.appendChild(cancelButton);
    } else {
      const removeButton = document.createElement("button");
      removeButton.className = "btn btn-danger mr-2";
      removeButton.innerHTML = "Remove";
      removeButton.style.width = "70px";
      removeButton.onclick = function () {
        RemoveTask(cell.getRow().getData().task_id);
      };
      container.appendChild(removeButton);
    }
  }

  return container;
}

function createProgressBar(cell, formatterParams) {
  let progress = Math.floor(cell.getRow().getData().task_progress);
  if (progress === 0) {
    progress = 1;
  }
  const status = cell.getRow().getData().task_status;
  const barColor = status === "Processing" ? "#34eb9e" : "#f08484"; // Green if status true, red if false
  return `<div class="progress-bar-container">
                <div class="progress-bar" style="width: ${progress}%; background-color: ${barColor}"></div>
                <span class="progress-text">${progress}%</span>
            </div>`;
}

function create_chart(total_dataset, finished_dataset, annotation_by_class) {
  const config_pie = {
    type: "pie",
    data: {
      datasets: [
        {
          data: [finished_dataset, total_dataset - finished_dataset],
          backgroundColor: [window.chartColors.green, window.chartColors.red],
          label: "Dataset Labeled"
        }
      ],
      labels: ["Dataset Labeled", "Dataset Not Labeled"]
    },
    options: {
      responsive: true
    }
  };
  const chart_area = document.getElementById("chart-area_data-manager");
  if (chart_area) {
    if (window.myPie) {
      window.myPie.destroy();
    }
    const ctx2 = chart_area.getContext("2d");
    window.myPie = new Chart(ctx2, config_pie);
  }
  const config_bar = {
    type: "bar",
    data: {
      labels: Object.keys(annotation_by_class),
      datasets: [
        {
          data: Object.values(annotation_by_class),
          backgroundColor: "#22f5e0"
        }
      ]
    },
    options: {
      responsive: true,
      legend: {
        display: false,
        position: "right"
      },
      title: {
        display: true,
        text: "Dataset Class"
      },
      scales: {
        yAxes: [
          {
            ticks: {
              beginAtZero: true
            }
          }
        ]
      }
    }
  };
  const chart_row = document.getElementById("chart-row_data-manager");
  if (chart_row) {
    if (window.myBar) {
      window.myBar.destroy();
    }
    const ctx3 = chart_row.getContext("2d");
    window.myBar = new Chart(ctx3, config_bar);
  }
}

table.on("cellClick", function (e, cell) {
  const dataset_name = cell.getRow().getData().dataset_name;
  const detail_btn = document.getElementById(dataset_name);
  const column_clicked = cell.getField();
  if (column_clicked !== "action" && detail_btn) {
    detail_btn.click();
  }
});

function InitTable() {
  const scroll_top = window.scrollY;
  const overlay = document.getElementById("overlay2");
  overlay.style.display = "flex";
  fetch("/datasets")
    .then(response => response.json())
    .then(data => {
      const keyword = document
        .getElementById("search_input_dataset")
        .value.toLowerCase();
      if (keyword) {
        const filteredData = data.data.datasets.filter(
          dataset =>
            dataset.dataset_name.toLowerCase().includes(keyword) ||
            dataset.project_name.toLowerCase().includes(keyword) ||
            dataset.dataset_type_name.toLowerCase().includes(keyword)
        );
        table.setData(filteredData);
      } else {
        table.setData(data.data.datasets);
      }
    })
    .finally(() => {
      overlay.style.display = "none";
      window.scrollTo(0, scroll_top);
    });
}
function InitTaskTable() {
  const scroll_top = window.scrollY;
  fetch("/tasks")
    .then(response => response.json())
    .then(data => {
      let tasks = data.data.tasks;
      task_table.setData(tasks);
    })
    .finally(() => {
      window.scrollTo(0, scroll_top);
    });
}

function UpdateTable() {
  const scroll_top = window.scrollY;
  fetch("/datasets")
    .then(response => response.json())
    .then(data => {
      const keyword = document
        .getElementById("search_input_dataset")
        .value.toLowerCase();
      if (keyword) {
        const filteredData = data.data.datasets.filter(
          dataset =>
            dataset.dataset_name.toLowerCase().includes(keyword) ||
            dataset.project_name.toLowerCase().includes(keyword) ||
            dataset.dataset_type_name.toLowerCase().includes(keyword)
        );
        table.setData(filteredData);
      } else {
        table.setData(data.data.datasets);
      }
    })
    .finally(() => {
      window.scrollTo(0, scroll_top);
    });
}

function UpdateTaskTable() {
  const scroll_top = window.scrollY;
  fetch("/tasks")
    .then(response => response.json())
    .then(data => {
      let tasks = data.data.tasks;
      task_table.setData(tasks);
    })
    .finally(() => {
      window.scrollTo(0, scroll_top);
    });
}

async function GetProjectName() {
  const project_names = [];
  const response = await fetch("/project_manager/projects/project_names");
  const data = await response.json();

  if (data.status) {
    data.data.project_names.forEach(project => {
      project_names.push(project);
    });
  } else {
    Swal.fire({
      title: "Error",
      text: "Failed to get project names",
      type: "error",
      showConfirmButton: true
    });
  }
  return project_names;
}

function InitProjectNameSelect() {
  const projectNameSelect = document.getElementById("projectName");
  projectNameSelect.innerHTML = "";
  GetProjectName().then(project_names => {
    project_names.forEach(project_name => {
      const option = document.createElement("option");
      option.value = project_name;
      option.text = project_name;
      projectNameSelect.appendChild(option);
    });
  });
}

function register_dataset(
  datasetName,
  projectName,
  datasetImage,
  datasetType,
  fileUpload,
  datasetDescription,
  completeAllTasks
) {
  const overlay = document.getElementById("overlay");
  const formData = new FormData();
  if (fileUpload) {
    formData.append("dataset_file", fileUpload);
  }

  formData.append("dataset_image", datasetImage);
  formData.append("dataset_name", datasetName);
  formData.append("project_name", projectName);
  formData.append("dataset_type", datasetType);
  formData.append("dataset_description", datasetDescription);
  formData.append("complete_all_tasks", completeAllTasks);

  const xhr = new XMLHttpRequest();
  xhr.open("POST", "/datasets/", true);
  UpdateTaskTable();
  xhr.onloadstart = function () {
    overlay.style.display = "flex";
  };
  xhr.upload.onprogress = function (e) {
    if (e.lengthComputable) {
      const percentComplete = Math.round(e.loaded / e.total * 100);
      const progressValue = document.getElementById("progressValue");
      progressValue.textContent = `${percentComplete}%`;
    }
  };
  xhr.onloadend = function () {
    overlay.style.display = "none";
    const progressValue = document.getElementById("progressValue");
    progressValue.textContent = "Upload Complete!";
  };
  xhr.send(formData);
  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4) {
      if (xhr.status === 200) {
        const response = JSON.parse(xhr.responseText);
        if (response.status) {
          file_label.textContent = "Choose file...";
          project_image_label.textContent = "Choose file...";
          UpdateTable();
          Swal.fire({
            title: "Success",
            text: "Dataset added successfully",
            type: "success",
            showConfirmButton: true
          });
          document.getElementById("datasetForm").reset();
        } else {
          Swal.fire({
            title: "Error",
            text: response.message,
            type: "error",
            showConfirmButton: true
          });
        }
      } else {
        Swal.fire({
          title: "Error",
          text: "Failed to create dataset. Please try again.",
          type: "error",
          showConfirmButton: true
        });
      }
    }
  };
  UpdateTaskTable();
}

document.getElementById("datasetForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const datasetName = document.getElementById("datasetName").value;
  if (datasetName.length < 4) {
    Swal.fire({
      title: "Error",
      text: "Dataset name must be at least 3 characters",
      type: "error",
      showConfirmButton: true
    });
    return;
  }
  const datasetNameRegex = /^[a-zA-Z0-9_\-\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]+$/;
  if (!datasetNameRegex.test(datasetName)) {
    Swal.fire({
      title: "Error",
      text: "Dataset name can only contain alphanumeric characters, spaces, dashes, and underscores.",
      type: "error",
      showConfirmButton: true
    });
    return;
  }
  const projectName = document.getElementById("projectName").value;
  const fileUpload = document.getElementById("datasetFile").files[0];
  const datasetImage = document.getElementById("datasetImage").files[0];
  const datasetType = document.getElementById("datasetType").value;
  const datasetDescription = document.getElementById("datasetDescription")
    .value;
  let dataset_names = table.getData().map(dataset => dataset.dataset_name);
  const completeAllTasks = document.getElementById("completeAllTasks").checked;
  if (dataset_names.includes(datasetName)) {
    Swal.fire({
      title: "Error",
      text: "Dataset already exists",
      type: "error",
      showConfirmButton: true
    });
  } else {
    register_dataset(
      datasetName,
      projectName,
      datasetImage,
      datasetType,
      fileUpload,
      datasetDescription,
      completeAllTasks
    );
  }
});

function RemoveDataset(datasetId) {
  const overlay = document.getElementById("overlay2");
  overlay.style.display = "flex";
  const scroll_top = window.scrollY;

  fetch("/datasets/" + encodeURIComponent(datasetId), {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      dataset_id: datasetId
    })
  })
    .then(response => response.json())
    .then(data => {
      if (data.status) {
        UpdateTable();
        overlay.style.display = "none";
        window.scrollTo(0, scroll_top);
        Swal.fire({
          title: "Success",
          text: "Dataset removed successfully",
          type: "success",
          showConfirmButton: true
        });
      } else {
        Swal.fire({
          title: "Error",
          text: data.message,
          type: "error",
          showConfirmButton: true
        });
      }
    })
    .finally(() => {
      overlay.style.display = "none";
      window.scrollTo(0, scroll_top);
    });
}
function DetailDataset(cell) {
  const datasetName = cell.getRow().getData().dataset_name;
  const project_name = cell.getRow().getData().project_name;
  const dataset_type = cell.getRow().getData().dataset_type;
  InitDataMerge(project_name, dataset_type, datasetName);
  document.getElementById("download-data-button").onclick = function () {
    DownloadDataset(datasetName);
  };

  const overlay = document.getElementById("overlay2");
  overlay.style.display = "flex";
  fetch("/datasets/" + encodeURIComponent(datasetName) + "/detail")
    .then(response => response.json())
    .then(data => {
      const dataset = data.data.dataset;
      overlay.style.display = "none";
      if (dataset === null) {
        Swal.fire({
          title: "Error",
          text: "Dataset Error",
          type: "error",
          showConfirmButton: true
        });
        return;
      }
      const total_dataset = dataset.total_dataset;
      const finished_dataset = dataset.finished_dataset;
      const annotation_by_class = dataset.annotation_by_class;
      const classes = dataset.classes;
      const dataset_type = dataset.dataset_type;
      const dataset_information = dataset.dataset_information;
      const dataset_name = dataset.dataset_name;

      create_chart(total_dataset, finished_dataset, annotation_by_class);

      const title = document.getElementById("title-data-manager");
      title.innerText = "Dataset : " + dataset_name;

      const data_info = document.getElementById("dataset-info");
      data_info.innerHTML = "";
      if (dataset_type) {
        data_info.innerHTML +=
          '<span style="margin-right: 20px;"><strong>Data Type:</strong> ' +
          dataset_type +
          "</span>";
      }
      if (classes) {
        data_info.innerHTML +=
          '<span style="margin-right: 20px;"><strong>Classes:</strong> ' +
          classes +
          "</span>";
      }
      if (dataset_information) {
        data_info.innerHTML +=
          '<span style="margin-right: 20px;"><strong>Data Description:</strong> ' +
          dataset_information +
          "</span>";
      }
      overlay.style.display = "none";
      $(".data-manager-modal").modal("show");
    });
}

async function CancelTask(task_id) {
  fetch("/tasks/" + task_id + "/cancel", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ task_id: task_id })
  })
    .then(response => response.json())
    .then(data => {
      if (data.status) {
        Swal.fire({
          title: "Success",
          text: "Task canceled successfully",
          type: "success",
          showConfirmButton: true
        });
      } else {
        Swal.fire({
          title: "Error",
          text: "Failed to cancel task",
          type: "error",
          showConfirmButton: true
        });
      }
    });
}
async function RemoveTask(task_id) {
  fetch("/tasks/" + task_id + "/remove", {
    method: "DELETE"
  })
    .then(response => response.json())
    .then(data => {
      if (data.status) {
        UpdateTaskTable();
        Swal.fire({
          title: "Success",
          text: "Task removed successfully",
          type: "success",
          showConfirmButton: true
        });
      } else {
        Swal.fire({
          title: "Error",
          text: data.message,
          type: "error",
          showConfirmButton: true
        });
      }
    });
}
async function DownloadDataset(datasetName) {
  const overlay = document.getElementById("overlay");
  const progressValue = document.getElementById("progressValue");
  overlay.style.display = "flex";
  progressValue.style.display = "block";
  progressValue.innerText = "Loading";

  try {
    const response = await fetch("/datasets/" + encodeURIComponent(datasetName) + "/download");

    if (!response.ok) {
      throw new Error("Failed to download dataset");
    }

    const reader = response.body.getReader();
    const contentLength = response.headers.get("Content-Length");
    let receivedLength = 0;
    const chunks = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      chunks.push(value);
      receivedLength += value.length;

      if (contentLength) {
        progressValue.innerText = `${Math.round(
          receivedLength / contentLength * 100
        )}%`;
      }
    }

    const blob = new Blob(chunks);
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = datasetName + ".zip";
    a.click();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Error downloading dataset:", error);
    Swal.fire({
      title: "Error",
      text: error.message || "Failed to download dataset",
      icon: "error",
      showConfirmButton: true
    });
  } finally {
    overlay.style.display = "none";
    progressValue.style.display = "none";
    progressValue.innerText = "";
  }
}

function create_search_dataset_table() {
  document
    .getElementById("search_input_dataset")
    .addEventListener("keydown", function (event) {
      UpdateTable();
    });
}

function InitDataMerge(project_name, dataset_type, dataset_name) {
  const xhr = new XMLHttpRequest();
  let dataset_names = [];
  xhr.open("GET", "/datasets/projects/" + project_name + "/dataset_names", true);
  xhr.onloadstart = function () {
    overlay.style.display = "flex";
  };
  xhr.onloadend = function () {
    overlay.style.display = "none";
  };
  xhr.send();

  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4 && xhr.status === 200) {
      dataset_names = JSON.parse(xhr.responseText).data.datasets;
      var datasets = [];
      for (let i = 0; i < dataset_names.length; i++) {
        if (dataset_names[i] === dataset_name) {
          continue;
        }
        datasets.push({
          data_set: dataset_names[i],
          id: dataset_names[i]
        });
      }

      document.getElementById("merge-data-submenu").innerHTML = "";
      datasets.map(dataset => {
        const li = document.createElement("li");
        li.className = "nav-item";
        li.id = `merge_data_${dataset.id}`;
        const link = document.createElement("a");
        link.className = "nav-link";

        const span = document.createElement("span");
        span.innerText = `${dataset.data_set}`;
        link.appendChild(span);
        li.appendChild(link);
        li.onclick = function () {
          click_merge_data(dataset_name, dataset.id);
        };
        document.getElementById("merge-data-submenu").appendChild(li);
      });
    }
  };
}

function click_merge_data(from_dataset, to_dataset) {
  fetch("/dataset_manager/merge_data", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from_dataset: from_dataset,
      to_dataset: to_dataset
    })
  })
    .then(response => response.json())
    .then(data => {
      if (data.status) {
        Swal.fire({
          title: "Success",
          text: "Merge data successfully",
          type: "success",
          showConfirmButton: true
        });
      } else {
        Swal.fire({
          title: "Error",
          text: "Failed to merge data",
          type: "error",
          showConfirmButton: true
        });
      }
    });
}

document.addEventListener("DOMContentLoaded", function () {
  InitProjectNameSelect();
  InitTable();
  InitTaskTable();
  setInterval(UpdateTable, 1000);
  setInterval(UpdateTaskTable, 1000);
  create_search_dataset_table();
});
