// Batch test image queue & Tool Manager state
var demoImageQueue = [];
var demoCurrentIndex = -1;
var demoRequestSeq = 0;
var demoResultCache = new Map();
var DEMO_CACHE_LIMIT = 40;
var allToolsData = [];

function isSupportedImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith("image/")) return true;
  return /\.(png|jpe?g|bmp|webp|tif|tiff)$/i.test(file.name || "");
}

function setOutputText(text) {
  const el = document.getElementById("output-detail");
  if (!el) return;
  el.value = text || "";
  el.innerText = text || "";
}

function updateDemoNavUI() {
  const prevBtn = document.getElementById("demo_prev_btn");
  const nextBtn = document.getElementById("demo_next_btn");
  const clearBtn = document.getElementById("demo_clear_btn");
  const counterEl = document.getElementById("demo_nav_counter");
  const filenameEl = document.getElementById("demo_nav_filename");
  const infoEl = document.getElementById("demo_nav_info");

  const total = demoImageQueue.length;
  if (total === 0 || demoCurrentIndex < 0) {
    if (prevBtn) prevBtn.disabled = true;
    if (nextBtn) nextBtn.disabled = true;
    if (clearBtn) clearBtn.classList.add("d-none");
    if (counterEl) counterEl.textContent = "0 / 0";
    if (filenameEl) filenameEl.textContent = "Drop images or folder to test";
    if (infoEl) infoEl.title = "Click image or drag & drop multiple images / folder";
    return;
  }

  const currentFile = demoImageQueue[demoCurrentIndex];
  if (prevBtn) prevBtn.disabled = demoCurrentIndex <= 0;
  if (nextBtn) nextBtn.disabled = demoCurrentIndex >= total - 1;
  if (clearBtn) clearBtn.classList.remove("d-none");
  if (counterEl) counterEl.textContent = `${demoCurrentIndex + 1} / ${total}`;
  if (filenameEl) filenameEl.textContent = currentFile ? currentFile.name : "";
  if (infoEl) infoEl.title = currentFile ? currentFile.name : "";
}

function updateInferBadge(ms) {
  const badge = document.getElementById("demo_infer_time");
  if (!badge) return;
  if (typeof ms === "number" && !Number.isNaN(ms)) {
    badge.textContent = `${Math.round(ms)} ms`;
    badge.classList.remove("d-none");
  } else {
    badge.textContent = "";
    badge.classList.add("d-none");
  }
}

function clear_demo() {
  demoRequestSeq++;
  demoImageQueue = [];
  demoCurrentIndex = -1;
  demoResultCache.clear();
  document.getElementById("image_input").src = "assets/images/upload.png";
  document.getElementById("image_output").src = "assets/images/no_image.png";
  setOutputText("");
  updateInferBadge(null);
  updateDemoNavUI();
}

function clear_demo_output_only() {
  document.getElementById("image_output").src = "assets/images/no_image.png";
  setOutputText("");
  updateInferBadge(null);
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
      formatter: function (cell) {
        const date = new Date(cell.getValue());
        return date.toLocaleString();
      },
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
  refreshDemoToolsTable();
});

// Load a batch of one or many image files into the demo queue
function loadDemoImageBatch(fileList) {
  const images = Array.from(fileList || [])
    .filter(isSupportedImageFile)
    .sort((a, b) =>
      (a.name || "").localeCompare(b.name || "", undefined, {
        numeric: true,
        sensitivity: "base",
      })
    );

  if (images.length === 0) {
    Swal.fire({
      title: "No Images Found",
      text: "Please select or drop valid image files (.png, .jpg, .bmp, .webp).",
      type: "warning",
      showConfirmButton: true,
    });
    return;
  }

  demoImageQueue = images;
  demoCurrentIndex = 0;
  demoResultCache.clear();
  updateDemoNavUI();
  runDemoAtIndex(0);
}

function runDemoAtIndex(index) {
  if (index < 0 || index >= demoImageQueue.length) return;
  demoCurrentIndex = index;
  updateDemoNavUI();

  const file = demoImageQueue[index];
  const tool_name = document.getElementById("tool_names").value;

  if (!tool_name) {
    Swal.fire({
      title: "No Tool Open",
      text: "Please open an AI Tool in Tool Manager first.",
      type: "warning",
      showConfirmButton: true,
    });
    return;
  }

  const cacheKey = `${tool_name}::${index}`;
  if (demoResultCache.has(cacheKey)) {
    const cached = demoResultCache.get(cacheKey);
    document.getElementById("image_input").src = cached.inputBase64;
    document.getElementById("image_output").src = cached.outputSrc;
    setOutputText(cached.resultText);
    updateInferBadge(cached.elapsedMs);
    return;
  }

  const reqId = ++demoRequestSeq;
  processImageFile(file, tool_name, cacheKey, reqId);
}

function goPrevDemoImage() {
  if (demoCurrentIndex > 0) {
    runDemoAtIndex(demoCurrentIndex - 1);
  }
}

