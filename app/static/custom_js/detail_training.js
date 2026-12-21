var current_training_name = "";

function normalizeAssetUrl(path) {
  if (!path) return "";
  const normalized = String(path).replace(/\\/g, "/");
  if (/^(https?:|data:|blob:|\.\.)/i.test(normalized)) {
    return normalized;
  }
  return "/" + normalized.replace(/^\/+/, "");
}

async function fetchTrainingDetail(training_name) {
  try {
    const response = await fetch("/ai_training/training_detail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ training_name })
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching training detail:", error);
    return null;
  }
}

async function refreshImages() {
  const data = await fetchTrainingDetail(current_training_name);
  if (data?.status) {
    make_image_training(data.training_detail.image_training);
  }
}

function setupElementToggle(id, collapse, data) {
  const toggleElement = document.getElementById(`toggle-${id}`);
  const collapseElement = document.getElementById(collapse);

  toggleElement.addEventListener("click", () => {
    const isCollapsed = collapseElement.classList.contains("show");
    const icon = document.getElementById(`toggle-${id}-icon`);
    icon.classList.toggle("pe-7s-angle-down", isCollapsed);
    icon.classList.toggle("pe-7s-angle-up", !isCollapsed);

    if (id === "image-training" && !isCollapsed) {
      document.getElementById("epochSelector").innerHTML = "";
      refreshImages();
      const refreshBtn = document.getElementById("refresh-images");
      refreshBtn.removeEventListener("click", refreshImages);
      refreshBtn.addEventListener("click", refreshImages);
    }
  });

  if (collapseElement.classList.contains("show")) {
    toggleElement.click();
  }
}

function createDownloadList(data) {
  const list = document.createElement("ul");
  list.classList.add("download-list");

  const downloads = [
    { path: data.heatmap_output_path, text: "Heatmap", filename: "heatmap.zip" },
    { path: data.output_training_path, text: "Output Training", filename: "output_training.zip" }
  ];

  downloads.forEach(({ path, text, filename }) => {
    if (path) {
      const link = document.createElement("a");
      link.href = normalizeAssetUrl(path);
      link.download = filename;
      link.innerHTML = text;

      const li = document.createElement("li");
      li.appendChild(link);
      list.appendChild(li);
    }
  });

  return list;
}

async function viewDetail(training_name, created_tool, finished) {
  current_training_name = training_name;
  const data = await fetchTrainingDetail(training_name);

  if (!data?.status) {
    document.getElementById("training-metrics-image").src = "../assets/images/ims_logo.png";
    document.getElementById("training-dataset-image").src = "../assets/images/ims_logo.png";
    return;
  }

  // Clone and setup action buttons
  const actionButtons = ["create_tool_action", "create_training_action"].map(id => {
    const element = document.getElementById(id);
    const clone = element.cloneNode(true);
    element.replaceWith(clone);
    return clone;
  });

  actionButtons[1].addEventListener("click", () => createTraining(training_name));

  if (!created_tool && finished) {
    actionButtons[0].style.display = "block";
    actionButtons[0].addEventListener("click", () => createTool(training_name));
  } else {
    actionButtons[0].style.display = "none";
  }

  [
    { id: "image-training", collapse: "image-training-collapse" },
    { id: "dataset", collapse: "dataset-collapse" },
    { id: "output", collapse: "output-collapse" }
  ].forEach(element => setupElementToggle(element.id, element.collapse, data));

  // Update UI elements
  document.getElementById("training_title").innerHTML = `Training : ${data.training_detail.training_name}`;
  document.getElementById("training-dataset-image").src = normalizeAssetUrl(data.training_detail.data_report_path);
  document.getElementById("sample-training-image").src = normalizeAssetUrl(data.training_detail.sample_training_path);

  const outputTraining = document.getElementById("output-training");
  outputTraining.innerHTML = "";

  ["metric_path", "testing_report_path"].forEach(path => {
    if (data.training_detail[path]) {
      const img = document.createElement("img");
      img.style.width = "100%";
      img.src = normalizeAssetUrl(data.training_detail[path]);
      outputTraining.appendChild(img);
    }
  });

  outputTraining.appendChild(createDownloadList(data.training_detail));
}
