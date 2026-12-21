function clear_demo() {
  document.getElementById("image_input").src = "assets/images/upload.png";
  document.getElementById("image_output").src = "assets/images/no_image.png";
  document.getElementById("output-detail").innerText = "";
}
function click_image_output() {
  document
    .getElementById("image_output")
    .addEventListener("click", function () {
      const src = document.getElementById("image_output").src;
      document.getElementById("image-outputs").src = src;
      $(".image-output-modal").modal("show");
      let zoom = 100;
      document
        .getElementById("image-outputs")
        .addEventListener("wheel", function (event) {
          if (event.ctrlKey) {
            event.preventDefault();
            const img = document.getElementById("image-outputs");
            if (event.deltaY < 0) {
              zoom = Math.min(500, zoom + 10);
            } else {
              zoom = Math.max(1, zoom - 10);
            }
            img.style.transform = `scale(${zoom / 100})`;
          }
        });
    });
}
function createActionButtons_demo(cell) {
  const status = cell.getRow().getData().status;
  var buttons = [];
  if (status) {
    var stopButton = `<button class="btn btn-danger" onclick="stop_demo('${
      cell.getRow().getData().tool_name
    }')">Stop</button>`;
    buttons.push(stopButton);
  } else {
    var downloadButton = `<button class="btn btn-info " style="width: 80px;"  onclick="download_tool('${
      cell.getRow().getData().tool_name
    }')">Download</button>`;
    var openButton = `<button class="btn btn-primary " style="width: 80px;"  onclick="open_demo('${
      cell.getRow().getData().tool_name
    }')">Open</button>`;
    var deleteButton = `<button class="btn btn-danger " style="width: 80px;"  onclick="delete_demo('${
      cell.getRow().getData().tool_name
    }')">Delete</button>`;
    buttons.push(openButton);
    buttons.push(deleteButton);
    buttons.push(downloadButton);
  }
  return `<div>${buttons.join(" ")}</div>`;
}

var table_demo = new Tabulator("#statusTable_demo", {
  layout: "fitColumns",
  height: "100%",
  responsiveLayout: "hide",
  resizableColumnFit: false,
  dataAligned: true,
  dataCentered: true,
  initialSort: [{ column: "created_at", dir: "desc" }],
  columns: [
    {
      title: "Tool Name",
      field: "tool_name",
      hozAlign: "center",
      editor: "input",
    },
    { title: "Project Name", field: "project_name", hozAlign: "center" },
    {
      title: "Tool Type",
      field: "tool_type",
      hozAlign: "center",
      formatter: function (cell) {
        return "";
      },
    },
    {
      title: "Status",
      field: "status",
      formatter: "tickCross",
      hozAlign: "center",
    },
    {
      title: "Training Name",
      field: "training_name",
      hozAlign: "center",
    },
    {
      title: "Created At",
      field: "created_at",
      hozAlign: "center",
      formatter: function(cell) {
        const date = new Date(cell.getValue())
        return date.toLocaleString()
      }
    },
    {
      title: "Action",
      field: "action",
      formatter: createActionButtons_demo,
      width: 260,
      hozAlign: "center",
    },
  ],
  rowFormatter: function (row) {
    var cell = row.getCell("tool_type");
    if (row.getData().tool_type === "Green Tool") {
      cell.getElement().style.backgroundColor = "#34eb9e";
    } else if (row.getData().tool_type === "Blue Tool") {
      cell.getElement().style.backgroundColor = "#34ebcd";
    } else if (row.getData().tool_type === "Seg Tool") {
      cell.getElement().style.backgroundColor = "#FFA500";
    } else if (row.getData().tool_type === "Red Tool") {
      cell.getElement().style.backgroundColor = "#FF0000";
    }
  },
});