function goNextDemoImage() {
  if (demoCurrentIndex >= 0 && demoCurrentIndex < demoImageQueue.length - 1) {
    runDemoAtIndex(demoCurrentIndex + 1);
  }
}

// Click Upload Image to select one or multiple images
document.getElementById("image_input").addEventListener("click", function () {
  var fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.multiple = true;
  fileInput.onchange = function (event) {
    if (event.target.files && event.target.files.length > 0) {
      loadDemoImageBatch(event.target.files);
    }
  };
  fileInput.click();
});

// Process a single image file and send it to the server
function processImageFile(file, tool_name, cacheKey, reqId) {
  if (!file) return;
  const activeTool = tool_name || document.getElementById("tool_names").value;
  var reader = new FileReader();
  reader.onload = function (e) {
    if (reqId !== undefined && reqId !== demoRequestSeq) return;
    const base64 = e.target.result;
    // Show input preview immediately while inference runs
    document.getElementById("image_input").src = base64;

    const overlay = document.getElementById("overlay2");
    if (overlay) overlay.style.display = "flex";
    const t0 = performance.now();

    fetch("/tool_manager/demo", {
      method: "POST",
      body: JSON.stringify({ tool_name: activeTool, image_base64: base64 }),
      headers: {
        "Content-Type": "application/json",
      },
    })
      .then((response) => response.json())
      .then((data) => {
        if (overlay) overlay.style.display = "none";
        if (reqId !== undefined && reqId !== demoRequestSeq) return;

        if (data.status) {
          const elapsedMs = performance.now() - t0;
          const outputSrc = "data:image/jpeg;base64," + data.data.image_base64;
          const result_text = data.data.result_text;
          document.getElementById("image_input").src = base64;
          document.getElementById("image_output").src = outputSrc;
          setOutputText(result_text);
          updateInferBadge(elapsedMs);

          if (cacheKey) {
            if (demoResultCache.size >= DEMO_CACHE_LIMIT) {
              const firstKey = demoResultCache.keys().next().value;
              demoResultCache.delete(firstKey);
            }
            demoResultCache.set(cacheKey, {
              inputBase64: base64,
              outputSrc: outputSrc,
              resultText: result_text,
              elapsedMs: elapsedMs,
            });
          }
        } else {
          Swal.fire({
            title: "Error",
            text: data.message,
            type: "error",
            showConfirmButton: true,
          });
          clear_demo_output_only();
        }
      })
      .catch((error) => {
        if (overlay) overlay.style.display = "none";
        console.error("Error demo:", error);
      });
  };
  reader.readAsDataURL(file);
}

// Recursively collect image files from dropped folders/files
function collectFilesFromEntry(entry) {
  return new Promise((resolve) => {
    if (!entry) {
      resolve([]);
      return;
    }
    if (entry.isFile) {
      entry.file(
        (file) => resolve(isSupportedImageFile(file) ? [file] : []),
        () => resolve([])
      );
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      const allEntries = [];
      const readBatch = () => {
        reader.readEntries(
          async (entries) => {
            if (!entries || entries.length === 0) {
              const nested = await Promise.all(allEntries.map(collectFilesFromEntry));
              resolve(nested.flat());
            } else {
              allEntries.push(...entries);
              readBatch();
            }
          },
          () => resolve([])
        );
      };
      readBatch();
    } else {
      resolve([]);
    }
  });
}

// Add drag and drop event handlers (supports multi-file & whole-folder drops)
function setupDragAndDrop() {
  const dropTarget = document.getElementById("demo_dropzone") || document.getElementById("image_input");
  if (!dropTarget) return;

  ["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
    dropTarget.addEventListener(eventName, preventDefaults, false);
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  ["dragenter", "dragover"].forEach((eventName) => {
    dropTarget.addEventListener(eventName, highlight, false);
  });

  ["dragleave", "drop"].forEach((eventName) => {
    dropTarget.addEventListener(eventName, unhighlight, false);
  });

  function highlight() {
    dropTarget.classList.add("drag-over");
  }

  function unhighlight() {
    dropTarget.classList.remove("drag-over");
  }

  dropTarget.addEventListener("drop", handleDrop, false);

  async function handleDrop(e) {
    const dt = e.dataTransfer;
    if (!dt) return;

    // Support dropping folders or mixed files/folders via webkitGetAsEntry
    if (dt.items && dt.items.length > 0 && typeof dt.items[0].webkitGetAsEntry === "function") {
      const entries = [];
      for (let i = 0; i < dt.items.length; i++) {
        const entry = dt.items[i].webkitGetAsEntry();
        if (entry) entries.push(entry);
      }
      if (entries.length > 0) {
        const collected = (await Promise.all(entries.map(collectFilesFromEntry))).flat();
        if (collected.length > 0) {
          loadDemoImageBatch(collected);
          return;
        }
      }
    }

    if (dt.files && dt.files.length > 0) {
      loadDemoImageBatch(dt.files);
    }
  }
}

// Populate Tool Manager project filter dropdown from loaded tools
function populateProjectFilter(tools) {
  const select = document.getElementById("project_filter_demo");
  if (!select) return;

  const prevValue = select.value;
  const counts = new Map();
  (tools || []).forEach((tool) => {
    const pname = (tool.project_name || "").trim();
    if (!pname) return;
    counts.set(pname, (counts.get(pname) || 0) + 1);
  });

  const sortedProjects = Array.from(counts.keys()).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
  );

  select.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = `All Projects (${(tools || []).length})`;
  select.appendChild(allOpt);

  sortedProjects.forEach((pname) => {
    const opt = document.createElement("option");
    opt.value = pname;
    opt.textContent = `${pname} (${counts.get(pname)})`;
    select.appendChild(opt);
  });

  if (prevValue && counts.has(prevValue)) {
    select.value = prevValue;
  } else {
    select.value = "";
  }
}

