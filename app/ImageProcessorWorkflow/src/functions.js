import { App } from "./app";
import { getFileFromGraph } from "./file/file";

// const API_URL = 'http://localhost:8005'
const API_URL = "";


export function load_workflow() {
  document.getElementById("styleSheet").remove();
  const xhr = new XMLHttpRequest();
  const workflow_name = document.getElementById("loadWorkflowName").value;
  xhr.open(
    "GET",
    API_URL + "/workflow_manager/workflows/" + workflow_name,
    false
  );
  xhr.send();
  if (xhr.status === 200) {
    localStorage.setItem("workflow_name", workflow_name);
    const data = JSON.parse(xhr.responseText);
    return [xhr.status, data.data.workflow];
  }
  return [xhr.status, "failed"];
}

function project_change_event() {
  const projectName = document.getElementById("loadProjectName").value;
  const workflowNames = get_all_workflow_names_sync(projectName);
  const workflowSelect = document.getElementById("loadWorkflowName");
  workflowSelect.innerHTML = "";
  for (let workflowName of workflowNames) {
    const option = document.createElement("option");
    option.value = workflowName;
    option.textContent = workflowName;
    workflowSelect.appendChild(option);
  }
}

export function get_all_workflow_names_sync(project_name) {
  const xhr = new XMLHttpRequest();
  xhr.open(
    "GET",
    API_URL + "/workflow_manager/workflow_names/" + project_name,
    false
  );
  xhr.send();
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return data.data.workflow_names;
  }
  return [];
}
export function load_form_load_workflow() {
  const form = window.document.createElement("form");
  const appBody = document.querySelector(".app-body");
  appBody.style.opacity = ".2";

  const styles = `
      body {
          display: flex;
          justify-content: center;
          align-items: center;
          height: 100vh;
          margin: 0;
          background-color: #f4f4f4; /* Optional background color */
      }
      form {
          display: flex;
          width: 300px;
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          padding: 20px;
          border: 1px solid rgb(204, 204, 204);
          background-color: rgb(255, 255, 255);
          box-shadow: rgba(0, 0, 0, 0.1) 0px 4px 8px;
          flex-wrap: wrap;
      }
      label {
          display: block;
          margin-bottom: 10px;
      }
      input, select {
          width: 100%;
          padding: 8px;
          margin-bottom: 15px;
          border: 1px solid #ccc;
          border-radius: 4px;
      }
      button {
          padding: 10px 15px;
          background-color: #007bff;
          color: white;
          border: none;
          border-radius: 5px;
          cursor: pointer;
      }
      button:hover {
          background-color: #0056b3;
      }
      .form-control-input {
          display: block;
      }
  `;
  const loadProjectLabel = document.createElement("label");
  loadProjectLabel.textContent = "Project Name:";
  const loadProjectSelect = document.createElement("select");
  loadProjectSelect.id = "loadProjectName";
  const projectNames = get_all_project_names_sync(); // Assuming this function returns an array of project names
  for (let projectName of projectNames) {
    const option = document.createElement("option");
    option.value = projectName;
    option.textContent = projectName;
    loadProjectSelect.appendChild(option);
  }
  const workflowLabel = document.createElement("label");
  workflowLabel.textContent = "Workflow Name:";
  const loadWorkflowSelect = document.createElement("select");
  loadWorkflowSelect.id = "loadWorkflowName";

  const projectName = loadProjectSelect.value;
  if (projectName) {
    const workflows = get_all_workflow_names_sync(projectName); // Replace with your workflow options
    for (let workflow of workflows) {
      const option = document.createElement("option");
      option.value = workflow;
      option.textContent = workflow;
      loadWorkflowSelect.appendChild(option);
    }
  }

  const closeButton = document.createElement("button");
  closeButton.textContent = "Close";
  closeButton.type = "button";
  closeButton.classList.add("btn", "btn-secondary");
  closeButton.style.marginLeft = "10px";
  closeButton.addEventListener("click", () => {
    appBody.style.opacity = "1";
    form.remove();
  });
  loadProjectSelect.addEventListener("change", project_change_event);

  // Save Button
  const loadButton = document.createElement("button");
  loadButton.textContent = "Load";
  loadButton.type = "submit";

  form.appendChild(loadProjectLabel);
  form.appendChild(loadProjectSelect);
  form.appendChild(document.createElement("br"));
  form.appendChild(workflowLabel);
  form.appendChild(loadWorkflowSelect);
  form.appendChild(document.createElement("br"));
  form.appendChild(loadButton);
  form.appendChild(closeButton);
  const styleSheet = document.createElement("style");
  styleSheet.id = "styleSheet";
  styleSheet.type = "text/css";
  styleSheet.innerText = styles;
  document.head.appendChild(styleSheet);

  return form;
}

