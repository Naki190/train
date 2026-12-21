function clear_workflow() {
  document.getElementById('image_input').src = 'assets/images/upload.png'
  document.getElementById('image_output').src = 'assets/images/no_image.png'
  document.getElementById('output-detail').innerText = ''
}

function click_image_output() {
  document
    .getElementById('image_output')
    .addEventListener('click', function () {
      const src = document.getElementById('image_output').src
      document.getElementById('image-outputs').src = src
      $('.image-output-modal').modal('show')
      let zoom = 100
      document
        .getElementById('image-outputs')
        .addEventListener('wheel', function (event) {
          if (event.ctrlKey) {
            event.preventDefault()
            const img = document.getElementById('image-outputs')
            if (event.deltaY < 0) {
              zoom = Math.min(500, zoom + 10) 
            } else {
              zoom = Math.max(1, zoom - 10)
            }
            img.style.transform = `scale(${zoom / 100})`
          }
        })
    })
}

function setupDragAndDrop() {
  const imageInput = document.getElementById("image_input");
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
  
  imageInput.addEventListener('drop', handleDrop, false);
  
  function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    
    if (files.length > 0) {
      processImageFile(files[0]);
    }
  }
}


const table_workflow = new Tabulator('#statusTable_workflow', {
  layout: 'fitColumns',
  height: '100%',
  responsiveLayout: 'hide',
  resizableColumnFit: false,
  dataAligned: true,
  dataCentered: true,
  resizableColumns: false,
  initialSort: [{ column: 'created_at', dir: 'desc' }],
  columns: [
    {
      title: 'Workflow Name',
      field: 'workflow_name',
      hozAlign: 'center',
      resizable: false,
    },
    {
      title: 'Project Name',
      field: 'project_name',
      hozAlign: 'center',
      resizable: false,
    },
    {
      title: 'Created At',
      field: 'created_at',
      hozAlign: 'center',
      resizable: false,
      formatter: function(cell) {
        const date = new Date(cell.getValue())
        return date.toLocaleString()
      }
    },
    {
      title: 'Action',
      field: 'action',
      hozAlign: 'center',
      resizable: false,
      formatter: create_workflow_action,
      width: 330,
    },
  ],
})