table_demo.on("cellEdited", function (cell) {
  const oldValue = cell.getOldValue();
  const newValue = cell.getValue();
  const old_tool_name = oldValue;
  const new_tool_name = newValue;
  fetch("/tool_manager/update_tool_name", {
    method: "POST",
    body: JSON.stringify({
      tool_name: old_tool_name,
      new_tool_name: new_tool_name,
    }),
    headers: {
      "Content-Type": "application/json",
    },
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.status) {
        Swal.fire({
          title: "Success",
          text: "Update tool name successfully",
          type: "success",
          showConfirmButton: true,
        });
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
  updateTable_demo();
});
document.getElementById("image_input").addEventListener("click", function () {
  var fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.onchange = function (event) {
    var file = event.target.files[0];
    processImageFile(file);
  };
  fileInput.click();
});

// Process the image file and send it to the server
function processImageFile(file) {
  var reader = new FileReader();
  reader.onload = function (e) {
    const base64 = e.target.result;
    const tool_name = document.getElementById("tool_names").value;
    const overlay = document.getElementById("overlay2");
    overlay.style.display = "flex";
    fetch("/tool_manager/demo", {
      method: "POST",
      body: JSON.stringify({ tool_name: tool_name, image_base64: base64 }),
      headers: {
        "Content-Type": "application/json",
      },
    })
      .then((response) => response.json())
      .then((data) => {
        if (data.status) {
          const image_base64 = data.data.image_base64;
          const result_text = data.data.result_text;
          document.getElementById("image_input").src = base64;
          document.getElementById("image_output").src =
            "data:image/jpeg;base64," + image_base64;
          document.getElementById("output-detail").innerText = result_text;
          overlay.style.display = "none";
        } else {
          Swal.fire({
            title: "Error",
            text: data.message,
            type: "error",
            showConfirmButton: true,
          });
          clear_demo();
          overlay.style.display = "none";
        }
      })
      .catch((error) => console.error("Error demo:", error));
  };
  reader.readAsDataURL(file);
}

// Add drag and drop event handlers
function setupDragAndDrop() {
  const imageInput = document.getElementById("image_input");
  
  // Prevent default behavior for all drag events
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    imageInput.addEventListener(eventName, preventDefaults, false);
  });
  
  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }
  
  // Add visual feedback when dragging over the drop area
  ['dragenter', 'dragover'].forEach(eventName => {
    imageInput.addEventListener(eventName, highlight, false);
  });
  
  ['dragleave', 'drop'].forEach(eventName => {
    imageInput.addEventListener(eventName, unhighlight, false);
  });
  
  function highlight() {
    imageInput.classList.add('drag-over');
  }
  
  function unhighlight() {
    imageInput.classList.remove('drag-over');
  }
  
  // Handle the dropped files
  imageInput.addEventListener('drop', handleDrop, false);
  
  function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    
    if (files.length > 0) {
      processImageFile(files[0]);
    }
  }
}

function updateTable_demo() {
  fetch("/tool_manager/get_all_tools")
    .then((response) => response.json())
    .then((data) => {
      var tool_names = document.getElementById("tool_names");
      tool_names.innerHTML = "";
      data.data.tools.forEach((tool) => {
        if (tool.status) {
          var option = document.createElement("option");
          option.value = tool.tool_name;
          option.text = tool.tool_name;
          tool_names.appendChild(option);
        }
      });
      const keyword = document
        .getElementById("search_input_demo")
        .value.toLowerCase();
      const filteredData = data.data.tools.filter(
        (status) =>
          status.tool_name.toLowerCase().includes(keyword) ||
          status.project_name.toLowerCase().includes(keyword) ||
          status.tool_type.toLowerCase().includes(keyword)
      );
      table_demo.replaceData(filteredData);
    })
    .catch((error) => console.error("Error fetching status:", error));
}

function create_search_demo_table() {
  let check_backspace = false;
  document
    .getElementById("search_input_demo")
    .addEventListener("keydown", function (event) {
      if (event.key === "Backspace") {
        check_backspace = true;
      }
    });
  document
    .getElementById("search_input_demo")
    .addEventListener("input", function (event) {
      const keyword = event.target.value.toLowerCase();
      if (keyword === "" || check_backspace) {
        updateTable_demo();
        check_backspace = false;
      }
      const filteredData = table_demo
        .getData()
        .filter(
          (status) =>
            status.tool_name.toLowerCase().includes(keyword) ||
            status.project_name.toLowerCase().includes(keyword) ||
            status.tool_type.toLowerCase().includes(keyword)
        );
      table_demo.replaceData(filteredData);
    });
}
document.getElementById("tool_names").addEventListener("change", function () {
  clear_demo();
});