export function load_form_save_workflow() {
  const form = window.document.createElement("form");
  const appBody = document.querySelector(".app-body");
  appBody.style.opacity = ".2";
  const styles = `
      body {
          display: flex;
          justify-content: center;
          align-items: center;
          height: 100vh;
          margin: 0;
          background-color: #f4f4f4; /* Optional background color */
      }
      form {
      
          display: flex;
          width: 300px;
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          padding: 20px;
          border: 1px solid rgb(204, 204, 204);
          background-color: rgb(255, 255, 255);
          box-shadow: rgba(0, 0, 0, 0.1) 0px 4px 8px;
          flex-wrap: wrap;
      }
      label {
          display: block;
          margin-bottom: 10px;
      }
      input, select {
          width: 100%;
          padding: 8px;
          margin-bottom: 15px;
          border: 1px solid #ccc;
          border-radius: 4px;
      }
      button {
          padding: 10px 15px;
          background-color: #007bff;
          color: white;
          border: none;
          border-radius: 5px;
          cursor: pointer;
      }
      button:hover {
          background-color: #0056b3;
      }
      .form-control-input{
          display: block;
      }
                                                  `;
  const saveNameLabel = document.createElement("label");
  saveNameLabel.textContent = "Save Name:";
  const saveNameInput = document.createElement("input");
  saveNameInput.type = "text";
  saveNameInput.classList.add("form-control-input");
  saveNameInput.id = "saveName";
  saveNameInput.required = true;
  if (localStorage.getItem("workflow_name")) {
    saveNameInput.value = localStorage.getItem("workflow_name");
  }
  const saveProjectLabel = document.createElement("label");
  saveProjectLabel.textContent = "Project Name:";
  const saveProjectSelect = document.createElement("select");
  saveProjectSelect.id = "projectName";
  const projectNames = get_all_project_names_sync();
  for (let projectName of projectNames) {
    const option = document.createElement("option");
    option.value = projectName;
    option.textContent = projectName;
    saveProjectSelect.appendChild(option);
  }
  const closeButton = document.createElement("button");
  closeButton.textContent = "Close";
  closeButton.type = "button";
  closeButton.classList.add("btn", "btn-secondary");
  closeButton.style.marginLeft = "10px";
  closeButton.addEventListener("click", () => {
    const appBody = document.querySelector(".app-body");
    appBody.style.opacity = "1";
    form.remove();
  });
  const saveButton = document.createElement("button");
  saveButton.textContent = "Save";
  saveButton.type = "submit";
  form.appendChild(saveNameLabel);
  form.appendChild(saveNameInput);
  form.appendChild(document.createElement("br"));
  form.appendChild(saveProjectLabel);
  form.appendChild(saveProjectSelect);
  form.appendChild(document.createElement("br"));
  form.appendChild(saveButton);
  form.appendChild(closeButton);

  const styleSheet = document.createElement("style");
  styleSheet.id = "styleSheet";
  styleSheet.type = "text/css";
  styleSheet.innerText = styles;
  document.head.appendChild(styleSheet);
  return form;
}

export function save_workflow(data) {
  document.getElementById("styleSheet").remove();
  const xhr = new XMLHttpRequest();
  const save_name = document.getElementById("saveName").value;
  const project_name = document.getElementById("projectName").value;
  xhr.open("POST", API_URL + "/workflow_manager/workflows", false);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.send(
    JSON.stringify({
      workflow: data,
      save_name: save_name,
      project_name: project_name
    })
  );
  if (xhr.status == 200) {
    const data = JSON.parse(xhr.responseText);
    return [data.status, data.message];
  }
  return [xhr.status, "failed"];
}

export function get_all_project_names_sync() {
  const xhr = new XMLHttpRequest();
  xhr.open("GET", API_URL + "/project_manager/projects/project_names", false);
  xhr.send();
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return data.data.project_names;
  }
  return [];
}

export function convert_mat_to_base64(mat) {
  try {
    let canvas = document.createElement("canvas");
    canvas.width = mat.cols;
    canvas.height = mat.rows;
    let ctx = canvas.getContext("2d");
    let imageData = new ImageData(
      new Uint8ClampedArray(mat.data),
      mat.cols,
      mat.rows
    );
    ctx.putImageData(imageData, 0, 0);
    let base64String = canvas.toDataURL("image/png").split(",")[1];
    return base64String;
  } catch (error) {
    return null;
  }
}