function processImageFile(file) {
  var reader = new FileReader();
  reader.onload = function (e) {
    const base64 = e.target.result;
    const workflow_name = document.getElementById('workflow_names').value;
    const overlay = document.getElementById('overlay2');
    overlay.style.display = 'flex';
    fetch('/workflow_manager/demo_workflow', {
      method: 'POST',
      body: JSON.stringify({
        workflow_name: workflow_name,
        image_base64: base64,
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    })
      .then((response) => response.json())
      .then((data) => {
        if (data.status) {
          const image_base64 = data.data.image_base64;
          const result_text = data.data.result_text;

          document.getElementById('image_input').src = base64;
          if (image_base64) {
            document.getElementById('image_output').src =
              'data:image/jpeg;base64,' + image_base64;
          }
          document.getElementById('output-detail').innerText = result_text;
          overlay.style.display = 'none';
        } else {
          Swal.fire({
            title: 'Error',
            text: data.message,
            type: 'error',
            showConfirmButton: true,
          });
          clear_workflow();
          overlay.style.display = 'none';
        }
      })
      .catch((error) => {
        console.error('Error workflow:', error);
        overlay.style.display = 'none';
      });
  };
  reader.readAsDataURL(file);
}

// Setup image input click handler
document.getElementById('image_input').addEventListener('click', function() {
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.onchange = function (event) {
    const file = event.target.files[0];
    processImageFile(file);
  };
  fileInput.click();
});

function updateTable_workflow() {
  fetch('/workflow_manager/workflows')
    .then((response) => response.json())
    .then((data) => {
      const workflow_names = document.getElementById('workflow_names')
      workflow_names.innerHTML = ''
      data.data.workflows.forEach((workflow) => {
        const option = document.createElement('option')
        option.value = workflow.workflow_name
        option.text = workflow.workflow_name
        workflow_names.appendChild(option)
      })
      const keyword = document
        .getElementById('search_input_workflow')
        .value.toLowerCase()

      const filteredData = data.data.workflows.filter(
        (status) =>
          status.workflow_name.toLowerCase().includes(keyword) ||
          status.project_name.toLowerCase().includes(keyword),
      )
      table_workflow.replaceData(filteredData)
    })
    .catch((error) => console.error('Error fetching status:', error))
}

function create_search_workflow_table() {
  let check_backspace = false
  document
    .getElementById('search_input_workflow')
    .addEventListener('keydown', function (event) {
      if (event.key === 'Backspace') {
        check_backspace = true
      }
    })
  document
    .getElementById('search_input_workflow')
    .addEventListener('input', function (event) {
      const keyword = event.target.value.toLowerCase()
      if (keyword === '' || check_backspace) {
        updateTable_workflow()
        check_backspace = false
        return
      }
      const filteredData = table_workflow
        .getData()
        .filter(
          (status) =>
            status.workflow_name.toLowerCase().includes(keyword) ||
            status.project_name.toLowerCase().includes(keyword),
        )
      table_workflow.replaceData(filteredData)
    })
}

function create_workflow_action(cell) {
  const workflow_name = cell.getRow().getData().workflow_name
  const export_button = `<button class="btn btn-primary" style="width: 100px;" onclick="export_workflow('${workflow_name}')">Export</button>`
  const download_button = `<button class="btn btn-success" style="width: 100px;" onclick="download_workflow('${workflow_name}')">Download</button>`
  const delete_button = `<button class="btn btn-danger" style="width: 100px;" onclick="delete_workflow('${workflow_name}')">Delete</button>`
  return `<div>${export_button} ${download_button} ${delete_button}</div>`
}

async function export_workflow(workflow_name) {
  const overlay = document.getElementById('overlay')
  const progressValue = document.getElementById('progressValue')
  overlay.style.display = 'flex'
  progressValue.style.display = 'block'
  progressValue.innerText = 'Loading'

  try {
    const response = await fetch('/workflow_manager/export_workflow/' + workflow_name, {
      method: 'POST',
      body: JSON.stringify({ workflow_name: workflow_name }),
      headers: {
        'Content-Type': 'application/json',
      },
    })
    if (!response.ok) {
      Swal.fire({
        title: 'Error',
        text: response.headers.get('X-Error'),
        type: 'error',
        showConfirmButton: true,
      })
      overlay.style.display = 'none'
      progressValue.style.display = 'none'
      progressValue.innerText = ''
      return
    }

    const reader = response.body.getReader()
    const contentLength = response.headers.get('Content-Length')
    let receivedLength = 0
    const chunks = []
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        break
      }
      chunks.push(value)
      receivedLength += value.length

      if (contentLength) {
        progressValue.innerText = `${Math.round(
          (receivedLength / contentLength) * 100,
        )}%`
      }
    }

    const blob = new Blob(chunks)
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = workflow_name + '.zip'
    a.click()
    window.URL.revokeObjectURL(url)
  } catch (error) {
    console.error('Error downloading workflow:', error)
    Swal.fire({
      title: 'Error',
      text: error.message || 'Failed to download workflow',
      type: 'error',
      showConfirmButton: true,
    })
  } finally {
    overlay.style.display = 'none'
    progressValue.style.display = 'none'
    progressValue.innerText = ''
  }
}

function delete_workflow(name) {
  try {
    fetch('/workflow_manager/workflows/' + name, {
      method: 'DELETE',
    })
      .then((response) => response.json())
      .then((data) => {
        if (data.status) {
          Swal.fire({
            title: 'Success',
            text: data.message,
            type: 'success',
            showConfirmButton: true,
          }).then(() => {
            load_workflow_manager_table()
          })
        } else {
          Swal.fire({
            title: 'Error',
            text: data.message,
            type: 'error',
            showConfirmButton: true,
          })
        }
      })
      .catch((error) => {
        Swal.fire({
          title: 'Error',
          text: error.message,
          type: 'error',
          showConfirmButton: true,
        })
      })
  } catch (error) {
    Swal.fire({
      title: 'Error',
      text: error.message,
      type: 'error',
      showConfirmButton: true,
    })
  }
}