function applyToolTableFilters() {
  const searchEl = document.getElementById("search_input_demo");
  const projectEl = document.getElementById("project_filter_demo");
  const keyword = (searchEl ? searchEl.value : "").trim().toLowerCase();
  const selectedProject = projectEl ? projectEl.value : "";

  const filteredData = allToolsData.filter((tool) => {
    if (selectedProject && tool.project_name !== selectedProject) {
      return false;
    }
    if (!keyword) return true;
    return (
      (tool.tool_name || "").toLowerCase().includes(keyword) ||
      (tool.project_name || "").toLowerCase().includes(keyword) ||
      (tool.tool_type || "").toLowerCase().includes(keyword) ||
      (tool.training_name || "").toLowerCase().includes(keyword)
    );
  });

  table_demo.replaceData(filteredData);
}

function refreshDemoToolsTable() {
  fetch("/tool_manager/get_all_tools")
    .then((response) => response.json())
    .then((data) => {
      const tools = (data && data.data && data.data.tools) || [];
      allToolsData = tools;

      var tool_names = document.getElementById("tool_names");
      const prevSelectedTool = tool_names.value;
      tool_names.innerHTML = "";
      let prevStillAvailable = false;
      tools.forEach((tool) => {
        if (tool.status) {
          var option = document.createElement("option");
          option.value = tool.tool_name;
          option.text = tool.tool_name;
          tool_names.appendChild(option);
          if (tool.tool_name === prevSelectedTool) {
            prevStillAvailable = true;
          }
        }
      });
      if (prevStillAvailable) {
        tool_names.value = prevSelectedTool;
      }

      populateProjectFilter(tools);
      applyToolTableFilters();
    })
    .catch((error) => console.error("Error fetching status:", error));
}
window.refreshDemoToolsTable = refreshDemoToolsTable;

function create_search_demo_table() {
  const searchInput = document.getElementById("search_input_demo");
  if (searchInput) {
    searchInput.addEventListener("input", function () {
      applyToolTableFilters();
    });
  }
  const projectFilter = document.getElementById("project_filter_demo");
  if (projectFilter) {
    projectFilter.addEventListener("change", function () {
      applyToolTableFilters();
    });
  }
}

document.getElementById("tool_names").addEventListener("change", function () {
  demoResultCache.clear();
  if (demoImageQueue.length > 0 && demoCurrentIndex >= 0) {
    runDemoAtIndex(demoCurrentIndex);
  } else {
    clear_demo();
  }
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
        refreshDemoToolsTable();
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

    clonedButton.addEventListener("click", async function () {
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
        refreshDemoToolsTable();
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
  refreshDemoToolsTable();
  click_image_output();
  setupDragAndDrop();

  const prevBtn = document.getElementById("demo_prev_btn");
  if (prevBtn) prevBtn.addEventListener("click", goPrevDemoImage);

  const nextBtn = document.getElementById("demo_next_btn");
  if (nextBtn) nextBtn.addEventListener("click", goNextDemoImage);

  const clearBtn = document.getElementById("demo_clear_btn");
  if (clearBtn) clearBtn.addEventListener("click", clear_demo);

  const folderBtn = document.getElementById("demo_upload_folder_btn");
  if (folderBtn) {
    folderBtn.addEventListener("click", function () {
      const dirInput = document.createElement("input");
      dirInput.type = "file";
      dirInput.multiple = true;
      dirInput.setAttribute("webkitdirectory", "");
      dirInput.setAttribute("directory", "");
      dirInput.onchange = function (event) {
        if (event.target.files && event.target.files.length > 0) {
          loadDemoImageBatch(event.target.files);
        }
      };
      dirInput.click();
    });
  }

  // Left / Right arrow shortcuts to step through loaded demo images
  document.addEventListener("keydown", function (e) {
    if (demoImageQueue.length <= 1) return;
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrevDemoImage();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goNextDemoImage();
    }
  });

  const registerToolIcon = document.getElementById("register-tools");
  if (registerToolIcon) {
    registerToolIcon.addEventListener("click", function () {
      show_register_tool_modal();
    });
  }
});