function stop_demo(toolName) {
  fetch(`/tool_manager/stop_tool`, {
    method: "POST",
    body: JSON.stringify({ training_name: toolName }),
    headers: {
      "Content-Type": "application/json",
    },
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.status) {
        Swal.fire({
          title: "Success",
          text: "Stop demo successfully",
          type: "success",
          showConfirmButton: true,
        });
        updateTable_demo();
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

async function download_tool(tool_name) {
  const overlay = document.getElementById("overlay");
  const progressValue = document.getElementById("progressValue");
  overlay.style.display = "flex";
  progressValue.style.display = "block";
  progressValue.innerText = "Loading";

  try {
    const response = await fetch("/tool_manager/" + tool_name + "/download", {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });
    if (!response.ok) {
      Swal.fire({
        title: "Error",
        text: response.headers.get("X-Error"),
        type: "error",
        showConfirmButton: true,
      });
      overlay.style.display = "none";
      progressValue.style.display = "none";
      progressValue.innerText = "";
      return;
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
          (receivedLength / contentLength) * 100
        )}%`;
      }
    }

    const disposition = response.headers.get("Content-Disposition") || "";
    const match = disposition.match(/filename="?([^";]+)"?/i);
    const downloadName = match && match[1] ? match[1] : tool_name + ".onnx";

    const blob = new Blob(chunks);
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = downloadName;
    a.click();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Error downloading tool:", error);
    Swal.fire({
      title: "Error",
      text: error.message || "Failed to download tool",
      type: "error",
      showConfirmButton: true,
    });
  } finally {
    overlay.style.display = "none";
    progressValue.style.display = "none";
    progressValue.innerText = "";
  }
}

create_search_demo_table();
clear_demo();

async function GetProjectName() {
  const project_names = [];
  const response = await fetch("/project_manager/projects/project_names");
  const data = await response.json();

  if (data.status) {
    data.data.project_names.forEach((project) => {
      project_names.push(project);
    });
  } else {
    Swal.fire({
      title: "Error",
      text: "Failed to get project names",
      type: "error",
      showConfirmButton: true,
    });
  }
  return project_names;
}

async function show_register_tool_modal() {
  $(".register-tool-modal").modal("show");
  const tool_file = document.getElementById("tool_file");
  if (tool_file) {
    const file_label = document.getElementById("tool_file_label");
    if (file_label) {
      file_label.textContent = "Choose file...";
      tool_file.addEventListener("change", function () {
        if (this.files && this.files.length > 0) {
          const fileName = this.files[0].name;
          file_label.textContent = fileName;
        } else {
          file_label.textContent = "Choose file...";
        }
      });
    }
    document.getElementById("tool_name").value = "";
    document.getElementById("tool_file").value = "";

    let project_names = await GetProjectName();
    const project_name = document.getElementById("project_name");
    project_name.innerHTML = "";
    const option = document.createElement("option");
    option.value = "";
    option.text = "Select a project";
    project_name.appendChild(option);
    project_names.forEach((project) => {
      const option = document.createElement("option");
      option.value = project;
      option.text = project;
      project_name.appendChild(option);
    });
    const upload_tool_button = document.getElementById("upload-tool-button");
    const clonedButton = upload_tool_button.cloneNode(true);
    upload_tool_button.parentNode.replaceChild(
      clonedButton,
      upload_tool_button
    );

    clonedButton.addEventListener("click", async function (event) {
      const project_name = document.getElementById("project_name").value;
      const tool_name = document.getElementById("tool_name").value;
      const tool_file = document.getElementById("tool_file").files[0];
      if (!project_name || !tool_name || !tool_file) {
        Swal.fire({
          title: "Error",
          text: "Please fill all fields",
          type: "error",
          showConfirmButton: true,
        });
        return;
      }
      const formData = new FormData();
      formData.append("project_name", project_name);
      formData.append("tool_name", tool_name);
      formData.append("tool_file", tool_file);
      const overlay = document.getElementById("overlay");
      const progressValue = document.getElementById("progressValue");
      overlay.style.display = "flex";
      progressValue.style.display = "block";
      progressValue.innerText = "Loading";
      const response = await fetch("/tool_manager/upload_tool", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      overlay.style.display = "none";
      progressValue.style.display = "none";
      progressValue.innerText = "";
      if (data.status) {
        Swal.fire({
          title: "Success",
          text: "Upload tool successfully",
          type: "success",
          showConfirmButton: true,
        });
        updateTable_demo();
        $(".register-tool-modal").modal("hide");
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
}
document.addEventListener("DOMContentLoaded", function () {
  updateTable_demo();
  click_image_output();
  setupDragAndDrop();
  const registerToolIcon = document.getElementById("register-tools");
  if (registerToolIcon) {
    registerToolIcon.addEventListener("click", function () {
      show_register_tool_modal();
    });
  }
});