async function download_workflow(workflow_name) {
  const overlay = document.getElementById('overlay')
  const progressValue = document.getElementById('progressValue')
  overlay.style.display = 'flex'
  progressValue.style.display = 'block'
  progressValue.innerText = 'Loading'
  console.log(workflow_name)

  try {
    const response = await fetch('/workflow_manager/download_workflow/' + workflow_name, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })
    if (!response.ok) {
      Swal.fire({
        title: 'Error',
        text: response.headers.get('X-Error'),
        type: 'error',
        showConfirmButton: true,
      })
      overlay.style.display = 'none'
      progressValue.style.display = 'none'
      progressValue.innerText = ''
      return
    }

    const reader = response.body.getReader()
    const contentLength = response.headers.get('Content-Length')
    let receivedLength = 0
    const chunks = []
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        break
      }
      chunks.push(value)
      receivedLength += value.length

      if (contentLength) {
        progressValue.innerText = `${Math.round(
          (receivedLength / contentLength) * 100,
        )}%`
      }
    }

    const blob = new Blob(chunks)
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = workflow_name + '.json'
    a.click()
    window.URL.revokeObjectURL(url)
  } catch (error) {
    console.error('Error downloading workflow:', error)
    Swal.fire({
      title: 'Error',
      text: error.message || 'Failed to download workflow',
      type: 'error',
      showConfirmButton: true,
    })
  } finally {
    overlay.style.display = 'none'
    progressValue.style.display = 'none'
    progressValue.innerText = ''
  }
}

function load_workflow_manager_table() {
  fetch('/workflow_manager/workflows')
    .then((response) => response.json())
    .then((data) => {
      table_workflow.replaceData(data.data.workflows)
      updateTable_workflow()
    })
    .catch((error) => console.error('Error loading workflow table:', error))
}

document.addEventListener('DOMContentLoaded', function () {
  load_workflow_manager_table()
  click_image_output()
  create_search_workflow_table()
})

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

async function show_register_workflow_modal() {
  $('.register-workflow-modal').modal('show')
  const workflow_file = document.getElementById("workflow_file");
  if (workflow_file) {
    const file_label = document.getElementById("workflow_file_label");
    if (file_label) {
      file_label.textContent = "Choose file...";
      workflow_file.addEventListener("change", function () {
        if (this.files && this.files.length > 0) {
          const fileName = this.files[0].name;
          file_label.textContent = fileName;
        } else {
          file_label.textContent = "Choose file...";
        }
      });
    }
    document.getElementById("workflow_name").value = "";
    document.getElementById("workflow_file").value = "";

    const project_names = await GetProjectName();
    const project_name = document.getElementById("workflow_project_name");
    project_name.innerHTML = "";
    const option = document.createElement("option");
    option.value = "";
    option.text = "Select a project";
    project_name.appendChild(option);
    project_names.forEach(project => {
      const option = document.createElement("option");
      option.value = project;
      option.text = project;
      project_name.appendChild(option);
    });
    const upload_workflow_button = document.getElementById("upload-workflow-button");
    const clonedButton = upload_workflow_button.cloneNode(true);
    upload_workflow_button.parentNode.replaceChild(clonedButton, upload_workflow_button);

    clonedButton.addEventListener("click", async function (event) {
      const project_name = document.getElementById("workflow_project_name").value;
      const workflow_name = document.getElementById("workflow_name").value;
      const workflow_file = document.getElementById("workflow_file").files[0];
      if (!project_name || !workflow_name || !workflow_file) {
        Swal.fire({
          title: "Error",
          text: "Please fill all fields",
          type: "error",
          showConfirmButton: true
        });
        return;
      }
      const formData = new FormData();
      formData.append("project_name", project_name);
      formData.append("workflow_name", workflow_name);
      formData.append("workflow_file", workflow_file);
      const overlay = document.getElementById('overlay')
      const progressValue = document.getElementById('progressValue')
      overlay.style.display = 'flex'
      progressValue.style.display = 'block'
      progressValue.innerText = 'Loading'
      const response = await fetch("/workflow_manager/upload_workflow", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      overlay.style.display = 'none'
      progressValue.style.display = 'none'
      progressValue.innerText = ''
      console.log(data)
      if (data.status) {
        Swal.fire({
          title: "Success",
          text: "Upload workflow successfully",
          type: "success",
          showConfirmButton: true
        });
        updateTable_workflow();
        $(".register-workflow-modal").modal("hide");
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
}

document.addEventListener('DOMContentLoaded', function () {
  setupDragAndDrop()
  const registerWorkflowIcon = document.getElementById('register-workflow')
  if (registerWorkflowIcon) {
    registerWorkflowIcon.addEventListener('click', function () {
      show_register_workflow_modal()
    })
  }
})