export function get_tools_sync(tool_type) {
  const tool_names = [""];
  const xhr = new XMLHttpRequest();
  xhr.open(
    "GET",
    API_URL + "/tool_manager/get_tools?tool_type=" + tool_type,
    false
  );
  xhr.send();
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    for (let tool of data.data.tools) {
      tool_names.push(tool);
    }
  } else {
    console.error("Error fetching tools:", xhr.statusText);
  }
  return tool_names;
}

export function open_tool_sync(tool_name) {
  const xhr = new XMLHttpRequest();
  xhr.open("POST", API_URL + "/tool_manager/open_tool", false);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.send(JSON.stringify({ training_name: tool_name }));
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return data.status;
  }
  return false;
}

export function predict_tool_sync(tool_name, image_base64, data = {}) {
  const xhr = new XMLHttpRequest();
  xhr.open("POST", API_URL + "/tool_manager/predict", false);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.send(
    JSON.stringify({
      tool_name: tool_name,
      image_base64: image_base64,
      data: data
    })
  );
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return data.data.result;
  } else {
    console.error("Error predicting tool:", xhr.statusText);
  }
  return null;
}

export function predict_cv_tool_sync(tool_name, image_base64, data) {
  const xhr = new XMLHttpRequest();
  xhr.open("POST", API_URL + "/tool_manager/predict_cv_tool", false);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.send(
    JSON.stringify({
      tool_name: tool_name,
      image_base64: image_base64,
      data: data
    })
  );
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return data.data.result;
  }
  return null;
}

export function draw_result_sync(image_base64, data) {
  const xhr = new XMLHttpRequest();
  xhr.open("POST", API_URL + "/tool_manager/draw_result", false);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.send(JSON.stringify({ image_base64: image_base64, data: data }));
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return data.data.result;
  } else {
    console.error("Error drawing result:", xhr.statusText);
  }
  return null;
}

export function get_class_names_from_tool(tool_name) {
  const xhr = new XMLHttpRequest();
  xhr.open(
    "GET",
    API_URL + "/tool_manager/get_class_names_from_tool?tool_name=" + tool_name,
    false
  );
  xhr.send();
  let class_names = [""];
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    if (data.status) {
      for (let class_name of data.data.class_names) {
        class_names.push(class_name);
      }
    }
  }
  return class_names;
}

export function filter_output_tool(input_filter, image_base64, data) {
  const xhr = new XMLHttpRequest();
  xhr.open("POST", API_URL + "/tool_manager/filter_output_tool", false);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.send(
    JSON.stringify({
      input_filter: input_filter,
      data: data,
      image_base64: image_base64
    })
  );
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return [data.data.image_base64, data.data.output_filter, data.data.status];
  }
  return [null, null, false];
}

export function check_register_dataset_from_workflow() {
  const app = App.getInstance();
  const graph = app.graph;
  const json_data = JSON.stringify(getFileFromGraph(graph));
  const xhr = new XMLHttpRequest();
  xhr.open("POST", API_URL + "/workflow_manager/check_register_dataset_from_workflow", false);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.send(JSON.stringify({ json_data: json_data }));
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return [data.status, data.data_type];
  }
  return [false, null];
}

export function register_dataset_from_workflow(
  dataset_name,
  project_name,
  data_type,
  data_information
) {
  const app = App.getInstance();
  const graph = app.graph;
  const json_data = JSON.stringify(getFileFromGraph(graph));
  const xhr = new XMLHttpRequest();
  xhr.open("POST", API_URL + "/workflow_manager/register_dataset_from_workflow", false);
  xhr.setRequestHeader("Content-Type", "application/json");
  console.log(json_data, dataset_name, project_name, data_type, data_information);
  xhr.send(
    JSON.stringify({
      json_data: json_data,
      dataset_name: dataset_name,
      project_name: project_name,
      dataset_type: data_type,
      dataset_information: data_information
    })
  );
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return [data.status, data.message];
  }
  return [false, "failed"];
}

export function load_dataset_names_sync() {
  const xhr = new XMLHttpRequest();
  xhr.open("GET", API_URL + "/datasets/projects/dataset_names", false);
  xhr.send();
  let dataset_names = [""];
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    for (let dataset_name of data.data.dataset_names) {
      dataset_names.push(dataset_name);
    }
  }
  return dataset_names;
}

export function get_image_from_dataset_name(dataset_name) {
  const xhr = new XMLHttpRequest();
  xhr.open(
    "GET",
    API_URL + "/datasets/" + encodeURIComponent(dataset_name) + "/random_image",
    false
  );
  xhr.send();
  if (xhr.status === 200) {
    const data = JSON.parse(xhr.responseText);
    return data.data.image_base64;
  }
  return null;
}
